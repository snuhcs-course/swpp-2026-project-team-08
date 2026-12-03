# AI-generated with GPT-6, 2026-12-01, reviewed by Seoyeon Heo
# Changed: 페르소나 케이스와 참조 입력 검증
# AI-generated with Claude Opus 5.5, 2026-12-04, reviewed by Haechan Jung
# Changed: 화면 케이스의 단계 목록 검증, 예약된 단계 ID main 거부, 결과별 기억 검증

import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from .phases import MAIN_PHASE

CASE_ID = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
TEMPLATE_FIELDS = ("task", "scenario", "current_screen")
PHASE_ID = re.compile(r"[a-z0-9]+(?:_[a-z0-9]+)*")
PHASE_FIELDS = ("id", "situation", "scenario", "start_hint")
MEMORY_KEYS = ("completed", "not_completed")


def reject_constant(value: str) -> None:
    raise ValueError(f"JSON에서는 {value}를 사용할 수 없습니다.")


def unique_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("JSON에 중복 필드가 있습니다.")
        result[key] = value
    return result


def object_json(raw: str | bytes, label: str) -> dict[str, Any]:
    try:
        result = json.loads(raw, parse_constant=reject_constant, object_pairs_hook=unique_keys)
    except json.JSONDecodeError as exc:
        raise ValueError(f"{label} JSON 오류 ({exc.lineno}행 {exc.colno}열): {exc.msg}") from None
    except UnicodeDecodeError:
        raise ValueError(f"{label}은 UTF-8 JSON이어야 합니다.") from None
    except ValueError as exc:
        raise ValueError(f"{label}: {exc}") from None
    if not isinstance(result, dict):
        raise ValueError(f"{label}은 JSON 객체여야 합니다.")
    return result


def nonempty(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


def read_file(path: Path, label: str, limit: int) -> bytes:
    if not path.is_file():
        raise ValueError(f"{label} 파일을 찾을 수 없습니다: {path}")
    with path.open("rb") as stream:
        raw = stream.read(limit + 1)
    if not raw or len(raw) > limit:
        raise ValueError(f"{label} 파일은 비어 있지 않아야 하며 최대 {limit}바이트입니다.")
    return raw


@dataclass(frozen=True)
class Case:
    data: dict[str, Any]
    files: dict[str, Path]

    @property
    def id(self) -> str:
        return self.data["id"]

    @property
    def mode(self) -> str:
        return self.data["mode"]


def input_path(root: Path, reference: Any) -> Path:
    if not nonempty(reference) or Path(reference).is_absolute():
        raise ValueError("입력 참조는 inputs/ 기준 상대 경로여야 합니다.")
    target = (root / reference).resolve()
    if not target.is_relative_to(root.resolve()) or not target.is_file():
        raise ValueError(f"inputs/ 안에 참조 파일이 없습니다: {reference}")
    return target


def check_phases(phases: Any) -> None:
    if not isinstance(phases, list) or not phases:
        raise ValueError("phases는 비어 있지 않은 목록이어야 합니다.")
    seen = set()
    for index, phase in enumerate(phases):
        if not isinstance(phase, dict) or set(phase) - {"memory"} != set(PHASE_FIELDS):
            raise ValueError(
                "phase에는 id, situation, scenario, start_hint와 선택 항목 memory만 씁니다."
            )
        if not all(nonempty(phase[key]) for key in PHASE_FIELDS):
            raise ValueError("phase의 id, situation, scenario, start_hint는 문자열입니다.")
        if "memory" in phase:
            check_memory(phase["memory"], index)
        if phase["id"] == MAIN_PHASE:
            # main은 phases 없는 케이스의 단일 단계 ID라서 명시한 단계에는 쓰지 않는다.
            raise ValueError(f"phase ID {MAIN_PHASE}는 phases 없는 케이스용으로 예약되어 있습니다.")
        if not PHASE_ID.fullmatch(phase["id"]) or phase["id"] in seen:
            raise ValueError(f"phase ID가 잘못되었거나 중복되었습니다: {phase['id']}")
        seen.add(phase["id"])


def check_memory(memory: Any, index: int) -> None:
    if index == 0:
        raise ValueError("첫 phase에는 memory를 쓸 수 없습니다.")
    if (
        not isinstance(memory, dict)
        or set(memory) != set(MEMORY_KEYS)
        or not all(nonempty(memory[key]) for key in MEMORY_KEYS)
    ):
        raise ValueError("phase memory에는 completed와 not_completed 문장이 필요합니다.")


def load_case(root: Path, data: Any) -> Case:
    fields = ("id", "mode", "persona_id", "persona")
    if not isinstance(data, dict) or any(not nonempty(data.get(key)) for key in fields):
        raise ValueError("케이스에 id, mode, persona_id, persona가 필요합니다.")
    case_id = data["id"]
    if not CASE_ID.fullmatch(case_id) or data["mode"] not in {"ui", "recommendation"}:
        raise ValueError(f"케이스 ID 또는 모드가 잘못되었습니다: {case_id}")
    try:
        if "phases" in data:
            if data["mode"] != "ui" or "task" in data or "scenario" in data:
                raise ValueError("phases는 task·scenario 없는 화면 케이스에만 씁니다.")
            check_phases(data["phases"])
        elif not all(nonempty(data.get(key)) for key in ("task", "scenario")):
            raise ValueError("케이스에 task와 scenario 또는 phases가 필요합니다.")
        files = {"persona": input_path(root, data["persona"])}
        persona = files["persona"].read_text(encoding="utf-8")
        if any("{{" + field + "}}" not in persona for field in TEMPLATE_FIELDS):
            raise ValueError("페르소나에 task, scenario, current_screen 자리표시자가 필요합니다.")
        if data["mode"] == "recommendation":
            files.update(
                fixture=input_path(root, data.get("fixture")),
                review_notes=input_path(root, data.get("review_notes")),
                rubric=input_path(root, "review/rubric.md"),
                interview=input_path(root, "interview.txt"),
            )
            fixture = object_json(files["fixture"].read_bytes(), "fixture")
            if (
                fixture.get("schema_version") != 1
                or fixture.get("persona_id") != data["persona_id"]
                or not isinstance(fixture.get("profile"), dict)
                or not isinstance(fixture.get("meals"), list)
                or not fixture["meals"]
            ):
                raise ValueError("fixture의 버전, 페르소나 ID, 프로필, 식사 목록을 확인하세요.")
            for key in ("review_notes", "rubric", "interview"):
                if not files[key].read_text(encoding="utf-8").strip():
                    raise ValueError(f"{key} 입력 파일이 비어 있습니다.")
    except (ValueError, OSError) as exc:
        raise ValueError(f"케이스 {case_id}: {exc}") from None
    return Case(data, files)


def load_cases(root: Path) -> dict[str, Case]:
    data = object_json((root / "cases.json").read_bytes(), "케이스 목록")
    if data.get("schema_version") != 1 or not isinstance(data.get("cases"), list):
        raise ValueError("cases.json에 schema_version 1과 cases 배열이 필요합니다.")
    cases = {}
    for entry in data["cases"]:
        case = load_case(root, entry)
        if case.id in cases:
            raise ValueError(f"중복된 케이스 ID: {case.id}")
        cases[case.id] = case
    return cases
