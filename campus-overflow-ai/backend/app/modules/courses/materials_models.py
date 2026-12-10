# 教材知识库模型：课程教材（原件 + 状态）与教材切片（RAG 检索单元）
# 设计要点：原件落盘、切片入库；卡片/正文 Markdown 由 materials_catalog 生成，
# Agent 只读扫描该目录，不在库里二次存储正文（避免两套真值源）。
from datetime import datetime

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base
from app.modules.courses.materials_domain import STATUS_READY


class CourseMaterial(Base):
    """课程教材：一份上传的原件对应一条记录，checksum 用于同课程内去重。"""

    __tablename__ = "course_materials"
    __table_args__ = (
        # 同一课程同一内容只导入一次（换标题重传仍命中）
        UniqueConstraint("course_id", "checksum", name="uq_course_material_checksum"),
        Index("ix_course_materials_course_created", "course_id", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    course_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("courses.id"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    # 原始 MIME 与扩展名只作展示与排查，解析分支按扩展名判定
    mime: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    suffix: Mapped[str] = mapped_column(String(16), nullable=False, default="")
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    checksum: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    # 解析后的正文字数：切分前用于判断「这本书有没有内容」
    char_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    chunk_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # 教材对应的课程词表标签：卡片 metadata.tag_ids 必须落在可信词表内
    tag_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    # 知识目录文件名前缀（课程编码 slug + 教材 id），课程编码改过也能精确删除旧卡片
    catalog_prefix: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default=STATUS_READY, server_default=STATUS_READY
    )
    # 解析/建卡失败原因（脱敏，仅保留一句中文提示）
    error_message: Mapped[str | None] = mapped_column(String(300), nullable=True)
    uploaded_by: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id"), nullable=False, index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )


class CourseChunk(Base):
    """教材切片：切分后的检索单元，保留标题路径便于溯源与卡片摘要。"""

    __tablename__ = "course_chunks"
    __table_args__ = (
        UniqueConstraint("material_id", "seq", name="uq_course_chunk_seq"),
        Index("ix_course_chunks_course_material", "course_id", "material_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    material_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("course_materials.id", ondelete="CASCADE"), nullable=False, index=True
    )
    course_id: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    # 从 1 开始的切片序号，同时用于书签与卡片文件名
    seq: Mapped[int] = mapped_column(Integer, nullable=False)
    # 标题路径，如「第2章 线性表 > 2.3 链表」；纯文本无标题时为空串
    heading_path: Mapped[str] = mapped_column(String(500), nullable=False, default="")
    content: Mapped[str] = mapped_column(Text, nullable=False)
    char_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # 知识目录正文中的锚点 id（Agent 按书签限定读取段）
    bookmark: Mapped[str] = mapped_column(String(64), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False
    )
