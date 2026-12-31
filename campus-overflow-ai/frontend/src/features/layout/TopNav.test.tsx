import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  pathname: "/",
  session: {
    me: { username: "student01", role: "student" } as { username: string; role: string; identity_type?: string },
    assistantCourseIds: [] as number[],
    status: "authed",
    loadMe: vi.fn(),
    logout: vi.fn(),
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
  usePathname: () => mocks.pathname,
}));
vi.mock("@/shared/stores/session-store", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/stores/session-store")>();
  return {
    ...actual,
    useSessionStore: (selector: (state: unknown) => unknown) => selector(mocks.session),
  };
});
vi.mock("@/shared/stores/notification-store", () => ({
  useNotificationStore: (selector: (state: unknown) => unknown) =>
    selector({ unreadCount: 5, load: vi.fn() }),
}));

import { linkActive, TopNav } from "./TopNav";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  mocks.pathname = "/";
  mocks.session.assistantCourseIds = [];
  mocks.session.me = { username: "student01", role: "student" };
});

describe("TopNav", () => {
  it("宽屏主导航：课程 / 榜单 / 通知（带未读徽标）/ 提问 / 用户名进个人中心", () => {
    render(<TopNav />);
    const nav = screen.getByRole("navigation", { name: "主导航" });

    expect(within(nav).getByRole("link", { name: "课程" }).getAttribute("href")).toBe("/courses");
    expect(within(nav).getByRole("link", { name: "榜单" }).getAttribute("href")).toBe("/rankings");
    expect(within(nav).getByRole("link", { name: /通知/ }).getAttribute("href")).toBe(
      "/notifications",
    );
    expect(within(nav).getByText("5")).toBeTruthy();
    expect(within(nav).getByRole("link", { name: "＋ 提问" }).getAttribute("href")).toBe(
      "/questions/new",
    );
    expect(within(nav).getByRole("link", { name: "student01" }).getAttribute("href")).toBe("/me");
  });

  it("教师登录后主导航与抽屉都显示教师工作台入口", () => {
    mocks.session.me = { username: "teacher01", role: "teacher" };
    render(<TopNav />);
    const nav = screen.getByRole("navigation", { name: "主导航" });
    const drawer = screen.getByRole("navigation", { name: "窄屏主导航" });

    expect(within(nav).getByRole("link", { name: "教师工作台" }).getAttribute("href")).toBe(
      "/teacher",
    );
    expect(within(drawer).getByRole("link", { name: "教师工作台" }).getAttribute("href")).toBe(
      "/teacher",
    );
  });

  it("管理员登录后主导航与抽屉都显示管理后台入口", () => {
    mocks.session.me = { username: "admin01", role: "admin" };
    render(<TopNav />);
    const nav = screen.getByRole("navigation", { name: "主导航" });
    const drawer = screen.getByRole("navigation", { name: "窄屏主导航" });

    expect(within(nav).getByRole("link", { name: "管理后台" }).getAttribute("href")).toBe("/admin");
    expect(within(drawer).getByRole("link", { name: "管理后台" }).getAttribute("href")).toBe(
      "/admin",
    );
  });

  it("学生登录后不显示工作台入口", () => {
    render(<TopNav />);
    const nav = screen.getByRole("navigation", { name: "主导航" });

    expect(within(nav).queryByRole("link", { name: /教师工作台|管理后台/ })).toBeNull();
  });

  it("窄屏抽屉：课程 / 榜单 / 通知 / 个人中心同样可达（主导航折叠不丢入口）", () => {
    render(<TopNav />);
    const drawer = screen.getByRole("navigation", { name: "窄屏主导航" });

    expect(within(drawer).getByRole("link", { name: "课程" }).getAttribute("href")).toBe("/courses");
    expect(within(drawer).getByRole("link", { name: "榜单" }).getAttribute("href")).toBe("/rankings");
    expect(within(drawer).getByRole("link", { name: /通知/ }).getAttribute("href")).toBe(
      "/notifications",
    );
    expect(within(drawer).getByRole("link", { name: /个人中心/ }).getAttribute("href")).toBe("/me");
  });

  // 回归：原来跳到 `/?keyword=`，而广场不处理 keyword（只认 course_id/tag_id/sort/unresolved），
  // 表现为"搜索框敲回车没反应"——搜索要归搜索页
  it("搜索框回车跳搜索页 /search?q=，关键词去除首尾空格", () => {
    render(<TopNav />);
    const input = screen.getAllByLabelText("全站搜索")[0];
    fireEvent.change(input, { target: { value: "  二分  " } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);

    expect(mocks.push).toHaveBeenCalledWith("/search?q=" + encodeURIComponent("二分"));
  });

  it("搜索框为空时回首页", () => {
    render(<TopNav />);
    const input = screen.getAllByLabelText("全站搜索")[0];
    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.submit(input.closest("form") as HTMLFormElement);

    expect(mocks.push).toHaveBeenCalledWith("/");
  });

  it("linkActive 只匹配自身与子路径，不误伤前缀相近路径", () => {
    expect(linkActive("/", "/")).toBe(true);
    expect(linkActive("/courses", "/")).toBe(false);
    expect(linkActive("/courses/42", "/courses")).toBe(true);
    expect(linkActive("/courses-extra", "/courses")).toBe(false);
    expect(linkActive(null, "/courses")).toBe(false);
  });

  it("当前路由对应主导航与窄屏抽屉链接均标记 aria-current 并有高亮样式", () => {
    mocks.pathname = "/courses/42";
    render(<TopNav />);
    const nav = screen.getByRole("navigation", { name: "主导航" });
    const drawer = screen.getByRole("navigation", { name: "窄屏主导航" });

    for (const link of [
      within(nav).getByRole("link", { name: "课程" }),
      within(drawer).getByRole("link", { name: "课程" }),
    ]) {
      expect(link.getAttribute("aria-current")).toBe("page");
      expect(link.className).toContain("bg-highlight");
    }

    for (const link of [
      within(nav).getByRole("link", { name: "榜单" }),
      within(drawer).getByRole("link", { name: "榜单" }),
    ]) {
      expect(link.getAttribute("aria-current")).toBeNull();
      expect(link.className).not.toContain("bg-highlight");
    }
  });

  it("首页高亮只落在问题广场，其他链接不高亮", () => {
    render(<TopNav />);
    const nav = screen.getByRole("navigation", { name: "主导航" });
    const drawer = screen.getByRole("navigation", { name: "窄屏主导航" });

    expect(within(nav).getByRole("link", { name: "问题广场" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(
      within(drawer).getByRole("link", { name: "问题广场" }).getAttribute("aria-current"),
    ).toBe("page");
    expect(
      within(nav).getByRole("link", { name: /通知/ }).getAttribute("aria-current"),
    ).toBeNull();
  });

  it("窄屏抽屉可点击展开，按 Escape 收起并把焦点还给菜单按钮", () => {
    render(<TopNav />);
    const summary = screen.getByLabelText("打开主导航菜单");
    const details = summary.closest("details") as HTMLDetailsElement;
    const drawer = screen.getByRole("navigation", { name: "窄屏主导航" });

    expect(summary.getAttribute("aria-expanded")).toBe("false");
    expect(details.open).toBe(false);

    fireEvent.click(summary);
    expect(summary.getAttribute("aria-expanded")).toBe("true");
    expect(details.open).toBe(true);

    const courseLink = within(drawer).getByRole("link", { name: "课程" });
    courseLink.focus();
    fireEvent.keyDown(courseLink, { key: "Escape", bubbles: true });

    expect(summary.getAttribute("aria-expanded")).toBe("false");
    expect(details.open).toBe(false);
    expect(document.activeElement).toBe(summary);
  });

  it("顶栏搜索获得焦点时收起抽屉，保留搜索焦点", () => {
    render(<TopNav />);
    const toggle = screen.getByLabelText("打开主导航菜单");
    const search = screen.getAllByLabelText("全站搜索")[0];
    fireEvent.click(toggle);
    fireEvent.focusIn(search);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("抽屉内操作保持展开，点正文空白区域可收起", () => {
    render(<TopNav />);
    const toggle = screen.getByLabelText("打开主导航菜单");
    fireEvent.click(toggle);
    const drawer = screen.getByRole("navigation", { name: "窄屏主导航" });
    const field = within(drawer).getByLabelText("全站搜索");
    fireEvent.pointerDown(field);
    fireEvent.focusIn(field);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    fireEvent.pointerDown(document.body);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });

  it("窄屏抽屉连续点击同一菜单按钮可关闭并重新打开", () => {
    render(<TopNav />);
    const summary = screen.getByLabelText("打开主导航菜单");
    const details = summary.closest("details") as HTMLDetailsElement;

    fireEvent.click(summary);
    expect(details.open).toBe(true);
    expect(summary.getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(summary);
    expect(details.open).toBe(false);
    expect(summary.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(summary);
    expect(details.open).toBe(true);
    expect(summary.getAttribute("aria-expanded")).toBe("true");
  });

  it("窄屏抽屉点击菜单项或路由切换后收起，路由返回旧路径也不会重开", () => {
    const { rerender } = render(<TopNav />);
    const summary = screen.getByLabelText("打开主导航菜单");
    const details = summary.closest("details") as HTMLDetailsElement;
    const drawer = screen.getByRole("navigation", { name: "窄屏主导航" });

    fireEvent.click(summary);
    expect(details.open).toBe(true);
    const courseLink = within(drawer).getByRole("link", { name: "课程" });
    courseLink.addEventListener("click", (event) => event.preventDefault(), { once: true });
    fireEvent.click(courseLink);
    expect(details.open).toBe(false);

    fireEvent.click(summary);
    expect(details.open).toBe(true);
    mocks.pathname = "/notifications";
    rerender(<TopNav />);
    expect(details.open).toBe(false);

    // 返回到最开始展开抽屉的路径，菜单仍保持收起
    mocks.pathname = "/";
    rerender(<TopNav />);
    expect(details.open).toBe(false);
    expect(summary.getAttribute("aria-expanded")).toBe("false");
  });
});

it("研究生只有获批课程后才显示助教工作台", () => {
  mocks.session.me = { username: "助教", role: "student", identity_type: "postgraduate" };
  const view = render(<TopNav />);
  expect(screen.queryByText("助教工作台")).toBeNull();
  mocks.session.assistantCourseIds = [3];
  view.rerender(<TopNav />);
  expect(screen.getAllByText("助教工作台")[0].getAttribute("href")).toBe("/teacher");
});
