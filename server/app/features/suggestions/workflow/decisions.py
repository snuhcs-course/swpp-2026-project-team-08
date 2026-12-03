# AI-generated with Claude Opus 5.5, 2026-11-25, reviewed by Jaemin Kim
# Changed: 추천 상태와 거절 이유 코드를 프롬프트에 풀어 쓰기 위한 설명 사전 추가
# AI-generated with Claude Fable 5.2, 2026-12-03, reviewed by Haechan Jung
# Changed: 프롬프트용 결정·제외 이유 설명을 영어로 번역

"""보호자가 추천에 내린 결정(`FoodRecommendationStatus`, `FoodRecommendationDismissReason`)의
프롬프트용 설명.

LLM 에는 코드(`DISMISSED`, `NOT_FIT`) 대신 영어 문장을 보낸다. 거절 이유는 보호자의 판단이며
아이의 식후 반응이 아니다. 모든 값에 설명이 있어야 하며 테스트가 이를 확인한다.
"""

from app.models.food_recommendation_enums import (
    FoodRecommendationDismissReason,
    FoodRecommendationStatus,
)

STATUS_DESCRIPTIONS: dict[FoodRecommendationStatus, str] = {
    FoodRecommendationStatus.PENDING: "the caregiver has not decided yet",
    FoodRecommendationStatus.SAVED: "the caregiver saved it",
    FoodRecommendationStatus.DISMISSED: "the caregiver dismissed it",
    FoodRecommendationStatus.TRIED: "the caregiver tried it at a meal",
}

DISMISS_REASON_DESCRIPTIONS: dict[FoodRecommendationDismissReason, str] = {
    FoodRecommendationDismissReason.RESTRICTION: (
        "the caregiver felt it does not fit the child's dietary restrictions"
    ),
    FoodRecommendationDismissReason.DISLIKE: "the caregiver expects the child to dislike it",
    FoodRecommendationDismissReason.NOT_FIT: (
        "the caregiver felt it is not right for the child at this time"
    ),
    FoodRecommendationDismissReason.TOO_MUCH_PREPARATION: "it takes too much preparation",
    FoodRecommendationDismissReason.INGREDIENT_HARD_TO_GET: "the ingredients are hard to get",
    FoodRecommendationDismissReason.ALREADY_TRIED: "the caregiver has already tried this food",
}


def describe_status(code: str) -> str:
    """추천 상태 코드를 문장으로 바꾼다. 알 수 없는 코드는 그대로 돌려준다."""
    try:
        return STATUS_DESCRIPTIONS[FoodRecommendationStatus(code)]
    except (ValueError, KeyError):
        return code


def describe_dismiss_reason(code: str) -> str:
    """거절 이유 코드를 이유 문장으로 바꾼다. 알 수 없는 코드는 그대로 돌려준다."""
    try:
        return DISMISS_REASON_DESCRIPTIONS[FoodRecommendationDismissReason(code)]
    except (ValueError, KeyError):
        return code
