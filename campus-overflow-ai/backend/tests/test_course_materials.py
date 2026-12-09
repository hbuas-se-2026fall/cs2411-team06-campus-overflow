"""教材知识库：上传 → 解析 → 切分 → 建卡 → 权限 → 删除的端到端用例。"""

import json
import secrets

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, hash_password
from app.modules.courses.materials_models import CourseChunk, CourseMaterial
from app.modules.courses.models import Course, CourseMember
from app.modules.identity.models import User

PASSWORD = secrets.token_urlsafe(12)

CHAPTER = """# 数据结构教材

## 第1章 绪论

数据结构研究数据的逻辑结构与存储结构。算法是解决问题的步骤序列，
衡量算法好坏通常看时间复杂度和空间复杂度两个方面。

常见的时间复杂度有常数阶、线性阶、平方阶与对数阶。分析算法时忽略常数因子，
只保留最高阶项，这称为大 O 记法。

## 第2章 线性表

线性表是最常用的数据结构，元素之间存在一对一的线性关系。顺序表用连续内存存放，
链表用指针把离散的结点串起来，两者的插入删除代价差异明显。

## 第3章 栈与队列

栈是后进先出的线性表，只允许在表尾插入和删除。队列是先进先出，入队在队尾、
出队在队首。两者都可以用顺序表或链表实现。
"""


def _user(db: Session, name: str, role: str = "student") -> User:
    user = User(
        username=name, email=f"{name}@example.com",
        password_hash=hash_password(PASSWORD), role=role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def _auth(user: User) -> dict[str, str]:
    return {"Authorization": f"Bearer {create_access_token(user.id, user.role)}"}


def _course(db: Session, code: str, teacher_id: int) -> Course:
    course = Course(name=f"课程{code}", code=code, teacher_id=teacher_id)
    db.add(course)
    db.commit()
    db.refresh(course)
    return course


@pytest.fixture
def kb_root(tmp_path, monkeypatch):
    """教材落盘与知识目录都切到临时目录，避免污染仓库。"""
    materials = tmp_path / "materials"
    knowledge = tmp_path / "knowledge"
    knowledge.mkdir()
    monkeypatch.setattr(settings, "materials_root", str(materials))
    monkeypatch.setattr(settings, "knowledge_root", str(knowledge))
    return knowledge


def _upload(client: TestClient, user: User, course_id: int, name: str, body: bytes,
            title: str | None = None):
    data = {"title": title} if title else None
    return client.post(
        f"/api/courses/{course_id}/materials",
        headers=_auth(user),
        files={"file": (name, body, "text/markdown")},
        data=data,
    )


def test_teacher_import_builds_chunks_and_cards(client: TestClient, db_session: Session, kb_root):
    teacher = _user(db_session, "kb_teacher", "teacher")
    course = _course(db_session, "CS101", teacher.id)

    response = _upload(client, teacher, course.id, "数据结构.md", CHAPTER.encode("utf-8"))
    assert response.status_code == 200, response.text
    data = response.json()["data"]
    assert data["material"]["status"] == "indexed"
    assert data["material"]["chunk_count"] >= 3
    assert data["catalog"]["written"] == data["material"]["chunk_count"]
    assert data["stats"]["material_count"] == 1
    assert data["warnings"] == []

    # 每张卡片恰好三个二级标题，且正文含书签与指回卡片的链接
    cards = sorted((kb_root / "cards").glob("*.md"))
    assert len(cards) == data["material"]["chunk_count"]
    for card_path in cards:
        text = card_path.read_text(encoding="utf-8").strip()
        parts = text.split("\n## ")
        assert len(parts) == 3, text
        assert parts[0].startswith("## 领域名称")
        metadata = parts[1].split("```json\n", 1)[1].split("\n```", 1)[0]
        parsed = json.loads(metadata)
        assert parsed["course_id"] == course.id
        assert parsed["source"]["kind"] == "textbook"
        body_path = kb_root / parsed["body"]["path"]
        body = body_path.read_text(encoding="utf-8")
        assert f'<a id="{parsed["body"]["bookmark"]}"></a>' in body
        assert f"../cards/{card_path.name}" in body


def test_import_records_heading_path(
    client: TestClient, db_session: Session, kb_root,
):
    teacher = _user(db_session, "kb_heading", "teacher")
    course = _course(db_session, "CS102", teacher.id)

    response = _upload(client, teacher, course.id, "数据结构.md", CHAPTER.encode("utf-8"))
    assert response.status_code == 200, response.text

    headings = [chunk["heading_path"] for chunk in response.json()["data"]["chunks"]]
    assert any("第1章 绪论" in item for item in headings)
    assert any("第2章 线性表" in item for item in headings)


def test_duplicate_upload_is_idempotent(client: TestClient, db_session: Session, kb_root):
    teacher = _user(db_session, "kb_dup", "teacher")
    course = _course(db_session, "CS103", teacher.id)
    body = CHAPTER.encode("utf-8")

    first = _upload(client, teacher, course.id, "数据结构.md", body)
    second = _upload(client, teacher, course.id, "数据结构-副本.md", body)

    assert first.status_code == 200 and second.status_code == 200
    assert second.json()["data"]["material"]["id"] == first.json()["data"]["material"]["id"]
    assert "此前已导入" in second.json()["data"]["warnings"][0]
    assert db_session.query(CourseMaterial).count() == 1


def test_student_can_read_but_not_import(client: TestClient, db_session: Session, kb_root):
    teacher = _user(db_session, "kb_owner", "teacher")
    student = _user(db_session, "kb_student")
    course = _course(db_session, "CS104", teacher.id)
    db_session.add(CourseMember(course_id=course.id, user_id=student.id))
    db_session.commit()
    _upload(client, teacher, course.id, "数据结构.md", CHAPTER.encode("utf-8"))

    read = client.get(f"/api/courses/{course.id}/materials", headers=_auth(student))
    assert read.status_code == 200
    assert read.json()["data"]["stats"]["chunk_count"] >= 3

    denied = _upload(client, student, course.id, "x.md", CHAPTER.encode("utf-8"))
    assert denied.status_code == 403


def test_non_member_cannot_list_materials(client: TestClient, db_session: Session, kb_root):
    teacher = _user(db_session, "kb_owner2", "teacher")
    outsider = _user(db_session, "kb_outsider")
    course = _course(db_session, "CS105", teacher.id)
    _upload(client, teacher, course.id, "数据结构.md", CHAPTER.encode("utf-8"))

    response = client.get(f"/api/courses/{course.id}/materials", headers=_auth(outsider))
    assert response.status_code == 403


def test_unsupported_suffix_is_rejected(client: TestClient, db_session: Session, kb_root):
    teacher = _user(db_session, "kb_suffix", "teacher")
    course = _course(db_session, "CS106", teacher.id)

    response = _upload(client, teacher, course.id, "教案.docx", b"whatever-bytes")
    assert response.status_code == 415
    assert "暂不支持" in response.json()["message"]


def test_chunks_endpoint_paginates(client: TestClient, db_session: Session, kb_root):
    teacher = _user(db_session, "kb_page", "teacher")
    course = _course(db_session, "CS107", teacher.id)
    imported = _upload(client, teacher, course.id, "数据结构.md", CHAPTER.encode("utf-8"))
    material_id = imported.json()["data"]["material"]["id"]

    page = client.get(
        f"/api/courses/{course.id}/materials/{material_id}/chunks?offset=1&limit=1",
        headers=_auth(teacher),
    )
    assert page.status_code == 200
    payload = page.json()["data"]
    assert payload["total"] == imported.json()["data"]["material"]["chunk_count"]
    assert len(payload["items"]) == 1
    assert payload["items"][0]["seq"] == 2
    assert payload["items"][0]["bookmark"].startswith(f"c-{material_id}-")


def test_delete_material_removes_cards_and_chunks(client: TestClient, db_session: Session, kb_root):
    teacher = _user(db_session, "kb_del", "teacher")
    course = _course(db_session, "CS108", teacher.id)
    imported = _upload(client, teacher, course.id, "数据结构.md", CHAPTER.encode("utf-8"))
    material_id = imported.json()["data"]["material"]["id"]
    assert list((kb_root / "cards").glob("*.md"))

    removed = client.delete(
        f"/api/courses/{course.id}/materials/{material_id}", headers=_auth(teacher)
    )
    assert removed.status_code == 200
    assert removed.json()["data"]["material_count"] == 0
    assert db_session.query(CourseMaterial).count() == 0
    assert db_session.query(CourseChunk).count() == 0
    assert list((kb_root / "cards").glob("*.md")) == []


def test_rebuild_regenerates_chunks(client: TestClient, db_session: Session, kb_root):
    teacher = _user(db_session, "kb_rebuild", "teacher")
    course = _course(db_session, "CS109", teacher.id)
    imported = _upload(client, teacher, course.id, "数据结构.md", CHAPTER.encode("utf-8"))
    material_id = imported.json()["data"]["material"]["id"]

    rebuilt = client.post(
        f"/api/courses/{course.id}/materials/{material_id}/rebuild", headers=_auth(teacher)
    )
    assert rebuilt.status_code == 200, rebuilt.text
    before = imported.json()["data"]
    after = rebuilt.json()["data"]
    assert after["material"]["chunk_count"] == before["material"]["chunk_count"]
    assert after["catalog"]["written"] == before["catalog"]["written"]


def test_plain_text_uses_pseudo_headings(client: TestClient, db_session: Session, kb_root):
    teacher = _user(db_session, "kb_txt", "teacher")
    course = _course(db_session, "CS110", teacher.id)
    body = (
        "第1章 操作系统概述\n\n"
        "操作系统管理处理器、内存、文件与设备，向上提供系统调用接口，"
        "向下屏蔽硬件差异，是应用程序与硬件之间的桥梁。从资源管理角度看，"
        "操作系统需要完成处理机分配、内存回收、文件组织与外设驱动四类工作。\n\n"
        "第2章 进程管理\n\n"
        "进程是资源分配的基本单位，线程是调度的基本单位，二者共享地址空间，"
        "进程切换需要保存现场，代价明显高于线程切换。进程之间通过信号量、"
        "管道与消息队列通信，同步不当会引发死锁，需要按序申请资源加以避免。\n"
    )
    response = _upload(client, teacher, course.id, "操作系统.txt", body.encode("utf-8"))
    assert response.status_code == 200, response.text
    headings = [chunk["heading_path"] for chunk in response.json()["data"]["chunks"]]
    assert any("第1章 操作系统概述" in item for item in headings)


def test_reimport_after_delete_reuses_tag(client: TestClient, db_session: Session, kb_root):
    """删除后重新导入同名教材：必须复用已有标签，且不能被标签侧的 rollback 吞掉切片。"""
    teacher = _user(db_session, "kb_reimport", "teacher")
    course = _course(db_session, "CS111", teacher.id)
    body = CHAPTER.encode("utf-8")

    first = _upload(client, teacher, course.id, "数据结构.md", body)
    assert first.status_code == 200, first.text
    material_id = first.json()["data"]["material"]["id"]
    tag_id = first.json()["data"]["material"]["tag_id"]
    assert tag_id is not None

    removed = client.delete(
        f"/api/courses/{course.id}/materials/{material_id}", headers=_auth(teacher)
    )
    assert removed.status_code == 200

    second = _upload(client, teacher, course.id, "数据结构.md", body)
    assert second.status_code == 200, second.text
    data = second.json()["data"]
    assert data["material"]["tag_id"] == tag_id
    assert data["material"]["chunk_count"] == first.json()["data"]["material"]["chunk_count"]
    assert data["material"]["status"] == "indexed"
