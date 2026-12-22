import { cleanup, render, screen } from "@testing-library/react";
import Link from "next/link";
import { afterEach, describe, expect, it } from "vitest";

import { PageHeader } from "./PageHeader";

afterEach(cleanup);

describe("PageHeader", () => {
  it("默认使用 h1 层级，操作区位于页头内但不嵌套在标题里", () => {
    render(
      <PageHeader
        kicker="课程问答"
        title="数据结构期末复习"
        description="聚合高频问题与优质回答"
        actions={<button type="button">发布新问题</button>}
      />,
    );

    const heading = screen.getByRole("heading", { level: 1, name: "数据结构期末复习" });
    const header = heading.closest("header");
    expect(header).toBeTruthy();
    expect(screen.getByText("课程问答")).toBeTruthy();
    expect(screen.getByText("聚合高频问题与优质回答")).toBeTruthy();

    const action = screen.getByRole("button", { name: "发布新问题" });
    expect(header?.contains(action)).toBe(true);
    expect(heading.contains(action)).toBe(false);
  });

  it("headingLevel=h2 时不产生 h1，操作链接与自定义 className 仍可用", () => {
    render(
      <PageHeader
        headingLevel="h2"
        title="课程列表"
        actions={<Link href="/courses/new">新建课程</Link>}
        className="mt-6"
      />,
    );

    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
    const heading = screen.getByRole("heading", { level: 2, name: "课程列表" });
    expect(heading.closest("header")?.className).toContain("mt-6");
    expect(screen.getByRole("link", { name: "新建课程" }).getAttribute("href")).toBe(
      "/courses/new",
    );
  });

  it("超长无空格标题完整保留并具备断行保护，操作区允许换行且不超出容器", () => {
    const longTitle = "SuperLongCourseQuestionTitleWithoutAnySpaces".repeat(6);
    render(
      <PageHeader
        title={longTitle}
        actions={<button type="button">{"批量操作".repeat(8)}</button>}
      />,
    );

    const heading = screen.getByRole("heading", { level: 1, name: longTitle });
    expect(heading.textContent).toBe(longTitle);
    expect(heading.className).toContain("break-words");
    expect(heading.parentElement?.className).toContain("[overflow-wrap:anywhere]");

    const actions = screen.getByRole("button").parentElement;
    expect(actions?.className).toContain("flex-wrap");
    expect(actions?.className).toContain("max-w-full");
  });
});
