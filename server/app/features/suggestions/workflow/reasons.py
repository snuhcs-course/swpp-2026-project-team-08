# AI-generated with Claude Sonnet 5.5, 2026-11-18, reviewed by Jaemin Kim
# Changed: 어려워한 이유 코드를 프롬프트에 풀어 쓰기 위한 설명 사전 추가
# AI-generated with GPT-6, 2026-11-25, reviewed by Seoyeon Heo
# Changed: 추천에 사용자 지정 사유 전달
# AI-generated with Claude Fable 5.2, 2026-12-03, reviewed by Haechan Jung
# Changed: 프롬프트용 이유 설명을 영어로 번역

"""어려워한 이유(`DifficultyReason`) 코드의 프롬프트용 설명.

LLM 에는 코드(`TEXTURE.HARDNESS.HARD`) 대신 음식의 특징을 서술하는 영어 구절을 보낸다.
보호자가 고른 값이므로 의학적 판단이 아니라 기록된 사실이다.
모든 `DifficultyReason` 에 설명이 있어야 하며 테스트가 이를 확인한다.
"""

import json

from app.models.difficulty_enums import DifficultyReason

REASON_DESCRIPTIONS: dict[DifficultyReason, str] = {
    # 냄새
    DifficultyReason.SMELL_FRUIT: "has a fruity smell",
    DifficultyReason.SMELL_HERB: "has an herbal or grassy smell",
    DifficultyReason.SMELL_MUSHROOM: "has a mushroom smell",
    DifficultyReason.SMELL_TOASTED: "has a toasted or roasted, nutty smell",
    DifficultyReason.SMELL_VANILLA: "has a sweet, vanilla-like smell",
    DifficultyReason.SMELL_DAIRY: "smells of dairy, like milk or cheese",
    DifficultyReason.SMELL_MEATY: "has a meaty smell",
    DifficultyReason.SMELL_SULFUR: "has a sulfur smell, like eggs or cabbage-family vegetables",
    DifficultyReason.SMELL_SEA: "has a fishy or sea smell",
    DifficultyReason.SMELL_FERMENTED: "has a fermented smell",
    DifficultyReason.SMELL_SPICE: "smells of spices",
    DifficultyReason.SMELL_MINT: "has a cool, minty smell",
    DifficultyReason.SMELL_SMOKE: "has a smoky or burnt smell",
    # 맛
    DifficultyReason.TASTE_SWEET: "tastes sweet",
    DifficultyReason.TASTE_SALTY: "tastes salty",
    DifficultyReason.TASTE_SOUR: "tastes sour",
    DifficultyReason.TASTE_BITTER: "tastes bitter",
    DifficultyReason.TASTE_SAVORY: "has a strong savory (umami) taste",
    # 음식 배치
    DifficultyReason.ARRANGEMENT_EVEN: "is spread evenly across the plate",
    DifficultyReason.ARRANGEMENT_UNEVEN: "is arranged unevenly on the plate",
    DifficultyReason.ARRANGEMENT_CLUSTERED: "is piled together in one spot on the plate",
    DifficultyReason.ARRANGEMENT_OTHER: "is arranged on the plate in an off-putting way",
    # 재료 조각 크기
    DifficultyReason.PIECE_SIZE_FINE: "is very finely chopped",
    DifficultyReason.PIECE_SIZE_SMALL: "is in small pieces",
    DifficultyReason.PIECE_SIZE_LARGE: "is in large pieces",
    # 제공 온도
    DifficultyReason.TEMPERATURE_HOT: "is hot",
    DifficultyReason.TEMPERATURE_WARM: "is warm",
    DifficultyReason.TEMPERATURE_COOL: "is cold or cool",
    DifficultyReason.TEMPERATURE_ROOM: "is at room temperature",
    # 색
    DifficultyReason.COLOR_RED: "is red",
    DifficultyReason.COLOR_YELLOW: "is yellow",
    DifficultyReason.COLOR_GREEN: "is green",
    DifficultyReason.COLOR_BROWN: "is brown",
    DifficultyReason.COLOR_WHITE: "is white",
    DifficultyReason.COLOR_OTHER: "has an off-putting color",
    # 잘 모르겠음
    DifficultyReason.NOT_SURE: "the caregiver is not sure why (no specific reason)",
    # 식감: 단단한 정도
    DifficultyReason.TEXTURE_HARDNESS_SOFT: "has a soft, mushy texture",
    DifficultyReason.TEXTURE_HARDNESS_FIRM: "has a moderately firm texture",
    DifficultyReason.TEXTURE_HARDNESS_HARD: "has a hard, solid texture",
    # 식감: 씹을 때 부서지는 느낌
    DifficultyReason.TEXTURE_BREAKING_CRUMBLY: "crumbles apart when chewed",
    DifficultyReason.TEXTURE_BREAKING_CRUNCHY: "is crisp or crunchy when chewed",
    DifficultyReason.TEXTURE_BREAKING_BRITTLE: "snaps and breaks easily when chewed",
    # 식감: 씹는 정도
    DifficultyReason.TEXTURE_CHEWING_TENDER: "is so tender it needs almost no chewing",
    DifficultyReason.TEXTURE_CHEWING_CHEWY: "is chewy and takes a long time to chew",
    DifficultyReason.TEXTURE_CHEWING_TOUGH: "is tough and hard to chew",
    # 식감: 달라붙는 정도
    DifficultyReason.TEXTURE_STICKINESS_NON_STICKY: (
        "does not stick together, so the pieces stay separate"
    ),
    DifficultyReason.TEXTURE_STICKINESS_STICKY: "is sticky and clings",
    DifficultyReason.TEXTURE_STICKINESS_GUMMY: (
        "is gummy and sticks to the teeth like jelly candy"
    ),
    # 식감: 탄력
    DifficultyReason.TEXTURE_SPRINGINESS_SPRINGY: "is bouncy and springs back",
    DifficultyReason.TEXTURE_SPRINGINESS_RUBBERY: "is rubbery and springs back toughly",
    # 식감: 액체의 걸쭉한 정도
    DifficultyReason.TEXTURE_THICKNESS_FLUID: "is a runny, water-like liquid",
    DifficultyReason.TEXTURE_THICKNESS_THIN: "has a thin broth or sauce",
    DifficultyReason.TEXTURE_THICKNESS_THICK: "has a thick broth or sauce",
    DifficultyReason.TEXTURE_THICKNESS_VISCOUS: "is a very thick, sticky liquid",
    # 식감: 촉촉한 정도
    DifficultyReason.TEXTURE_MOISTURE_DRY: "is dry and dense",
    DifficultyReason.TEXTURE_MOISTURE_MOIST: "is moist",
    DifficultyReason.TEXTURE_MOISTURE_JUICY: "releases juice when chewed",
    DifficultyReason.TEXTURE_MOISTURE_WET: "is watery and soggy",
    # 식감: 기름기
    DifficultyReason.TEXTURE_OILINESS_NON_FATTY: "has no oiliness",
    DifficultyReason.TEXTURE_OILINESS_OILY: "is oily",
    DifficultyReason.TEXTURE_OILINESS_GREASY: "is greasy enough to feel heavy",
    # 식감: 입자감
    DifficultyReason.TEXTURE_GRAININESS_GRAINY: "has grains you can feel when chewing",
    DifficultyReason.TEXTURE_GRAININESS_GRITTY: "has coarse, gritty particles",
    DifficultyReason.TEXTURE_GRAININESS_SANDY: "feels sandy between the teeth",
    DifficultyReason.TEXTURE_GRAININESS_MEALY: "is mealy and breaks into dry, powdery bits",
    DifficultyReason.TEXTURE_GRAININESS_POWDERY: "is powdery",
    # 식감: 촘촘하고 묵직한 정도
    DifficultyReason.TEXTURE_DENSITY_DENSE: "is dense and heavy",
    DifficultyReason.TEXTURE_DENSITY_AIRY: "is airy, light and fluffy",
    # 식감: 표면 촉감
    DifficultyReason.TEXTURE_SURFACE_SMOOTH: "has a smooth surface",
    DifficultyReason.TEXTURE_SURFACE_ROUGH: "has a rough surface",
    DifficultyReason.TEXTURE_SURFACE_BUMPY: "has a bumpy surface",
    DifficultyReason.TEXTURE_SURFACE_CRUSTY: "has a hard, crust-like outside",
    DifficultyReason.TEXTURE_SURFACE_FUZZY: "has a fuzzy or downy surface",
    # 식감: 속의 구조
    DifficultyReason.TEXTURE_STRUCTURE_FIBROUS: "has a stringy, fibrous grain",
    DifficultyReason.TEXTURE_STRUCTURE_FLESHY: "is thick and fleshy inside",
    DifficultyReason.TEXTURE_STRUCTURE_LAYERED: "is made of many layers",
    DifficultyReason.TEXTURE_STRUCTURE_SPONGY: "is full of holes like a sponge",
}


def describe_reason(code: str) -> str:
    """이유 코드를 이유 문장으로 바꾼다. 알 수 없는 코드는 그대로 돌려준다."""
    if code.startswith("CUSTOM:"):
        try:
            category, subcategory, note = json.loads(code[7:])
            return f"{category} {subcategory or ''}: {note}"
        except (ValueError, TypeError):
            return code
    try:
        return REASON_DESCRIPTIONS[DifficultyReason(code)]
    except (ValueError, KeyError):
        return code
