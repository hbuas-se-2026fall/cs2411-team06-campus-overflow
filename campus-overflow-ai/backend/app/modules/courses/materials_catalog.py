# 知识目录写入：把教材切片写成 Agent 可读的卡片（cards/）+ 正文（books/）
# 协议见 agent/src/knowledge/README.md：卡片恰好三个二级标题，正文用 <a id> 书签定位，
# 且每段正文必须含指回自己卡片的链接，否则目录扫描会判为 invalid_source。
import json
import re
from datetime import datetime
from pathlib import Path
from typing import Protocol


class ChunkLike(Protocol):
    """建卡只需要切片的三个字段，避免目录模块依赖 ORM 模型。"""

    seq: int
    heading_path: str
    content: str


_SLUG_RE = re.compile(r"[^a-z0-9]+")
# 正文里若出现同名锚点会截断书签读取，统一转义
_ANCHOR_RE = re.compile(r"<a\s+id=", re.IGNORECASE)


def slugify(code: str) -> str:
    """课程编码转文件名前缀：只留小写字母数字，其余折成连字符。"""
    slug = _SLUG_RE.sub("-", (code or "").lower()).strip("-")
    return (slug or "course")[:24]


def catalog_prefix(code: str, material_id: int) -> str:
    return f"{slugify(code)}-m{material_id}"


def bookmark_of(material_id: int, seq: int) -> str:
    return f"c-{material_id}-{seq:03d}"


def card_id_of(prefix: str, seq: int) -> str:
    return f"cards/{prefix}-{seq:03d}.md"


def body_id_of(prefix: str, seq: int) -> str:
    return f"books/{prefix}-{seq:03d}.md"


def _one_line(text: str, limit: int) -> str:
    """压成单行并截断：卡片分节按行首 ## 切分，摘要出现换行会破坏结构。"""
    flat = re.sub(r"\s+", " ", (text or "").strip())
    flat = flat.replace("## ", "＃＃ ")
    return flat[:limit]


def _safe_body(text: str) -> str:
    return _ANCHOR_RE.sub("&lt;a id=", text).strip()


def render_card(
    *, course_id: int, material_id: int, title: str, heading_path: str,
    summary: str, tag_ids: list[int], prefix: str, seq: int,
) -> str:
    domain = _one_line(heading_path or title, 200) or title
    metadata = {
        "course_id": course_id,
        "year": datetime.now().year,
        "tag_ids": tag_ids,
        "source": {"kind": "textbook", "id": f"material-{material_id}"},
        "body": {"path": body_id_of(prefix, seq), "bookmark": bookmark_of(material_id, seq)},
    }
    abstract = _one_line(summary, 400) or domain
    return (
        "## 领域名称\n"
        f"{domain}\n\n"
        "## 元数据\n"
        "```json\n"
        f"{json.dumps(metadata, ensure_ascii=False, separators=(',', ':'))}\n"
        "```\n\n"
        "## 摘要\n"
        f"{abstract}\n"
    )


def render_body(*, prefix: str, material_id: int, seq: int, content: str) -> str:
    return (
        f'<a id="{bookmark_of(material_id, seq)}"></a>\n'
        f"{_safe_body(content)}\n\n"
        f"[返回卡片](../{card_id_of(prefix, seq)})\n"
    )


def write_material_catalog(
    root: Path,
    *,
    course_id: int,
    material_id: int,
    title: str,
    prefix: str,
    tag_ids: list[int],
    chunks: list[ChunkLike],
) -> list[str]:
    """写入全部卡片与正文，返回卡片相对 id 列表（供删除与回报）。"""
    cards_dir = root / "cards"
    books_dir = root / "books"
    cards_dir.mkdir(parents=True, exist_ok=True)
    books_dir.mkdir(parents=True, exist_ok=True)
    written: list[str] = []
    for chunk in chunks:
        card_id = card_id_of(prefix, chunk.seq)
        (root / body_id_of(prefix, chunk.seq)).write_text(
            render_body(
                prefix=prefix, material_id=material_id, seq=chunk.seq, content=chunk.content,
            ),
            encoding="utf-8",
        )
        (root / card_id).write_text(
            render_card(
                course_id=course_id,
                material_id=material_id,
                title=title,
                heading_path=chunk.heading_path,
                summary=chunk.content,
                tag_ids=tag_ids,
                prefix=prefix,
                seq=chunk.seq,
            ),
            encoding="utf-8",
        )
        written.append(card_id)
    return written


def remove_material_catalog(root: Path, prefix: str) -> int:
    """按前缀删除该教材的全部卡片与正文，返回删除的文件数。"""
    if not prefix:
        return 0
    removed = 0
    for folder in ("cards", "books"):
        for path in (root / folder).glob(f"{prefix}-*.md"):
            path.unlink(missing_ok=True)
            removed += 1
    return removed
