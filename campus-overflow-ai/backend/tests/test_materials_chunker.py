"""教材切分：标题路径、长度边界、块间重叠与伪标题识别。"""

from app.modules.courses.materials_chunker import (
    chunk_document,
    chunk_section,
    split_sections,
)

MAX_CHARS = 1000
MIN_CHARS = 600
TARGET = 800
OVERLAP = 100


def test_split_sections_builds_nested_path():
    text = (
        "## 第1章 绪论\nA 段正文。\n\n"
        "### 1.1 基本概念\nB 段正文。\n\n"
        "## 第2章 线性表\nC 段正文。"
    )
    sections = split_sections(text)
    paths = [path for path, _ in sections]
    assert paths == ["第1章 绪论", "第1章 绪论 > 1.1 基本概念", "第2章 线性表"]
    assert sections[0][1] == "A 段正文。"


def test_split_sections_ignores_headings_in_code_block_free_plain_text():
    text = "普通正文第一段。\n\n普通正文第二段。"
    sections = split_sections(text)
    assert sections == [("", text)]


def test_pseudo_heading_requires_short_line_without_sentence_end():
    long_line = "第2章 " + "很长的标题" * 10 + "。"
    text = f"第1章 绪论\n这是正文。\n\n{long_line}"
    sections = split_sections(text, allow_pseudo=True)
    paths = [path for path, _ in sections]
    # 第二个「第2章」行超长且以句号结尾，按正文处理，不产生新路径
    assert paths == ["第1章 绪论"]


def test_chunk_section_keeps_every_chunk_within_bounds():
    body = "\n\n".join(f"第{index}段。" + "内容" * 600 for index in range(3))
    chunks = chunk_section(body, "第1章", TARGET, MIN_CHARS, MAX_CHARS, OVERLAP)
    assert chunks
    for chunk in chunks:
        assert chunk.heading_path == "第1章"
        assert 0 < len(chunk.content) <= MAX_CHARS + OVERLAP + 8


def test_chunk_section_overlaps_tail_of_previous_chunk():
    body = "\n\n".join(f"第{index}段。" + "线性表" * 120 for index in range(6))
    chunks = chunk_section(body, "", TARGET, MIN_CHARS, MAX_CHARS, OVERLAP)
    assert len(chunks) >= 2
    first_tail = chunks[0].content[-OVERLAP:]
    assert chunks[1].content.startswith(first_tail)


def test_chunk_document_keeps_short_section_as_single_chunk():
    text = "## 只有一个小节\n短正文。"
    chunks = chunk_document(text)
    assert len(chunks) == 1
    assert chunks[0].content == "短正文。"


def test_chunk_document_never_returns_empty_content():
    chunks = chunk_document("## 标题\n\n\n\n")
    assert chunks == []
