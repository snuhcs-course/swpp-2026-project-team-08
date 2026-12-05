# AI-generated with GPT-6, 2026-12-01, reviewed by Seoyeon Heo
# Changed: 페르소나 실행 상태와 로컬 서비스 재사용 검증
# AI-generated with Claude Opus 5.5, 2026-12-03, reviewed by Haechan Jung
# Changed: JSON 모드, 코드 펜스 응답, Metro 환경, 사용량 기록 검증
# AI-generated with Claude Opus 5.5, 2026-12-04, reviewed by Haechan Jung
# Changed: 모드별 프롬프트 규칙, 팀원 문구 비노출, 제거한 페르소나 규칙 검증,
#   영어 페르소나 프롬프트와 fixture 앱 입력, 구조화된 행동, 실패 응답 보존, 관찰 검증,
#   leave·finish·상한 실행 종료, 페르소나 관점 단계 이력, 단계 전환·격리·상한·사용량,
#   이전 형식 실행 거부, 결과별 기억과 단계별 케이스 검증, 기본 모델과
#   화면·인터뷰 요청의 모델·temperature·제공자 설정 검증

import base64
import json
import re
from contextlib import ExitStack
from pathlib import Path
from unittest.mock import Mock

import pytest

from scripts.persona_runner import launch as launcher
from scripts.persona_runner import model
from scripts.persona_runner.__main__ import main
from scripts.persona_runner.inputs import load_case, load_cases
from scripts.persona_runner.phases import AFTER_COMPLETED_STEPS, MAX_STEPS
from scripts.persona_runner.runs import PACKAGE, read_json, read_steps, start_run
from scripts.persona_runner.session import (
    finish,
    interview,
    next_phase,
    record_action,
    record_card,
    step,
)
from scripts.persona_runner.usage import read_usage, summarize, summarize_phases

PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAF"
    "gAI/ScLttAAAAABJRU5ErkJggg=="
)
MODEL = "test/vision-model"
IN_PROGRESS = {
    "understood": "식사 기록을 작성하고 있어요.",
    "next_action": {
        "type": "tap",
        "target": "Add food",
        "where": "bottom of the screen",
        "direction": None,
        "input": None,
        "expected": "A field for the food name opens.",
    },
    "reason": "음식 이름을 입력하려고요.",
    "unknown_or_burden": "없음",
    "state": "in_progress",
}
COMPLETED = {**IN_PROGRESS, "state": "completed"}


UNPHASED = {
    "id": "minwoo-meal-log",
    "mode": "ui",
    "persona_id": "minwoo",
    "task": "Save the meal record and the after-meal record for this meal.",
    "scenario": "Today I served white rice and roasted carrot for dinner at home.",
    "persona": "personas/minwoo.txt",
}


def new_run(tmp_path, case_id):
    if case_id == UNPHASED["id"]:
        case = load_case(PACKAGE / "inputs", UNPHASED)
    else:
        case = load_cases(PACKAGE / "inputs")[case_id]
    return start_run(tmp_path, case, "test-build", MODEL)


def test_minwoo_ui_retries_and_records_actual_actions(tmp_path):
    run, metadata = new_run(tmp_path, "minwoo-meal-log")
    assert len(metadata["git_sha"]) == 40
    assert metadata["model"]["id"] == MODEL
    assert (run / metadata["inputs"]["persona"]).is_file()
    image = tmp_path / "screen.png"
    image.write_bytes(PNG)
    invoke = Mock(
        side_effect=[
            ValueError("OpenRouter 호출 실패 (HTTP 429)."),
            "잘못된 응답",
            json.dumps(IN_PROGRESS, ensure_ascii=False),
            json.dumps(COMPLETED, ensure_ascii=False),
            json.dumps(COMPLETED, ensure_ascii=False),
        ]
    )
    run_id = run.name

    with pytest.raises(ValueError, match="스크린샷 파일"):
        step(tmp_path, run_id, tmp_path / "missing.png", invoke)
    invoke.assert_not_called()
    with pytest.raises(ValueError, match="화면 1단계 실패.*429"):
        step(tmp_path, run_id, image, invoke)
    with pytest.raises(ValueError, match="화면 1단계 실패.*JSON"):
        step(tmp_path, run_id, image, invoke)
    assert read_steps(run) == []
    first = step(tmp_path, run_id, image, invoke)
    assert first["step"] == 1
    assert (run / first["screenshot"]).read_bytes() == PNG
    assert json.loads(first["raw_response"]) == IN_PROGRESS
    selected_model, prompt, url = invoke.call_args.args
    assert selected_model == MODEL
    assert invoke.call_args.kwargs["json_output"] is True
    assert "white rice and roasted carrot" in prompt
    assert "suggest only one action for this step" in prompt
    assert "understood is what you understood from the screen" in prompt
    assert "teammate" not in prompt.lower() and "팀원" not in prompt
    assert "suggestion card with your usual" not in prompt
    assert "{{current_screen}}" not in prompt
    assert url.startswith("data:image/png;base64,")
    assert base64.b64decode(url.split(",", 1)[1]) == PNG
    with pytest.raises(ValueError, match="이전 단계"):
        step(tmp_path, run_id, image, invoke)
    assert invoke.call_count == 3
    record_action(
        tmp_path, run_id, "different", "‘사진 건너뛰기’를 눌렀어요.", "입력 화면이 열렸어요.", False
    )
    with pytest.raises(ValueError, match="기다리는 단계"):
        record_action(tmp_path, run_id, "performed", "다른 결과", "같은 화면", False)
    second = step(tmp_path, run_id, image, invoke)
    assert second["response"]["state"] == "completed"
    prompt = invoke.call_args.args[1]
    assert "‘사진 건너뛰기’를 눌렀어요." in prompt
    assert "입력 화면이 열렸어요." not in prompt and "observation" not in prompt
    assert IN_PROGRESS["next_action"]["expected"] in prompt
    assert '"result": "differently"' in prompt
    assert read_steps(run)[0]["action"]["observation"] == "입력 화면이 열렸어요."
    failed = [json.loads(line) for line in (run / "failed_steps.jsonl").read_text().splitlines()]
    assert [entry["step"] for entry in failed] == [1, 1]
    assert [entry["raw_response"] for entry in failed] == [None, "잘못된 응답"]
    assert "429" in failed[0]["error"] and "JSON" in failed[1]["error"]
    assert all(entry["failed_at"] for entry in failed)
    assert all((run / entry["screenshot"]).is_file() for entry in failed)

    record_action(
        tmp_path, run_id, "different", "저장 상태를 다시 확인했어요.", "저장 목록이 보여요.", False
    )
    assert step(tmp_path, run_id, image, invoke)["step"] == 3
    record_action(tmp_path, run_id, "performed", "저장 결과를 확인했어요.", "저장 완료", True)
    with pytest.raises(ValueError, match="종료한 실행"):
        step(tmp_path, run_id, image, invoke)
    stored = read_steps(run)
    assert [entry["step"] for entry in stored] == [1, 2, 3]
    assert stored[0]["response"] == IN_PROGRESS
    assert stored[0]["action"]["status"] == "different"


def test_minwoo_recommendation_interview_preserves_app_payload(tmp_path):
    run, metadata = new_run(tmp_path, "minwoo-suggestion")
    assert (run / metadata["inputs"]["fixture"]).is_file()
    assert (run / metadata["inputs"]["rubric"]).is_file()
    source = tmp_path / "raw.json"
    original = {
        "status": "PENDING",
        "id": "42",
        "user_id": "100",
        "saved_at": None,
        "dismiss_reasons": [],
        "created_at": "2026-12-01T19:30:00+09:00",
        "what_to_try": "소량의 구운 당근",
        "why_this_may_help": "따로 제공할 수 있어요.",
        "ingredients": ["당근"],
        "preparation_method": "한 조각 따로 굽기",
    }
    source.write_text(json.dumps(original, ensure_ascii=False), encoding="utf-8")
    result = record_card(tmp_path, run.name, source)
    assert result == {**original, "status": "success", "api_status": "PENDING"}
    assert (run / "card-original.json").read_bytes() == source.read_bytes()
    (run / "review.md").write_text("직접 작성한 평가", encoding="utf-8")
    invoke = Mock(return_value="1. 당근을 따로 구워요.\n2. 가능해요.\n3. 저장하고 싶어요.")
    first = interview(tmp_path, run.name, invoke)
    assert interview(tmp_path, run.name, invoke) == first
    invoke.assert_called_once()
    selected_model, prompt, image = invoke.call_args.args
    assert selected_model == MODEL and image is None
    assert "json_output" not in invoke.call_args.kwargs
    assert "소량의 구운 당근" in prompt
    assert "Would you want to save it?" in prompt
    assert "Compare the suggestion card with your usual shopping" in prompt
    assert "one action for this step" not in prompt
    assert "response format" not in prompt.lower()
    assert "user_id" not in prompt
    assert (run / metadata["inputs"]["review_notes"]).read_text().strip() not in prompt
    assert (run / metadata["inputs"]["rubric"]).read_text().strip() not in prompt
    alternative = PACKAGE / "examples" / "card.example.json"
    with pytest.raises(ValueError, match="새 실행"):
        record_card(tmp_path, run.name, alternative)
    assert read_json(run / "card.json") == result
    assert read_json(run / "interview.json") == first
    assert (run / "review.md").read_text() == "직접 작성한 평가"


def test_generation_failure_skips_interview_and_keeps_first_card(tmp_path):
    run, _ = new_run(tmp_path, "minwoo-suggestion")
    card = PACKAGE / "examples" / "card-failure.example.json"
    invoke = Mock()
    with pytest.raises(ValueError, match="먼저 record-card"):
        interview(tmp_path, run.name, invoke)
    assert record_card(tmp_path, run.name, card)["status"] == "failure"
    assert interview(tmp_path, run.name, invoke)["status"] == "skipped"
    invoke.assert_not_called()
    with pytest.raises(ValueError, match="새 실행"):
        record_card(tmp_path, run.name, PACKAGE / "examples" / "card.example.json")
    assert (run / "card-original.json").read_bytes() == card.read_bytes()
    assert read_json(run / "interview.json")["reason"] == "card_generation_failed"


def test_card_validation_does_not_consume_first_capture(tmp_path):
    run, _ = new_run(tmp_path, "minwoo-suggestion")
    source = tmp_path / "bad.json"
    valid = read_json(PACKAGE / "examples" / "card.example.json")
    invalid = {**valid, "captured_at": "2026-12-01T19:30:00"}
    source.write_text(json.dumps(invalid))
    with pytest.raises(ValueError, match="captured_at"):
        record_card(tmp_path, run.name, source)
    source.write_text(json.dumps({**valid, "access_token": "fake"}))
    with pytest.raises(ValueError, match="인증 정보"):
        record_card(tmp_path, run.name, source)
    assert not (run / "card-original.json").exists()
    assert not (run / "card.json").exists()
    source.write_text(json.dumps(valid))
    assert record_card(tmp_path, run.name, source) == valid


def test_loads_all_packaged_cases_and_rejects_invalid_reference(tmp_path):
    cases = load_cases(PACKAGE / "inputs")
    assert len(cases) == 10
    assert sum(case.mode == "ui" for case in cases.values()) == 5
    case = {**cases["minwoo-suggestion"].data, "fixture": "../outside.json"}
    (tmp_path / "cases.json").write_text(json.dumps({"schema_version": 1, "cases": [case]}))
    persona = tmp_path / case["persona"]
    persona.parent.mkdir()
    persona.write_bytes(cases["minwoo-suggestion"].files["persona"].read_bytes())
    with pytest.raises(ValueError, match="minwoo-suggestion.*outside.json"):
        load_cases(tmp_path)


def fake_openrouter(monkeypatch, key: str, raw: str, **extra) -> Mock:
    payload = {"choices": [{"message": {"content": raw}}], **extra}
    monkeypatch.setenv("OPENROUTER_API_KEY", key)
    response = Mock()
    response.__enter__ = Mock(return_value=response)
    response.__exit__ = Mock(return_value=False)
    response.read.return_value = json.dumps(payload).encode()
    http = Mock(return_value=response)
    monkeypatch.setattr(model, "urlopen", http)
    return http


HANGUL = re.compile("[\uac00-\ud7a3]")
REMOVED_PERSONA_RULES = (
    "using this app for the first time",
    "was saved",
    "response format",
    "past cases",
    "directly observed",
    "intention to save",
    "not visible yet",
    "forget to record",
    "want to record",
    "no time for long entries",
    "hardly take out your phone",
    "do not guess",
)


@pytest.mark.parametrize("persona", sorted((PACKAGE / "inputs" / "personas").glob("*.txt")))
def test_persona_files_omit_removed_common_rules(persona):
    text = persona.read_text(encoding="utf-8")
    assert not HANGUL.search(text)
    assert [rule for rule in REMOVED_PERSONA_RULES if rule in text.lower()] == []


FIXTURE_OPERATOR_FIELDS = {"tester_observation", "age_label_ko"}


def hangul_values(value, key=None):
    if key in FIXTURE_OPERATOR_FIELDS:
        return []
    if isinstance(value, dict):
        return [found for k, item in value.items() for found in hangul_values(item, k)]
    if isinstance(value, list):
        return [found for item in value for found in hangul_values(item, key)]
    return [value] if isinstance(value, str) and HANGUL.search(value) else []


def test_persona_facing_case_and_interview_text_is_english():
    inputs = PACKAGE / "inputs"
    assert not HANGUL.search((inputs / "interview.txt").read_text(encoding="utf-8"))
    for case in load_cases(inputs).values():
        for part in case.data.get("phases", [case.data]):
            assert not HANGUL.search(part.get("situation", part.get("task", ""))), case.id
            assert not HANGUL.search(part["scenario"]), case.id


@pytest.mark.parametrize("fixture", sorted((PACKAGE / "inputs" / "fixtures").glob("*.json")))
def test_fixture_app_input_is_english(fixture):
    assert hangul_values(json.loads(fixture.read_text(encoding="utf-8"))) == []


def test_openrouter_sends_an_image_attachment(monkeypatch):
    key = "fake-api-key"
    raw = json.dumps(IN_PROGRESS)
    http = fake_openrouter(monkeypatch, key, raw)
    attachment = model.image_url(PNG, "image/png")
    assert model.openrouter(MODEL, "현재 화면", attachment) == raw
    http.assert_called_once()
    request = http.call_args.args[0]
    assert request.headers["Authorization"] == f"Bearer {key}"
    request_body = json.loads(request.data)
    assert key not in request.data.decode()
    assert request_body["messages"][0]["content"] == [
        {"type": "text", "text": "현재 화면"},
        {"type": "image_url", "image_url": {"url": attachment}},
    ]


def test_openrouter_requests_json_only_for_screen_responses(monkeypatch):
    http = fake_openrouter(monkeypatch, "fake-api-key", json.dumps(IN_PROGRESS))
    attachment = model.image_url(PNG, "image/png")
    model.openrouter(MODEL, "현재 화면", attachment, json_output=True)
    model.openrouter(MODEL, "후속 질문", None)
    screen_body, interview_body = (json.loads(call.args[0].data) for call in http.call_args_list)
    assert screen_body["response_format"] == {"type": "json_object"}
    assert "response_format" not in interview_body


CARD = {
    "status": "PENDING",
    "id": "42",
    "user_id": "100",
    "saved_at": None,
    "dismiss_reasons": [],
    "created_at": "2026-12-01T19:30:00+09:00",
    "what_to_try": "A small piece of roasted carrot",
    "why_this_may_help": "It can be served separately.",
    "ingredients": ["carrot"],
    "preparation_method": "Roast one piece separately",
}


def carded_run(tmp_path):
    run, _ = new_run(tmp_path, "minwoo-suggestion")
    source = tmp_path / "raw.json"
    source.write_text(json.dumps(CARD), encoding="utf-8")
    record_card(tmp_path, run.name, source)
    return run


def test_screen_and_interview_requests_carry_model_temperature_and_provider(monkeypatch, tmp_path):
    screen, image = screen_run(tmp_path / "screen")
    screen_http = fake_openrouter(monkeypatch, "fake-api-key", json.dumps(IN_PROGRESS))
    step(tmp_path / "screen", screen.name, image)
    suggestion = carded_run(tmp_path / "suggestion")
    interview_http = fake_openrouter(monkeypatch, "fake-api-key", "1. Yes.")
    interview(tmp_path / "suggestion", suggestion.name)
    screen_body = json.loads(screen_http.call_args.args[0].data)
    interview_body = json.loads(interview_http.call_args.args[0].data)
    for body in (screen_body, interview_body):
        assert body["model"] == MODEL
        assert body["temperature"] == model.DEFAULT_TEMPERATURE == 0.7
        assert body["provider"] == {"require_parameters": True}
    assert screen_body["response_format"] == {"type": "json_object"}
    assert "response_format" not in interview_body
    for run in (screen, suggestion):
        assert read_json(run / "run.json")["model"] == {
            "provider": "openrouter",
            "id": MODEL,
            "temperature": 0.7,
        }


def test_openrouter_without_temperature_adds_no_provider_requirement(monkeypatch):
    http = fake_openrouter(monkeypatch, "fake-api-key", "answer")
    model.openrouter(MODEL, "question", None)
    body = json.loads(http.call_args.args[0].data)
    assert "temperature" not in body and "provider" not in body


@pytest.mark.parametrize(
    ("extra", "expected"),
    [([], "google/gemini-3.8-flash"), (["--model", "other/vision-model"], "other/vision-model")],
)
def test_start_uses_the_default_model_unless_overridden(tmp_path, capsys, extra, expected):
    command = ["start", "--case", "minwoo-suggestion", "--app-version", "test-build"]
    assert main(["--runs-dir", str(tmp_path), *command, *extra]) == 0
    [metadata] = [read_json(path) for path in tmp_path.glob("*/run.json")]
    assert model.DEFAULT_MODEL == "google/gemini-3.8-flash"
    assert metadata["model"] == {"provider": "openrouter", "id": expected, "temperature": 0.7}


def drop_temperature(run: Path) -> None:
    metadata = read_json(run / "run.json")
    del metadata["model"]["temperature"]
    (run / "run.json").write_text(json.dumps(metadata), encoding="utf-8")


def test_new_model_calls_without_a_temperature_are_rejected_before_any_change(tmp_path):
    screen, image = screen_run(tmp_path / "screen")
    suggestion = carded_run(tmp_path / "suggestion")
    for run in (screen, suggestion):
        drop_temperature(run)
    before = {run.name: run_files(run) for run in (screen, suggestion)}
    invoke = Mock(return_value=json.dumps(IN_PROGRESS))
    attempts = [
        lambda: step(tmp_path / "screen", screen.name, image, invoke),
        lambda: interview(tmp_path / "suggestion", suggestion.name, invoke),
    ]
    for attempt in attempts:
        with pytest.raises(ValueError, match="temperature 기록이 없는 이전 형식의 실행"):
            attempt()
    invoke.assert_not_called()
    assert {run.name: run_files(run) for run in (screen, suggestion)} == before


def test_runs_without_a_temperature_keep_paths_without_a_new_model_call(tmp_path, capsys):
    run, _, image = phased_run(tmp_path / "screen")
    step(tmp_path / "screen", run.name, image, Mock(return_value=json.dumps(IN_PROGRESS)))
    drop_temperature(run)
    record_action(tmp_path / "screen", run.name, "performed", "I tapped it", "Opened", False)
    assert finish(tmp_path / "screen", run.name)["end_reason"] == "teammate"
    assert next_phase(tmp_path / "screen", run.name)["id"] == "after_meal"
    assert main(["--runs-dir", str(tmp_path / "screen"), "usage", "--run", run.name]) == 0
    assert "호출 1회" in capsys.readouterr().out

    invoke = Mock(return_value="1. Yes.")
    cached = carded_run(tmp_path / "cached")
    first = interview(tmp_path / "cached", cached.name, invoke)
    drop_temperature(cached)
    assert interview(tmp_path / "cached", cached.name, invoke) == first
    invoke.assert_called_once()

    failed, _ = new_run(tmp_path / "failed", "minwoo-suggestion")
    drop_temperature(failed)
    card = PACKAGE / "examples" / "card-failure.example.json"
    assert record_card(tmp_path / "failed", failed.name, card)["status"] == "failure"
    assert interview(tmp_path / "failed", failed.name, invoke)["status"] == "skipped"
    invoke.assert_called_once()


@pytest.mark.parametrize("fence", ["```json", "```", "  ```json "])
def test_screen_response_accepts_a_fenced_json_object(fence):
    raw = f"{fence}\n{json.dumps(IN_PROGRESS, ensure_ascii=False)}\n```\n"
    assert model.screen_response(raw) == IN_PROGRESS


@pytest.mark.parametrize(
    "raw",
    [
        f"화면 응답입니다.\n{json.dumps(IN_PROGRESS)}",
        f"{json.dumps(IN_PROGRESS)}\n이상입니다.",
        f"```json\n{json.dumps(IN_PROGRESS)}\n```\n이상입니다.",
    ],
)
def test_screen_response_rejects_json_with_extra_text(raw):
    with pytest.raises(ValueError, match="JSON"):
        model.screen_response(raw)


def test_fenced_screen_response_keeps_original_raw_text(tmp_path):
    run, _ = new_run(tmp_path, "minwoo-meal-log")
    image = tmp_path / "screen.png"
    image.write_bytes(PNG)
    raw = f"```json\n{json.dumps(IN_PROGRESS, ensure_ascii=False)}\n```"
    entry = step(tmp_path, run.name, image, Mock(return_value=raw))
    assert entry["raw_response"] == raw
    assert entry["response"] == IN_PROGRESS


GENERATION = {
    "id": "gen-123",
    "model": "openai/gpt-4.1-mini-2025-04-14",
    "usage": {"prompt_tokens": 900, "completion_tokens": 100, "total_tokens": 1000, "cost": 0.0005},
}


def screen_run(tmp_path):
    run, _ = new_run(tmp_path, "minwoo-meal-log")
    image = tmp_path / "screen.png"
    image.write_bytes(PNG)
    return run, image


def test_openrouter_requests_usage_and_reports_cost(monkeypatch):
    key = "fake-api-key"
    http = fake_openrouter(monkeypatch, key, "답변", **GENERATION)
    reports = []
    assert model.openrouter(MODEL, "질문", None, on_usage=reports.append) == "답변"
    assert json.loads(http.call_args.args[0].data)["usage"] == {"include": True}
    assert reports == [
        {
            "model_used": GENERATION["model"],
            "generation_id": "gen-123",
            "prompt_tokens": 900,
            "completion_tokens": 100,
            "total_tokens": 1000,
            "cost_usd": 0.0005,
            "outcome": "ok",
        }
    ]


def test_step_records_usage_for_valid_and_invalid_responses(monkeypatch, tmp_path):
    key = "fake-api-key"
    run, image = screen_run(tmp_path)
    fake_openrouter(monkeypatch, key, "설명만 있는 응답", **GENERATION)
    with pytest.raises(ValueError, match="화면 1단계 실패"):
        step(tmp_path, run.name, image)
    fake_openrouter(monkeypatch, key, json.dumps(IN_PROGRESS), **GENERATION)
    step(tmp_path, run.name, image)
    first, second = read_usage(run)
    assert first["outcome"] == "invalid_response" and second["outcome"] == "ok"
    assert first["command"] == "step" and first["step"] == 1 == second["step"]
    assert first["model_requested"] == MODEL
    assert first["model_used"] == GENERATION["model"]
    assert first["cost_usd"] == 0.0005 and first["total_tokens"] == 1000
    text = (run / "usage.jsonl").read_text(encoding="utf-8")
    assert key not in text and "현재 스크린샷" not in text and "base64" not in text


def test_step_records_usage_for_http_errors(monkeypatch, tmp_path):
    key = "fake-api-key"
    run, image = screen_run(tmp_path)
    monkeypatch.setenv("OPENROUTER_API_KEY", key)
    error = model.HTTPError(model.OPENROUTER_URL, 429, "rate limited", {}, None)
    monkeypatch.setattr(model, "urlopen", Mock(side_effect=error))
    with pytest.raises(ValueError, match="HTTP 429"):
        step(tmp_path, run.name, image)
    [entry] = read_usage(run)
    assert entry["outcome"] == "http_error"
    assert entry["cost_usd"] is None and entry["generation_id"] is None
    assert key not in (run / "usage.jsonl").read_text(encoding="utf-8")


def test_step_skips_usage_when_no_request_was_sent(monkeypatch, tmp_path):
    run, image = screen_run(tmp_path)
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    with pytest.raises(ValueError, match="OPENROUTER_API_KEY"):
        step(tmp_path, run.name, image)
    assert read_usage(run) == []


def test_usage_summary_and_command_total_runs(tmp_path, capsys):
    run, image = screen_run(tmp_path)
    replies = Mock(side_effect=["잘못된 응답", json.dumps(IN_PROGRESS)])
    with pytest.raises(ValueError):
        step(tmp_path, run.name, image, replies)
    step(tmp_path, run.name, image, replies)
    entries = [
        {"outcome": "ok", "total_tokens": 1000, "cost_usd": 0.0005},
        {"outcome": "http_error", "total_tokens": None, "cost_usd": None},
        {"outcome": "invalid_response", "total_tokens": 500, "cost_usd": 0.00025},
    ]
    assert summarize(entries) == {
        "calls": 3,
        "ok": 1,
        "failed": 2,
        "total_tokens": 1500,
        "cost_usd": 0.00075,
        "cost_missing": 1,
    }
    assert main(["--runs-dir", str(tmp_path), "usage", "--run", run.name]) == 0
    assert "호출 2회 (성공 1, 실패 1)" in capsys.readouterr().out
    new_run(tmp_path, "minwoo-suggestion")
    assert main(["--runs-dir", str(tmp_path), "usage"]) == 0
    assert capsys.readouterr().out.startswith("실행 2개\n호출 2회")


@pytest.mark.parametrize("existing", ["existing-container", ""])
def test_launch_stops_only_db_it_started(existing, monkeypatch, tmp_path):
    db = Mock(side_effect=[existing, "new-container"])
    run = Mock(
        side_effect=lambda command, *_args, **_kw: "127.0.0.1:5432" if command[2] == "port" else ""
    )
    stop = Mock()
    monkeypatch.setattr(launcher, "running_db", db)
    monkeypatch.setattr(launcher, "run_command", run)
    monkeypatch.setattr(launcher, "stop_db", stop)
    log = tmp_path / "db.log"
    with ExitStack() as stack:
        launcher.start_database(stack, log, 5432)
        stop.assert_not_called()
    if existing:
        stop.assert_not_called()
    else:
        stop.assert_called_once_with("new-container", log)


def test_launch_reuses_ready_services_without_running_commands(monkeypatch, tmp_path):
    command = Mock()
    monkeypatch.setattr(launcher, "api_ready", lambda: True)
    monkeypatch.setattr(launcher, "expo_ready", lambda: True)
    monkeypatch.setattr(launcher, "run_command", command)
    launcher.launch(tmp_path, False, None)
    command.assert_not_called()
    assert len(list(Path(tmp_path).glob("launch-*"))) == 1


def test_expo_env_keeps_metro_watch_mode(monkeypatch):
    monkeypatch.setenv("CI", "1")
    monkeypatch.setenv("EXPO_PUBLIC_API_URL", "http://10.0.0.9:8000")
    env = launcher.expo_env(None)
    assert "CI" not in env and "EXPO_PUBLIC_API_URL" not in env
    assert env["EXPO_NO_DOTENV"] == "1"
    assert launcher.expo_env("192.168.0.5")["EXPO_PUBLIC_API_URL"] == "http://192.168.0.5:8000"


def action(kind: str, **fields) -> dict:
    defaults = {
        "target": None,
        "where": None,
        "direction": None,
        "input": None,
        "expected": "The screen changes.",
    }
    return {"type": kind, **defaults, **fields}


def reply(next_action, state: str = "in_progress") -> str:
    return json.dumps({**IN_PROGRESS, "next_action": next_action, "state": state})


@pytest.mark.parametrize(
    "next_action",
    [
        action("tap", target="Dinner", where="middle left"),
        action("tap", target="gray circle with a small cross", where="top right"),
        action("type", target="Food name", input="white rice"),
        action("scroll", direction="down", where="middle of the screen"),
        action("scroll", direction="left"),
        action("back"),
        action("wait", expected="Saving finishes."),
        action("leave", expected="I close the app and look after my kids."),
    ],
)
def test_screen_response_accepts_each_action_type(next_action):
    assert model.screen_response(reply(next_action))["next_action"] == next_action


@pytest.mark.parametrize(
    ("next_action", "message"),
    [
        ("Tap Home.", "객체"),
        ({"button": "Home", "value": None}, "객체"),
        ({**action("tap", target="Home"), "extra": 1}, "객체"),
        ({key: value for key, value in action("back").items() if key != "expected"}, "객체"),
        ({key: value for key, value in action("back").items() if key != "direction"}, "객체"),
        (action("tap", target="Home", expected=""), "expected"),
        (action("swipe", target="Home"), "type은"),
        (action("tap"), "tap에는 target"),
        (action("tap", target=""), "target과 where는 문자열"),
        (action("type", target="Food name"), "input이 필요"),
        (action("tap", target="Home", input="white rice"), "type에서만"),
        (action("tap", target="Home", where=3), "문자열 또는 null"),
        (action("leave", target="Home"), "leave의 target"),
        (action("leave", where="top"), "leave의 target"),
        (action("leave", input="white rice"), "leave의 target"),
        (action("leave", expected=None), "expected"),
        (action("scroll"), "scroll의 direction"),
        (action("scroll", direction="forward"), "scroll의 direction"),
        (action("scroll", direction="Down"), "scroll의 direction"),
        (action("tap", target="Home", direction="down"), "scroll에서만"),
        (action("leave", direction="down"), "scroll에서만"),
        (None, "객체"),
    ],
)
def test_screen_response_rejects_malformed_actions(next_action, message):
    with pytest.raises(ValueError, match=message):
        model.screen_response(reply(next_action))


@pytest.mark.parametrize("state", ["in_progress", "blocked", "completed"])
def test_every_state_requires_and_keeps_an_action(state):
    for given in (action("back"), action("leave")):
        response = model.screen_response(reply(given, state))
        assert (response["state"], response["next_action"]) == (state, given)
        assert set(response) == {*IN_PROGRESS}
    with pytest.raises(ValueError, match="객체"):
        model.screen_response(reply(None, state))
    with pytest.raises(ValueError, match="state는"):
        model.screen_response(reply(action("back"), "done"))


def test_screen_prompt_describes_action_fields_and_states():
    prompt = model.screen_prompt(
        "{{task}} {{scenario}} {{current_screen}}", {"task": "t", "scenario": "s"}, []
    )
    assert "next_action is required in every state" in prompt
    assert "type, target, where, direction, input and expected" in prompt
    assert "for an icon without text, describe how the icon looks" in prompt
    assert "direction is required for scroll" in prompt
    assert "the way the view moves" in prompt
    assert "leave means closing the app" in prompt and "your own judgement" in prompt
    assert "next_action is null" not in prompt and "use null if there is no action" not in prompt


def recorded(number: int, status: str, note: str | None, **response) -> dict:
    observation = f"HIDDEN-OBSERVATION-{number}" if status != "not_done" else None
    return {
        "step": number,
        "response": {**IN_PROGRESS, **response},
        "action": {
            "status": status,
            "note": note,
            "observation": observation,
            "recorded_at": "2026-12-04T20:00:00+09:00",
            "finished": status == "not_done",
            "end_reason": "teammate" if status == "not_done" else None,
        },
    }


def history_prompt(steps: list[dict]) -> str:
    return model.screen_prompt(
        "{{task}} {{scenario}} {{current_screen}}", {"task": "t", "scenario": "s"}, steps
    )


def test_step_history_maps_every_recorded_step_from_the_persona_view():
    steps = [
        recorded(1, "performed", "I tapped Add food"),
        recorded(2, "different", "I tapped Skip photo"),
        recorded(3, "blocked", "I could not find Save", state="blocked"),
        recorded(4, "performed", "I scrolled down", next_action=action("scroll", direction="down")),
        recorded(5, "not_done", None, state="completed"),
    ]
    history = model.step_history(steps)
    assert [item["step"] for item in history] == [1, 2, 3, 4, 5]
    assert [item["result"] for item in history] == [
        "as_suggested",
        "differently",
        "not_done",
        "as_suggested",
        "not_done",
    ]
    assert history[0] == {
        "step": 1,
        "your_suggestion": IN_PROGRESS["next_action"],
        "your_state": "in_progress",
        "result": "as_suggested",
    }
    assert history[1]["what_you_did"] == "I tapped Skip photo"
    assert history[2] == {
        "step": 3,
        "your_suggestion": IN_PROGRESS["next_action"],
        "your_state": "blocked",
        "result": "not_done",
        "what_you_did": "I could not find Save",
    }
    assert history[3]["your_suggestion"]["direction"] == "down"
    assert "what_you_did" not in history[3]
    assert history[4]["what_you_did"] is None and history[4]["your_state"] == "completed"


def test_screen_prompt_shows_all_steps_without_observation_or_operator_details():
    steps = [recorded(number, "performed", f"I did step {number}") for number in range(1, 6)]
    steps[1] = recorded(2, "different", "I tapped Back instead")
    prompt = history_prompt(steps)
    history = json.loads(prompt.split("[What I have done so far]\n", 1)[1].split("\n", 1)[0])
    assert [item["step"] for item in history] == [1, 2, 3, 4, 5]
    assert "I tapped Back instead" in prompt and "I did step 1" not in prompt
    assert "HIDDEN-OBSERVATION" not in prompt and "observation" not in prompt
    allowed = {"step", "your_suggestion", "your_state", "result", "what_you_did"}
    assert all(set(item) <= allowed for item in history)
    for apparatus in ("teammate", "operator", "tester", "real phone"):
        assert apparatus not in prompt.lower()
    assert steps[0]["action"]["observation"] == "HIDDEN-OBSERVATION-1"


def test_screen_prompt_explains_results_without_assuming_failure():
    prompt = history_prompt([recorded(1, "performed", "I tapped Add food")])
    assert "as_suggested means the action was carried out as you described it" in prompt
    assert "Compare it with what you expected from your last step." in prompt
    first = history_prompt([])
    assert "[What I have done so far]\n[]" in first and "last step" not in first
    for banned in ("assume", "worked", "succeeded", "failed", "for example", "such as"):
        assert banned not in prompt.replace("Do not assume features", "")


def test_failed_step_drops_a_raw_reply_with_the_api_key(monkeypatch, tmp_path):
    key = "fake-api-key"
    monkeypatch.setenv("OPENROUTER_API_KEY", key)
    run, image = screen_run(tmp_path)
    with pytest.raises(ValueError, match="화면 1단계 실패.*API 키"):
        step(tmp_path, run.name, image, Mock(return_value=f"reply {key}"))
    [entry] = [json.loads(line) for line in (run / "failed_steps.jsonl").read_text().splitlines()]
    assert entry["raw_response"] is None and "API 키" in entry["error"]
    assert key not in (run / "failed_steps.jsonl").read_text()


def test_record_action_requires_observation_unless_blocked(tmp_path):
    run, image = screen_run(tmp_path)
    step(tmp_path, run.name, image, Mock(return_value=json.dumps(IN_PROGRESS)))
    for status in ("performed", "different"):
        for missing in (None, " "):
            with pytest.raises(ValueError, match="--observation"):
                record_action(tmp_path, run.name, status, "I tapped Add food", missing, False)
    assert record_action(tmp_path, run.name, "blocked", "I could not find it", None, True)[
        "finished"
    ]


def test_record_action_limits_observation_to_one_short_line(tmp_path):
    run, image = screen_run(tmp_path)
    step(tmp_path, run.name, image, Mock(return_value=json.dumps(IN_PROGRESS)))
    for invalid in ("x" * 121, "first\nsecond", "first\rsecond", "first\u2028second", "line\n"):
        with pytest.raises(ValueError, match="120자"):
            record_action(tmp_path, run.name, "performed", "I tapped it", invalid, False)
    assert read_steps(run)[-1]["action"] is None
    saved = record_action(tmp_path, run.name, "performed", "I tapped it", "x" * 120, False)
    assert saved["observation"] == "x" * 120


def test_completed_reply_keeps_its_action_and_finish_marks_it_not_done(tmp_path, capsys):
    run, image = screen_run(tmp_path)
    with pytest.raises(ValueError, match="기록된 화면"):
        finish(tmp_path, run.name)
    entry = step(tmp_path, run.name, image, Mock(return_value=json.dumps(COMPLETED)))
    assert entry["response"] == COMPLETED
    assert main(["--runs-dir", str(tmp_path), "finish", "--run", run.name]) == 0
    assert "팀원이 실행을 종료했습니다" in capsys.readouterr().out
    action_entry = read_steps(run)[-1]["action"]
    assert (action_entry["status"], action_entry["finished"], action_entry["end_reason"]) == (
        "not_done",
        True,
        "teammate",
    )
    metadata = read_json(run / "run.json")
    assert metadata["end_reasons"] == {"main": "teammate"} and "end_reason" not in metadata
    with pytest.raises(ValueError, match="이미 끝난"):
        finish(tmp_path, run.name)
    with pytest.raises(ValueError, match="종료한 실행"):
        step(tmp_path, run.name, image, Mock(return_value=json.dumps(IN_PROGRESS)))


def test_finish_keeps_the_last_recorded_action(tmp_path):
    run, image = screen_run(tmp_path)
    step(tmp_path, run.name, image, Mock(return_value=json.dumps(IN_PROGRESS)))
    record_action(tmp_path, run.name, "performed", "I saved it", "It was saved", False)
    assert "end_reasons" not in read_json(run / "run.json")
    result = finish(tmp_path, run.name)
    assert (result["status"], result["end_reason"]) == ("performed", "teammate")
    assert result["finished_at"] and read_steps(run)[-1]["action"]["note"] == "I saved it"


def test_record_action_finish_flag_ends_the_run(tmp_path):
    run, image = screen_run(tmp_path)
    step(tmp_path, run.name, image, Mock(return_value=json.dumps(IN_PROGRESS)))
    result = record_action(tmp_path, run.name, "blocked", "I could not find it", None, True)
    assert (result["finished"], result["end_reason"]) == (True, "teammate")
    assert read_json(run / "run.json")["end_reasons"] == {"main": "teammate"}


def test_recording_a_leave_step_ends_the_run(monkeypatch, tmp_path, capsys):
    run, image = screen_run(tmp_path)
    leave = {**IN_PROGRESS, "next_action": action("leave"), "state": "blocked"}
    runs = ["--runs-dir", str(tmp_path)]
    fake_openrouter(monkeypatch, "fake-api-key", json.dumps(leave))
    assert main([*runs, "step", "--run", run.name, "--image", str(image)]) == 0
    printed = capsys.readouterr().out
    assert "그대로 실행" in printed and "앱을 닫거나" in printed
    record = [*runs, "record-action", "--run", run.name, "--status", "performed"]
    assert main([*record, "--note", "I closed the app", "--observation", "App closed"]) == 0
    assert "페르소나가 앱을 떠나 실행을 종료했습니다" in capsys.readouterr().out
    action_entry = read_steps(run)[-1]["action"]
    assert (action_entry["finished"], action_entry["end_reason"]) == (True, "leave")
    assert read_json(run / "run.json")["end_reasons"] == {"main": "leave"}
    with pytest.raises(ValueError, match="종료한 실행"):
        step(tmp_path, run.name, image, Mock(return_value=json.dumps(IN_PROGRESS)))


@pytest.mark.parametrize(
    ("status", "observation"), [("different", "Still open"), ("blocked", None)]
)
def test_leave_ends_the_run_whatever_the_status(tmp_path, status, observation):
    run, image = screen_run(tmp_path)
    leave = {**IN_PROGRESS, "next_action": action("leave")}
    step(tmp_path, run.name, image, Mock(return_value=json.dumps(leave)))
    result = record_action(tmp_path, run.name, status, "I kept the app open", observation, False)
    assert (result["status"], result["finished"], result["end_reason"]) == (status, True, "leave")


def test_step_command_always_prints_the_execution_reminder(monkeypatch, tmp_path, capsys):
    run, image = screen_run(tmp_path)
    fake_openrouter(monkeypatch, "fake-api-key", json.dumps(COMPLETED))
    assert (
        main(["--runs-dir", str(tmp_path), "step", "--run", run.name, "--image", str(image)]) == 0
    )
    printed = capsys.readouterr().out
    assert "그대로 실행" in printed and "120자" in printed and "앱을 닫거나" not in printed


def test_step_cap_stops_the_run_and_finish_records_it(tmp_path):
    run, image = screen_run(tmp_path)
    invoke = Mock(return_value=json.dumps(IN_PROGRESS))
    for _ in range(MAX_STEPS):
        step(tmp_path, run.name, image, invoke)
        record_action(tmp_path, run.name, "performed", "I tapped it", "No visible change", False)
    with pytest.raises(ValueError, match=r"상한\(step_cap\).*finish --run"):
        step(tmp_path, run.name, image, invoke)
    assert invoke.call_count == MAX_STEPS == 30
    assert finish(tmp_path, run.name)["end_reason"] == "step_cap"
    assert read_steps(run)[-1]["action"]["status"] == "performed"
    assert read_json(run / "run.json")["end_reasons"] == {"main": "step_cap"}


def test_after_completed_cap_allows_only_a_few_more_steps(tmp_path):
    run, image = screen_run(tmp_path)
    replies = [IN_PROGRESS, COMPLETED, IN_PROGRESS, COMPLETED, IN_PROGRESS]
    invoke = Mock(side_effect=[json.dumps(item) for item in replies])
    for _ in range(1 + 1 + AFTER_COMPLETED_STEPS):
        step(tmp_path, run.name, image, invoke)
        record_action(tmp_path, run.name, "performed", "I looked around", "Home screen", False)
    with pytest.raises(ValueError, match="after_completed_cap"):
        step(tmp_path, run.name, image, invoke)
    assert AFTER_COMPLETED_STEPS == 3
    assert finish(tmp_path, run.name)["end_reason"] == "after_completed_cap"
    assert read_json(run / "run.json")["end_reasons"] == {"main": "after_completed_cap"}


PHASED = {
    "id": "minwoo-meal-phased",
    "mode": "ui",
    "persona_id": "minwoo",
    "persona": "personas/minwoo.txt",
    "phases": [
        {
            "id": "before_meal",
            "situation": "BEFORE-SITUATION",
            "scenario": "BEFORE-SCENARIO",
            "start_hint": "HINT-HOME",
        },
        {
            "id": "after_meal",
            "situation": "AFTER-SITUATION",
            "scenario": "AFTER-SCENARIO",
            "start_hint": "HINT-REOPEN",
        },
    ],
}
MEMORY = {"completed": "MEMORY-COMPLETED", "not_completed": "MEMORY-NOT-COMPLETED"}
PHASE_ONE = {
    **IN_PROGRESS,
    "next_action": {**IN_PROGRESS["next_action"], "expected": "PHASE-ONE-EXPECTED"},
}


def phased_run(tmp_path):
    case = load_case(PACKAGE / "inputs", PHASED)
    run, metadata = start_run(tmp_path, case, "test-build", MODEL)
    image = tmp_path / "screen.png"
    image.write_bytes(PNG)
    return run, metadata, image


def test_phases_show_only_the_current_situation_and_history(tmp_path, capsys):
    run, metadata, image = phased_run(tmp_path)
    assert metadata["phase"] == "before_meal"
    invoke = Mock(return_value=json.dumps(PHASE_ONE))
    step(tmp_path, run.name, image, invoke)
    first = invoke.call_args.args[1]
    assert "BEFORE-SITUATION" in first and "BEFORE-SCENARIO" in first
    assert "AFTER-" not in first and "HINT-" not in first
    record_action(tmp_path, run.name, "performed", "I tapped Add food", "Form opened", False)
    step(tmp_path, run.name, image, invoke)
    assert "PHASE-ONE-EXPECTED" in invoke.call_args.args[1]
    with pytest.raises(ValueError, match="먼저 마치세요"):
        next_phase(tmp_path, run.name)
    runs = ["--runs-dir", str(tmp_path)]
    assert main([*runs, "finish", "--run", run.name]) == 0
    assert "before_meal 단계를 마쳤습니다" in capsys.readouterr().out
    assert read_json(run / "run.json")["end_reasons"] == {"before_meal": "teammate"}
    with pytest.raises(ValueError, match="next-phase"):
        step(tmp_path, run.name, image, invoke)

    assert main([*runs, "next-phase", "--run", run.name]) == 0
    printed = capsys.readouterr().out
    assert "after_meal" in printed and "AFTER-SITUATION" in printed and "HINT-REOPEN" in printed
    assert read_json(run / "run.json")["phase"] == "after_meal"
    leave = {**IN_PROGRESS, "next_action": action("leave")}
    later = Mock(return_value=json.dumps(leave))
    step(tmp_path, run.name, image, later)
    second = later.call_args.args[1]
    assert "AFTER-SITUATION" in second and "BEFORE-" not in second
    assert "PHASE-ONE-EXPECTED" not in second and "HINT-" not in second
    stored = read_steps(run)
    assert [entry["phase"] for entry in stored] == ["before_meal", "before_meal", "after_meal"]
    assert stored[2]["step"] == 3
    result = record_action(tmp_path, run.name, "performed", "I put the phone down", "Closed", False)
    assert (result["phase"], result["end_reason"], result["next_phase"]) == (
        "after_meal",
        "leave",
        None,
    )
    assert read_json(run / "run.json")["end_reasons"] == {
        "before_meal": "teammate",
        "after_meal": "leave",
    }
    with pytest.raises(ValueError, match="마지막 단계"):
        next_phase(tmp_path, run.name)
    with pytest.raises(ValueError, match="종료한 실행"):
        step(tmp_path, run.name, image, invoke)


def test_later_phase_prompt_has_no_earlier_phase_history(tmp_path):
    run, _, image = phased_run(tmp_path)
    step(tmp_path, run.name, image, Mock(return_value=json.dumps(PHASE_ONE)))
    record_action(tmp_path, run.name, "different", "PHASE-ONE-NOTE", "Nothing", False)
    finish(tmp_path, run.name)
    next_phase(tmp_path, run.name)
    invoke = Mock(return_value=json.dumps(IN_PROGRESS))
    step(tmp_path, run.name, image, invoke)
    prompt = invoke.call_args.args[1]
    assert "AFTER-SCENARIO" in prompt and "BEFORE-" not in prompt
    assert "PHASE-ONE-EXPECTED" not in prompt and "PHASE-ONE-NOTE" not in prompt
    assert "[What I have done so far]\n[]" in prompt and "last step" not in prompt


@pytest.mark.parametrize("ending", ["leave", "blocked", "pending"])
def test_next_phase_opens_whatever_the_earlier_phase_outcome(tmp_path, ending):
    run, _, image = phased_run(tmp_path)
    reply_body = {**IN_PROGRESS, "next_action": action("leave")} if ending == "leave" else PHASE_ONE
    step(tmp_path, run.name, image, Mock(return_value=json.dumps(reply_body)))
    if ending == "leave":
        record_action(tmp_path, run.name, "blocked", "I could not leave", None, False)
    elif ending == "blocked":
        record_action(tmp_path, run.name, "blocked", "I could not find it", None, True)
    else:
        assert finish(tmp_path, run.name)["status"] == "not_done"
    assert next_phase(tmp_path, run.name)["id"] == "after_meal"


def test_caps_apply_per_phase(tmp_path):
    run, _, image = phased_run(tmp_path)
    replies = [COMPLETED] * (1 + AFTER_COMPLETED_STEPS) + [IN_PROGRESS]
    invoke = Mock(side_effect=[json.dumps(item) for item in replies])
    for _ in range(1 + AFTER_COMPLETED_STEPS):
        step(tmp_path, run.name, image, invoke)
        record_action(tmp_path, run.name, "performed", "I looked around", "Home screen", False)
    with pytest.raises(ValueError, match=r"before_meal 단계가 상한\(after_completed_cap\)"):
        step(tmp_path, run.name, image, invoke)
    assert finish(tmp_path, run.name)["end_reason"] == "after_completed_cap"
    next_phase(tmp_path, run.name)
    assert step(tmp_path, run.name, image, invoke)["phase"] == "after_meal"


def test_usage_and_failed_steps_record_the_phase(tmp_path, capsys):
    run, _, image = phased_run(tmp_path)
    usage_reply = Mock(return_value=json.dumps(IN_PROGRESS))

    def metered(
        model_id, prompt, image_data, *, json_output=False, temperature=None, on_usage=None
    ):
        on_usage({**dict.fromkeys(model.USAGE_FIELDS), "outcome": "ok", "cost_usd": 0.001})
        return usage_reply(model_id, prompt, image_data)

    with pytest.raises(ValueError, match="화면 1단계 실패"):
        step(tmp_path, run.name, image, Mock(return_value="not json"))
    step(tmp_path, run.name, image, metered)
    finish(tmp_path, run.name)
    next_phase(tmp_path, run.name)
    step(tmp_path, run.name, image, metered)
    [failed] = [json.loads(line) for line in (run / "failed_steps.jsonl").read_text().splitlines()]
    assert failed["phase"] == "before_meal"
    entries = read_usage(run)
    assert [entry["phase"] for entry in entries] == ["before_meal", "before_meal", "after_meal"]
    by_phase = summarize_phases(entries)
    assert set(by_phase) == {"before_meal", "after_meal"}
    assert by_phase["after_meal"]["calls"] == 1
    assert main(["--runs-dir", str(tmp_path), "usage", "--run", run.name]) == 0
    printed = capsys.readouterr().out
    assert "[before_meal]" in printed and "[after_meal]" in printed


def test_unphased_ui_run_uses_a_single_main_phase(tmp_path):
    run, image = screen_run(tmp_path)
    assert read_json(run / "run.json")["phase"] == "main"
    assert (
        step(tmp_path, run.name, image, Mock(return_value=json.dumps(IN_PROGRESS)))["phase"]
        == "main"
    )
    with pytest.raises(ValueError, match="먼저 마치세요"):
        next_phase(tmp_path, run.name)
    record_action(tmp_path, run.name, "performed", "I tapped it", "Opened", True)
    with pytest.raises(ValueError, match="마지막 단계"):
        next_phase(tmp_path, run.name)


@pytest.mark.parametrize(
    ("change", "message"),
    [
        ({"task": "t"}, "task·scenario 없는 화면"),
        ({"mode": "recommendation"}, "task·scenario 없는 화면"),
        ({"phases": []}, "비어 있지 않은"),
        ({"phases": [{**PHASED["phases"][0], "extra": "x"}]}, "start_hint와 선택 항목 memory만"),
        ({"phases": [{**PHASED["phases"][0], "memory": MEMORY}]}, "첫 phase에는 memory"),
        ({"phases": [PHASED["phases"][0], {**PHASED["phases"][1], "memory": "x"}]}, "memory에는"),
        (
            {
                "phases": [
                    PHASED["phases"][0],
                    {**PHASED["phases"][1], "memory": {"completed": "a"}},
                ]
            },
            "memory에는",
        ),
        (
            {
                "phases": [
                    PHASED["phases"][0],
                    {**PHASED["phases"][1], "memory": {**MEMORY, "extra": "b"}},
                ]
            },
            "memory에는",
        ),
        (
            {
                "phases": [
                    PHASED["phases"][0],
                    {**PHASED["phases"][1], "memory": {**MEMORY, "not_completed": " "}},
                ]
            },
            "memory에는",
        ),
        ({"phases": [{**PHASED["phases"][0], "start_hint": ""}]}, "문자열"),
        ({"phases": [{**PHASED["phases"][0], "id": "Before Meal"}]}, "phase ID"),
        ({"phases": [PHASED["phases"][0], PHASED["phases"][0]]}, "중복"),
        ({"phases": [{**PHASED["phases"][0], "id": "main"}, PHASED["phases"][1]]}, "예약"),
    ],
)
def test_phase_definitions_are_validated(change, message):
    with pytest.raises(ValueError, match=message):
        load_case(PACKAGE / "inputs", {**PHASED, **change})


def test_unphased_case_still_requires_task_and_scenario():
    case = {key: value for key, value in PHASED.items() if key != "phases"}
    with pytest.raises(ValueError, match="task와 scenario 또는 phases"):
        load_case(PACKAGE / "inputs", case)


def run_files(run: Path) -> dict[str, bytes]:
    return {
        path.relative_to(run).as_posix(): path.read_bytes()
        for path in sorted(run.rglob("*"))
        if path.is_file() and path.name != ".lock"
    }


@pytest.mark.parametrize("missing", ["run", "steps", "both"])
def test_runs_without_phase_records_are_rejected_before_any_change(tmp_path, capsys, missing):
    run, image = screen_run(tmp_path)
    step(tmp_path, run.name, image, Mock(return_value=json.dumps(IN_PROGRESS)))
    metadata = read_json(run / "run.json")
    if missing in {"run", "both"}:
        del metadata["phase"]
        (run / "run.json").write_text(json.dumps(metadata), encoding="utf-8")
    if missing in {"steps", "both"}:
        steps = read_steps(run)
        del steps[0]["phase"]
        (run / "steps.jsonl").write_text(
            "".join(json.dumps(entry) + "\n" for entry in steps), encoding="utf-8"
        )
    before = run_files(run)
    invoke = Mock(return_value=json.dumps(IN_PROGRESS))
    attempts = [
        lambda: step(tmp_path, run.name, image, invoke),
        lambda: record_action(tmp_path, run.name, "performed", "I tapped it", "Opened", True),
        lambda: finish(tmp_path, run.name),
        lambda: next_phase(tmp_path, run.name),
    ]
    for attempt in attempts:
        with pytest.raises(ValueError, match="이전 형식의 실행.*start로 새 실행"):
            attempt()
    invoke.assert_not_called()
    assert run_files(run) == before
    assert main(["--runs-dir", str(tmp_path), "finish", "--run", run.name]) == 1
    assert "이전 형식의 실행" in capsys.readouterr().err
    assert run_files(run) == before


def test_old_usage_entries_without_phase_still_summarize(tmp_path, capsys):
    run, _ = screen_run(tmp_path)
    entry = {"command": "step", "step": 1, "outcome": "ok", "total_tokens": 10, "cost_usd": 0.1}
    (run / "usage.jsonl").write_text(json.dumps(entry) + "\n", encoding="utf-8")
    assert summarize_phases(read_usage(run)) == {}
    assert main(["--runs-dir", str(tmp_path), "usage", "--run", run.name]) == 0
    assert "호출 1회" in capsys.readouterr().out


def remembering_run(tmp_path):
    with_memory = {
        **PHASED,
        "phases": [PHASED["phases"][0], {**PHASED["phases"][1], "memory": MEMORY}],
    }
    run, _ = start_run(tmp_path, load_case(PACKAGE / "inputs", with_memory), "test-build", MODEL)
    image = tmp_path / "screen.png"
    image.write_bytes(PNG)
    return run, image


@pytest.mark.parametrize(
    ("replies", "key"),
    [
        ([IN_PROGRESS, COMPLETED, IN_PROGRESS], "completed"),
        ([IN_PROGRESS, IN_PROGRESS], "not_completed"),
        ([{**IN_PROGRESS, "state": "blocked"}], "not_completed"),
    ],
)
def test_next_phase_picks_memory_from_the_earlier_judgement(tmp_path, capsys, replies, key):
    run, image = remembering_run(tmp_path)
    for body in replies:
        step(tmp_path, run.name, image, Mock(return_value=json.dumps(body)))
        record_action(tmp_path, run.name, "performed", "I tapped it", "Changed", False)
    finish(tmp_path, run.name)
    assert "memories" not in read_json(run / "run.json")
    assert main(["--runs-dir", str(tmp_path), "next-phase", "--run", run.name]) == 0
    assert f"페르소나의 기억: {MEMORY[key]}" in capsys.readouterr().out
    assert read_json(run / "run.json")["memories"] == {"after_meal": key}
    invoke = Mock(return_value=json.dumps(IN_PROGRESS))
    step(tmp_path, run.name, image, invoke)
    prompt = invoke.call_args.args[1]
    other = "not_completed" if key == "completed" else "completed"
    assert f"[Earlier]\n{MEMORY[key]}" in prompt and MEMORY[other] not in prompt
    assert prompt.index("[Earlier]") < prompt.index("[What I have done so far]")
    invoke.reset_mock()
    record_action(tmp_path, run.name, "performed", "I tapped it", "Changed", False)
    step(tmp_path, run.name, image, invoke)
    assert MEMORY[key] in invoke.call_args.args[1]


def test_first_phase_and_memoryless_phases_have_no_memory_block(tmp_path):
    run, image = remembering_run(tmp_path)
    invoke = Mock(return_value=json.dumps(COMPLETED))
    step(tmp_path, run.name, image, invoke)
    assert "[Earlier]" not in invoke.call_args.args[1]
    finish(tmp_path, run.name)
    assert next_phase(tmp_path, run.name)["chosen_memory"] == "MEMORY-COMPLETED"
    plain, plain_image = phased_run(tmp_path / "plain")[0], tmp_path / "screen.png"
    step(tmp_path / "plain", plain.name, plain_image, Mock(return_value=json.dumps(COMPLETED)))
    finish(tmp_path / "plain", plain.name)
    assert next_phase(tmp_path / "plain", plain.name)["chosen_memory"] is None
    assert "memories" not in read_json(plain / "run.json")


ENTRY_CLAIMS = ("used the app", "noted", "noting", "entered", "typed", "saved", "recorded")


@pytest.mark.parametrize("ending", ["leave", "pending"])
@pytest.mark.parametrize(
    "case_id", [f"{name}-meal-phased" for name in ("daon", "harin", "jiho", "minwoo", "seoyun")]
)
def test_packaged_memory_claims_no_entry_when_nothing_was_done(tmp_path, case_id, ending):
    run, _ = new_run(tmp_path, case_id)
    image = tmp_path / "screen.png"
    image.write_bytes(PNG)
    if ending == "leave":
        leave = {**IN_PROGRESS, "next_action": action("leave")}
        step(tmp_path, run.name, image, Mock(return_value=json.dumps(leave)))
        record_action(tmp_path, run.name, "performed", "I closed the app", "Home screen", False)
    else:
        step(tmp_path, run.name, image, Mock(return_value=json.dumps(IN_PROGRESS)))
        assert finish(tmp_path, run.name)["status"] == "not_done"
    memory = load_cases(PACKAGE / "inputs")[case_id].data["phases"][1]["memory"]
    assert next_phase(tmp_path, run.name)["chosen_memory"] == memory["not_completed"]
    assert read_json(run / "run.json")["memories"] == {"after_meal": "not_completed"}
    for text in memory.values():
        assert "intending" in text and not any(claim in text for claim in ENTRY_CLAIMS)


def test_packaged_phased_cases_load_with_memory_on_the_later_phase():
    cases = load_cases(PACKAGE / "inputs")
    phased = [case for case in cases.values() if "phases" in case.data]
    assert sorted(case.id for case in phased) == [
        f"{name}-meal-phased" for name in ("daon", "harin", "jiho", "minwoo", "seoyun")
    ]
    assert not any(case.id.endswith("-meal-log") for case in cases.values())
    for case in phased:
        first, later = case.data["phases"]
        assert (first["id"], later["id"]) == ("before_meal", "after_meal")
        assert "memory" not in first and set(later["memory"]) == {"completed", "not_completed"}
        assert "app" not in later["scenario"].lower().split()
        for text in later["memory"].values():
            assert "saved" not in text.lower() and "first time" not in text.lower()
