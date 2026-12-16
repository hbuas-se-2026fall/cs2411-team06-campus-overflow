import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { MarkdownBody } from "./MarkdownBody";

afterEach(cleanup);

describe("MarkdownBody", () => {
  it("折叠预览渲染富文本，不把加粗记号露给用户", () => {
    const { container } = render(<MarkdownBody content="**结论要点** 与正文" />);
    expect(container.textContent).not.toContain("**");
    expect(container.querySelector("strong")?.textContent).toBe("结论要点");
  });

  it("把模型写的 <br> 变成真换行，不露出标签", () => {
    const { container } = render(
      <MarkdownBody content={"结论要点<br/><br/>1. 黑红树用颜色约束<br/>2. 旋转的作用"} />,
    );
    expect(container.textContent).not.toContain("<br");
    expect(container.textContent).not.toContain("/>");
    // 空行后的 "1. 2." 被识别为有序列表，说明换行真的交给了 Markdown 解析
    expect(container.querySelector("ol")).not.toBeNull();
    expect(container.querySelectorAll("li").length).toBe(2);
  });

  it("其余 HTML 标签一律去掉，不渲染脚本", () => {
    const { container } = render(
      <MarkdownBody content={"正文<script>alert(1)</script><b>粗</b>结尾"} />,
    );
    expect(container.querySelector("script")).toBeNull();
    expect(container.textContent).not.toContain("<");
    expect(container.textContent).toContain("正文");
    expect(container.textContent).toContain("结尾");
  });
});
