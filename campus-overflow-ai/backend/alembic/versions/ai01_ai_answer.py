# AI 回答（需求语义：提问即自动 RAG 生成，独立卡片仅供参考）
# answers 表挂 AI 展示位：is_ai 标记 + 生成状态 + 来源清单 + 依据不足说明。
# AI 回答不计入回答数、不可采纳/投票（service 层拦截），评论区即「追问」线程。
import sqlalchemy as sa
from alembic import op

revision = "ai01_ai_answer"
down_revision = "kb01_course_materials"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 迁移链上存在「metadata 已建新列/只建最小基线表」的场景
    # （tests/test_wf04_case_default_migration、test_patrol_workflow_migration），
    # 按表/列存在性守卫，保持增量迁移可重复执行
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if not inspector.has_table("answers"):
        return
    existing = {column["name"] for column in inspector.get_columns("answers")}
    candidates = [
        sa.Column("is_ai", sa.Boolean(), nullable=False, server_default="0"),
        sa.Column("ai_status", sa.String(length=16), nullable=False, server_default=""),
        sa.Column("ai_sources", sa.JSON(), nullable=True),
        sa.Column("ai_note", sa.String(length=500), nullable=False, server_default=""),
    ]
    pending = [column for column in candidates if column.name not in existing]
    if not pending:
        return
    with op.batch_alter_table("answers") as batch:
        for column in pending:
            batch.add_column(column)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if not inspector.has_table("answers"):
        return
    existing = {column["name"] for column in inspector.get_columns("answers")}
    pending = [
        name for name in ("ai_note", "ai_sources", "ai_status", "is_ai") if name in existing
    ]
    if not pending:
        return
    with op.batch_alter_table("answers") as batch:
        for name in pending:
            batch.drop_column(name)
