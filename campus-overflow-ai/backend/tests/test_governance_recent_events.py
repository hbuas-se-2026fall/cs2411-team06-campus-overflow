from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token
from app.modules.governance.models import Appeal, ModerationCase
from app.modules.identity.models import User, UserStatusAudit

URL = "/api/governance/recent-events"


def _user(db: Session, username: str, role: str = "student") -> User:
    user = User(
        username=username,
        email=f"{username}@example.com",
        password_hash="test-password-hash",
        role=role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def _auth(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id, user.role)}"}


@pytest.fixture
def admin(db_session: Session) -> User:
    return _user(db_session, "recent_events_admin", "admin")


def test_recent_events_require_admin_and_return_empty_list(
    client: TestClient, db_session: Session, admin: User,
) -> None:
    student = _user(db_session, "recent_events_student")

    assert client.get(URL).status_code == 401
    assert client.get(URL, headers=_auth(student)).status_code == 403
    resp = client.get(URL, headers=_auth(admin))
    assert resp.status_code == 200
    assert resp.json()["data"] == {"items": []}


def test_recent_events_are_aggregated_sorted_limited_and_redacted(
    client: TestClient, db_session: Session, admin: User,
) -> None:
    student = _user(db_session, "recent_events_target")
    now = datetime(2026, 12, 7, 12, 0, 0)

    db_session.add(UserStatusAudit(
        actor_id=admin.id,
        target_user_id=student.id,
        action="ban",
        previous_status="active",
        new_status="banned",
        previous_reason=None,
        new_reason="private-ban-reason",
        created_at=now + timedelta(minutes=5),
    ))
    case = ModerationCase(
        target_type="question",
        target_id=9,
        risk_level="high",
        source="admin",
        reason="private-case-reason",
        snapshot="private-case-snapshot",
        status="executed",
        resolution="hide",
        resolved_by=admin.id,
        resolved_at=now + timedelta(minutes=4),
        trace_id="trace-case",
    )
    pending_case = ModerationCase(
        target_type="answer",
        target_id=10,
        risk_level="high",
        source="agent",
        reason="unresolved-private-reason",
        status="pending",
    )
    db_session.add_all([case, pending_case])
    db_session.commit()
    appeal = Appeal(
        case_id=case.id,
        user_id=student.id,
        reason="private-appeal-reason",
        status="accepted",
        resolution_note="private-review-note",
        resolved_by=admin.id,
        resolved_at=now + timedelta(minutes=6),
        created_at=now + timedelta(minutes=3),
    )
    db_session.add(appeal)
    db_session.commit()

    resp = client.get(f"{URL}?limit=3", headers=_auth(admin))
    assert resp.status_code == 200
    items = resp.json()["data"]["items"]
    assert [item["event_type"] for item in items] == [
        "appeal_accepted",
        "ban",
        "case_resolved",
    ]
    assert [item["title"] for item in items] == [
        "申诉已通过",
        "用户已封禁",
        "工单已处置",
    ]
    assert items[0]["summary"] == f"申诉 #{appeal.id} · 工单 #{case.id} · accepted"
    assert items[1]["summary"] == f"用户 #{student.id} · 操作者 #{admin.id}"
    assert items[2]["trace_id"] == "trace-case"
    assert set(items[0]) == {
        "id",
        "event_type",
        "title",
        "summary",
        "target_type",
        "target_id",
        "actor_id",
        "trace_id",
        "created_at",
    }
    serialized = resp.text
    for secret in (
        "private-ban-reason",
        "private-case-reason",
        "private-case-snapshot",
        "private-appeal-reason",
        "private-review-note",
        "unresolved-private-reason",
    ):
        assert secret not in serialized


def test_recent_events_limit_is_bounded(
    client: TestClient, admin: User,
) -> None:
    headers = _auth(admin)
    # 项目统一把 FastAPI 参数校验错误转换成 400 响应信封。
    assert client.get(f"{URL}?limit=0", headers=headers).status_code == 400
    assert client.get(f"{URL}?limit=21", headers=headers).status_code == 400
