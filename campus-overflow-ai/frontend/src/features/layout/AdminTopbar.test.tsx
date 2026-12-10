import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  pathname: "/me",
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ replace: vi.fn() }),
}));

vi.mock("@/shared/stores/session-store", () => ({
  useSessionStore: (
    selector: (state: {
      me: unknown;
      status: "loading" | "authed" | "guest";
      loadMe: () => Promise<void>;
      logout: () => Promise<void>;
    }) => unknown,
  ) => selector({ me: null, status: "guest", loadMe: vi.fn(), logout: vi.fn() }),
}));

import { AdminTopbar, pageLabelFor } from "./AdminTopbar";

afterEach(cleanup);

// 管理员会落在公开 / 中性页面上（广场、个人中心、通知…），
// 顶栏面包屑必须跟着页面走，不能一律显示「治理总览」。
describe("pageLabelFor", () => {
  it("根路径按问题广场显示", () => {
    expect(pageLabelFor("/")).toBe("问题广场");
  });

  it("个人中心与通知等中性页给出对应中文名", () => {
    expect(pageLabelFor("/me")).toBe("个人中心");
    expect(pageLabelFor("/notifications")).toBe("通知");
    expect(pageLabelFor("/courses")).toBe("课程");
    expect(pageLabelFor("/rankings")).toBe("榜单");
    expect(pageLabelFor("/search")).toBe("搜索");
  });

  it("子路径按最长前缀语义匹配", () => {
    expect(pageLabelFor("/questions/42")).toBe("问题");
    expect(pageLabelFor("/users/7")).toBe("用户主页");
    expect(pageLabelFor("/appeals/new")).toBe("申诉");
  });

  it("无法识别时退回治理总览", () => {
    expect(pageLabelFor("/unknown-page")).toBe("治理总览");
  });
});

describe("AdminTopbar", () => {
  it("落在 /me 时面包屑显示个人中心而非治理总览", () => {
    mocks.pathname = "/me";
    render(<AdminTopbar />);
    expect(screen.getByText("个人中心")).toBeTruthy();
    expect(screen.queryByText("治理总览")).toBeNull();
  });

  it("落在管理端菜单页时仍取菜单项名称", () => {
    mocks.pathname = "/admin/moderation/cases";
    render(<AdminTopbar />);
    expect(screen.getByText("内容治理")).toBeTruthy();
  });
});
