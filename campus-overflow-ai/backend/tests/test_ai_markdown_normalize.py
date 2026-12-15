"""AI 生成内容的 Markdown 归一：模型常把分段写成 <br>，不能原样入库也不能粘成一行。"""

from app.modules.qa.domain import normalize_ai_markdown


def test_br_variants_become_newlines() -> None:
    """<br> / <br/> / <br /> / <BR> 一律转成换行，不残留尖括号。"""
    for tag in ("<br>", "<br/>", "<br />", "<BR>", "<Br/>"):
        result = normalize_ai_markdown(f"第一段{tag}第二段")
        assert "<" not in result, f"{tag} 未被处理：{result!r}"
        assert result == "第一段\n第二段", f"{tag} 转换结果异常：{result!r}"


def test_double_br_becomes_blank_line() -> None:
    """连续两个 <br> 是模型的段落分隔，应变成空行，Markdown 才认作两个段落。"""
    for form in ("结论<br/><br/>1. 黑红树用颜色约束", "结论<br><br>1. 黑红树用颜色约束"):
        result = normalize_ai_markdown(form)
        assert "<" not in result
        assert result == "结论\n\n1. 黑红树用颜色约束", f"{form!r} → {result!r}"


def test_stray_closing_tag_counts_as_one_break() -> None:
    """</br> 不是合法标签但模型常写，与随后的 <br/> 是同一处换行，不应多出一行。"""
    result = normalize_ai_markdown("结论</br><br/>1. 黑红树用颜色约束")
    assert result == "结论\n1. 黑红树用颜色约束"


def test_other_tags_still_stripped() -> None:
    """换行标签特判不能放宽整体清洗策略：脚本与普通标签仍须剥离。"""
    result = normalize_ai_markdown("正文<script>alert(1)</script><b>粗</b>结尾")
    assert "script" not in result.lower()
    assert "<" not in result and ">" not in result
    assert result == "正文alert(1)粗结尾"


def test_plain_markdown_untouched() -> None:
    """本来就合规的 Markdown 不应被改动。"""
    source = "## 小标题\n\n- 条目一\n- 条目二\n\n**加粗** 与 `代码`"
    assert normalize_ai_markdown(source) == source


def test_single_line_answer_gets_structure_back() -> None:
    """模型把整篇写成一行时，标题与编号条目要各自成行，否则渲染是一大块。"""
    source = "## 结论要点（草稿） 1. **随机访问**优先顺序表。 2. **频繁插入**选链表。"
    result = normalize_ai_markdown(source)
    lines = result.split("\n")
    assert len(lines) == 3, f"应拆成标题 + 两个条目，实际 {lines!r}"
    assert lines[0].startswith("## 结论要点")
    assert lines[1].startswith("1. **随机访问**")
    assert lines[2].startswith("2. **频繁插入**")


def test_multi_line_answer_not_reflowed() -> None:
    """已按行排版的答案不能被打散：正常列表与代码块的原样保留。"""
    source = "## 标题\n\n1. 第一条\n2. 第二条\n\n```\na  b\n```"
    assert normalize_ai_markdown(source) == source


def test_overlong_line_is_wrapped_at_punctuation() -> None:
    """单行超过阈值时在标点处换行，折叠预览才读得出层次。"""
    source = (
        "**结论要点**：固定取首元素作基准的快速排序在有序或近乎有序输入上，"
        "每次划分只能把区间缩小一个元素，递归深度退化到 O(n)，整体代价退化为 O(n²)；"
        "工程实现上通常确实会用内省排序兜底，同时配合三数取中、三路划分等手段。"
    )
    result = normalize_ai_markdown(source)
    lines = result.split("\n")
    assert len(lines) > 1, "超长单行没有被切开"
    assert all(len(line) <= 90 for line in lines), f"仍有超长行：{[len(x) for x in lines]}"
    # 不能丢内容：切开后重新拼回去应与清洗后的原文一致
    assert "".join(lines) == source
