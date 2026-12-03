# AI-generated with Claude Fable 5.2, 2026-12-02, reviewed by Haechan Jung
# Changed: 추천 세 장 묶음 생성 API 검증

"""실제 API·서비스·DB·그래프를 거쳐 추천 묶음 생성을 검증한다. LLM과 판정 모델만 가짜다."""

import json

from httpx import AsyncClient

from app.features.suggestions.service import BATCH_SUGGESTION_COUNT
from app.features.suggestions.workflow.nodes import MAX_ATTEMPTS
from tests.helpers.auth import auth_headers
from tests.helpers.suggestions import (
    batch,
    install_model,
    request_suggestion,
    save_profile,
    seed_ingredient,
    stored_suggestion_names,
)

PATH = "/api/v1/suggestions/batch"
NAMES = ("Rice porridge", "Rice balls", "Rice soup")


async def owner_with_profile(api_client: AsyncClient) -> dict[str, str]:
    owner = await auth_headers(api_client, "owner@example.com")
    await save_profile(api_client, owner)
    await seed_ingredient("Rice")
    return owner


async def test_a_batch_creates_three_distinct_pending_suggestions_from_one_generation(
    api_client: AsyncClient, monkeypatch, recommendation_log
) -> None:
    owner = await owner_with_profile(api_client)
    model = install_model(monkeypatch, [batch(*NAMES)])

    created = await api_client.post(PATH, headers=owner)

    assert created.status_code == 201, created.text
    cards = created.json()
    assert BATCH_SUGGESTION_COUNT == 3
    assert [card["what_to_try"] for card in cards] == list(NAMES)
    assert len({card["id"] for card in cards}) == 3
    assert {card["status"] for card in cards} == {"PENDING"}
    assert all(card["saved_at"] is None and card["dismiss_reasons"] == [] for card in cards)
    assert await stored_suggestion_names() == list(NAMES)
    # 묶음은 LLM 호출 한 번으로 만들고, 결정 전 카드는 저장 추천 목록에 나오지 않는다.
    assert len(model.compose_inputs) == 1
    assert (await api_client.get("/api/v1/suggestions", headers=owner)).json() == []
    row = json.loads(recommendation_log.read_text().splitlines()[-1])
    assert row["status"] == "success"
    assert row["selected_food"] == "Rice porridge | Rice balls | Rice soup"


async def test_each_card_of_a_batch_is_decided_on_its_own(
    api_client: AsyncClient, monkeypatch
) -> None:
    owner = await owner_with_profile(api_client)
    install_model(monkeypatch, [batch(*NAMES)])
    first, second, third = (await api_client.post(PATH, headers=owner)).json()

    saved = await api_client.put(
        f"/api/v1/suggestions/{first['id']}/decision", headers=owner, json={"status": "SAVED"}
    )
    dismissed = await api_client.put(
        f"/api/v1/suggestions/{second['id']}/decision",
        headers=owner,
        json={"status": "DISMISSED", "dismiss_reasons": []},
    )

    assert saved.status_code == dismissed.status_code == 200
    listed = (await api_client.get("/api/v1/suggestions", headers=owner)).json()
    assert [item["id"] for item in listed] == [first["id"]]
    undone = await api_client.delete(f"/api/v1/suggestions/{first['id']}/decision", headers=owner)
    assert undone.json()["status"] == "PENDING"
    assert third["status"] == "PENDING"


async def test_a_batch_with_the_wrong_number_of_cards_is_retried_and_then_fails_without_saving(
    api_client: AsyncClient, monkeypatch
) -> None:
    owner = await owner_with_profile(api_client)
    model = install_model(monkeypatch, [batch("Rice porridge", "Rice balls")] * MAX_ATTEMPTS)

    failed = await api_client.post(PATH, headers=owner)

    assert failed.status_code == 502
    assert failed.json()["error_code"] == "GENERATION_FAILED"
    assert len(model.compose_inputs) == MAX_ATTEMPTS
    assert await stored_suggestion_names() == []


async def test_a_batch_repeating_an_earlier_suggestion_is_regenerated_and_one_card_can_follow(
    api_client: AsyncClient, monkeypatch
) -> None:
    owner = await owner_with_profile(api_client)
    install_model(monkeypatch, [batch("Rice porridge")])
    earlier = await request_suggestion(api_client, owner)
    install_model(
        monkeypatch,
        [
            batch("Rice porridge", "Rice balls", "Rice soup"),
            batch("Rice balls", "Rice soup", "Rice cake"),
            # 한 장만 다시 받는 요청: 묶음의 카드와 겹치면 다시 만든다.
            batch("Rice cake"),
            batch("Rice noodles"),
        ],
    )

    cards = (await api_client.post(PATH, headers=owner)).json()
    replacement = await request_suggestion(api_client, owner)

    assert earlier["what_to_try"] == "Rice porridge"
    assert [card["what_to_try"] for card in cards] == ["Rice balls", "Rice soup", "Rice cake"]
    assert replacement["what_to_try"] == "Rice noodles"
    assert await stored_suggestion_names() == [
        "Rice porridge",
        "Rice balls",
        "Rice soup",
        "Rice cake",
        "Rice noodles",
    ]


async def test_a_batch_needs_a_profile_and_a_signed_in_caregiver(api_client: AsyncClient) -> None:
    owner = await auth_headers(api_client, "owner@example.com")

    without_profile = await api_client.post(PATH, headers=owner)
    anonymous = await api_client.post(PATH)

    assert without_profile.status_code == 409
    assert without_profile.json()["error_code"] == "PROFILE_REQUIRED"
    assert anonymous.status_code == 401
    assert await stored_suggestion_names() == []
