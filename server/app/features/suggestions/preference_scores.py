# AI-generated with GPT-6, 2026-11-29, reviewed by Haechan Jung
# Changed: 끼니별 특징 근거 집계와 회피 점수 계산

"""같은 끼니의 근거를 합친 뒤, 특징마다 독립적으로 거부·수용 근거량을 계산한다."""

from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass
from typing import Literal

from app.models.difficulty_enums import DifficultyReason

Direction = Literal["refusal", "acceptance"]
FEATURES = tuple(reason for reason in DifficultyReason if reason != DifficultyReason.NOT_SURE)


class RecommendationAnalysisError(ValueError):
    """모델 결과를 사용할 수 없는 구체적인 이유를 나타내는 서버 정의 코드."""

    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


@dataclass(frozen=True)
class Evidence:
    source: str  # 식사 또는 온보딩 등록 ID. 한 끼의 음식과 재료는 같은 source를 쓴다.
    feature: DifficultyReason
    direction: Direction
    weight: float  # 명시 4, 관찰 2, 음식 특징 추정 1 또는 0.5


@dataclass(frozen=True)
class FeatureScore:
    feature: DifficultyReason
    refusal: float
    acceptance: float
    score: int | None


def _refusal_amount(weights: list[float]) -> float:
    return sum(w for w in weights if w > 1) + min(3, sum(w for w in weights if w <= 1))


def score_evidence(evidence: Iterable[Evidence]) -> tuple[FeatureScore, ...]:
    strongest: dict[tuple[str, DifficultyReason], dict[Direction, float]] = defaultdict(dict)
    for item in evidence:
        if item.direction == "acceptance" and item.weight <= 1:
            continue
        directions = strongest[item.source, item.feature]
        directions[item.direction] = max(directions.get(item.direction, 0), item.weight)

    weights: dict[tuple[DifficultyReason, Direction], list[float]] = defaultdict(list)
    for (_, feature), directions in strongest.items():
        if len(directions) == 1:  # 양쪽 반응이 있는 끼니는 mixed이므로 합계에서 제외한다.
            ((direction, weight),) = directions.items()
            weights[feature, direction].append(weight)

    scores = []
    for feature in FEATURES:
        refusals = weights[feature, "refusal"]
        refusal = _refusal_amount(refusals)
        acceptance = sum(weights[feature, "acceptance"])
        score = None
        if refusal or acceptance:
            score = int(100 * refusal / (refusal + acceptance + 8) + 0.5)
            if 4 not in refusals:
                score = min(score, 40)
        scores.append(FeatureScore(feature, refusal, acceptance, score))
    return tuple(scores)


def ranked_scores(scores: tuple[FeatureScore, ...]) -> list[FeatureScore]:
    return sorted(
        (row for row in scores if row.score is not None),
        key=lambda row: (-(row.score or 0), row.feature.value),
    )
