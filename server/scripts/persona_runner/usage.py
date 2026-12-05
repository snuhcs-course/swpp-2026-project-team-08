# AI-generated with Claude Opus 5.5, 2026-12-03, reviewed by Haechan Jung
# Changed: 모델 호출 횟수·토큰·비용 기록과 합계
# AI-generated with Claude Opus 5.5, 2026-12-04, reviewed by Haechan Jung
# Changed: 화면 단계별 사용량 기록과 합계

from collections.abc import Iterable
from pathlib import Path

from .inputs import object_json
from .model import USAGE_FIELDS, ModelCall
from .runs import append_line, now

USAGE_FILE = "usage.jsonl"


class UsageMeter:
    """모델 호출 한 번의 결과와 사용량을 실행 폴더의 usage.jsonl에 한 줄로 남긴다."""

    def __init__(
        self,
        run: Path,
        command: str,
        model: str,
        step: int | None = None,
        phase: str | None = None,
    ) -> None:
        self.path = run / USAGE_FILE
        self.model = model
        self.base = {"command": command, "step": step, "phase": phase, "model_requested": model}
        self.report: dict | None = None

    def observe(self, report: dict) -> None:
        self.report = report

    def call(self, invoke: ModelCall, prompt: str, image: str | None, **options) -> str:
        raw = invoke(self.model, prompt, image, on_usage=self.observe, **options)
        if self.report is None:
            self.report = {"outcome": "ok"}
        return raw

    def __enter__(self) -> "UsageMeter":
        return self

    def __exit__(self, _type, error, _traceback) -> None:
        if self.report is None:
            return
        outcome = self.report.get("outcome")
        if outcome == "ok" and isinstance(error, ValueError):
            outcome = "invalid_response"
        entry = {
            "recorded_at": now(),
            **self.base,
            **{field: self.report.get(field) for field in USAGE_FIELDS},
            "outcome": outcome,
        }
        append_line(self.path, entry)


def read_usage(run: Path) -> list[dict]:
    path = run / USAGE_FILE
    if not path.is_file():
        return []
    with path.open(encoding="utf-8") as stream:
        return [object_json(line, USAGE_FILE) for line in stream]


def summarize(entries: Iterable[dict]) -> dict:
    entries = list(entries)
    costs = [entry["cost_usd"] for entry in entries if entry.get("cost_usd") is not None]
    return {
        "calls": len(entries),
        "ok": sum(entry["outcome"] == "ok" for entry in entries),
        "failed": sum(entry["outcome"] != "ok" for entry in entries),
        "total_tokens": sum(entry.get("total_tokens") or 0 for entry in entries),
        "cost_usd": round(sum(costs), 8),
        "cost_missing": len(entries) - len(costs),
    }


def summarize_phases(entries: Iterable[dict]) -> dict[str, dict]:
    phases: dict[str, list[dict]] = {}
    for entry in entries:
        if entry.get("phase"):
            phases.setdefault(entry["phase"], []).append(entry)
    return {phase: summarize(items) for phase, items in phases.items()}


def usage_text(summary: dict) -> str:
    missing = summary["cost_missing"]
    return (
        f"호출 {summary['calls']}회 (성공 {summary['ok']}, 실패 {summary['failed']})\n"
        f"토큰 {summary['total_tokens']}\n"
        f"비용 ${summary['cost_usd']:.6f}"
        + (f" (비용 정보 없는 호출 {missing}회 제외)" if missing else "")
        + "\n"
    )
