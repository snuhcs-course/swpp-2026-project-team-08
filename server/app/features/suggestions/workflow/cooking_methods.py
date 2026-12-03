# AI-generated with Claude Sonnet 5.5, 2026-11-18, reviewed by Jaemin Kim
# Changed: 조리 방법(MealCookingMethod) 코드를 프롬프트에 풀어 쓰기 위한 설명 사전 추가
# AI-generated with GPT-6, 2026-11-19, reviewed by Haechan Jung
# Changed: 개별 조리법 설명과 현재 입력 선택지 열 가지 제공
# AI-generated with Claude Opus 5.5, 2026-11-25, reviewed by Jaemin Kim
# Changed: 추천 출력에서 조리법을 빼면서 출력 선택지 설명 제거
# AI-generated with Claude Fable 5.2, 2026-12-03, reviewed by Haechan Jung
# Changed: 프롬프트용 조리 방법 설명을 영어로 번역

"""조리 방법(`MealCookingMethod`) 코드의 프롬프트용 설명.

LLM 에는 식사 기록의 조리 방법을 코드(`STEAMED`) 대신 영어 설명으로 보낸다.
기존 기록용 통합값을 포함한 모든 `MealCookingMethod` 에 설명이 있다.
"""

from app.models.meal_enums import MealCookingMethod

COOKING_METHOD_DESCRIPTIONS: dict[MealCookingMethod, str] = {
    MealCookingMethod.RAW: "raw, not cooked",
    MealCookingMethod.BOILED: "boiled or simmered",
    MealCookingMethod.STEAMED: "steamed",
    MealCookingMethod.PAN_FRIED: "pan-fried",
    MealCookingMethod.STIR_FRIED: "stir-fried in oil",
    MealCookingMethod.BAKED: "baked in an oven",
    MealCookingMethod.ROASTED: "roasted over a flame or in an oven",
    MealCookingMethod.MASHED: "mashed",
    MealCookingMethod.BLENDED: "blended until smooth",
    MealCookingMethod.BAKED_ROASTED: "baked or roasted in an oven or over a flame",
    MealCookingMethod.MASHED_BLENDED: "mashed or blended",
    MealCookingMethod.OTHER: "another cooking method",
}


def describe_cooking_method(code: str) -> str:
    """조리 방법 코드를 설명으로 바꾼다. 알 수 없는 코드는 그대로 돌려준다."""
    try:
        return COOKING_METHOD_DESCRIPTIONS[MealCookingMethod(code)]
    except (ValueError, KeyError):
        return code
