"""教材知识库业务层：上传 → 解析 → 切分 → 建卡 → 课程词表绑定。

分层基线：本层不 import ORM；跨模块只调用公开 service 函数（D-5）。
真值源约定：原件字节落盘 + 切片入库；知识目录的 Markdown 卡片是可重建的投影，
删除或重建教材时按 catalog_prefix 精确回收，避免残留卡片被 Agent 继续检索到。
"""
import hashlib
import logging
from pathlib import Path

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.domain_error import DomainError
from app.modules.courses import domain, materials_catalog, materials_domain, materials_repository
from app.modules.courses import service as courses_service
from app.modules.courses.materials_chunker import chunk_document
from app.modules.courses.materials_domain import (
    STATUS_FAILED,
    STATUS_INDEXED,
    STATUS_READY,
    SUFFIX_MARKDOWN,
)
from app.modules.courses.materials_extract import (
    PdfDependencyMissingError,
    extract_text,
)
from app.modules.courses.materials_schemas import (
    MaterialCatalogReport,
    MaterialChunkPage,
    MaterialImportResponse,
    MaterialListResponse,
    MaterialResponse,
    MaterialStatsResponse,
)
from app.modules.governance import service_learning as governance_learning
from app.modules.qa import service as qa_service

logger = logging.getLogger("app.materials")

# backend/ 目录：相对路径的落盘根目录按它解析，避免依赖进程 CWD
_BASE_DIR = Path(__file__).resolve().parents[3]
_TAG_NAME_MAX = 50
_CHUNKS_PREVIEW = 50


def materials_dir() -> Path:
    root = Path(settings.materials_root or "var/materials")
    return root if root.is_absolute() else _BASE_DIR / root


def knowledge_dir() -> Path | None:
    """Agent 的知识目录根；未配置时只切分不建卡（RAG 检索不到，需运维开启）。"""
    configured = (settings.knowledge_root or "").strip()
    if not configured:
        return None
    return Path(configured)


def source_path(course_id: int, material_id: int, suffix: str) -> Path:
    return materials_dir() / str(course_id) / str(material_id) / f"source{suffix}"


def _ensure_manageable(db: Session, role: str, user_id: int, course_id: int):
    """教材导入属于课程管理动作：负责教师与管理员（助教只读）。"""
    course = courses_service.get_course(db, course_id)
    if course is None:
        raise domain.CourseNotFoundError()
    domain.ensure_can_manage(role, course.teacher_id, user_id)
    return course


def _ensure_readable(db: Session, role: str, user_id: int, course_id: int):
    course = courses_service.get_course(db, course_id)
    if course is None:
        raise domain.CourseNotFoundError()
    if role == domain.ROLE_ADMIN:
        return course
    if role == domain.ROLE_TEACHER and course.teacher_id == user_id:
        return course
    if courses_service.is_course_assistant(db, user_id, course_id):
        return course
    if courses_service.is_member(db, course_id, user_id):
        return course
    raise materials_domain.MaterialReadDeniedError()


def _tag_name(course_code: str, title: str) -> str:
    return f"{course_code}·{title}"[:_TAG_NAME_MAX]


def _bind_tag(db: Session, role: str, user_id: int, course_id: int,
              course_code: str, title: str, material_id: int) -> int | None:
    """复用或新建教材标签，并登记为课程可信词表（textbook 来源，带教材 id 依据）。

    先查同名课程标签再决定是否新建：qa 的 create_course_official_tag 在重复时会
    rollback 整个事务，重传同名教材会把已写入的教材与切片一起回滚掉，因此必须避开。
    """
    name = _tag_name(course_code, title)
    try:
        existing = next(
            (tag for tag in qa_service.list_course_tags(db, course_id) if tag.name == name),
            None,
        )
        tag_id = existing.id if existing is not None else qa_service.create_course_official_tag(
            db, user_id, role, course_id, name,
        ).id
        governance_learning.maintain_source(
            db, user_id, course_id, tag_id, "textbook", True, f"material:{material_id}",
        )
        return tag_id
    except DomainError as error:
        # 词表绑定失败不应阻断教材导入：卡片 tag_ids 留空仍可被课程范围检索命中
        logger.warning("教材词表绑定失败 course_id=%s material_id=%s: %s",
                       course_id, material_id, error.message)
        return None


def _load_chunks(db: Session, material_id: int, limit: int = _CHUNKS_PREVIEW):
    page = materials_repository.list_chunks(db, material_id, 0, limit)
    return page


def knowledge_stats(db: Session, role: str, user_id: int, course_id: int) -> MaterialStatsResponse:
    _ensure_readable(db, role, user_id, course_id)
    return materials_repository.course_stats(db, course_id)


def list_materials(db: Session, role: str, user_id: int, course_id: int) -> MaterialListResponse:
    _ensure_readable(db, role, user_id, course_id)
    items = materials_repository.list_materials(db, course_id)
    return MaterialListResponse(
        items=items,
        total=len(items),
        stats=materials_repository.course_stats(db, course_id),
    )


def list_chunks(
    db: Session, role: str, user_id: int, course_id: int, material_id: int,
    offset: int = 0, limit: int = 50,
) -> MaterialChunkPage:
    _ensure_readable(db, role, user_id, course_id)
    if materials_repository.get_material(db, course_id, material_id) is None:
        raise materials_domain.MaterialNotFoundError()
    total = materials_repository.count_chunks(db, material_id)
    return MaterialChunkPage(
        items=materials_repository.list_chunks(db, material_id, offset, limit),
        total=total,
        offset=offset,
        limit=limit,
    )


def _write_catalog(
    material: MaterialResponse, course_id: int, chunks: list, tag_ids: list[int],
) -> tuple[MaterialCatalogReport, str | None]:
    """把切片写成知识目录卡片；返回 (报告, 提示)。目录未配置时只提示不报错。"""
    root = knowledge_dir()
    if root is None:
        return (
            MaterialCatalogReport(root="", written=0),
            "未配置知识目录（BACKEND_KNOWLEDGE_ROOT），已完成切分但 Agent 暂不可检索",
        )
    try:
        written = materials_catalog.write_material_catalog(
            root,
            course_id=course_id,
            material_id=material.id,
            title=material.title,
            prefix=material.catalog_prefix,
            tag_ids=tag_ids,
            chunks=chunks,
        )
    except OSError as error:
        logger.warning("教材建卡写盘失败 material_id=%s: %s", material.id, error)
        return (
            MaterialCatalogReport(root=str(root), written=0),
            "知识目录写入失败，已保留切片，请检查目录权限后重建",
        )
    return MaterialCatalogReport(root=str(root), written=len(written)), None


def _chunk_rows(chunks: list, material_id: int) -> list[tuple[int, str, str, str, int]]:
    return [
        (
            index,
            chunk.heading_path,
            chunk.content,
            materials_catalog.bookmark_of(material_id, index),
            len(chunk.content),
        )
        for index, chunk in enumerate(chunks, start=1)
    ]


def import_material(
    db: Session, *, role: str, user_id: int, course_id: int,
    filename: str, mime: str, data: bytes, title: str | None = None,
) -> MaterialImportResponse:
    """导入一份教材：格式校验 → 解析 → 切分 → 建卡 → 词表绑定 → 落盘。"""
    course = _ensure_manageable(db, role, user_id, course_id)
    suffix = materials_domain.normalize_suffix(filename)
    materials_domain.ensure_supported(suffix)
    materials_domain.ensure_size(len(data), settings.materials_max_bytes)
    checksum = hashlib.sha256(data).hexdigest()

    existing = materials_repository.find_by_checksum(db, course_id, checksum)
    if existing is not None:
        return MaterialImportResponse(
            material=existing,
            chunks=_load_chunks(db, existing.id),
            stats=materials_repository.course_stats(db, course_id),
            catalog=MaterialCatalogReport(
                root=str(knowledge_dir() or ""),
                written=existing.chunk_count if existing.status == STATUS_INDEXED else 0,
            ),
            warnings=["同一份教材此前已导入，本次返回既有记录（未重复切分）"],
        )

    try:
        text, warnings = extract_text(suffix, data)
    except PdfDependencyMissingError:
        raise materials_domain.MaterialUnsupportedError(
            "服务器缺少 PDF 解析依赖（pypdf），请改用 Markdown/纯文本或联系管理员安装"
        ) from None
    materials_domain.ensure_body_usable(text)

    chunks = chunk_document(text, allow_pseudo=suffix not in SUFFIX_MARKDOWN)
    if not chunks:
        raise materials_domain.MaterialEmptyError("未能从教材正文切分出可用片段")
    materials_domain.ensure_chunk_budget(len(chunks), settings.materials_max_chunks)

    material_title = (title or "").strip()[:200] or materials_domain.default_title(filename)
    prefix = materials_catalog.catalog_prefix(course.code, 0)
    material = materials_repository.create_material(
        db,
        course_id=course_id,
        title=material_title,
        filename=(filename or "").strip()[:255] or "material",
        mime=(mime or "").strip()[:120],
        suffix=suffix,
        size_bytes=len(data),
        checksum=checksum,
        char_count=len(text),
        catalog_prefix=prefix,
        uploaded_by=user_id,
    )
    prefix = materials_catalog.catalog_prefix(course.code, material.id)
    try:
        # 顺序很重要：先把教材与切片落库，再做词表绑定（其中会 commit/可能 rollback），
        # 否则标签侧的失败会把教材行一起回滚，最终只剩一条引用不存在教材的切片写入错误。
        materials_repository.replace_chunks(
            db, material.id, course_id, _chunk_rows(chunks, material.id),
        )
        material = materials_repository.update_material(
            db, material.id, chunk_count=len(chunks), catalog_prefix=prefix,
        )
        db.commit()
        tag_id = _bind_tag(db, role, user_id, course_id, course.code, material_title, material.id)
        material = materials_repository.update_material(db, material.id, tag_id=tag_id)
        preview = materials_repository.list_chunks(db, material.id, 0, _CHUNKS_PREVIEW)
        # 建卡必须覆盖全部切片，展示只取前 50 条
        all_chunks = materials_repository.list_chunks(
            db, material.id, 0, max(material.chunk_count, 1),
        )
        catalog, warning = _write_catalog(
            material, course_id, all_chunks, [tag_id] if tag_id else [],
        )
        if warning:
            warnings.append(warning)
        material = materials_repository.update_material(
            db, material.id,
            status=STATUS_INDEXED if catalog.written > 0 else STATUS_READY,
        )
        _save_source(course_id, material.id, suffix, data)
        db.commit()
    except Exception as error:  # noqa: BLE001 - 失败态需要落库，便于前端看到原因
        db.rollback()
        _mark_failed(db, course_id, material.id, error)
        raise

    return MaterialImportResponse(
        material=material,
        chunks=preview,
        stats=materials_repository.course_stats(db, course_id),
        catalog=catalog,
        warnings=warnings,
    )


def _save_source(course_id: int, material_id: int, suffix: str, data: bytes) -> None:
    """原件落盘：重建时不再依赖上传方，也便于教师回溯原始教材。"""
    try:
        path = source_path(course_id, material_id, suffix)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    except OSError as error:
        logger.warning("教材原件落盘失败 material_id=%s: %s", material_id, error)


def _mark_failed(db: Session, course_id: int, material_id: int, error: Exception) -> None:
    message = (str(error) if isinstance(error, DomainError) else "教材处理失败，请重试")
    try:
        materials_repository.update_material(
            db, material_id, status=STATUS_FAILED, error_message=message[:300],
        )
        db.commit()
    except Exception:  # noqa: BLE001 - 失败态兜底，不掩盖原始异常
        db.rollback()
        logger.exception("教材失败态落库失败 course_id=%s material_id=%s", course_id, material_id)


def rebuild_material(
    db: Session, *, role: str, user_id: int, course_id: int, material_id: int,
) -> MaterialImportResponse:
    """按落盘原件重建切片与卡片：切分策略调整后用，不影响已上传文件。"""
    course = _ensure_manageable(db, role, user_id, course_id)
    material = materials_repository.get_material(db, course_id, material_id)
    if material is None:
        raise materials_domain.MaterialNotFoundError()
    path = source_path(course_id, material.id, material.suffix)
    if not path.is_file():
        raise materials_domain.MaterialEmptyError("原件已不在服务器上，请删除后重新上传")
    warnings: list[str] = []
    text, extracted_warnings = extract_text(material.suffix, path.read_bytes())
    warnings.extend(extracted_warnings)
    materials_domain.ensure_body_usable(text)
    chunks = chunk_document(text, allow_pseudo=material.suffix not in SUFFIX_MARKDOWN)
    materials_domain.ensure_chunk_budget(len(chunks), settings.materials_max_chunks)
    prefix = materials_catalog.catalog_prefix(course.code, material.id)
    root = knowledge_dir()
    if root is not None:
        materials_catalog.remove_material_catalog(root, material.catalog_prefix or prefix)
    rows = _chunk_rows(chunks, material.id)
    materials_repository.replace_chunks(db, material.id, course_id, rows)
    material = materials_repository.update_material(
        db, material.id, chunk_count=len(rows), catalog_prefix=prefix,
        error_message="", status=STATUS_READY,
    )
    preview = materials_repository.list_chunks(db, material.id, 0, _CHUNKS_PREVIEW)
    catalog, warning = _write_catalog(
        material, course_id,
        materials_repository.list_chunks(db, material.id, 0, max(len(rows), 1)),
        [material.tag_id] if material.tag_id else [],
    )
    if warning:
        warnings.append(warning)
    material = materials_repository.update_material(
        db, material.id, status=STATUS_INDEXED if catalog.written > 0 else STATUS_READY,
    )
    db.commit()
    return MaterialImportResponse(
        material=material,
        chunks=preview,
        stats=materials_repository.course_stats(db, course_id),
        catalog=catalog,
        warnings=warnings,
    )


def delete_material(
    db: Session, *, role: str, user_id: int, course_id: int, material_id: int,
) -> MaterialStatsResponse:
    """删除教材：回收知识目录卡片、原件与切片，并停用对应的教材词表来源。"""
    _ensure_manageable(db, role, user_id, course_id)
    material = materials_repository.get_material(db, course_id, material_id)
    if material is None:
        raise materials_domain.MaterialNotFoundError()
    root = knowledge_dir()
    if root is not None and material.catalog_prefix:
        materials_catalog.remove_material_catalog(root, material.catalog_prefix)
    if material.tag_id is not None:
        try:
            governance_learning.maintain_source(
                db, user_id, course_id, material.tag_id, "textbook", False,
                f"material:{material.id}",
            )
        except DomainError as error:
            logger.warning("教材词表停用失败 material_id=%s: %s", material.id, error.message)
    materials_repository.delete_material(db, material.id)
    db.commit()
    folder = source_path(course_id, material.id, material.suffix).parent
    try:
        if folder.is_dir():
            for leftover in folder.iterdir():
                leftover.unlink(missing_ok=True)
            folder.rmdir()
    except OSError as error:
        logger.warning("教材原件清理失败 material_id=%s: %s", material.id, error)
    return materials_repository.course_stats(db, course_id)


def detect_catalog_drift(db: Session, course_id: int) -> dict:
    """排查用：知识目录是否已配置、卡片文件是否齐全（数量对不上时提示重建）。"""
    root = knowledge_dir()
    materials = materials_repository.list_materials(db, course_id)
    expected = sum(item.chunk_count for item in materials)
    actual = 0
    if root is not None:
        for item in materials:
            if not item.catalog_prefix:
                continue
            actual += len(list((root / "cards").glob(f"{item.catalog_prefix}-*.md")))
    return {"root": str(root or ""), "expected_cards": expected, "actual_cards": actual}


__all__ = [
    "delete_material",
    "detect_catalog_drift",
    "import_material",
    "knowledge_dir",
    "knowledge_stats",
    "list_chunks",
    "list_materials",
    "materials_dir",
    "rebuild_material",
    "source_path",
]
