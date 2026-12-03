# AI-generated with Claude Sonnet 5.5, 2026-11-18, reviewed by Jaemin Kim
# Changed: 가드레일 판정 모델에 보낼 아이의 제한 설명 사전 추가
# AI-generated with Claude Fable 5.2, 2026-12-03, reviewed by Haechan Jung
# Changed: 판정 모델에 보내는 제한 설명을 영어로 번역

"""아이의 제한(`RestrictionType`)을 가드레일 판정 모델이 읽을 문장으로 바꾼다.

판정 모델에는 코드(`ALLERGY.MILK_DAIRY`) 대신 무엇을 먹을 수 없는지가 드러나는 영어 설명을 보낸다.
`ALLERGY.NONE` 은 "알러지 없음" 응답이라 제한이 아니므로 설명이 없다.
모든 나머지 `RestrictionType` 에 설명이 있어야 하며 테스트가 이를 확인한다.
"""

from collections.abc import Iterable

from app.models.restriction_enums import RestrictionType

RESTRICTION_DESCRIPTIONS: dict[RestrictionType, str] = {
    RestrictionType.ALLERGY_PEANUTS: "peanut allergy",
    RestrictionType.ALLERGY_TREE_NUTS: (
        "tree nut allergy (walnuts, almonds and other nuts that grow on trees)"
    ),
    RestrictionType.ALLERGY_MILK_DAIRY: "milk and dairy allergy",
    RestrictionType.ALLERGY_EGGS: "egg allergy",
    RestrictionType.ALLERGY_SOY: "soy (soybean) allergy",
    RestrictionType.ALLERGY_WHEAT: "wheat allergy",
    RestrictionType.ALLERGY_FISH: "fish allergy",
    RestrictionType.ALLERGY_SHELLFISH: "shellfish allergy (crustaceans and mollusks)",
    RestrictionType.ALLERGY_SESAME: "sesame allergy",
    RestrictionType.VEGETARIAN_DAIRY: "vegetarian: does not eat dairy",
    RestrictionType.VEGETARIAN_EGGS: "vegetarian: does not eat eggs",
    RestrictionType.VEGETARIAN_SEAFOOD: "vegetarian: does not eat seafood",
    RestrictionType.VEGETARIAN_POULTRY: "vegetarian: does not eat poultry such as chicken or duck",
    RestrictionType.VEGETARIAN_RED_MEAT: (
        "vegetarian: does not eat red meat such as beef, pork or lamb"
    ),
    RestrictionType.VEGETARIAN_LEGUMES_SOY: "vegetarian: does not eat legumes or soy",
    RestrictionType.VEGETARIAN_NUTS_SEEDS: "vegetarian: does not eat nuts or seeds",
    RestrictionType.DIETARY_APPROACH_GLUTEN_FREE: (
        "gluten-free: does not eat ingredients that contain gluten, such as wheat, barley or rye"
    ),
    RestrictionType.DIETARY_APPROACH_CASEIN_FREE: (
        "casein-free: does not eat dairy products that contain milk protein (casein)"
    ),
    RestrictionType.DIETARY_APPROACH_LACTOSE_FREE: (
        "lactose-free: does not eat ingredients that contain lactose"
    ),
}


def describe_restrictions(types: Iterable[RestrictionType]) -> tuple[str, ...]:
    """제한 설명을 코드 순서로 돌려준다. 설명이 없는 값(`ALLERGY.NONE`)은 뺀다."""
    return tuple(
        RESTRICTION_DESCRIPTIONS[kind]
        for kind in sorted(types, key=lambda item: item.value)
        if kind in RESTRICTION_DESCRIPTIONS
    )
