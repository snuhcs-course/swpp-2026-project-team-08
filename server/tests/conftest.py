# AI-generated with Claude Sonnet 5.5, 2026-10-15, reviewed by Jaemin Kim
# Changed: server bootstraping
# AI-generated with GPT-6, 2026-10-23, reviewed by Haechan Jung
# AI-generated with GPT-6, 2026-11-02, reviewed by Haechan Jung
# Changed: 공통 테스트 환경 통합 및 DB 세션 fixture 분리
# AI-generated with Claude Sonnet 5.5, 2026-11-18, reviewed by Jaemin Kim
# Changed: 가드레일의 실제 판정 호출을 막는 기본 가짜 판정기 fixture 추가

# AI-generated with GPT-6, 2026-11-29, reviewed by Haechan Jung
# Changed: API 테스트 추천 요청 로그를 임시 파일로 격리

"""테스트 픽스처: 인메모리 SQLite + get_session 오버라이드.

실제 Postgres 없이 라우터~서비스~모델 전 계층을 검증한다.
StaticPool 로 단일 커넥션을 공유해 :memory: 스키마가 유지되게 한다.
"""

from collections.abc import AsyncGenerator

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

# ORM 매핑 등록(테이블 생성에 필요)
import app.models  # noqa: F401
from app.core.database import Base, get_session
from app.main import app
from tests.helpers.fake_judge import ScriptedJudge


@pytest_asyncio.fixture
async def session_factory() -> AsyncGenerator[async_sessionmaker[AsyncSession], None]:
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        yield async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    finally:
        await engine.dispose()


@pytest_asyncio.fixture
async def api_client(session_factory, recommendation_log) -> AsyncGenerator[AsyncClient, None]:
    async def _override_get_session() -> AsyncGenerator[AsyncSession, None]:
        async with session_factory() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise

    previous_overrides = app.dependency_overrides.copy()
    app.dependency_overrides[get_session] = _override_get_session

    transport = ASGITransport(app=app)
    try:
        async with AsyncClient(transport=transport, base_url="http://test") as ac:
            yield ac
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(previous_overrides)


@pytest.fixture
def recommendation_log(monkeypatch, tmp_path):
    path = tmp_path / "recommendation-log.jsonl"
    monkeypatch.setattr("app.features.suggestions.recommendation_log.LOG_PATH", path)
    return path


@pytest.fixture(autouse=True)
def forbid_live_llm(monkeypatch):
    def forbidden():
        raise AssertionError("Install ScriptedChatModel; live LLM calls are not allowed")

    monkeypatch.setattr("app.features.suggestions.generator.build_chat_model", forbidden)


@pytest.fixture(autouse=True)
def default_scripted_judge(monkeypatch):
    """가드레일의 실제 판정 호출을 막는다. 기본 판정기는 모든 제안을 안전하다고 답한다."""
    monkeypatch.setattr("app.features.suggestions.generator.build_judge", lambda: ScriptedJudge())
