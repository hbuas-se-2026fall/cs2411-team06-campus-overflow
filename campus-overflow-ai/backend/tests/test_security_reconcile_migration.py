"""Legacy course01 databases receive the security structures from PR 17."""
from pathlib import Path

from alembic.config import Config
from alembic.script import ScriptDirectory
from sqlalchemy import create_engine, inspect, text

from alembic import command
from app.core.config import settings


def test_sec03_reconciles_legacy_course01_database(
    tmp_path: Path, monkeypatch,
) -> None:
    url = f"sqlite:///{(tmp_path / 'sec03.sqlite').as_posix()}"
    monkeypatch.setattr(settings, "database_url", url)
    engine = create_engine(url)
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE users (id INTEGER PRIMARY KEY)"))

    config = Config("alembic.ini")
    heads = ScriptDirectory.from_config(config).get_heads()
    # ai01_ai_answer 与 sec03_legacy_head 由 sec04_merge_heads 合并为单一 head
    assert heads == ["sec04_merge_heads"]
    assert all(len(revision) <= 32 for revision in heads)
    command.stamp(config, "course01_status")
    command.upgrade(config, "sec03_legacy_head")

    inspector = inspect(engine)
    assert any(
        column["name"] == "token_version"
        for column in inspector.get_columns("users")
    )
    assert inspector.has_table("login_throttles")
    with engine.connect() as connection:
        assert connection.execute(
            text("SELECT version_num FROM alembic_version")
        ).scalar_one() == "sec03_legacy_head"
    engine.dispose()
