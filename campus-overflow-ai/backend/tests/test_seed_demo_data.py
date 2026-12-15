"""演示数据播种脚本的数据契约：数量、覆盖度与助教归属必须与需求一致。"""

from scripts.seed_demo_data import (
    ASSISTANTS,
    COURSES,
    QUESTION_BANK,
    STUDENTS,
    plan_memberships,
)


def test_dataset_scale_matches_requirement() -> None:
    assert len(COURSES) == 8, "需要 8 门课程"
    assert len(STUDENTS) == 43, "需要 43 名学生"
    assert len(set(STUDENTS)) == 43, "学生账号不能重复"
    assert len(ASSISTANTS) == 3, "需要 3 名助教"


def test_assistants_are_students() -> None:
    """助教本身也是学生账号，必须包含在 43 人之内。"""
    assistants = {username for username, _ in ASSISTANTS}
    assert assistants <= set(STUDENTS)
    assert len(assistants) == 3
    assert {code for _, code in ASSISTANTS} <= {spec.code for spec in COURSES}


def test_question_bank_covers_every_course() -> None:
    """题库须覆盖全部 8 门课：只播种 4 门核心课会让其余课程首页空荡荡。

    数量约束用下限而非等值——后续按课程补题不应该逼着改测试，
    但覆盖度一旦缺课必须立刻失败。
    """
    total = sum(len(items) for items in QUESTION_BANK.values())
    assert total >= 50, f"问题总数至少 50，实际 {total}"
    assert set(QUESTION_BANK) == {spec.code for spec in COURSES}, "题库与课程表不一致"
    for code, items in QUESTION_BANK.items():
        assert len(items) >= 10, f"{code} 题量不足 10，实际 {len(items)}"
    titles = [title for items in QUESTION_BANK.values() for title, _ in items]
    assert len(set(titles)) == len(titles), "标题重复会让幂等去重误跳过"
    for items in QUESTION_BANK.values():
        for title, body in items:
            assert title and len(title) <= 100
            assert len(body) >= 40, f"正文过短：{title}"


def test_memberships_cover_every_course_and_assistant() -> None:
    mapping = plan_memberships()
    assert set(mapping) == set(STUDENTS)
    codes = {spec.code for spec in COURSES}
    assert set().union(*mapping.values()) == codes, "存在无人加入的空课程"

    per_course = {code: sum(1 for picked in mapping.values() if code in picked) for code in codes}
    assert min(per_course.values()) >= 10, f"有人数过少的课程：{per_course}"

    for username, code in ASSISTANTS:
        assert code in mapping[username], f"{username} 必须先加入 {code} 才能申请助教"
