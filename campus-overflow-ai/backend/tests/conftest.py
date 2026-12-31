# pytest 配置：使用 SQLite 内存数据库做单元测试，覆盖 get_db 依赖
from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.principal_cache import principal_cache
from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.modules.courses.service import course_list_cache
from app.modules.governance.service_admin import overview_cache
from app.modules.interaction.service import rank_cache
from app.modules.qa.service import course_question_count_cache, tag_list_cache

# SQLite 内存数据库：StaticPool 保证多线程共享同一连接
engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


@pytest.fixture(autouse=True)
def setup_db() -> Generator[None, None, None]:
    """每个测试前建表、测试后删表，保证用例隔离。"""
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture(autouse=True)
def clear_read_caches() -> Generator[None, None, None]:
    """进程内读缓存跨测试共享，逐测试清空，避免上一个用例的数据残留串扰。"""
    for cache in (
        course_list_cache,
        course_question_count_cache,
        tag_list_cache,
        rank_cache,
        overview_cache,
        principal_cache,
    ):
        cache.clear()
    yield


@pytest.fixture(autouse=True)
def disable_ai_answer_background(monkeypatch: pytest.MonkeyPatch) -> Generator[None, None, None]:
    """AI 回答后台生成打真实 Agent 与真实库（SessionLocal），单测里整体替换成 no-op。

    TestClient 会同步执行 BackgroundTasks，不隔离会把用例拖去连外部 MySQL/Agent。
    生成链路本身由服务器端到端验证。
    """
    from app.modules.qa import ai_answer

    async def _noop(*_args, **_kwargs) -> None:
        return None

    monkeypatch.setattr(ai_answer, "generate_for_question", _noop)
    monkeypatch.setattr(ai_answer, "generate_followup_reply", _noop)
    yield


def override_get_db() -> Generator[Session, None, None]:
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
