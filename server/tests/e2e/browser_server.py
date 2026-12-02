# AI-generated with GPT-6, 2026-12-03; human review pending
# Changed: 격리된 실제 HTTP E2E 서버

"""Run the real API against a disposable database for browser E2E tests."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

import app.models  # noqa: F401
from app.core.database import Base, get_session
from app.features.suggestions import generator
from app.main import create_app


def forbid_external_model() -> None:
    raise AssertionError("External LLM calls are disabled in browser E2E tests")


def create_e2e_app() -> FastAPI:
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", poolclass=StaticPool)
    sessions = async_sessionmaker(engine, expire_on_commit=False, autoflush=False)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        try:
            async with engine.begin() as connection:
                await connection.run_sync(Base.metadata.create_all)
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
    generator.build_chat_model = forbid_external_model
    generator.build_judge = forbid_external_model
    return app


if __name__ == "__main__":
    uvicorn.run(create_e2e_app(), host="127.0.0.1", port=8765)
