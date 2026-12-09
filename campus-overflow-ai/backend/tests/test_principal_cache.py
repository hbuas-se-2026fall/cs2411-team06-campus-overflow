# 主体鉴权：token_version 与角色/状态每次从数据库读取，不依赖进程内缓存。
# 保留本文件覆盖"直接改库后立即生效"与"封禁后旧令牌立即失效"。
import secrets

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token
from app.modules.identity.models import User

TEST_PASSWORD = secrets.token_urlsafe(12)


def _user(db: Session, username: str, role: str = "student") -> User:
    user = User(
        username=username, email=f"{username}@example.com",
        password_hash=TEST_PASSWORD, role=role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def _auth(user: User) -> dict:
    return {"Authorization": f"Bearer {create_access_token(user.id, user.role)}"}


def test_principal_reflects_db_change_without_explicit_invalidation(
    client: TestClient, db_session: Session
) -> None:
    """审查 P0-3 复审：鉴权不走进程内缓存，绕过服务直接改库后下一次请求立即生效。"""
    student = _user(db_session, "cache_student")
    headers = _auth(student)
    url = "/api/governance/overview"

    assert client.get(url, headers=headers).status_code == 403

    # 绕过服务直接改库：不调用任何缓存失效钩子，下一次请求也必须读到新角色
    student.role = "admin"
    db_session.commit()
    assert client.get(url, headers=headers).status_code == 200


def test_ban_user_invalidates_cached_principal(
    client: TestClient, db_session: Session
) -> None:
    student = _user(db_session, "cache_banned")
    admin = _user(db_session, "cache_admin", "admin")
    headers = _auth(student)
    me_url = "/api/users/me"

    # 先请求一次，确保 principal 已进缓存
    assert client.get(me_url, headers=headers).status_code == 200

    resp = client.post(
        f"/api/users/{student.id}/ban",
        json={"reason": "缓存失效测试"},
        headers=_auth(admin),
    )
    assert resp.status_code == 200

    assert client.get(me_url, headers=headers).status_code == 403
