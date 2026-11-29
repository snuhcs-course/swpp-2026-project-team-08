# AI-generated with GPT-6, 2026-11-29, reviewed by Haechan Jung
# Changed: 정책 예시와 근거량 상한·혼합 방향·미확인 특징 점수 검증

from app.features.suggestions.preference_scores import Evidence, ranked_scores, score_evidence
from app.models.difficulty_enums import DifficultyReason as Reason


def sour(source, weight, direction="refusal"):
    return Evidence(source, Reason.TASTE_SOUR, direction, weight)


def test_policy_examples_count_distinct_meals_and_balance_acceptance():
    evidence = [sour("meal:1", 1)] * 3
    for additions, expected in [
        ([], (1, 0, 11)),
        ([sour("meal:2", 1), sour("meal:3", 1)], (3, 0, 27)),
        ([sour("meal:4", 4)], (7, 0, 47)),
        ([sour("meal:5", 4, "acceptance")], (7, 4, 37)),
    ]:
        evidence.extend(additions)
        (row,) = ranked_scores(score_evidence(evidence))
        assert (row.refusal, row.acceptance, row.score) == expected


def test_weak_refusals_are_capped_and_inferred_acceptance_is_ignored():
    evidence = [sour(str(i), 0.5) for i in range(10)]
    evidence.extend(sour(str(i), 1, "acceptance") for i in range(10, 16))
    evidence.extend(sour(str(i), 2) for i in range(16, 26))
    evidence.extend([sour("26", 2, "acceptance"), sour("26", 4, "acceptance")])
    (row,) = ranked_scores(score_evidence(evidence))
    assert (row.refusal, row.acceptance, row.score) == (23, 4, 40)


def test_mixed_is_per_feature_and_unknown_is_distinct_from_zero():
    scores = score_evidence(
        [
            sour("meal:1", 4),
            sour("meal:1", 2, "acceptance"),
            Evidence("meal:1", Reason.COLOR_RED, "acceptance", 2),
        ]
    )
    rows = {row.feature: row for row in scores}
    assert rows[Reason.TASTE_SOUR].score is None
    assert rows[Reason.TASTE_SOUR].refusal == rows[Reason.TASTE_SOUR].acceptance == 0
    assert rows[Reason.COLOR_RED].score == 0
    assert rows[Reason.COLOR_GREEN].score is None
    assert ranked_scores(scores) == [rows[Reason.COLOR_RED]]
