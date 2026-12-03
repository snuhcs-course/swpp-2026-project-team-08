# AI-generated with GPT-6, 2026-12-01, reviewed by Seoyeon Heo
# Changed: 화면 단계와 추천 카드 및 인터뷰 전이 구현
# AI-generated with Claude Opus 5.5, 2026-12-03, reviewed by Haechan Jung
# Changed: 화면 호출에 JSON 모드 요청, 모델 호출 사용량 기록
# AI-generated with Claude Opus 5.5, 2026-12-04, reviewed by Haechan Jung
# Changed: 행동 기록 오류 문구를 1인칭 행동 기술 기준에 맞춤, 실패 응답 보존,
#   짧은 관찰 필수, leave·finish·상한에 따른 단계 종료와 종료 이유,
#   화면 프롬프트에 기록된 단계 전달, 단계 전환과 현재 단계만의 상황·이력,
#   앞 단계 판단에 따른 기억 선택과 기록, 화면·인터뷰 호출에 실행의 temperature 전달

from pathlib import Path
from uuid import uuid4

from .card import CARD_CONTENT, normalize_card, reject_credentials
from .inputs import nonempty, object_json, read_file
from .model import (
    ModelCall,
    image_url,
    interview_prompt,
    openrouter,
    screen_prompt,
    screen_response,
    screenshot_type,
)
from .phases import (
    chosen_memory,
    current_phase,
    following_phase,
    memory_key,
    phase_case,
    phase_finished,
    step_cap,
    steps_in_phase,
)
from .runs import (
    append_line,
    now,
    open_run,
    read_json,
    read_steps,
    run_temperature,
    snapshot_text,
    write_bytes,
    write_json,
    write_steps,
)
from .usage import UsageMeter

FAILED_STEPS = "failed_steps.jsonl"
OBSERVATION_LIMIT = 120


def step(root: Path, run_id: str, image: Path, invoke: ModelCall = openrouter) -> dict:
    with open_run(root, run_id, "ui") as (run, metadata):
        steps = read_steps(run)
        if steps and steps[-1]["action"] is None:
            raise ValueError("다음 화면 전에 record-action으로 이전 단계의 수행 결과를 기록하세요.")
        phase = current_phase(metadata)
        if phase_finished(steps, phase["id"]):
            if following_phase(metadata) is not None:
                raise ValueError(
                    f"{phase['id']} 단계가 끝났습니다. next-phase로 다음 단계를 여세요."
                )
            raise ValueError("이미 종료한 실행입니다. 새 실행은 start로 시작하세요.")
        current = steps_in_phase(steps, phase["id"])
        if cap := step_cap(current):
            raise ValueError(
                f"{phase['id']} 단계가 상한({cap})에 닿았습니다. finish --run으로 마치세요."
            )
        temperature = run_temperature(metadata)
        raw_image = read_file(image, "스크린샷", 10 * 1024 * 1024)
        extension, mime = screenshot_type(raw_image)
        number = len(steps) + 1
        screenshot = run / "screenshots" / f"{number:03}-{uuid4().hex[:12]}.{extension}"
        screenshot.parent.mkdir(exist_ok=True)
        write_bytes(screenshot, raw_image)
        captured_at = now()
        prompt = screen_prompt(
            snapshot_text(run, metadata, "persona"),
            phase_case(metadata["case"], phase),
            current,
            chosen_memory(metadata, phase),
        )
        raw = None
        try:
            with UsageMeter(run, "step", metadata["model"]["id"], number, phase["id"]) as meter:
                raw = meter.call(
                    invoke,
                    prompt,
                    image_url(raw_image, mime),
                    json_output=True,
                    temperature=temperature,
                )
                reject_credentials(raw)
                response = screen_response(raw)
        except ValueError as exc:
            record_failed_step(run, number, phase["id"], screenshot, raw, str(exc))
            raise ValueError(f"화면 {number}단계 실패 ({screenshot.name}): {exc}") from None
        entry = {
            "step": number,
            "phase": phase["id"],
            "captured_at": captured_at,
            "screenshot": screenshot.relative_to(run).as_posix(),
            "raw_response": raw,
            "response": response,
            "action": None,
        }
        write_steps(run, [*steps, entry])
        return entry


def record_failed_step(
    run: Path, number: int, phase: str, screenshot: Path, raw: str | None, error: str
) -> None:
    try:
        reject_credentials(raw)
    except ValueError:
        raw = None
    entry = {
        "step": number,
        "phase": phase,
        "failed_at": now(),
        "screenshot": screenshot.relative_to(run).as_posix(),
        "raw_response": raw,
        "error": error,
    }
    append_line(run / FAILED_STEPS, entry)


def record_action(
    root: Path,
    run_id: str,
    status: str,
    note: str,
    observation: str | None,
    finish: bool,
) -> dict:
    if status not in {"performed", "different", "blocked"} or not nonempty(note):
        raise ValueError("수행 상태와 실제로 한 행동 또는 멈춘 지점을 입력하세요.")
    if status != "blocked" and not nonempty(observation):
        raise ValueError("--observation에 앱이 실제로 보여 준 결과를 쓰세요.")
    if observation is not None and (
        len(observation) > OBSERVATION_LIMIT or observation.splitlines() != [observation]
    ):
        raise ValueError(
            f"--observation은 사용자가 알아챈 결과 한 줄로 {OBSERVATION_LIMIT}자 이내로 쓰세요."
        )
    reject_credentials([note, observation])
    with open_run(root, run_id, "ui") as (run, metadata):
        steps = read_steps(run)
        if not steps or steps[-1]["action"] is not None:
            raise ValueError("수행 결과를 기다리는 단계가 없습니다.")
        action = {"status": status, "note": note, "observation": observation, "recorded_at": now()}
        if steps[-1]["response"]["next_action"]["type"] == "leave":
            reason = "leave"
        elif finish:
            reason = teammate_end_reason(steps, metadata)
        else:
            reason = None
        steps[-1]["action"] = {**action, **end_fields(reason)}
        write_steps(run, steps)
        return close_phase(run, metadata, steps[-1]["action"])


def teammate_end_reason(steps: list[dict], metadata: dict) -> str:
    """팀원이 단계를 마칠 때, 상한에 닿아 마친 것이면 그 상한을 종료 이유로 남긴다."""
    return step_cap(steps_in_phase(steps, metadata["phase"])) or "teammate"


def end_fields(reason: str | None) -> dict:
    return {"finished": reason is not None, "end_reason": reason}


def close_phase(run: Path, metadata: dict, action: dict) -> dict:
    """단계가 끝났으면 종료 이유를 run.json의 end_reasons에 더하고 팀원에게 보일 결과를 만든다."""
    phase = current_phase(metadata)["id"]
    upcoming = following_phase(metadata) if action["finished"] else None
    if action["finished"]:
        end_reasons = {**metadata.get("end_reasons", {}), phase: action["end_reason"]}
        write_json(run / "run.json", {**metadata, "end_reasons": end_reasons})
    return {**action, "phase": phase, "next_phase": upcoming["id"] if upcoming else None}


def finish(root: Path, run_id: str) -> dict:
    """팀원이 현재 단계를 마친다. 수행하지 않은 제안이 남았으면 not_done으로 기록한다."""
    with open_run(root, run_id, "ui") as (run, metadata):
        steps = read_steps(run)
        phase = current_phase(metadata)
        current = steps_in_phase(steps, phase["id"])
        if not current:
            raise ValueError(f"{phase['id']} 단계에 기록된 화면이 없습니다.")
        if phase_finished(steps, phase["id"]):
            raise ValueError(f"이미 끝난 단계입니다 ({phase['id']}).")
        last = current[-1]
        ending = end_fields(teammate_end_reason(steps, metadata))
        if last["action"] is None:
            last["action"] = {
                "status": "not_done",
                "note": None,
                "observation": None,
                "recorded_at": now(),
                **ending,
            }
        else:
            last["action"] = {**last["action"], **ending, "finished_at": now()}
        write_steps(run, steps)
        return close_phase(run, metadata, last["action"])


def next_phase(root: Path, run_id: str) -> dict:
    """끝난 단계 다음 단계를 연다. 앞 단계가 어떻게 끝났는지는 따지지 않는다.

    다음 단계에 memory가 있으면 앞 단계의 판단으로 고른 키를 run.json의 memories에 남긴다.
    """
    with open_run(root, run_id, "ui") as (run, metadata):
        phase = current_phase(metadata)
        steps = read_steps(run)
        if not phase_finished(steps, phase["id"]):
            raise ValueError(f"{phase['id']} 단계를 먼저 마치세요.")
        upcoming = following_phase(metadata)
        if upcoming is None:
            raise ValueError("마지막 단계까지 끝난 실행입니다.")
        opened = {**metadata, "phase": upcoming["id"]}
        if "memory" in upcoming:
            key = memory_key(steps_in_phase(steps, phase["id"]))
            opened["memories"] = {**metadata.get("memories", {}), upcoming["id"]: key}
        write_json(run / "run.json", opened)
        return {**upcoming, "chosen_memory": chosen_memory(opened, upcoming)}


def record_card(root: Path, run_id: str, source: Path) -> dict:
    with open_run(root, run_id, "recommendation") as (run, _):
        card_file = run / "card.json"
        original = run / "card-original.json"
        if card_file.exists():
            raise ValueError("첫 카드가 이미 기록됐습니다. 다른 카드는 start로 새 실행을 만드세요.")
        raw = read_file(source, "카드", 1024 * 1024)
        card = normalize_card(object_json(raw, "카드"))
        if original.exists() and original.read_bytes() != raw:
            raise ValueError("이전 저장의 카드 원문이 있습니다. 같은 카드 파일로 재시도하세요.")
        if not original.exists():
            write_bytes(original, raw)
        write_json(card_file, card)
        return card


def interview(root: Path, run_id: str, invoke: ModelCall = openrouter) -> dict:
    with open_run(root, run_id, "recommendation") as (run, metadata):
        if not (run / "card.json").is_file():
            raise ValueError("먼저 record-card로 홈에서 캡처한 카드를 기록하세요.")
        card = read_json(run / "card.json")
        destination = run / "interview.json"
        if destination.is_file():
            return read_json(destination)
        if card["status"] == "failure":
            result = {"status": "skipped", "reason": "card_generation_failed"}
        else:
            temperature = run_temperature(metadata)
            prompt = interview_prompt(
                snapshot_text(run, metadata, "persona"),
                metadata["case"],
                {key: card[key] for key in CARD_CONTENT},
                snapshot_text(run, metadata, "interview"),
            )
            with UsageMeter(run, "interview", metadata["model"]["id"]) as meter:
                raw = meter.call(invoke, prompt, None, temperature=temperature)
                if not nonempty(raw):
                    raise ValueError("인터뷰 응답이 비어 있습니다.")
                reject_credentials(raw)
            result = {"status": "completed", "raw_response": raw}
        result.update(recorded_at=now(), card="card.json", model=metadata["model"])
        write_json(destination, result)
        return result
