import secrets

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.modules.governance.models import ModerationCase
from app.modules.identity.models import User

PASSWORD = secrets.token_urlsafe(12)


def _user(db: Session, username: str, role: str) -> User:
    user = User(
        username=username,
        email=f"{username}@example.com",
        password_hash=hash_password(PASSWORD),
        role=role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def _login(client: TestClient, username: str) -> str:
    return client.post(
        "/api/auth/login",
        json={"account": username, "password": PASSWORD},
    ).json()["data"]["access_token"]


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_teacher_case_scope_lifecycle_and_resolution(
    client: TestClient, db_session: Session,
) -> None:
    teacher = _user(db_session, "tm_teacher", "teacher")
    other_teacher = _user(db_session, "tm_other", "teacher")
    student = _user(db_session, "tm_student", "student")
    teacher_token = _login(client, teacher.username)
    other_teacher_token = _login(client, other_teacher.username)
    student_token = _login(client, student.username)

    course = client.post(
        "/api/courses",
        json={"name": "教师治理课", "code": "TM101"},
        headers=_auth(teacher_token),
    ).json()["data"]
    client.post(f"/api/courses/{course['id']}/join", headers=_auth(student_token))
    question = client.post(
        "/api/questions",
        json={"title": "待处置问题", "body": "正文", "course_id": course["id"]},
        headers=_auth(student_token),
    ).json()["data"]

    created = client.post(
        "/api/governance/teacher/cases",
        json={
            "target_type": "question",
            "target_id": question["id"],
            "reason": "课程内不当内容",
        },
        headers=_auth(teacher_token),
    )
    assert created.status_code == 200
    case = created.json()["data"]
    assert case["source"] == "teacher" and case["status"] == "pending"

    listed = client.get(
        "/api/governance/teacher/cases",
        params={"status": "pending"},
        headers=_auth(teacher_token),
    )
    assert listed.status_code == 200
    data = listed.json()["data"]
    assert data["total"] == 1
    assert data["items"][0]["course_id"] == course["id"]
    assert data["items"][0]["course_name"] == "教师治理课"

    assert client.get(
        f"/api/governance/teacher/cases/{case['id']}", headers=_auth(other_teacher_token)
    ).status_code == 403
    assert client.post(
        f"/api/governance/teacher/cases/{case['id']}/resolve",
        json={"decision": "hide", "manager_feedback": "越权尝试"},
        headers=_auth(other_teacher_token),
    ).status_code == 403
    assert client.get(
        "/api/governance/teacher/cases", headers=_auth(student_token)
    ).status_code == 403

    resolved = client.post(
        f"/api/governance/teacher/cases/{case['id']}/resolve",
        json={"decision": "hide", "manager_feedback": "课程内可见性处置"},
        headers=_auth(teacher_token),
    )
    assert resolved.status_code == 200
    assert resolved.json()["data"]["status"] == "executed"

    resolved_list = client.get(
        "/api/governance/teacher/cases",
        params={"status": "resolved"},
        headers=_auth(teacher_token),
    ).json()["data"]
    assert resolved_list["total"] == 1
    assert resolved_list["items"][0]["id"] == case["id"]


def test_teacher_cases_page_after_unrelated_history_and_deny_foreign_course(
    client: TestClient, db_session: Session,
) -> None:
    teacher = _user(db_session, "tm_page_teacher", "teacher")
    other_teacher = _user(db_session, "tm_page_other", "teacher")
    student = _user(db_session, "tm_page_student", "student")
    teacher_token = _login(client, teacher.username)
    other_teacher_token = _login(client, other_teacher.username)
    student_token = _login(client, student.username)

    course = client.post(
        "/api/courses",
        json={"name": "教师分页课", "code": "TM102"},
        headers=_auth(teacher_token),
    ).json()["data"]
    other_course = client.post(
        "/api/courses",
        json={"name": "其他教师课", "code": "TM103"},
        headers=_auth(other_teacher_token),
    ).json()["data"]
    client.post(f"/api/courses/{course['id']}/join", headers=_auth(student_token))
    client.post(f"/api/courses/{other_course['id']}/join", headers=_auth(student_token))
    question = client.post(
        "/api/questions",
        json={"title": "本课目标", "body": "正文", "course_id": course["id"]},
        headers=_auth(student_token),
    ).json()["data"]
    other_question = client.post(
        "/api/questions",
        json={"title": "其他课程噪声", "body": "正文", "course_id": other_course["id"]},
        headers=_auth(student_token),
    ).json()["data"]
    case = client.post(
        "/api/governance/teacher/cases",
        json={"target_type": "question", "target_id": question["id"], "reason": "目标工单"},
        headers=_auth(teacher_token),
    ).json()["data"]
    db_session.bulk_insert_mappings(ModerationCase, [
        {
            "target_type": "question", "target_id": other_question["id"],
            "risk_level": "low", "source": "agent", "reason": "范围外噪声",
            "status": "pending",
        }
        for _ in range(1001)
    ])
    db_session.commit()

    listed = client.get(
        "/api/governance/teacher/cases",
        params={"status": "pending", "page": 1, "page_size": 20},
        headers=_auth(teacher_token),
    ).json()["data"]
    assert listed["total"] == 1
    assert [item["id"] for item in listed["items"]] == [case["id"]]

    foreign = client.get(
        "/api/governance/teacher/cases",
        params={"course_id": other_course["id"]},
        headers=_auth(teacher_token),
    ).json()["data"]
    assert foreign["total"] == 0
    assert foreign["items"] == []
