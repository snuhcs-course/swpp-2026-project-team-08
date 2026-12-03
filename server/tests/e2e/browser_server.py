# AI-generated with GPT-6 and GPT-6.2-Sol, 2026-12-04, reviewed by Jaemin Kim
# Changed: Isolate browser E2E DB and support three generated recommendation cards

"""Run the real API against a disposable database for browser E2E tests."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import datetime

import uvicorn
from fastapi import FastAPI
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool
from sqlalchemy.types import String, TypeDecorator

from app.core.database import Base, get_session
from app.features.suggestions import generator
from app.main import create_app
from app.models import FoodRecommendation, FoodRecommendationTry, Ingredient, Meal
from tests.helpers.fake_chat_model import ScriptedChatModel
from tests.helpers.fake_judge import ScriptedJudge
from tests.helpers.suggestions import batch


class _OffsetTimestamp(TypeDecorator[datetime]):
    """Preserve UTC offsets that SQLite's normal datetime storage drops."""

    impl = String
    cache_ok = True

    def process_bind_param(self, value, dialect):
        return None if value is None else value.isoformat()

    def process_result_value(self, value, dialect):
        return None if value is None else datetime.fromisoformat(value)


def scripted_chat_model() -> ScriptedChatModel:
    return ScriptedChatModel(drafts=[batch("Rice porridge", "Soft rice balls", "Steamed rice")])


def create_e2e_app() -> FastAPI:
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", poolclass=StaticPool)
    sessions = async_sessionmaker(engine, expire_on_commit=False, autoflush=False)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        try:
            async with engine.begin() as connection:
                await connection.run_sync(Base.metadata.create_all)
            async with sessions.begin() as session:
                session.add(Ingredient(english_name="Rice"))
            yield
        finally:
            await engine.dispose()

    async def test_session() -> AsyncIterator[AsyncSession]:
        async with sessions() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    app = create_app()
    app.router.lifespan_context = lifespan
    app.dependency_overrides[get_session] = test_session
    generator.build_chat_model = scripted_chat_model
    generator.build_judge = ScriptedJudge
    return app


if __name__ == "__main__":
    # Apply only in this standalone test process, before the schema is created.
    for table, names in (
        (Meal.__table__, ("saved_at",)),
        (FoodRecommendation.__table__, ("created_at", "saved_at")),
        (FoodRecommendationTry.__table__, ("created_at", "updated_at")),
    ):
        for name in names:
            column = table.c[name]
            column.type = column.type.with_variant(_OffsetTimestamp(), "sqlite")
    uvicorn.run(create_e2e_app(), host="127.0.0.1", port=8765)
