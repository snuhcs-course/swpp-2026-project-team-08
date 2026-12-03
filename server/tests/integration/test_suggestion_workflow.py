# AI-generated with GPT-6, 2026-11-26, reviewed by Seoyeon Heo
# Changed: Safe Food 제거에 따른 검증 갱신
# AI-generated with Claude Sonnet 5.5, 2026-10-19, reviewed by Jaemin Kim
# Changed: add suggestion LLM workflow
# AI-generated with GPT-6, 2026-10-23, reviewed by Haechan Jung
# AI-generated with Claude Sonnet 5.5, 2026-11-02, reviewed by Jaemin Kim
# Changed: 도구 없이 프롬프트의 재료 목록으로 검증하는 워크플로 기준으로 재작성
# AI-generated with Claude Sonnet 5.5, 2026-11-04, reviewed by Jaemin Kim
# Changed: 재료별 리뷰 결과와 아이가 잘 먹는 음식이 프롬프트에 담기는지 검증 추가
# AI-generated with Claude Sonnet 5.5, 2026-11-18, reviewed by Jaemin Kim
# Changed: 코드 대신 설명으로 푼 프롬프트와 재료 목록 구분자 검증
# AI-generated with Claude Opus 5.5, 2026-11-28, reviewed by Jaemin Kim
# Changed: 연령대·편식 가설·거부 음식·추천 이력으로 음식을 추천하는 워크플로 기준으로 재작성
# AI-generated with Claude Fable 5.2, 2026-12-03, reviewed by Haechan Jung
# Changed: 영어로 번역한 프롬프트 문구 기준으로 기대값 수정
"""추천 생성 워크플로 테스트. 가짜 모델로 그래프 전체를 실행하고 LLM은 호출하지 않는다."""

import pytest
from langchain_core.messages import HumanMessage, SystemMessage

from app.features.suggestions.generator import GenerationRejectedError, generate_suggestions
from app.features.suggestions.ingredients import build_catalog
from app.features.suggestions.workflow.nodes import MAX_ATTEMPTS
from app.features.suggestions.workflow.schemas import SuggestionsDraft
from app.features.suggestions.workflow.state import (
    DifficultFood,
    FamiliarEatenFood,
    FamiliarFoods,
    IngredientResult,
    PastRecommendation,
    RefusedFood,
)
from tests.helpers.fake_chat_model import ScriptedChatModel
from tests.helpers.suggestions import suggestion_draft

CATALOG = build_catalog(["당근", "쌀", "Tofu"])
CATALOG_HEADING = "a comma inside a name is part of the name):\n"
DIFFICULT_FOODS = (
    DifficultFood(
        name="Broccoli",
        outcome="UNTOUCHED",
        ingredients=("브로콜리",),
        cooking_method="STEAMED",
        difficulty_reasons=("TEXTURE.HARDNESS.SOFT", "COLOR.GREEN"),
    ),
)
FAMILIAR = FamiliarFoods(
    eaten_foods=(
        FamiliarEatenFood("계란찜", cooking_method="STEAMED", ingredients=("달걀", "물")),
        FamiliarEatenFood("바나나"),
    ),
    refused_foods=(RefusedFood("Apple", cooking_method="RAW", reasons=("TEXTURE.HARDNESS.HARD",)),),
)
HISTORY = (
    PastRecommendation("Carrot rice", "DISMISSED", ("TOO_MUCH_PREPARATION", "DISLIKE")),
    PastRecommendation("Tofu bowl", "SAVED"),
)


def drafts(*items: tuple[str, list[str]]) -> SuggestionsDraft:
    """(음식 이름, 재료) 쌍마다 초안 하나를 담은 묶음."""
    return SuggestionsDraft(
        suggestions=[suggestion_draft(name, ingredients=ingredients) for name, ingredients in items]
    )


VALID = drafts(("Rice porridge", ["쌀"]), ("Carrot mash", ["당근"]))


async def generate(llm: ScriptedChatModel, **inputs):
    values = {"count": 2, "age_group": "AGE_4_5", "catalog": CATALOG, **inputs}
    return await generate_suggestions(**values, llm=llm)


def user_prompt(llm: ScriptedChatModel) -> str:
    return next(m.content for m in llm.compose_inputs[0] if isinstance(m, HumanMessage))


async def test_valid_result_is_returned():
    llm = ScriptedChatModel(drafts=[VALID])

    results = await generate(llm)

    assert [r.what_to_try for r in results] == ["Rice porridge", "Carrot mash"]
    assert results[0].ingredients == ("쌀",)
    assert results[0].preparation_method
    assert len(llm.compose_inputs) == 1


async def test_prompt_carries_age_difficulties_familiar_foods_and_history():
    llm = ScriptedChatModel(drafts=[VALID])

    await generate(llm, difficult_foods=DIFFICULT_FOODS, familiar=FAMILIAR, history=HISTORY)

    prompt = user_prompt(llm)
    assert prompt.startswith("Number of foods to recommend for the child: 2.")
    assert "- Age group: 4 to 5 years old" in prompt
    # 잘 먹지 못한 음식과 보호자가 추정한 이유는 코드 대신 설명으로 실린다.
    assert (
        "Foods the child did not eat well (difficulty reasons are the caregiver's hypotheses):"
    ) in prompt
    assert (
        "- name: Broccoli, ingredients: 브로콜리, cooking_method: steamed, "
        "outcome: did not touch it, "
        "difficulty_reasons: has a soft, mushy texture / is green"
    ) in prompt
    # 아이가 잘 먹은 음식은 기록된 형태와 함께, 형태가 없으면 이름만 실린다.
    assert "- 계란찜, cooking_method: steamed, ingredients: 달걀, 물" in prompt
    assert "\n- 바나나\n" in prompt
    # 거부 음식은 조리법·이유를 설명으로 풀고, 이유가 가설임을 제목에 밝힌다.
    assert (
        "Foods the child refused (recorded by the caregiver; reasons are the caregiver's "
        "hypotheses):\n"
        "- Apple, cooking_method: raw, not cooked, "
        "difficulty_reasons: has a hard, solid texture"
    ) in prompt
    # 추천 이력은 결정과 거절 이유를 문장으로 싣는다.
    assert (
        "- Carrot rice, decision: the caregiver dismissed it, dismiss_reasons: "
        "it takes too much preparation / the caregiver expects the child to dislike it"
    ) in prompt
    assert "- Tofu bowl, decision: the caregiver saved it" in prompt
    for code in ("AGE_4_5", "UNTOUCHED", "TEXTURE.HARDNESS", "DISMISSED", "DISLIKE"):
        assert code not in prompt
    # 쓸 수 있는 재료 목록은 항상 마지막 구역이다.
    assert prompt.split(CATALOG_HEADING)[1] == "Tofu; 당근; 쌀"


async def test_prompt_separates_reasons_for_the_food_and_for_its_ingredients():
    foods = (
        DifficultFood(
            name="Stir fry",
            outcome="UNTOUCHED",
            difficulty_reasons=("TEXTURE.HARDNESS.HARD",),
            ingredient_results=(
                IngredientResult("당근", "UNTOUCHED", ("SMELL.SULFUR", "COLOR.GREEN")),
                IngredientResult("감자", "EATEN"),
            ),
        ),
    )
    llm = ScriptedChatModel(drafts=[VALID])

    await generate(llm, difficult_foods=foods)

    assert (
        "difficulty_reasons: has a hard, solid texture, ingredient_results: "
        "당근 (outcome: did not touch it, difficulty_reasons: "
        "has a sulfur smell, like eggs or cabbage-family vegetables / is green); "
        "감자 (outcome: ate it well)"
    ) in user_prompt(llm)


async def test_prompt_has_only_the_child_and_catalog_without_records():
    llm = ScriptedChatModel(drafts=[VALID])

    await generate(llm)

    prompt = user_prompt(llm)
    assert "- Age group: 4 to 5 years old" in prompt
    for heading in (
        "Foods the child did not eat well",
        "Foods the child ate well",
        "Foods recommended so far",
    ):
        assert heading not in prompt


async def test_system_prompt_treats_reasons_as_hypotheses():
    llm = ScriptedChatModel(drafts=[VALID])

    await generate(llm)

    system = next(m.content for m in llm.compose_inputs[0] if isinstance(m, SystemMessage))
    assert "foods the child is likely to eat without being picky" in system
    # 어려워한 이유는 가설이고, 반복되는 이유를 더 강한 근거로 본다.
    assert "hypotheses; do not treat them as established fact" in system
    assert "repeat across several foods" in system
    assert "do not make up" in system
    # 연령대, 추천 이력, 거절 이유의 쓰임.
    assert "foods, textures and sizes that suit the age group" in system
    assert "do not recommend the same food again" in system
    assert "do not read it as a reaction the child actually showed after a meal" in system
    # 기록이 없어도 연령대와 재료만으로 추천한다.
    assert "using only the age group and the available ingredients" in system
    # 재료는 쓸 수 있는 재료 목록에서만 고른다.
    assert "recommend only foods that can be made with ingredients in the" in system
    assert "Familiar foods are only the basis for a recommendation" in system
    assert "UNTOUCHED" not in system and "UNCLEAR" not in system


async def test_invalid_result_is_retried_with_feedback():
    llm = ScriptedChatModel(
        drafts=[drafts(("Peanut toast", ["땅콩버터"]), ("Carrot mash", ["당근"])), VALID]
    )

    results = await generate(llm)

    assert results[0].ingredients == ("쌀",)
    assert len(llm.compose_inputs) == 2
    retry_message = llm.compose_inputs[1][-1]
    assert isinstance(retry_message, HumanMessage)
    assert "Recommendation 1: the ingredient '땅콩버터'" in retry_message.content
    assert "is not in the available ingredients list" in retry_message.content


async def test_repeating_a_past_recommendation_is_retried():
    llm = ScriptedChatModel(drafts=[drafts(("carrot RICE", ["당근"]), ("Tofu", ["Tofu"])), VALID])

    await generate(llm, history=HISTORY)

    retry_message = llm.compose_inputs[1][-1].content
    assert "Recommendation 1: the food is one of the foods recommended so far" in retry_message


async def test_wrong_number_of_suggestions_is_retried():
    llm = ScriptedChatModel(drafts=[drafts(("Rice porridge", ["쌀"])), VALID])

    results = await generate(llm)

    assert len(results) == 2
    assert "Number of recommendations written: 1." in llm.compose_inputs[1][-1].content


async def test_rejected_after_attempts_are_exhausted():
    invalid = drafts(("Peanut toast", ["땅콩버터"]), ("Carrot mash", ["당근"]))
    llm = ScriptedChatModel(drafts=[invalid] * MAX_ATTEMPTS)

    with pytest.raises(GenerationRejectedError) as raised:
        await generate(llm)

    assert len(llm.compose_inputs) == MAX_ATTEMPTS
    assert [(p.kind, p.position, p.ingredient) for p in raised.value.problems] == [
        ("unavailable_ingredient", 0, "땅콩버터")
    ]
