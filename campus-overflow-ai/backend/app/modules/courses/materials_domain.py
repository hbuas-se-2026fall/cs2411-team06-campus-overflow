# 教材知识库领域规则：上传格式、切分参数与领域异常
# 铁律：零框架依赖——本文件不得 import fastapi / sqlalchemy / pydantic，可直接单测。
from app.core.domain_error import DomainError

# ---------- 领域常量 ----------

# 教材状态：ready（已切分，未建卡）/ indexed（已建卡并写入知识目录）/ failed（解析失败）
STATUS_READY = "ready"
STATUS_INDEXED = "indexed"
STATUS_FAILED = "failed"

# 允许导入的格式：Markdown / 纯文本 / PDF（PDF 走可选依赖 pypdf）
SUFFIX_MARKDOWN = (".md", ".markdown")
SUFFIX_TEXT = (".txt",)
SUFFIX_PDF = (".pdf",)
SUPPORTED_SUFFIXES = (*SUFFIX_MARKDOWN, *SUFFIX_TEXT, *SUFFIX_PDF)

# 切分参数（字符数）：目标 800、下限 600、上限 1000、重叠 100
DEFAULT_TARGET_CHARS = 800
DEFAULT_MIN_CHARS = 600
DEFAULT_MAX_CHARS = 1000
DEFAULT_OVERLAP_CHARS = 100

# 切片数下限：正文太短（< 200 字）的教材没有检索价值，直接拒绝
MIN_CHARS_PER_MATERIAL = 200


class MaterialNotFoundError(DomainError):
    """教材不存在。"""

    http_status = 404


class MaterialUnsupportedError(DomainError):
    """不支持的教材格式。"""

    http_status = 415


class MaterialTooLargeError(DomainError):
    """教材超过上传大小上限。"""

    http_status = 413


class MaterialEmptyError(DomainError):
    """教材解析后没有可用正文。"""

    http_status = 400


class MaterialTooManyChunksError(DomainError):
    """切分后片段数超过上限（多为误传整库或超大文件）。"""

    http_status = 400


class MaterialReadDeniedError(DomainError):
    """无权读取该课程教材（非成员 / 非教师 / 非助教）。"""

    http_status = 403


# ---------- 不变量与规则 ----------


def normalize_suffix(filename: str) -> str:
    """取小写扩展名；文件名无扩展名时返回空串。"""
    name = (filename or "").strip().lower()
    index = name.rfind(".")
    if index <= 0 or index == len(name) - 1:
        return ""
    return name[index:]


def ensure_supported(suffix: str) -> None:
    if suffix not in SUPPORTED_SUFFIXES:
        raise MaterialUnsupportedError(
            f"暂不支持 {suffix or '无扩展名'} 格式；"
            "当前支持 Markdown（.md）、纯文本（.txt）、PDF（.pdf）"
        )


def ensure_size(size: int, max_bytes: int) -> None:
    if size <= 0:
        raise MaterialEmptyError("上传文件为空")
    if size > max_bytes:
        limit_mb = max_bytes / 1024 / 1024
        raise MaterialTooLargeError(f"教材超过单份 {limit_mb:.0f} MB 上限，请拆分后再导入")


def ensure_body_usable(text: str) -> None:
    """正文有效字数（去空白）低于下限时拒绝导入。"""
    if len("".join(text.split())) < MIN_CHARS_PER_MATERIAL:
        raise MaterialEmptyError(
            f"解析出的正文不足 {MIN_CHARS_PER_MATERIAL} 字，可能扫描件或空文件"
        )


def ensure_chunk_budget(count: int, max_chunks: int) -> None:
    if count > max_chunks:
        raise MaterialTooManyChunksError(
            f"切分出 {count} 个片段，超过单份 {max_chunks} 上限，请按章节拆分后再导入"
        )


def default_title(filename: str) -> str:
    """无标题时用文件名（去扩展名）充当教材名。"""
    name = (filename or "").strip()
    index = name.rfind(".")
    title = name[:index] if index > 0 else name
    return (title or "未命名教材")[:200]
