import "@testing-library/jest-dom/vitest";

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ pathname: "/admin/moderation/cases" }));

vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));

import { ModerationTabs } from "./ModerationTabs";

describe("内容治理子页导航", () => {
  it("三个子页共用模块头，当前子页高亮且深链保持可点", () => {
    render(<ModerationTabs />);
    expect(screen.getByRole("heading", { name: "内容治理" })).toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: "内容治理子页" });
    expect(within(nav).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/admin/moderation/cases",
      "/admin/moderation/approvals",
      "/admin/moderation/appeals",
    ]);
    expect(within(nav).getByRole("link", { name: "审核队列" }).getAttribute("aria-current")).toBe("page");
    expect(within(nav).getByRole("link", { name: "申诉材料" }).getAttribute("aria-current")).toBeNull();
  });
});
