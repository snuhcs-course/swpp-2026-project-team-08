# AI-generated with GPT-6, 2026-11-26, reviewed by Seoyeon Heo
# Changed: Safe Food 제거에 따른 검증 갱신
# AI-generated with GPT-6, 2026-11-25, reviewed by Seoyeon Heo
# Changed: 거부 음식 추천 문맥 검증
# AI-generated with Claude Sonnet 5.5, 2026-11-04, reviewed by Jaemin Kim
# Changed: 추천 생성 입력에 safe food, 과거 EATEN 음식, 재료별 리뷰가 실리는지 검증 추가
# AI-generated with GPT-6, 2026-11-04, reviewed by Haechan Jung
# Changed: main 테스트 유지 및 api_client·공통 fixture 정리
# AI-generated with Claude Sonnet 5.5, 2026-11-18, reviewed by Jaemin Kim
# Changed: 이유·결과·조리법이 설명으로 풀려 프롬프트에 실리는지 검증

# AI-generated with GPT-6, 2026-11-09, reviewed by Haechan Jung
# Changed: 영어 추천 카탈로그 fixture 적용
# AI-generated with Claude Opus 5.5, 2026-11-28, reviewed by Jaemin Kim
# Changed: 홈 화면 추천의 연령대·편식 가설·잘 먹은 음식·거부 음식·추천 이력 입력 검증으로 재작성
# AI-generated with GPT-6, 2026-11-29, reviewed by Haechan Jung
# Changed: 연령대·결과 필터와 특징 점수·로컬 전용 시도 기록의 API 연동 검증
# AI-generated with Claude Fable 5.2, 2026-12-03, reviewed by Haechan Jung
# Changed: 영어로 번역한 프롬프트 문구 기준으로 기대값 수정

"""추천 생성이 LLM에 넘기는 맥락 검증. 실제 API·서비스·SQLite를 거치고 LLM만 가짜로 바꾼다."""

import json

import pytest
from httpx import AsyncClient
from langchain_core.messages import HumanMessage
from sqlalchemy import select

from app.core.config import get_settings
from app.features.suggestions import difficulties, familiar
from app.features.suggestions.service import FoodRecommendationService
from app.models import UserProfile
from tests.fixtures.onboarding import request_body
from tests.helpers.auth import auth_headers
from tests.helpers.suggestions import (
    batch,
    install_model,
    request_suggestion,
    save_profile,
    seed_ingredient,
)

DIFFICULT_HEADING = (
    "Foods the child did not eat well (difficulty reasons are the caregiver's hypotheses):\n"
)
EATEN_HEADING = (
    "Foods the child ate well at past meals (recorded as 'ate it well' in after-meal reviews):\n"
)
HISTORY_HEADING = "Foods recommended so far (do not recommend the same food again):\n"


def food(name: str, *ingredients: str, cooking_method: str = "STEAMED") -> dict:
    return {
        "name": name,
        "ingredients": [{"name": item} for item in ingredients],
        "cooking_method": cooking_method,
        "serving_note": None,
        "acceptance": 1,
    }


async def save_meal(api_client: AsyncClient, headers: dict, meal_date: str, *foods: dict) -> dict:
    response = await api_client.put(
        "/api/v1/meals",
        headers=headers,
        json={
            "meal_date": meal_date,
            "meal_type": "LUNCH",
            "setting": "HOME",
            "foods": list(foods),
        },
    )
    assert response.status_code == 200, response.text
    return response.json()


async def review_meal(api_client: AsyncClient, headers: dict, meal: dict, *results: dict) -> dict:
    """식사의 음식마다 순서대로 리뷰 결과를 넣는다. 결과에는 outcome 만 있어도 된다."""
    food_results = [
        {"difficulty_reasons": [], **result, "food_id": item["id"]}
        for item, result in zip(meal["foods"], results, strict=True)
    ]
    response = await api_client.put(
        f"/api/v1/meals/{meal['id']}/review",
        headers=headers,
        json={"after_photo_uri": None, "food_results": food_results},
    )
    assert response.status_code == 200, response.text
    return response.json()


async def reviewed_meal(
    api_client: AsyncClient, headers: dict, meal_date: str, outcome: str, *foods: dict
) -> None:
    """모든 음식의 결과가 `outcome` 인 식사를 저장한다."""
    meal = await save_meal(api_client, headers, meal_date, *foods)
    await review_meal(api_client, headers, meal, *({"outcome": outcome} for _ in foods))


async def owner(api_client: AsyncClient) -> dict:
    headers = await auth_headers(api_client, "owner@example.com")
    await save_profile(api_client, headers)
    await seed_ingredient("Rice")
    return headers


def user_prompt(model, call: int = 0) -> str:
    return next(m.content for m in model.compose_inputs[call] if isinstance(m, HumanMessage))


def section(prompt: str, heading: str) -> str:
    return prompt.split(heading)[1].split("\n\n")[0]


@pytest.mark.asyncio
async def test_prompt_carries_age_reasons_and_what_the_child_eats_well(
    api_client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    model = install_model(monkeypatch, [batch()])
    headers = await owner(api_client)
    await reviewed_meal(api_client, headers, "2026-10-18", "EATEN", food("계란찜", "달걀"))
    meal = await save_meal(
        api_client,
        headers,
        "2026-10-20",
        food("당근 감자볶음", "당근", "감자", cooking_method="STIR_FRIED"),
        food("밥", "쌀"),
        food("시금치나물", "시금치"),
    )
    carrot = meal["foods"][0]["ingredients"][0]
    await review_meal(
        api_client,
        headers,
        meal,
        {
            "outcome": "UNTOUCHED",
            "difficulty_reasons": ["TEXTURE.HARDNESS.HARD"],
            "ingredient_outcomes": [
                {
                    "ingredient_id": carrot["id"],
                    "outcome": "UNTOUCHED",
                    "difficulty_reasons": ["SMELL.SULFUR"],
                }
            ],
        },
        {"outcome": "EATEN"},
        {"outcome": "TASTED", "difficulty_reasons": ["COLOR.GREEN"]},
    )

    await request_suggestion(api_client, headers)

    prompt = user_prompt(model)
    assert "- Age group: 4 to 5 years old" in prompt
    # 편식 성향 가설: 잘 먹지 못한 음식과 보호자가 추정한 이유. 음식 전체와 따로 리뷰한 재료.
    difficult = section(prompt, DIFFICULT_HEADING)
    assert (
        "- name: 시금치나물, ingredients: 시금치, cooking_method: steamed, "
        "outcome: only tasted it and did not eat more, difficulty_reasons: is green"
    ) in difficult
    assert "difficulty_reasons: has a hard, solid texture" in difficult
    assert (
        "당근 (outcome: did not touch it, difficulty_reasons: "
        "has a sulfur smell, like eggs or cabbage-family vegetables)" in difficult
    )
    # 리뷰하지 않은 재료는 결과로 싣지 않고, 잘 먹은 음식은 가설에 넣지 않는다.
    assert "감자 (outcome" not in difficult
    assert "name: 밥" not in difficult and "계란찜" not in difficult
    # 과거와 최근 식사에서 잘 먹은 음식도 실린다.
    eaten = section(prompt, EATEN_HEADING)
    assert "- 밥, cooking_method: steamed, ingredients: 쌀" in eaten
    assert "- 계란찜, cooking_method: steamed, ingredients: 달걀" in eaten
    for code in ("AGE_4_5", "TEXTURE.HARDNESS", "SMELL.SULFUR", "UNTOUCHED", "STEAMED"):
        assert code not in prompt


@pytest.mark.asyncio
async def test_unreviewed_foods_are_not_treated_as_difficult(
    api_client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    model = install_model(monkeypatch, [batch()])
    headers = await owner(api_client)
    await save_meal(api_client, headers, "2026-10-20", food("당근볶음", "당근"))

    await request_suggestion(api_client, headers)

    assert DIFFICULT_HEADING not in user_prompt(model)


@pytest.mark.asyncio
async def test_same_named_foods_are_listed_once_with_the_latest_record(
    api_client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    model = install_model(monkeypatch, [batch()])
    headers = await owner(api_client)
    old = food("계란찜", "달걀", cooking_method="BOILED")
    await reviewed_meal(api_client, headers, "2026-10-16", "EATEN", old)
    await reviewed_meal(api_client, headers, "2026-10-18", "EATEN", food("계란찜", "달걀"))
    await reviewed_meal(api_client, headers, "2026-10-16", "UNTOUCHED", food("브로콜리", "쌀"))
    await reviewed_meal(api_client, headers, "2026-10-18", "TASTED", food(" 브로콜리 ", "쌀"))

    await request_suggestion(api_client, headers)

    prompt = user_prompt(model)
    eaten = section(prompt, EATEN_HEADING)
    assert eaten.count("계란찜") == 1
    assert "cooking_method: steamed" in eaten and "boiled or simmered" not in eaten
    difficult = section(prompt, DIFFICULT_HEADING)
    assert difficult.count("브로콜리") == 1
    assert "only tasted it and did not eat more" in difficult


@pytest.mark.asyncio
async def test_최근_기록_한도_전에_불명확한_음식을_제외한다(
    api_client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(familiar, "EATEN_FOOD_LIMIT", 2)
    monkeypatch.setattr(difficulties, "DIFFICULT_FOOD_LIMIT", 2)
    monkeypatch.setattr(difficulties, "DIFFICULT_SCAN_LIMIT", 2)
    model = install_model(monkeypatch, [batch()])
    headers = await owner(api_client)
    for outcome, prefix in (("EATEN", "잘 먹은"), ("UNTOUCHED", "못 먹은")):
        await reviewed_meal(api_client, headers, "2026-10-14", outcome, food(f"{prefix} 옛 음식"))
        await reviewed_meal(api_client, headers, "2026-10-16", outcome, food(f"{prefix} 중간 음식"))
        recent_outcome = "TASTED" if outcome == "UNTOUCHED" else outcome
        await reviewed_meal(
            api_client, headers, "2026-10-18", recent_outcome, food(f"{prefix} 최근 음식")
        )
    await reviewed_meal(api_client, headers, "2026-10-20", "UNCLEAR", food("불명확한 음식"))

    await request_suggestion(api_client, headers)

    prompt = user_prompt(model)
    for heading, prefix in ((EATEN_HEADING, "잘 먹은"), (DIFFICULT_HEADING, "못 먹은")):
        listed = section(prompt, heading)
        assert f"{prefix} 옛 음식" not in listed
        assert listed.index(f"{prefix} 최근 음식") < listed.index(f"{prefix} 중간 음식")
    difficult = section(prompt, DIFFICULT_HEADING)
    assert "불명확한 음식" not in difficult
    assert difficult.count("- name:") == 2


@pytest.mark.asyncio
async def test_history_carries_every_past_recommendation_and_dismiss_reasons(
    api_client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    names = ("Rice porridge", "Rice ball", "Rice cake", "Rice salad")
    model = install_model(monkeypatch, [batch(name) for name in names])
    headers = await owner(api_client)
    dismissed, saved, _pending = [await request_suggestion(api_client, headers) for _ in range(3)]
    response = await api_client.put(
        f"/api/v1/suggestions/{dismissed['id']}/decision",
        headers=headers,
        json={"status": "DISMISSED", "dismiss_reasons": ["TOO_MUCH_PREPARATION", "DISLIKE"]},
    )
    assert response.status_code == 200, response.text
    response = await api_client.put(
        f"/api/v1/suggestions/{saved['id']}/decision",
        headers=headers,
        json={"status": "SAVED"},
    )
    assert response.status_code == 200, response.text

    await request_suggestion(api_client, headers)

    assert HISTORY_HEADING not in user_prompt(model, 0)
    history = section(user_prompt(model, 3), HISTORY_HEADING)
    assert (
        "- Rice porridge, decision: the caregiver dismissed it, dismiss_reasons: "
        "it takes too much preparation / the caregiver expects the child to dislike it"
    ) in history
    assert "- Rice ball, decision: the caregiver saved it" in history
    assert "- Rice cake, decision: the caregiver has not decided yet" in history


@pytest.mark.asyncio
async def test_other_users_records_never_reach_the_prompt(
    api_client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    model = install_model(monkeypatch, [batch("Stranger dish"), batch()])
    headers = await owner(api_client)
    stranger = await auth_headers(api_client, "stranger@example.com")
    other = request_body()
    assert (
        await api_client.put("/api/v1/onboarding", headers=stranger, json=other)
    ).status_code == 200
    await reviewed_meal(api_client, stranger, "2026-10-18", "EATEN", food("남이 잘 먹은 음식"))
    await reviewed_meal(api_client, stranger, "2026-10-18", "UNTOUCHED", food("남이 못 먹은 음식"))
    await request_suggestion(api_client, stranger)

    await request_suggestion(api_client, headers)

    prompt = user_prompt(model, 1)
    for text in ("남이 잘 먹은 음식", "남이 못 먹은 음식", "Stranger dish"):
        assert text not in prompt
    for heading in (EATEN_HEADING, DIFFICULT_HEADING, HISTORY_HEADING):
        assert heading not in prompt


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("age_group", "expected_age"),
    [("AGE_4_5", "4 to 5 years old"), ("AGE_9_12", "9 to 10 years old")],
)
async def test_age_and_restrictions_alone_are_enough_to_recommend(
    api_client: AsyncClient, monkeypatch: pytest.MonkeyPatch, age_group: str, expected_age: str
) -> None:
    model = install_model(monkeypatch, [batch()])
    headers = await auth_headers(api_client, "owner@example.com")
    payload = request_body()
    payload["profile"]["age_group"] = age_group
    response = await api_client.put("/api/v1/onboarding", headers=headers, json=payload)
    assert response.status_code == 200, response.text
    await seed_ingredient("Rice")

    created = await request_suggestion(api_client, headers)

    assert created["what_to_try"] == "Rice porridge"
    prompt = user_prompt(model)
    assert f"- Age group: {expected_age}" in prompt.splitlines()
    for heading in (
        "did not eat well",
        "at past meals",
        "Foods the child refused",
        "recommended so far",
    ):
        assert heading not in prompt


@pytest.mark.asyncio
async def test_refused_foods_are_included_in_suggestion_context(
    api_client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    model = install_model(monkeypatch, [batch()])
    headers = await auth_headers(api_client, "refused-context@example.com")
    payload = request_body()
    payload["profile"]["refused_foods"] = [
        {
            "id": "one",
            "name": "Apple",
            "cooking_method": "STEAMED",
            "reasons": ["TEXTURE.HARDNESS.HARD"],
        }
    ]
    response = await api_client.put("/api/v1/onboarding", headers=headers, json=payload)
    assert response.status_code == 200, response.text
    await seed_ingredient("Rice")

    await request_suggestion(api_client, headers)

    prompt = user_prompt(model)
    assert (
        "Foods the child refused (recorded by the caregiver; reasons are the caregiver's "
        "hypotheses):\n"
        "- Apple, cooking_method: steamed, difficulty_reasons: has a hard, solid texture"
    ) in prompt
    assert "TEXTURE.HARDNESS.HARD" not in prompt


async def test_scored_attempts_are_logged_individually_across_requests(
    api_client, monkeypatch, recommendation_log
):
    headers = await auth_headers(api_client, "scored@example.com")
    profile = request_body()
    profile["profile"]["refused_foods"] = [
        {"id": "one", "name": "Lemon candy", "cooking_method": None, "reasons": ["SMELL.FRUIT"]},
        {"id": "two", "name": "Lemon candy", "cooking_method": None, "reasons": ["SMELL.FRUIT"]},
    ]
    response = await api_client.put("/api/v1/onboarding", headers=headers, json=profile)
    assert response.status_code == 200, response.text
    await seed_ingredient("Rice")
    lemon = food("Lemon", cooking_method="RAW")
    meal = await save_meal(api_client, headers, "2026-10-01", lemon, lemon)
    await review_meal(
        api_client,
        headers,
        meal,
        {"outcome": "TASTED"},
        {"outcome": "UNTOUCHED", "difficulty_reasons": ["NOT_SURE"]},
    )
    carrot = food("Carrot", cooking_method="BOILED")
    carrot["serving_note"] = "푹 삶아 으깼더니 아이가 뱉었다"
    meal = await save_meal(api_client, headers, "2026-10-02", carrot, food("Lemon drink"))
    await review_meal(
        api_client,
        headers,
        meal,
        {"outcome": "TASTED"},
        {
            "outcome": "EATEN",
            "difficulty_reasons": ['CUSTOM:["TASTE",null,"유난히 셨고 다 먹었다"]'],
        },
    )
    model = install_model(
        monkeypatch, [batch("Rice porridge"), batch("Rice porridge"), batch("Rice bites")]
    )
    model.classification_rows = {
        "FoodTraitsBatch": {0: {"traits": [{"feature": "TASTE.SOUR", "weight": 1}]}},
        "ServingFormBatch": {0: {"methods": ["MASHED"], "features": [], "handling": []}},
        "ReportedTraitsBatch": {
            0: {
                "traits": [
                    {
                        "feature": "TASTE.SOUR",
                        "basis": "observed",
                        "direction": "acceptance",
                        "quote": "유난히 셨고 다 먹었다",
                    },
                ]
            }
        },
    }
    first = await request_suggestion(api_client, headers)
    second = await request_suggestion(api_client, headers)
    rows = [json.loads(line) for line in recommendation_log.read_text().splitlines()]
    assert [row["selected_food"] for row in rows] == [
        first["what_to_try"],
        None,
        second["what_to_try"],
    ]
    assert [row["status"] for row in rows] == ["success", "failure", "success"]
    assert [row["attempt"] for row in rows] == [1, 1, 2]
    assert rows[0]["request_id"] != rows[1]["request_id"] == rows[2]["request_id"]
    assert rows[0]["failure_reason"] is rows[2]["failure_reason"] is None
    assert rows[1]["failure_reason"] == {
        "stage": "validation",
        "problems": [{"kind": "repeated_food", "position": 0}],
    }
    assert len(model.compose_inputs) == 3
    for row in rows:
        assert row["child_id"] == int(first["user_id"])
        assert row["evidence"]["TASTE.SOUR"] == {"refusal": 1, "acceptance": 2}
        assert row["evidence"]["SMELL.FRUIT"] == {"refusal": 8, "acceptance": 0}
        assert row["evidence"]["TEXTURE.HARDNESS.HARD"] == {"refusal": 0, "acceptance": 0}
        assert row["top_5"] == [
            {"difficulty": "SMELL.FRUIT", "score": 50},
            {"difficulty": "TASTE.SOUR", "score": 9},
        ]
    assert "score 9 (refusal evidence 1, acceptance evidence 2)" in user_prompt(model)
    cold_inputs = model.classification_inputs["FoodTraitsBatch"]
    assert len(cold_inputs) == 2  # 카드 재작성 동안에는 다시 분류하지 않는다.
    for inputs in cold_inputs:
        assert [entry["name"] for entry in inputs] == ["Lemon", "Carrot"]
        assert inputs[1]["serving"]["methods"] == ["MASHED"]
        encoded = json.dumps(inputs, ensure_ascii=False)
        assert all(word not in encoded for word in ("뱉었다", "셨고", "outcome", "difficulty"))


async def test_failure_records_computed_scores_without_selection(
    api_client, monkeypatch, recommendation_log
):
    headers = await owner(api_client)
    meal = await save_meal(api_client, headers, "2026-10-01", food("Lemon"))
    reasons = [
        "TASTE.SOUR",
        "SMELL.FRUIT",
        "COLOR.YELLOW",
        "TEXTURE.MOISTURE.JUICY",
        "TEXTURE.HARDNESS.FIRM",
        "TASTE.BITTER",
    ]
    await review_meal(
        api_client, headers, meal, {"outcome": "UNTOUCHED", "difficulty_reasons": reasons}
    )
    install_model(monkeypatch, [batch("one", "two") for _ in range(3)])
    response = await api_client.post("/api/v1/suggestions", headers=headers)
    assert response.status_code == 502
    rows = [json.loads(line) for line in recommendation_log.read_text().splitlines()]
    assert [row["attempt"] for row in rows] == [1, 2, 3]
    for row in rows:
        assert row["selected_food"] is None
        assert row["status"] == "failure"
        assert row["failure_reason"]["stage"] == "validation"
        assert row["failure_reason"]["problems"][0] == {"kind": "wrong_count", "count": 2}
        assert len(row["top_5"]) == 5
        assert all(row["evidence"][reason]["refusal"] == 4 for reason in reasons)


async def test_score_window_uses_twenty_reviewed_meals_and_independent_ingredient_outcomes(
    api_client, monkeypatch, recommendation_log
):
    headers = await owner(api_client)
    await reviewed_meal(api_client, headers, "2026-10-01", "TASTED", food("Outside window"))
    meal = await save_meal(
        api_client, headers, "2026-10-02", food("Soup", "Lemon", "Salt"), food("Other dish")
    )
    await review_meal(
        api_client,
        headers,
        meal,
        {
            "outcome": "UNCLEAR",
            "difficulty_reasons": ["TASTE.SALTY"],
            "ingredient_outcomes": [
                {
                    "ingredient_id": meal["foods"][0]["ingredients"][0]["id"],
                    "outcome": "UNTOUCHED",
                    "difficulty_reasons": ["TASTE.SOUR"],
                }
            ],
        },
        {"outcome": "UNCLEAR"},
    )
    for day in range(3, 22):
        await reviewed_meal(api_client, headers, f"2026-10-{day:02d}", "UNCLEAR", food("Unclear"))
    await save_meal(api_client, headers, "2026-10-22", food("Unreviewed"))
    model = install_model(monkeypatch, [batch()])
    await request_suggestion(api_client, headers)
    row = json.loads(recommendation_log.read_text())
    assert row["top_5"] == [{"difficulty": "TASTE.SOUR", "score": 33}]
    assert row["evidence"]["TASTE.SALTY"] == {"refusal": 0, "acceptance": 0}
    assert (
        not model.classification_inputs
    )  # 기간 밖 음식·불명확한 음식·미리뷰 재료는 추정하지 않는다.


@pytest.mark.parametrize(
    "invalid_traits",
    [
        [{"feature": "TASTE.SOUR", "weight": 1}] * 4,
        [{"feature": "NOT_SURE", "weight": 1}],
        [{"feature": "TASTE.SOUR", "weight": 2}],
    ],
)
async def test_invalid_inference_does_not_generate_or_log_invented_scores(
    api_client, monkeypatch, recommendation_log, invalid_traits
):
    headers = await owner(api_client)
    await reviewed_meal(api_client, headers, "2026-10-01", "TASTED", food("Lemon"))
    model = install_model(monkeypatch, [batch()])
    model.classification_rows = {"FoodTraitsBatch": {0: {"traits": invalid_traits}}}
    response = await api_client.post("/api/v1/suggestions", headers=headers)
    assert response.status_code == 502
    assert not model.compose_inputs
    row = json.loads(recommendation_log.read_text())
    assert row["evidence"] is row["selected_food"] is row["top_5"] is None
    assert row["status"] == "failure" and row["attempt"] == 1
    assert row["failure_reason"]["stage"] == "feature_analysis"
    assert row["failure_reason"]["causes"]


async def test_eaten_form_without_reasons_is_only_used_as_familiar_food(
    api_client, monkeypatch, recommendation_log
):
    headers = await owner(api_client)
    carrot = food("Carrot", cooking_method="MASHED")
    carrot["serving_note"] = "푹 삶아 으깸"
    meal = await save_meal(api_client, headers, "2026-10-01", carrot)
    await review_meal(
        api_client, headers, meal, {"outcome": "EATEN", "difficulty_reasons": ["NOT_SURE"]}
    )
    model = install_model(monkeypatch, [batch()])
    await request_suggestion(api_client, headers)
    assert not model.classification_inputs
    assert "Carrot" in section(user_prompt(model), EATEN_HEADING)
    assert json.loads(recommendation_log.read_text())["top_5"] == []


async def test_written_difficulty_is_grounded_even_if_no_feature_matches(
    api_client, monkeypatch, recommendation_log
):
    headers = await owner(api_client)
    meal = await save_meal(api_client, headers, "2026-10-01", food("Lemon"), food("Carrot"))
    await review_meal(
        api_client,
        headers,
        meal,
        {
            "outcome": "EATEN",
            "difficulty_reasons": ['CUSTOM:["TASTE",null,"신맛을 좋아해서 잘 먹었다"]'],
        },
        {
            "outcome": "UNTOUCHED",
            "difficulty_reasons": ['CUSTOM:["OTHER",null,"잠들어서 먹지 않았다"]'],
        },
    )
    model = install_model(monkeypatch, [batch()])
    trait = {
        "feature": "TASTE.SOUR",
        "basis": "explicit",
        "direction": "acceptance",
        "quote": "신맛을 좋아해서 잘 먹었다",
    }
    model.classification_rows = {"ReportedTraitsBatch": {0: {"traits": [trait]}}}
    await request_suggestion(api_client, headers)
    assert "FoodTraitsBatch" not in model.classification_inputs
    row = json.loads(recommendation_log.read_text())
    assert row["top_5"] == [{"difficulty": "TASTE.SOUR", "score": 0}]
    assert row["evidence"]["TASTE.SOUR"] == {"refusal": 0, "acceptance": 4}

    trait["quote"] = "기록에 없는 문장"
    model.classification_rows = {"ReportedTraitsBatch": {0: {"traits": [trait]}}}
    response = await api_client.post("/api/v1/suggestions", headers=headers)
    assert response.status_code == 502
    rows = [json.loads(line) for line in recommendation_log.read_text().splitlines()]
    assert len(rows) == 2 and rows[1]["evidence"] is None
    assert any(
        cause.get("code") == "ungrounded_reported_difficulty"
        for cause in rows[1]["failure_reason"]["causes"]
    )


async def test_selected_food_only_logged_after_commit(
    api_client, session_factory, monkeypatch, recommendation_log
):
    await owner(api_client)
    model = install_model(monkeypatch, [batch()])
    async with session_factory() as session:
        profile = await session.scalar(select(UserProfile))
        service = FoodRecommendationService(session)
        created = await service.generate(user_id=profile.user_id)
        assert created.what_to_try == "Rice porridge"
        assert len(model.compose_inputs) == 1 and not recommendation_log.exists()
        await session.rollback()
    row = json.loads(recommendation_log.read_text())
    assert row["status"] == "failure"
    assert row["failure_reason"] == {"stage": "save", "code": "transaction_rolled_back"}
    assert row["selected_food"] is None


@pytest.mark.parametrize("environment", ["staging", "production"])
async def test_deployed_recommendations_do_not_write_attempt_logs(
    api_client, monkeypatch, recommendation_log, environment
):
    headers = await owner(api_client)
    monkeypatch.setattr(get_settings(), "ENVIRONMENT", environment)
    install_model(monkeypatch, [batch("one", "two"), batch("Rice bites")])
    created = await request_suggestion(api_client, headers)
    assert created["what_to_try"] == "Rice bites"
    assert not recommendation_log.exists()

    install_model(monkeypatch, [batch("one", "two") for _ in range(3)])
    failed = await api_client.post("/api/v1/suggestions", headers=headers)
    assert failed.status_code == 502
    assert not recommendation_log.exists()
