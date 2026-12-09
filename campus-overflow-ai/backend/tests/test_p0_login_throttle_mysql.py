# 审查 P0-4 复审：真实 MySQL 并发下失败计数不丢失、不因主键冲突 500。
# 默认跳过；设置 BACKEND_TEST_MYSQL_URL 后运行，例如：
#   BACKEND_TEST_MYSQL_URL="mysql+pymysql://root:密码@127.0.0.1:3306/campus_overflow_test" \
#     uv run --no-sync pytest tests/test_p0_login_throttle_mysql.py
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime

import pytest
from sqlalchemy import create_engine, delete
from sqlalchemy.orm import sessionmaker

from app.modules.identity import repository
from app.modules.identity.models import LoginThrottle

MYSQL_URL = os.getenv("BACKEND_TEST_MYSQL_URL", "")
pytestmark = pytest.mark.skipif(
    not MYSQL_URL, reason="需要真实 MySQL：设置 BACKEND_TEST_MYSQL_URL 后运行"
)

NOW = datetime(2026, 1, 1, 12, 0, 0)
KEY = "f" * 64


@pytest.fixture
def mysql_session_factory():
    engine = create_engine(MYSQL_URL, pool_size=12, max_overflow=4, pool_pre_ping=True)
    LoginThrottle.__table__.create(bind=engine, checkfirst=True)
    factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    with factory() as db:
        db.execute(delete(LoginThrottle).where(LoginThrottle.key_hash == KEY))
        db.commit()
    try:
        yield factory
    finally:
        with factory() as db:
            db.execute(delete(LoginThrottle).where(LoginThrottle.key_hash == KEY))
            db.commit()
        engine.dispose()


def test_concurrent_failures_are_not_lost(mysql_session_factory) -> None:
    """10 个并发首次失败：最终计数必须为 10，且没有请求抛异常。"""
    def bump() -> None:
        with mysql_session_factory() as db:
            repository.bump_login_throttle_atomic(
                db, KEY, "account", 100, 900, 900, NOW,
            )
            db.commit()

    with ThreadPoolExecutor(max_workers=10) as pool:
        list(pool.map(lambda _: bump(), range(10)))

    with mysql_session_factory() as db:
        row = db.get(LoginThrottle, KEY)
    assert row is not None
    assert row.failures == 10


def test_lock_boundary_at_threshold(mysql_session_factory) -> None:
    """审查 P2：真实 MySQL 下 5 次阈值必须第 5 次才锁定，第 4 次不锁。"""
    with mysql_session_factory() as db:
        for _ in range(4):
            repository.bump_login_throttle_atomic(
                db, KEY, "account", 5, 900, 900, NOW,
            )
            db.commit()
        db.expire_all()
        row = db.get(LoginThrottle, KEY)
        assert row is not None
        assert row.failures == 4, "第 4 次失败不应因求值顺序被多算一次"
        assert row.locked_until is None

        repository.bump_login_throttle_atomic(
            db, KEY, "account", 5, 900, 900, NOW,
        )
        db.commit()
        db.expire_all()
        row = db.get(LoginThrottle, KEY)
        assert row is not None
        assert row.failures == 5
        assert row.locked_until is not None
