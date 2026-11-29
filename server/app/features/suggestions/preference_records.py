# AI-generated with GPT-6, 2026-11-29, reviewed by Haechan Jung
# Changed: 최근 식후 리뷰 20끼와 온보딩 거부 기록 조회

from collections import defaultdict
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Meal, MealFood, MealFoodIngredient, UserProfileRefusedFood
from app.models.meal_enums import EatingOutcome


@dataclass(frozen=True)
class ReviewedFood:
    source: str
    name: str
    outcome: EatingOutcome
    reasons: tuple[str, ...]
    ingredients: tuple[str, ...] = ()
    cooking_method: str | None = None
    serving_note: str | None = None
    dish: str | None = None  # 재료를 따로 리뷰했을 때의 음식명


async def load_preference_records(session: AsyncSession, user_id: int) -> list[ReviewedFood]:
    recent_meals = (
        select(Meal.id)
        .where(Meal.user_id == user_id, Meal.foods.any(MealFood.outcome.is_not(None)))
        .order_by(Meal.meal_date.desc(), Meal.saved_at.desc(), Meal.id.desc())
        .limit(20)
    )
    foods = (
        await session.scalars(
            select(MealFood).where(MealFood.meal_id.in_(recent_meals)).order_by(MealFood.id)
        )
    ).all()
    by_food: dict[int, list[MealFoodIngredient]] = defaultdict(list)
    if foods:
        ingredients = await session.scalars(
            select(MealFoodIngredient)
            .where(MealFoodIngredient.meal_food_id.in_([food.id for food in foods]))
            .order_by(MealFoodIngredient.id)
        )
        for ingredient in ingredients:
            by_food[ingredient.meal_food_id].append(ingredient)

    records = []
    for food in foods:
        source = f"meal:{food.meal_id}"
        parts = by_food[food.id]
        if food.outcome not in (None, EatingOutcome.UNCLEAR):
            records.append(
                ReviewedFood(
                    source,
                    food.name,
                    food.outcome,
                    tuple(food.difficulty_reasons),
                    ingredients=tuple(part.name for part in parts),
                    cooking_method=food.cooking_method,
                    serving_note=food.serving_note,
                )
            )
        for part in parts:
            if part.outcome not in (None, EatingOutcome.UNCLEAR):
                records.append(
                    ReviewedFood(
                        source,
                        part.name,
                        part.outcome,
                        tuple(part.difficulty_reasons),
                        cooking_method=food.cooking_method,
                        serving_note=food.serving_note,
                        dish=food.name,
                    )
                )

    refused = await session.scalars(
        select(UserProfileRefusedFood)
        .where(UserProfileRefusedFood.user_id == user_id)
        .order_by(UserProfileRefusedFood.id)
    )
    for row in refused:
        records.append(
            ReviewedFood(
                f"onboarding:{row.id}",
                row.name,
                EatingOutcome.UNTOUCHED,
                tuple(row.reasons),
                cooking_method=row.cooking_method,
            )
        )
    return records
