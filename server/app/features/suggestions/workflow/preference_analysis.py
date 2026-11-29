# AI-generated with GPT-6, 2026-11-29, reviewed by Haechan Jung
# Changed: 서술 근거 분류와 거부 음식의 특징 추정

"""보호자의 서술과 음식 자체의 특징을 독립적으로 분류한다."""

import asyncio
import json
from collections.abc import Mapping
from itertools import batched
from typing import Literal

from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import HumanMessage, SystemMessage
from pydantic import BaseModel, Field

from app.features.suggestions.preference_records import ReviewedFood
from app.features.suggestions.preference_scores import (
    FEATURES,
    Direction,
    Evidence,
    RecommendationAnalysisError,
)
from app.features.suggestions.workflow import prompts
from app.features.suggestions.workflow.cooking_methods import describe_cooking_method
from app.features.suggestions.workflow.outcomes import describe_outcome
from app.models.difficulty_enums import DifficultyReason
from app.models.meal_enums import EatingOutcome, MealCookingMethod


class ReportedTrait(BaseModel):
    feature: DifficultyReason
    direction: Direction
    basis: Literal["explicit", "observed"]
    quote: str  # 기록된 원문에서 가져온 근거


class ReportedTraits(BaseModel):
    id: int
    traits: list[ReportedTrait]


class ServingForm(BaseModel):
    id: int
    methods: list[MealCookingMethod]
    features: list[DifficultyReason]
    handling: list[Literal["peeled", "trimmed", "deseeded", "cut", "whole", "separated", "mixed"]]


class FoodTrait(BaseModel):
    feature: DifficultyReason
    weight: float = Field(strict=True, ge=0.5, le=1, multiple_of=0.5)


class FoodTraits(BaseModel):
    id: int
    traits: list[FoodTrait] = Field(max_length=3)


class Classification[T: BaseModel](BaseModel):
    rows: list[T]

    @classmethod
    def model_parametrized_name(cls, params: tuple[type, ...]) -> str:
        return f"{params[0].__name__}Batch"


async def _classify[T: BaseModel](
    model: BaseChatModel, row_type: type[T], instruction: str, inputs: Mapping[int, dict]
) -> dict[int, T]:
    """같은 입력은 한 번만 분류하고, 빠지거나 바뀐 ID가 있으면 결과를 사용하지 않는다."""
    if not inputs:
        return {}
    ids_by_content = {}
    input_ids = {}
    unique = {}
    for idx, data in inputs.items():
        key = json.dumps(data, ensure_ascii=False)
        input_id = ids_by_content.setdefault(key, len(ids_by_content))
        unique[input_id] = data
        input_ids[idx] = input_id
    batches = list(batched(unique.items(), 20))
    structured = model.with_structured_output(Classification[row_type])
    results = await structured.abatch(
        [
            [
                SystemMessage(instruction),
                HumanMessage(
                    json.dumps([{"id": idx, **data} for idx, data in batch], ensure_ascii=False)
                ),
            ]
            for batch in batches
        ],
        config={"max_concurrency": 3},
    )
    rows = {}
    for batch, result in zip(batches, results, strict=True):
        if sorted(row.id for row in result.rows) != [idx for idx, _ in batch]:
            raise RecommendationAnalysisError("mismatched_record_ids")
        rows.update((row.id, row) for row in result.rows)
    return {idx: rows[input_id] for idx, input_id in input_ids.items()}


def _custom_reason(reason: str) -> dict[str, str | None]:
    if reason.startswith("CUSTOM:"):
        try:
            category, subcategory, note = json.loads(reason[7:])
            if isinstance(note, str):
                return {"category": category, "subcategory": subcategory, "text": note.strip()}
        except (TypeError, ValueError):
            pass
    return {"text": reason.strip()}


async def _reported_evidence(
    records: list[ReviewedFood], model: BaseChatModel, texts: dict[int, dict]
) -> list[Evidence]:
    evidence = []
    reported = await _classify(model, ReportedTraits, prompts.REPORTED_TRAITS, texts)
    for idx, row in reported.items():
        for trait in row.traits:
            if (
                trait.feature not in FEATURES
                or trait.feature.value.endswith(".OTHER")
                or not trait.quote.strip()
                or not any(trait.quote in reason["text"] for reason in texts[idx]["difficulty"])
            ):
                raise RecommendationAnalysisError("ungrounded_reported_difficulty")
            evidence.append(
                Evidence(
                    records[idx].source,
                    trait.feature,
                    trait.direction,
                    4 if trait.basis == "explicit" else 2,
                )
            )

    return evidence


async def _inferred_evidence(
    records: list[ReviewedFood],
    model: BaseChatModel,
    foods: dict[int, dict],
    notes: dict[int, dict],
) -> list[Evidence]:
    evidence = []
    forms = await _classify(model, ServingForm, prompts.SERVING_FORM, notes)
    for idx, form in forms.items():
        foods[idx]["serving"] = form.model_dump(exclude={"id"})
    inferred = await _classify(model, FoodTraits, prompts.INFER_FOOD_TRAITS, foods)
    for idx, row in inferred.items():
        seen = set()
        for trait in row.traits:
            if (
                trait.feature not in FEATURES
                or trait.feature.value.endswith(".OTHER")
                or trait.feature in seen
            ):
                raise RecommendationAnalysisError("invalid_inferred_feature")
            seen.add(trait.feature)
            evidence.append(Evidence(records[idx].source, trait.feature, "refusal", trait.weight))
    return evidence


async def extract_evidence(records: list[ReviewedFood], model: BaseChatModel) -> list[Evidence]:
    evidence = []
    texts, notes, foods = {}, {}, {}
    for idx, record in enumerate(records):
        selected = [DifficultyReason(reason) for reason in record.reasons if reason in FEATURES]
        written = [
            _custom_reason(reason)
            for reason in record.reasons
            if reason not in FEATURES and reason != DifficultyReason.NOT_SURE
        ]
        written = [entry for entry in written if entry["text"] not in ("", "모름", "NOT_SURE")]
        if selected or written:
            # 선택 태그는 보호자가 먹기 어려웠던 이유로 직접 고른 값이다.
            evidence.extend(Evidence(record.source, reason, "refusal", 4) for reason in selected)
            if written:
                texts[idx] = {"difficulty": written, "outcome": describe_outcome(record.outcome)}
            continue

        if record.outcome not in (EatingOutcome.TASTED, EatingOutcome.UNTOUCHED):
            continue
        foods[idx] = {"name": record.name, "ingredients": record.ingredients}
        if record.dish:
            foods[idx]["dish"] = record.dish
        if record.cooking_method:
            foods[idx]["cooking_method"] = describe_cooking_method(record.cooking_method)
        if record.serving_note:
            notes[idx] = {"name": record.name, "dish": record.dish, "note": record.serving_note}

    async with asyncio.TaskGroup() as tasks:
        reported = tasks.create_task(_reported_evidence(records, model, texts))
        inferred = tasks.create_task(_inferred_evidence(records, model, foods, notes))
    return [*evidence, *reported.result(), *inferred.result()]
