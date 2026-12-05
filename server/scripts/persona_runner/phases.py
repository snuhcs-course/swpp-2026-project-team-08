# AI-generated with Claude Opus 5.5, 2026-12-04, reviewed by Haechan Jung
# Changed: 화면 케이스의 단계 정의, 현재 단계 정보와 이력, 단계별 응답 수 상한,
#   단계 기록 없는 이전 실행 거부, 이전 단계 판단에 따른 기억 선택

# phases가 없는 화면 케이스는 task·scenario를 이 ID의 단일 단계로 쓴다.
MAIN_PHASE = "main"
# 한 단계에서 받을 수 있는 화면 응답 수
MAX_STEPS = 30
# 단계에서 처음 completed라고 판단한 뒤 더 받을 수 있는 화면 응답 수
AFTER_COMPLETED_STEPS = 3


def case_phases(case: dict) -> list[dict]:
    if "phases" in case:
        return case["phases"]
    return [{"id": MAIN_PHASE, "situation": case["task"], "scenario": case["scenario"]}]


def require_phase_records(metadata: dict, steps: list[dict]) -> None:
    """단계 기록이 없는 이전 형식의 화면 실행은 파일을 바꾸기 전에 거부한다."""
    phase_ids = {phase["id"] for phase in case_phases(metadata["case"])}
    if metadata.get("phase") not in phase_ids or any(
        entry.get("phase") not in phase_ids for entry in steps
    ):
        raise ValueError(
            "단계(phase) 기록이 없는 이전 형식의 실행입니다. start로 새 실행을 시작하세요."
        )


def current_phase(metadata: dict) -> dict:
    return next(
        phase for phase in case_phases(metadata["case"]) if phase["id"] == metadata["phase"]
    )


def following_phase(metadata: dict) -> dict | None:
    phases = case_phases(metadata["case"])
    index = phases.index(current_phase(metadata))
    return phases[index + 1] if index + 1 < len(phases) else None


def steps_in_phase(steps: list[dict], phase_id: str) -> list[dict]:
    return [entry for entry in steps if entry["phase"] == phase_id]


def phase_finished(steps: list[dict], phase_id: str) -> bool:
    current = steps_in_phase(steps, phase_id)
    return bool(current) and current[-1]["action"] is not None and current[-1]["action"]["finished"]


def phase_case(case: dict, phase: dict) -> dict:
    """페르소나에게 현재 단계에서 하려는 일과 상황만 task·scenario로 보이도록 케이스를 바꾼다."""
    return {**case, "task": phase["situation"], "scenario": phase["scenario"]}


def memory_key(previous: list[dict]) -> str:
    """앞 단계에서 페르소나가 한 번이라도 completed라고 판단했는지로 기억 문장을 고른다."""
    if any(entry["response"]["state"] == "completed" for entry in previous):
        return "completed"
    return "not_completed"


def chosen_memory(metadata: dict, phase: dict) -> str | None:
    key = metadata.get("memories", {}).get(phase["id"])
    return phase["memory"][key] if key else None


def step_cap(current: list[dict]) -> str | None:
    """단계의 화면 응답 수가 상한에 닿았으면 해당 종료 이유를 돌려준다."""
    if len(current) >= MAX_STEPS:
        return "step_cap"
    states = [entry["response"]["state"] for entry in current]
    if (
        "completed" in states
        and len(states) - states.index("completed") - 1 >= AFTER_COMPLETED_STEPS
    ):
        return "after_completed_cap"
    return None
