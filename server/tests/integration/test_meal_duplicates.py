# AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
# Changed: 같은 식사 재제출의 중복 방지와 계정·입력 차이 검증

from copy import deepcopy

import pytest
from sqlalchemy import func, select

from app.models import Meal, MealFood, MealFoodIngredient
from tests.fixtures.meals import food_payload, meal_payload
from tests.helpers.auth import auth_headers


async def save(api_client, headers, payload):
    response = await api_client.put("/api/v1/meals", headers=headers, json=payload)
    assert response.status_code == 200, response.text
    return response.json()


async def test_동일한_식사의_반복_제출은_기존_식사를_반환한다(api_client, session_factory):
    headers = await auth_headers(api_client, "duplicate@example.com")
    payload = meal_payload(food_payload("Rice", "Rice", "Carrot"), food_payload("Soup", "Tofu"))
    first = await save(api_client, headers, payload)
    second = await save(api_client, headers, payload)
    assert not first.get("already_saved", False)
    assert second["already_saved"] is True
    assert second["id"] == first["id"]
    assert second["foods"] == first["foods"]
    async with session_factory() as session:
        assert await session.scalar(select(func.count()).select_from(Meal)) == 1
        assert await session.scalar(select(func.count()).select_from(MealFood)) == 2
        assert await session.scalar(select(func.count()).select_from(MealFoodIngredient)) == 3


async def test_음식과_재료의_순서만_달라도_같은_식사로_판단한다(api_client):
    headers = await auth_headers(api_client, "order@example.com")
    payload = meal_payload(food_payload("Rice", "Rice", "Carrot"), food_payload("Soup", "Tofu"))
    first = await save(api_client, headers, payload)
    payload["foods"][0]["ingredients"].reverse()
    payload["foods"].reverse()
    second = await save(api_client, headers, payload)
    assert second["already_saved"] is True
    assert second["id"] == first["id"]


@pytest.mark.parametrize(
    "field,value",
    [
        ("meal_date", "2026-10-21"),
        ("meal_type", "DINNER"),
        ("setting", "SCHOOL"),
        ("before_photo_uri", "file:///other-photo.jpg"),
    ],
)
async def test_식사_기본_정보가_다르면_새_식사를_저장한다(api_client, field, value):
    headers = await auth_headers(api_client, "different@example.com")
    payload = meal_payload()
    first = await save(api_client, headers, payload)
    payload[field] = value
    second = await save(api_client, headers, payload)
    assert not second.get("already_saved", False)
    assert second["id"] != first["id"]


@pytest.mark.parametrize(
    "field,value",
    [
        ("name", "Soup"),
        ("ingredients", [{"name": "Tofu"}]),
        ("cooking_method", "BOILED"),
        ("serving_note", "Warm"),
        ("acceptance", 0),
    ],
)
async def test_음식_입력이_다르면_새_식사를_저장한다(api_client, field, value):
    headers = await auth_headers(api_client, "food@example.com")
    payload = meal_payload()
    first = await save(api_client, headers, payload)
    payload["foods"][0][field] = value
    second = await save(api_client, headers, payload)
    assert not second.get("already_saved", False)
    assert second["id"] != first["id"]


async def test_음식_개수와_계정이_다르면_중복으로_처리하지_않는다(api_client):
    headers = await auth_headers(api_client, "first@example.com")
    other = await auth_headers(api_client, "other@example.com")
    payload = meal_payload()
    first = await save(api_client, headers, payload)
    second = await save(api_client, other, payload)
    assert second["id"] != first["id"]
    assert not second.get("already_saved", False)
    payload["foods"].append(deepcopy(payload["foods"][0]))
    third = await save(api_client, headers, payload)
    assert third["id"] != first["id"]
    assert not third.get("already_saved", False)
