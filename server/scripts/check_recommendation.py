# AI-generated with GPT-6, 2026-11-29, reviewed by Haechan Jung
# Changed: 합성 식사 기록으로 실제 추천 모델과 시도 로그 확인

"""server/에서 python -m scripts.check_recommendation 으로 실행한다."""

import asyncio
import sys

from app.core.config import get_settings
from app.features.suggestions.generator import generate_suggestions
from app.features.suggestions.ingredients import build_catalog
from app.features.suggestions.preference_records import ReviewedFood
from app.features.suggestions.recommendation_log import LOG_PATH, record_request
from app.features.suggestions.service import GENERATION_TIMEOUT_SECONDS
from app.features.suggestions.workflow.state import DifficultFood
from app.models.meal_enums import EatingOutcome as Outcome

RECORDS = [
    ReviewedFood("meal:1", "레몬", Outcome.UNTOUCHED, ()),
    ReviewedFood("meal:2", "당근", Outcome.TASTED, ()),
    ReviewedFood(
        "meal:3", "당근", Outcome.EATEN, (), cooking_method="MASHED", serving_note="푹 삶아 으깸"
    ),
    ReviewedFood(
        "meal:4", "레몬", Outcome.UNTOUCHED, ('CUSTOM:["SMELL",null,"레몬 향 때문에 거부했다"]',)
    ),
]


async def main() -> int:
    try:
        with record_request("synthetic:lemon-carrot") as record:
            print(
                f"model={get_settings().SUGGESTION_MODEL} request_id={record.request_id}",
                flush=True,
            )
            async with asyncio.timeout(GENERATION_TIMEOUT_SECONDS):
                cards = await generate_suggestions(
                    count=1,
                    age_group="AGE_4_5",
                    records=RECORDS,
                    difficult_foods=(
                        DifficultFood("당근", Outcome.TASTED),
                        DifficultFood(
                            "레몬", Outcome.UNTOUCHED, difficulty_reasons=RECORDS[-1].reasons
                        ),
                    ),
                    catalog=build_catalog(["Rice", "Potato", "Carrot", "Water", "Pumpkin"]),
                    record=record,
                )
            record.finish(selected_food=cards[0].what_to_try)
            print(cards[0].what_to_try)
            print(cards[0].preparation_method)
    except Exception:
        print(f"log={LOG_PATH}", file=sys.stderr)
        return 1
    print("특징별 근거량 (거부, 수용)")
    for score in record.scores or ():
        if score.score is not None:
            print(score.feature.value, (score.refusal, score.acceptance), score.score)
    print(f"log={LOG_PATH}")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
