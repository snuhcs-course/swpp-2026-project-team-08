# AI-generated with GPT-6, 2026-11-29, reviewed by Haechan Jung
# Changed: 추천 생성 시도별 점수·성공 여부·실패 원인 기록

import json
import logging
import os
from contextlib import contextmanager
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import TYPE_CHECKING
from uuid import uuid4

from pydantic import ValidationError

from app.features.suggestions.preference_scores import (
    FeatureScore,
    RecommendationAnalysisError,
    ranked_scores,
)

if TYPE_CHECKING:
    from app.features.suggestions.workflow.state import ValidationProblem

logger = logging.getLogger(__name__)
LOG_PATH = Path(__file__).resolve().parents[3] / "recommendation-log.jsonl"


def _causes(error: BaseException) -> list[dict]:
    """외부 예외 메시지·요청 본문 대신 예외 종류와 구조화된 진단 값만 남긴다."""
    causes = []
    pending = [error]
    seen = set()
    while pending:
        exc = pending.pop()
        if id(exc) in seen:
            continue
        seen.add(id(exc))
        if isinstance(exc, BaseExceptionGroup):
            pending.extend(reversed(exc.exceptions))
            continue
        detail = {"type": type(exc).__name__}
        status = getattr(exc, "status_code", None) or getattr(
            getattr(exc, "response", None), "status_code", None
        )
        if isinstance(status, int):
            detail["http_status"] = status
        if isinstance(exc, OSError) and exc.errno is not None:
            detail["errno"] = exc.errno
        if isinstance(exc, ValidationError):
            detail["validation"] = [
                {"type": item["type"], "loc": item["loc"]}
                for item in exc.errors(include_input=False, include_context=False)
            ]
        if isinstance(exc, RecommendationAnalysisError):
            detail["code"] = exc.code
        causes.append(detail)
        if exc.__cause__ is not None:
            pending.append(exc.__cause__)
        elif exc.__context__ is not None and not exc.__suppress_context__:
            pending.append(exc.__context__)
    return causes


@dataclass
class RequestRecord:
    child_id: int | str
    request_id: str = field(default_factory=lambda: str(uuid4()))
    attempt: int = 1
    stage: str = "load_context"
    scores: tuple[FeatureScore, ...] | None = None
    _written: bool = False

    def begin_attempt(self, number: int) -> None:
        self.attempt = number
        self.stage = "compose"
        self._written = False

    def rejected(self, problems: list["ValidationProblem"]) -> None:
        self.finish(
            failure={
                "stage": self.stage,
                "problems": [
                    {k: v for k, v in asdict(problem).items() if v is not None}
                    for problem in problems
                ],
            }
        )

    def finish(self, *, selected_food: str | None = None, failure: dict | None = None) -> None:
        if self._written:
            return
        self._written = True
        entry = {
            "request_id": self.request_id,
            "attempt": self.attempt,
            "child_id": self.child_id,
            "status": "failure" if failure is not None else "success",
            "failure_reason": failure,
            "evidence": None
            if self.scores is None
            else {
                row.feature: {"refusal": row.refusal, "acceptance": row.acceptance}
                for row in self.scores
            },
            "top_5": None
            if self.scores is None
            else [
                {"difficulty": row.feature, "score": row.score}
                for row in ranked_scores(self.scores)[:5]
            ],
            "selected_food": selected_food,
        }
        try:
            fd = os.open(LOG_PATH, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
            with os.fdopen(fd, "a", encoding="utf-8") as output:
                output.write(json.dumps(entry, ensure_ascii=False) + "\n")
        except OSError:
            logger.exception("추천 시도 로그를 기록하지 못했습니다")


@contextmanager
def record_request(child_id: int | str):
    record = RequestRecord(child_id)
    try:
        yield record
    except BaseException as exc:
        record.finish(failure={"stage": record.stage, "causes": _causes(exc)})
        raise
