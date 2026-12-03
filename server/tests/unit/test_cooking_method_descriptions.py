# AI-generated with Claude Sonnet 5.5, 2026-11-18, reviewed by Jaemin Kim
# Changed: 조리 방법 설명 사전이 모든 코드를 덮고 출력 스키마에 실리는지 검증 추가
# AI-generated with GPT-6, 2026-11-19, reviewed by Haechan Jung
# Changed: 기존 기록 설명과 새 추천 조리법 열 가지 선택지 검증
# AI-generated with Claude Opus 5.5, 2026-11-25, reviewed by Jaemin Kim
# Changed: 추천 출력에서 조리법을 빼면서 출력 스키마 선택지 검증 제거
# AI-generated with Claude Fable 5.2, 2026-12-03, reviewed by Haechan Jung
# Changed: 영어로 번역한 프롬프트 문구 기준으로 기대값 수정

"""조리 방법 코드가 프롬프트에서 설명으로 풀리는지 검증한다."""

from app.features.suggestions.workflow.cooking_methods import (
    COOKING_METHOD_DESCRIPTIONS,
    describe_cooking_method,
)
from app.models.meal_enums import MealCookingMethod


def test_every_cooking_method_has_a_description() -> None:
    assert set(COOKING_METHOD_DESCRIPTIONS) == set(MealCookingMethod)


def test_describe_cooking_method_turns_a_code_into_its_description() -> None:
    assert describe_cooking_method("STEAMED") == "steamed"
    assert describe_cooking_method("PAN_FRIED") == "pan-fried"
    assert describe_cooking_method("BAKED") == "baked in an oven"
    assert describe_cooking_method("ROASTED") == "roasted over a flame or in an oven"
    assert describe_cooking_method("MASHED") == "mashed"
    assert describe_cooking_method("BLENDED") == "blended until smooth"
    assert describe_cooking_method("BAKED_ROASTED") == "baked or roasted in an oven or over a flame"
    assert describe_cooking_method("MASHED_BLENDED") == "mashed or blended"


def test_describe_cooking_method_leaves_an_unknown_code_unchanged() -> None:
    assert describe_cooking_method("SOMETHING_NEW") == "SOMETHING_NEW"
