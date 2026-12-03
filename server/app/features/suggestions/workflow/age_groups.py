# AI-generated with Claude Opus 5.5, 2026-11-25, reviewed by Jaemin Kim
# Changed: 자녀 연령대(AgeGroup) 코드를 프롬프트에 풀어 쓰기 위한 설명 사전 추가
# AI-generated with GPT-6, 2026-11-29, reviewed by Haechan Jung
# Changed: AGE_9_12 설명을 온보딩의 만 9~10세와 일치시킴
# AI-generated with Claude Fable 5.2, 2026-12-03, reviewed by Haechan Jung
# Changed: 프롬프트용 연령대 설명을 영어로 번역

"""자녀 연령대(`AgeGroup`) 코드의 프롬프트용 설명.

LLM 에는 코드(`AGE_4_5`) 대신 영어로 쓴 나이 범위를 보낸다.
모든 `AgeGroup` 에 설명이 있어야 하며 테스트가 이를 확인한다.
"""

from app.models.user_profile_enums import AgeGroup

AGE_GROUP_DESCRIPTIONS: dict[AgeGroup, str] = {
    AgeGroup.UNDER_2: "under 2 years old",
    AgeGroup.AGE_2_3: "2 to 3 years old",
    AgeGroup.AGE_4_5: "4 to 5 years old",
    AgeGroup.AGE_6_8: "6 to 8 years old",
    # 온보딩의 9~10세 선택지는 기존 프로필 코드 AGE_9_12로 저장된다.
    AgeGroup.AGE_9_12: "9 to 10 years old",
    AgeGroup.AGE_13_PLUS: "13 years or older",
}


def describe_age_group(code: str) -> str:
    """연령대 코드를 나이 범위로 바꾼다. 알 수 없는 코드는 그대로 돌려준다."""
    try:
        return AGE_GROUP_DESCRIPTIONS[AgeGroup(code)]
    except (ValueError, KeyError):
        return code
