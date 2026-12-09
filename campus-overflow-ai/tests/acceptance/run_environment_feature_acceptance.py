"""真实 HTTP 环境验收：覆盖本轮新增的前端闭环接口。"""
from __future__ import annotations

import json
import os
import time
from http.cookiejar import CookieJar
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import HTTPCookieProcessor, Request, build_opener, urlopen


BACKEND = os.environ.get("ACCEPTANCE_BACKEND", "http://127.0.0.1:8000").rstrip("/")
FRONTEND = os.environ.get("ACCEPTANCE_FRONTEND", "http://127.0.0.1:3000").rstrip("/")
PASSWORD = os.environ["ACCEPTANCE_TEST_PASSWORD"]
OUTPUT = Path(os.environ.get(
    "ACCEPTANCE_OUTPUT", "evidence-environment-features.json",
))
suffix = f"{int(time.time())}-{os.getpid()}"
checks: list[dict] = []


def request(method: str, path: str, token: str | None = None, body=None, base=BACKEND):
    headers = {"Content-Type": "application/json"} if body is not None else {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = json.dumps(body).encode() if body is not None else None
    req = Request(f"{base}{path}", method=method, headers=headers, data=data)
    started = time.perf_counter()
    try:
        with urlopen(req, timeout=20) as response:
            status = response.status
            payload = json.loads(response.read())
    except HTTPError as error:
        status = error.code
        payload = json.loads(error.read() or b"{}")
    except (URLError, TimeoutError, OSError):
        status = 599
        payload = {}
    return status, payload, round((time.perf_counter() - started) * 1000, 2)


def check(name: str, method: str, path: str, expected: set[int], token=None, body=None):
    status, payload, elapsed = request(method, path, token, body)
    passed = status in expected
    checks.append({
        "name": name,
        "method": method,
        "path": path,
        "status": status,
        "expected": sorted(expected),
        "passed": passed,
        "elapsed_ms": elapsed,
    })
    if not passed:
        raise RuntimeError(
            f"{name} failed: {method} {path} -> {status}; "
            f"response={json.dumps(payload, ensure_ascii=False)[:500]}"
        )
    return payload.get("data", payload)


def login(account: str) -> tuple[str, dict]:
    data = check(
        f"login:{account}", "POST", "/api/auth/login", {200},
        body={"account": account, "password": PASSWORD},
    )
    return data["access_token"], data["user"]


class BffSession:
    """独立 Cookie Jar 的 BFF 浏览器会话。"""

    def __init__(self) -> None:
        self.opener = build_opener(HTTPCookieProcessor(CookieJar()))

    def request(self, method: str, path: str, body=None):
        headers = {"Content-Type": "application/json"} if body is not None else {}
        data = json.dumps(body).encode() if body is not None else None
        req = Request(f"{FRONTEND}{path}", method=method, headers=headers, data=data)
        try:
            with self.opener.open(req, timeout=20) as response:
                raw = response.read()
                try:
                    return response.status, json.loads(raw)
                except json.JSONDecodeError:
                    return response.status, {"_text": raw.decode("utf-8", "replace")}
        except HTTPError as error:
            raw = error.read()
            try:
                return error.code, json.loads(raw)
            except json.JSONDecodeError:
                return error.code, {"_text": raw.decode("utf-8", "replace")}

    def login(self, account: str):
        return self.request("POST", "/api/backend/api/auth/login", {
            "account": account,
            "password": PASSWORD,
        })


def main() -> None:
    admin_token, _ = login("acceptance_admin")
    teacher_token, _ = login("acceptance_teacher_a")
    student_token, student = login("acceptance_student_a")

    overview = check("admin-overview", "GET", "/api/governance/overview", {200}, admin_token)
    assert {"users", "pending_cases", "pending_appeals"} <= set(overview)
    recent = check(
        "admin-recent-events", "GET", "/api/governance/recent-events?limit=5",
        {200}, admin_token,
    )
    assert len(recent["items"]) <= 5

    reputation = check(
        "user-reputation", "GET", f"/api/users/{student['id']}/reputation",
        {200}, student_token,
    )
    assert {
        "accepted_answer_count", "acceptance_rate", "week_delta",
    } <= set(reputation)
    popular = check(
        "user-hot-questions", "GET",
        f"/api/users/{student['id']}/questions?sort=hot&page=1&page_size=5",
        {200}, student_token,
    )
    assert set(popular) >= {"items", "total", "page", "page_size"}
    ranking = check(
        "ranking-acceptance-rate", "GET", "/api/reputation/rank?period=week",
        {200}, student_token,
    )
    if ranking["items"]:
        assert {
            "question_count", "answer_count", "acceptance_rate",
        } <= set(ranking["items"][0])

    mine = check(
        "teacher-courses", "GET", "/api/courses?mine=true&page=1&page_size=10",
        {200}, teacher_token,
    )
    course_id = mine["items"][0]["id"]
    tag_name = f"[ACCEPTANCE-ENV] official-{suffix}"
    first_tag = check(
        "official-tag-create", "POST", f"/api/courses/{course_id}/official-tags",
        {200}, teacher_token, {"name": tag_name},
    )
    second_tag = check(
        "official-tag-idempotent", "POST",
        f"/api/courses/{course_id}/official-tags",
        {200}, teacher_token, {"name": tag_name},
    )
    assert first_tag["id"] == second_tag["id"]
    detail = check(
        "course-detail-official-tag", "GET", f"/api/courses/{course_id}",
        {200}, student_token,
    )
    assert any(tag["id"] == first_tag["id"] for tag in detail["aggregates"]["tags"])

    check(
        "course-close", "PATCH", f"/api/courses/{course_id}",
        {200}, teacher_token, {"status": "closed"},
    )
    check(
        "course-reopen", "PATCH", f"/api/courses/{course_id}",
        {200}, teacher_token, {"status": "active"},
    )
    check(
        "class-change-list", "GET", "/api/class-changes?status=pending",
        {200}, teacher_token,
    )

    course = check(
        "course-join-state", "GET", f"/api/courses/{course_id}",
        {200}, student_token,
    )
    if not course["joined"]:
        check(
            "course-join", "POST", f"/api/courses/{course_id}/join",
            {200, 400}, student_token,
        )
    created_question = check(
        "question-create-for-teacher-case", "POST", "/api/questions",
        {200}, student_token,
        {
            "title": f"[ACCEPTANCE-ENV] teacher case {suffix}",
            "body": "用于真实环境教师课程范围治理验收。",
            "course_id": course_id,
        },
    )
    case = check(
        "teacher-case-create", "POST", "/api/governance/teacher/cases",
        {200}, teacher_token,
        {
            "target_type": "question",
            "target_id": created_question["id"],
            "reason": "[ACCEPTANCE-ENV] teacher moderation",
        },
    )
    case_list = check(
        "teacher-case-list", "GET",
        "/api/governance/teacher/cases?status=pending&page=1&page_size=20",
        {200}, teacher_token,
    )
    assert any(item["id"] == case["id"] for item in case_list["items"])
    check(
        "teacher-case-detail", "GET",
        f"/api/governance/teacher/cases/{case['id']}", {200}, teacher_token,
    )
    resolved = check(
        "teacher-case-hide", "POST",
        f"/api/governance/teacher/cases/{case['id']}/resolve",
        {200}, teacher_token,
        {"decision": "hide", "manager_feedback": "[ACCEPTANCE-ENV] hide verified"},
    )
    assert resolved["status"] == "executed"
    resolved_cases = check(
        "teacher-case-resolved-list", "GET",
        "/api/governance/teacher/cases?status=resolved",
        {200}, teacher_token,
    )
    assert any(item["id"] == case["id"] for item in resolved_cases["items"])

    student_b_token, student_b = login("acceptance_student_b")
    check(
        "member-ensure-join", "POST", f"/api/courses/{course_id}/join",
        {200, 400}, student_b_token,
    )
    check(
        "teacher-remove-member", "DELETE",
        f"/api/courses/{course_id}/members/{student_b['id']}",
        {200}, teacher_token,
    )

    ban_name = f"acceptance_env_ban_{suffix}".replace("-", "_")
    check(
        "temp-ban-user-register", "POST", "/api/auth/register",
        {200}, body={
            "username": ban_name,
            "email": f"{ban_name}@example.com",
            "password": PASSWORD,
        },
    )
    users = check(
        "temp-ban-user-lookup", "GET",
        f"/api/users?keyword={ban_name}&page=1&page_size=10",
        {200}, admin_token,
    )
    target = users["items"][0]
    banned = check(
        "temp-ban-set", "POST", f"/api/users/{target['id']}/ban",
        {200}, admin_token,
        {"reason": "[ACCEPTANCE-ENV] temporary ban", "duration_days": 1},
    )
    assert banned["banned_until"]
    check(
        "temp-ban-unban", "POST", f"/api/users/{target['id']}/unban",
        {200}, admin_token,
    )

    admin_bff = BffSession()
    teacher_bff = BffSession()
    student_bff = BffSession()
    for name, session, account in (
        ("bff-admin-login", admin_bff, "acceptance_admin"),
        ("bff-teacher-login", teacher_bff, "acceptance_teacher_a"),
        ("bff-student-login", student_bff, "acceptance_student_a"),
    ):
        status, payload = session.login(account)
        checks.append({
            "name": name,
            "method": "POST",
            "path": "/api/backend/api/auth/login",
            "status": status,
            "expected": [200],
            "passed": status == 200 and payload.get("code") == 200,
            "elapsed_ms": None,
            "note": "independent-cookie-jar",
        })
        if status != 200:
            raise RuntimeError(f"{name} failed: {payload}")

    for name, session, path, expected in (
        ("bff-student-me", student_bff, "/api/backend/api/users/me", {200}),
        ("bff-admin-overview", admin_bff, "/api/backend/api/governance/overview", {200}),
        ("bff-student-overview-forbidden", student_bff,
         "/api/backend/api/governance/overview", {403}),
        ("bff-teacher-cases", teacher_bff,
         "/api/backend/api/governance/teacher/cases?status=pending", {200}),
        ("bff-student-teacher-cases-forbidden", student_bff,
         "/api/backend/api/governance/teacher/cases?status=pending", {403}),
        ("bff-admin-page", admin_bff, "/admin", {200}),
    ):
        status, payload = session.request("GET", path)
        checks.append({
            "name": name,
            "method": "GET",
            "path": path,
            "status": status,
            "expected": sorted(expected),
            "passed": status in expected,
            "elapsed_ms": None,
            "note": "independent-cookie-jar",
        })
        if status not in expected:
            raise RuntimeError(f"{name} failed: {status} {payload}")

    status, payload, elapsed = request("GET", "/api/health", base=FRONTEND)
    health_ok = status == 200 and payload.get("data") == {
        "frontend": "up", "backend": "up", "agent": "up",
    }
    checks.append({
        "name": "production-health-chain",
        "method": "GET",
        "path": "/api/health",
        "status": status,
        "expected": [200],
        "passed": health_ok,
        "elapsed_ms": elapsed,
    })
    if not health_ok:
        raise RuntimeError(f"production health failed: {payload}")

    result = {
        "backend": BACKEND,
        "frontend": FRONTEND,
        "cases": len(checks),
        "passed": sum(item["passed"] for item in checks),
        "failed": sum(not item["passed"] for item in checks),
        "checks": checks,
    }
    OUTPUT.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({
        "cases": result["cases"],
        "passed": result["passed"],
        "failed": result["failed"],
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
