import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  path: "/appeals/new",
  apiFetch: vi.fn(),
  logout: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.path,
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }),
}));
vi.mock("@/api/client", () => ({ apiFetch: mocks.apiFetch }));
vi.mock("@/shared/stores/session-store", () => ({
  useSessionStore: (selector: (state: { logout: typeof mocks.logout }) => unknown) =>
    selector({ logout: mocks.logout }),
}));
vi.mock("./TopNav", () => ({ TopNav: () => <nav>普通导航</nav> }));

import { StudentNavigation } from "./StudentNavigation";

beforeEach(() => {
  mocks.path = "/appeals/new";
  mocks.apiFetch.mockReset();
  mocks.logout.mockReset().mockResolvedValue(undefined);
  mocks.replace.mockReset();
  mocks.refresh.mockReset();
});
afterEach(cleanup);

describe("申诉专用导航", () => {
  it("封禁用户不展示普通导航，退出后返回登录页", async () => {
    mocks.apiFetch.mockResolvedValue({ status: "banned" });
    render(<StudentNavigation />);
    expect(screen.queryByText("普通导航")).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "退出申诉" }));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/auth/login"));
    expect(mocks.logout).toHaveBeenCalledOnce();
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it("正常账号访问申诉页继续显示普通导航", async () => {
    mocks.apiFetch.mockResolvedValue({ status: "active" });
    render(<StudentNavigation />);
    expect(await screen.findByText("普通导航")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "退出申诉" })).not.toBeInTheDocument();
  });

  it("身份读取失败或退出失败时不显示普通导航", async () => {
    mocks.apiFetch.mockRejectedValue(new Error("offline"));
    mocks.logout.mockRejectedValue(new Error("offline"));
    render(<StudentNavigation />);
    fireEvent.click(await screen.findByRole("button", { name: "退出申诉" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("退出失败");
    expect(screen.queryByText("普通导航")).not.toBeInTheDocument();
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("其他页面沿用普通导航且不请求申诉身份", () => {
    mocks.path = "/courses";
    render(<StudentNavigation />);
    expect(screen.getByText("普通导航")).toBeInTheDocument();
    expect(mocks.apiFetch).not.toHaveBeenCalled();
  });
});
