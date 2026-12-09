# 教材知识库数据访问：教材与切片两张表，只被 materials_service 调用
# 分层基线 D-2：本文件是教材子域唯一允许 import models 的地方；出参一律 schemas。
# 事务约定 D-8：本层只 flush 不 commit，事务边界在 service 用例层。
from sqlalchemy import case, func
from sqlalchemy.orm import Session

from app.modules.courses.materials_models import CourseChunk, CourseMaterial
from app.modules.courses.materials_schemas import (
    MaterialChunkResponse,
    MaterialResponse,
    MaterialStatsResponse,
)


def get_material(
    db: Session, course_id: int, material_id: int, *, for_update: bool = False,
) -> MaterialResponse | None:
    material = db.query(CourseMaterial).filter(
        CourseMaterial.id == material_id, CourseMaterial.course_id == course_id,
    )
    if for_update:
        material = material.with_for_update()
    row = material.first()
    return MaterialResponse.model_validate(row) if row else None


def find_by_checksum(db: Session, course_id: int, checksum: str) -> MaterialResponse | None:
    """同课程同内容只留一份：重传命中时返回既有记录由 service 决定幂等返回。"""
    row = db.query(CourseMaterial).filter(
        CourseMaterial.course_id == course_id, CourseMaterial.checksum == checksum,
    ).first()
    return MaterialResponse.model_validate(row) if row else None


def list_materials(db: Session, course_id: int) -> list[MaterialResponse]:
    rows = db.query(CourseMaterial).filter(
        CourseMaterial.course_id == course_id,
    ).order_by(CourseMaterial.created_at.desc(), CourseMaterial.id.desc()).all()
    return [MaterialResponse.model_validate(row) for row in rows]


def create_material(
    db: Session,
    *,
    course_id: int,
    title: str,
    filename: str,
    mime: str,
    suffix: str,
    size_bytes: int,
    checksum: str,
    char_count: int,
    catalog_prefix: str,
    uploaded_by: int,
) -> MaterialResponse:
    row = CourseMaterial(
        course_id=course_id,
        title=title,
        filename=filename,
        mime=mime,
        suffix=suffix,
        size_bytes=size_bytes,
        checksum=checksum,
        char_count=char_count,
        catalog_prefix=catalog_prefix,
        uploaded_by=uploaded_by,
    )
    db.add(row)
    db.flush()
    return MaterialResponse.model_validate(row)


def update_material(
    db: Session,
    material_id: int,
    *,
    status: str | None = None,
    error_message: str | None = None,
    chunk_count: int | None = None,
    tag_id: int | None = None,
    catalog_prefix: str | None = None,
) -> MaterialResponse:
    row = db.get(CourseMaterial, material_id)
    if row is None:
        raise LookupError(f"教材不存在：{material_id}")
    if status is not None:
        row.status = status
    if error_message is not None:
        row.error_message = error_message
    if chunk_count is not None:
        row.chunk_count = chunk_count
    if tag_id is not None:
        row.tag_id = tag_id
    if catalog_prefix is not None:
        row.catalog_prefix = catalog_prefix
    db.flush()
    return MaterialResponse.model_validate(row)


def replace_chunks(
    db: Session, material_id: int, course_id: int, rows: list[tuple[int, str, str, str, int]],
) -> int:
    """重建切片：先删旧行再写新行，保证 seq 不重复（rows: seq/heading/content/bookmark/chars）。"""
    delete_chunks(db, material_id)
    for seq, heading_path, content, bookmark, char_count in rows:
        db.add(CourseChunk(
            material_id=material_id,
            course_id=course_id,
            seq=seq,
            heading_path=heading_path,
            content=content,
            bookmark=bookmark,
            char_count=char_count,
        ))
    db.flush()
    return len(rows)


def delete_chunks(db: Session, material_id: int) -> None:
    db.query(CourseChunk).filter(CourseChunk.material_id == material_id).delete(
        synchronize_session=False
    )
    db.flush()


def list_chunks(
    db: Session, material_id: int, offset: int = 0, limit: int = 50,
) -> list[MaterialChunkResponse]:
    rows = db.query(CourseChunk).filter(
        CourseChunk.material_id == material_id,
    ).order_by(CourseChunk.seq.asc()).offset(offset).limit(limit).all()
    return [MaterialChunkResponse.model_validate(row) for row in rows]


def count_chunks(db: Session, material_id: int) -> int:
    return int(db.query(func.count(CourseChunk.id)).filter(
        CourseChunk.material_id == material_id,
    ).scalar() or 0)


def course_stats(db: Session, course_id: int) -> MaterialStatsResponse:
    """课程知识库概况：教材数、切片总数、已建卡教材数。"""
    materials, chunks, indexed = db.query(
        func.count(CourseMaterial.id),
        func.coalesce(func.sum(CourseMaterial.chunk_count), 0),
        func.coalesce(func.sum(
            case((CourseMaterial.status == "indexed", 1), else_=0)
        ), 0),
    ).filter(CourseMaterial.course_id == course_id).one()
    return MaterialStatsResponse(
        course_id=course_id,
        material_count=int(materials or 0),
        chunk_count=int(chunks or 0),
        indexed_count=int(indexed or 0),
    )


def delete_material(db: Session, material_id: int) -> None:
    db.query(CourseChunk).filter(CourseChunk.material_id == material_id).delete(
        synchronize_session=False
    )
    db.query(CourseMaterial).filter(CourseMaterial.id == material_id).delete(
        synchronize_session=False
    )
    db.flush()
