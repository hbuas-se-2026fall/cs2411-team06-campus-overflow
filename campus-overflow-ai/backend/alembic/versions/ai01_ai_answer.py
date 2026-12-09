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
    # 迁移链上存在只建了最小基线表的场景（tests/test_wf04_case_default_migration），
    # answers 不存在时跳过，不阻塞 upgrade head
    if not sa.inspect(op.get_bind()).has_table("answers"):
        return
    with op.batch_alter_table("answers") as batch:
        batch.add_column(sa.Column("is_ai", sa.Boolean(), nullable=False, server_default="0"))
        batch.add_column(sa.Column("ai_status", sa.String(length=16), nullable=False, server_default=""))
        batch.add_column(sa.Column("ai_sources", sa.JSON(), nullable=True))
        batch.add_column(sa.Column("ai_note", sa.String(length=500), nullable=False, server_default=""))


def downgrade() -> None:
    if not sa.inspect(op.get_bind()).has_table("answers"):
        return
    with op.batch_alter_table("answers") as batch:
        batch.drop_column("ai_note")
        batch.drop_column("ai_sources")
        batch.drop_column("ai_status")
        batch.drop_column("is_ai")
