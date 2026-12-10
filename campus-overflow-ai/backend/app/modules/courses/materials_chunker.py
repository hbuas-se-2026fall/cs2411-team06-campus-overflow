# 教材切分：先按标题层级分节，再按段落打包成 600～1000 字的检索片段
# 纯函数、无 IO、无框架依赖，便于单测；片段序号与书签由上层 service 组装。
import re
from dataclasses import dataclass

from app.modules.courses.materials_domain import (
    DEFAULT_MAX_CHARS,
    DEFAULT_MIN_CHARS,
    DEFAULT_OVERLAP_CHARS,
    DEFAULT_TARGET_CHARS,
)

# Markdown 标题：## 标题（最多 6 级）
_MD_HEADING_RE = re.compile(r"^(#{1,6})\s+(.+?)\s*#*\s*$")
# 纯文本/PDF 伪标题：第3章 / 第二章 / Chapter 3 / 1.2 线性表
_PSEUDO_HEADING_RE = re.compile(
    r"^(?:第[一二三四五六七八九十百千零〇0-9]{1,4}[章节课篇部]|Chapter\s+\d+|CHAPTER\s+\d+)"
    r"|^\d+(?:\.\d+){0,3}[、.．\s]\s*\S"
)
# 伪标题更严格：整行不超过 40 字且不含句末标点，避免把正文首句误判成标题
_MAX_PSEUDO_LEN = 40
_SENTENCE_END = "。！？；.!?;"


@dataclass(frozen=True)
class RawChunk:
    """切分产物：标题路径 + 正文（书签与序号由 service 补齐）。"""

    heading_path: str
    content: str


def _heading_of(line: str, allow_pseudo: bool) -> tuple[int, str] | None:
    """识别一行是否为标题；返回 (级别, 标题文本)。"""
    markdown = _MD_HEADING_RE.match(line)
    if markdown:
        return len(markdown.group(1)), markdown.group(2).strip()
    if not allow_pseudo:
        return None
    stripped = line.strip()
    if not stripped or len(stripped) > _MAX_PSEUDO_LEN:
        return None
    if stripped[-1] in _SENTENCE_END:
        return None
    if _PSEUDO_HEADING_RE.match(stripped):
        return 2, stripped
    return None


def split_sections(text: str, allow_pseudo: bool = False) -> list[tuple[str, str]]:
    """按标题切分为 [(标题路径, 正文)]；标题栈保证路径形如「第2章 > 2.3 链表」。"""
    sections: list[tuple[str, str]] = []
    stack: list[tuple[int, str]] = []
    buffer: list[str] = []

    def flush() -> None:
        body = "\n".join(buffer).strip()
        if body:
            path = " > ".join(title for _, title in stack)[:500]
            sections.append((path, body))
        buffer.clear()

    for line in text.split("\n"):
        heading = _heading_of(line, allow_pseudo)
        if heading is None:
            buffer.append(line)
            continue
        level, title = heading
        flush()
        while stack and stack[-1][0] >= level:
            stack.pop()
        stack.append((level, title[:200]))
    flush()
    return sections


def _split_paragraph(paragraph: str, size: int) -> list[str]:
    """超长段落硬切，避免单片超过目标长度导致单块失控。"""
    if len(paragraph) <= size:
        return [paragraph]
    return [paragraph[start:start + size] for start in range(0, len(paragraph), size)]


def _tail(text: str, overlap: int) -> str:
    """取尾部重叠文本，尽量在空白处断开，避免下一块从半个词开始。"""
    if overlap <= 0 or not text:
        return ""
    if len(text) <= overlap:
        return text
    cut = text[-overlap:]
    space = cut.find(" ")
    if 0 <= space < len(cut) - 1:
        return cut[space + 1:]
    return cut


def chunk_section(
    body: str,
    heading_path: str = "",
    target: int = DEFAULT_TARGET_CHARS,
    min_chars: int = DEFAULT_MIN_CHARS,
    max_chars: int = DEFAULT_MAX_CHARS,
    overlap: int = DEFAULT_OVERLAP_CHARS,
) -> list[RawChunk]:
    """把一节正文打包成若干片段：按空行分段，满 target 换块，块间重叠 overlap 字。"""
    paragraphs = [part.strip() for part in re.split(r"\n{2,}", body) if part.strip()]
    pieces: list[str] = []
    for paragraph in paragraphs:
        pieces.extend(_split_paragraph(paragraph, target))
    if not pieces:
        return []

    chunks: list[RawChunk] = []
    current: list[str] = []
    size = 0
    fresh = 0  # 本次块内新增（非重叠）字符数

    def emit() -> None:
        nonlocal current, size, fresh
        text = "\n\n".join(current).strip()
        if text:
            chunks.append(RawChunk(heading_path=heading_path, content=text))
        tail = _tail(current[-1], overlap) if current else ""
        current = [tail] if tail else []
        size = len(tail)
        fresh = 0

    for piece in pieces:
        addition = len(piece) + (2 if current else 0)
        # 超过硬上限必须换块；超过目标且已达下限也换块（避免长度失控）
        if current and (size + addition > max_chars
                        or (size + addition > target and size >= min_chars)):
            emit()
            addition = len(piece) + (2 if current else 0)
        current.append(piece)
        size += addition
        fresh += len(piece)
    if current and fresh > 0:
        text = "\n\n".join(current).strip()
        if text:
            chunks.append(RawChunk(heading_path=heading_path, content=text))
    return chunks


def chunk_document(
    text: str,
    allow_pseudo: bool = False,
    target: int = DEFAULT_TARGET_CHARS,
    min_chars: int = DEFAULT_MIN_CHARS,
    max_chars: int = DEFAULT_MAX_CHARS,
    overlap: int = DEFAULT_OVERLAP_CHARS,
) -> list[RawChunk]:
    """整篇教材切分：无标题的整篇文本按单节处理，标题只影响溯源路径。"""
    sections = split_sections(text, allow_pseudo=allow_pseudo)
    if not sections:
        # 整篇只有标题行（如占位目录页）时没有可检索正文，直接返回空
        has_body = any(
            _heading_of(line, allow_pseudo) is None
            for line in text.split("\n") if line.strip()
        )
        if not has_body:
            return []
        sections = [("", text)]
    chunks: list[RawChunk] = []
    for heading_path, body in sections:
        chunks.extend(chunk_section(
            body,
            heading_path=heading_path,
            target=target,
            min_chars=min_chars,
            max_chars=max_chars,
            overlap=overlap,
        ))
    return chunks
