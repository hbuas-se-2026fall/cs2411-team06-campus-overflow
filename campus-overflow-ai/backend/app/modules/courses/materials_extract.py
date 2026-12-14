# 教材正文提取：把上传原件转成统一换行的纯文本
# Markdown/纯文本直读（UTF-8 优先，回退 GB18030）；PDF 走可选依赖 pypdf，缺依赖时给中文提示。
import re

from app.modules.courses.materials_domain import (
    SUFFIX_MARKDOWN,
    SUFFIX_PDF,
    SUFFIX_TEXT,
)

# 零宽字符与 BOM：粘贴自网页/Office 的教材常带，检索分词前必须清掉
_INVISIBLE_RE = re.compile(r"[\u200b-\u200f\u202a-\u202e\ufeff]")
# 三个以上连续空行归一为两个（保留段落边界，供切分器按空行分段）
_BLANK_RE = re.compile(r"\n{3,}")


class PdfDependencyMissingError(RuntimeError):
    """环境缺少 pypdf：由 service 转成可读的中文提示。"""


def normalize_text(raw: str) -> str:
    """统一换行、清理不可见字符、收敛空行与行尾空白。"""
    text = raw.replace("\r\n", "\n").replace("\r", "\n")
    text = _INVISIBLE_RE.sub("", text)
    lines = [line.rstrip() for line in text.split("\n")]
    return _BLANK_RE.sub("\n\n", "\n".join(lines)).strip()


def decode_bytes(data: bytes) -> str:
    """按 UTF-8（含 BOM）解码，失败回退 GB18030，再失败按替换解码保留可读部分。"""
    for encoding in ("utf-8-sig", "gb18030"):
        try:
            return data.decode(encoding)
        except UnicodeDecodeError:
            continue
    return data.decode("utf-8", errors="replace")


def _extract_pdf(data: bytes) -> str:
    try:
        from pypdf import PdfReader  # 可选依赖：只在导入 PDF 时需要
    except ImportError as error:  # pragma: no cover - 依赖缺失分支按环境触发
        raise PdfDependencyMissingError("当前环境缺少 PDF 解析依赖 pypdf") from error
    import io

    reader = PdfReader(io.BytesIO(data))
    pages: list[str] = []
    for page in reader.pages:
        pages.append((page.extract_text() or "").strip())
    return "\n\n".join(part for part in pages if part)


def extract_text(suffix: str, data: bytes) -> tuple[str, list[str]]:
    """返回 (正文, 提示列表)；提示会随导入结果返回给前端。"""
    warnings: list[str] = []
    if suffix in SUFFIX_PDF:
        raw = _extract_pdf(data)
        if len("".join(raw.split())) < 200:
            warnings.append("PDF 正文过少，可能是扫描件；当前不做 OCR，建议改用文本版或 Markdown")
    elif suffix in (*SUFFIX_MARKDOWN, *SUFFIX_TEXT):
        raw = decode_bytes(data)
    else:  # 上层已校验，这里兜底按文本处理
        raw = decode_bytes(data)
    return normalize_text(raw), warnings
