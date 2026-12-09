"""教师工单并发建单：仅真实 MySQL 空库提供行锁证据。"""
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from sqlalchemy import text
from test_governance_execution_concurrency import isolated_mysql as isolated_mysql  # noqa: F401

from app.modules.courses.models import Course
from app.modules.governance import service_admin
from app.modules.governance.models import ModerationCase
from app.modules.identity.models import User
from app.modules.qa.models import Question


def test_concurrent_teacher_case_creation_returns_one_open_case(isolated_mysql) -> None:
    sessions = isolated_mysql
    with sessions() as db:
        teacher = User(
            username="teacher_case_race", email="teacher_case_race@example.com",
            password_hash="unused", role="teacher",
        )
        student = User(
            username="student_case_race", email="student_case_race@example.com",
            password_hash="unused", role="student",
        )
        db.add_all([teacher, student])
        db.flush()
        course = Course(
            name="并发治理课", code="RACE101", teacher_id=teacher.id,
        )
        db.add(course)
        db.flush()
        question = Question(
            title="并发建单目标", body="正文", course_id=course.id,
            author_id=student.id,
        )
        db.add(question)
        db.commit()
        teacher_id, question_id = teacher.id, question.id

    barrier = Barrier(2, timeout=10)

    def create():
        with sessions() as db:
            db.execute(text("SET SESSION innodb_lock_wait_timeout=10"))
            barrier.wait()
            return service_admin.create_teacher_case(
                db, teacher_id, "teacher", "question", question_id, "并发重复建单",
            )

    with ThreadPoolExecutor(max_workers=2) as pool:
        cases = list(pool.map(lambda _: create(), range(2)))

    assert cases[0].id == cases[1].id
    with sessions() as db:
        assert db.query(ModerationCase).filter(
            ModerationCase.target_type == "question",
            ModerationCase.target_id == question_id,
            ModerationCase.status == "pending",
        ).count() == 1
