"""治理沙箱说明只允许 active 管理员读取。"""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token
from app.modules.identity.models import User

URL = "/api/governance/agent/sandboxes"


def _user(db: Session, username: str, role: str, status: str = "active") -> User:
    user = User(
        username=username,
        email=f"{username}@example.com",
        password_hash="unused",
        role=role,
        status=status,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def _auth(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id, user.role)}"}


def test_agent_sandboxes_require_active_admin(
    client: TestClient, db_session: Session,
) -> None:
    student = _user(db_session, "sandbox_student", "student")
    banned_admin = _user(db_session, "sandbox_banned_admin", "admin", "banned")
    active_admin = _user(db_session, "sandbox_admin", "admin")

    assert client.get(URL).status_code == 401
    assert client.get(URL, headers=_auth(student)).status_code == 403
    assert client.get(URL, headers=_auth(banned_admin)).status_code == 403

    response = client.get(URL, headers=_auth(active_admin))
    assert response.status_code == 200, response.text
    payload = response.json()["data"]
    keys = [item["key"] for item in payload["items"]]
    assert keys[:2] == ["database-test", "mcp-isolated"]
    # 治理助手的运行环境由路由 Agent 与多智能体沙箱卡片组成
    assert [key for key in keys if key.startswith("router-agent-")] == [
        "router-agent-1", "router-agent-2", "router-agent-3",
    ]
    assert [key for key in keys if key.startswith("mul-agent-")] == [
        f"mul-agent-{index}" for index in range(1, 6)
    ]
    names = [item["name"] for item in payload["items"]]
    assert "ROUTER AGENT1" in names and "MUL AGENT5" in names
    assert all(item["mode"] == "manual" for item in payload["items"])
    assert "8790" not in response.text
