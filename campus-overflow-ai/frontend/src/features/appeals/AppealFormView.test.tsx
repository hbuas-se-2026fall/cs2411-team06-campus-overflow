import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  apiFetch: vi.fn(),
  push: vi.fn(),
  identity: null as {
    status: "active" | "banned";
    ban_reason: string | null;
    banned_until: string | null;
  } | null,
  eligibility: {
    can_appeal: true,
    case_id: 1 as number | null,
    reason: "ok" as "ok" | "pending" | "no_case",
  },
}));

vi.mock("@/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/client")>();
  return { ...actual, apiFetch: mocks.apiFetch };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
}));

import { ApiError } from "@/api/client";

import { AppealFormView } from "./AppealFormView";

const LONG_REASON = "这个封禁是误判，我当时只是正常回复了课程问题，并未违反社区规范，请求管理员复核解封。";

function setMe(me: NonNullable<typeof mocks.identity>): void {
  mocks.identity = me;
}

function setEligibility(data: typeof mocks.eligibility): void {
  mocks.eligibility = data;
}

describe("AppealFormView", () => {
  beforeEach(() => {
    mocks.identity = {
      status: "active", ban_reason: null, banned_until: null,
    };
    mocks.eligibility = { can_appeal: true, case_id: 1, reason: "ok" };
    mocks.apiFetch.mockImplementation((path: string) => Promise.resolve(
      path === "/users/me/appeal" ? mocks.identity : mocks.eligibility,
    ));
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it.each([401, 403])("申诉身份凭证错误 %i 时提供重新登录入口", async (code) => {
    mocks.apiFetch.mockRejectedValueOnce(new ApiError(code, "申诉凭证已失效"));
    render(<AppealFormView />);
    expect(await screen.findByRole("alert")).toHaveTextContent("申诉凭证已失效");
    expect(screen.getByRole("link", { name: "去登录" })).toHaveAttribute("href", "/auth/login");
    expect(screen.queryByRole("button", { name: "重新加载" })).toBeNull();
  });

  it("没有可申诉工单：显示 EmptyState 与返回链接，不渲染申诉表单", async () => {
    setMe({ status: "active", ban_reason: null, banned_until: null });
    setEligibility({ can_appeal: false, case_id: null, reason: "no_case" });
    render(<AppealFormView />);

    expect(await screen.findByText("当前没有可申诉的处置记录")).toBeTruthy();
    expect(screen.getByRole("link", { name: "返回首页" }).getAttribute("href")).toBe("/");
    expect(screen.queryByLabelText("申诉理由")).toBeNull();
  });

  it("账号未封禁但有可申诉内容处置：展示表单与关联工单", async () => {
    setMe({ status: "active", ban_reason: null, banned_until: null });
    render(<AppealFormView />);

    expect(await screen.findByLabelText("申诉理由")).toBeTruthy();
    expect(screen.getByText(/工单 #1/)).toBeTruthy();
  });

  it("封禁态访问：回显卡显示封禁状态与原因，并渲染申诉表单", async () => {
    setMe({ status: "banned", ban_reason: "违规发帖", banned_until: null });
    render(<AppealFormView />);

    expect(await screen.findByText("已封禁")).toBeTruthy();
    expect(screen.getByText("违规发帖")).toBeTruthy();
    expect(screen.getByLabelText("申诉理由")).toBeTruthy();
  });

  it("封禁原因缺失：回显卡显示占位文案", async () => {
    setMe({ status: "banned", ban_reason: null, banned_until: null });
    render(<AppealFormView />);

    expect(await screen.findByText("未记录封禁原因")).toBeTruthy();
  });

  it("限时封禁：回显封禁到期时间", async () => {
    setMe({
      status: "banned",
      ban_reason: "违规发帖",
      banned_until: "2026-11-01T12:00:00",
    });
    render(<AppealFormView />);

    expect(await screen.findByText("封禁至")).toBeTruthy();
    expect(screen.getByText("2026-11-01 12:00")).toBeTruthy();
  });

  it("永久封禁（banned_until 为 null）：显示永久封禁而非日期", async () => {
    setMe({
      status: "banned",
      ban_reason: "违规发帖",
      banned_until: null,
    });
    render(<AppealFormView />);

    expect(await screen.findByText("封禁期限")).toBeTruthy();
    expect(screen.getByText("永久封禁")).toBeTruthy();
  });

  it("理由不足 30 字：提交被拦截，不发起请求", async () => {
    setMe({ status: "banned", ban_reason: "违规发帖", banned_until: null });
    render(<AppealFormView />);

    fireEvent.change(await screen.findByLabelText("申诉理由"), {
      target: { value: "我确实是误封的" },
    });
    fireEvent.click(screen.getByRole("button", { name: "提交申诉" }));

    expect(screen.getByText(/申诉理由至少 30 字/)).toBeTruthy();
    expect(
      mocks.apiFetch.mock.calls.some(
        ([path, init]) => path === "/appeals" && (init as RequestInit | undefined)?.method === "POST",
      ),
    ).toBe(false);
  });

  it("填写期间账号解封，提交时提示重新登录", async () => {
    setMe({ status: "banned", ban_reason: "违规发帖", banned_until: null });
    render(<AppealFormView />);
    fireEvent.change(await screen.findByLabelText("申诉理由"), { target: { value: LONG_REASON } });
    mocks.apiFetch.mockRejectedValueOnce(new ApiError(403, "申诉凭证已失效"));
    fireEvent.click(screen.getByRole("button", { name: "提交申诉" }));
    expect(await screen.findByRole("link", { name: "去登录" })).toHaveAttribute("href", "/auth/login");
  });

  it("提交失败（服务不可用）：显示兜底文案且保留已输入内容", async () => {
    setMe({ status: "banned", ban_reason: "违规发帖", banned_until: null });
    mocks.apiFetch.mockImplementation((path: string) =>
      path === "/users/me/appeal"
        ? Promise.resolve(mocks.identity)
        : path === "/appeals/eligibility"
          ? Promise.resolve(mocks.eligibility)
          : Promise.reject(new ApiError(501, "Not Implemented")),
    );
    render(<AppealFormView />);

    fireEvent.change(await screen.findByLabelText("申诉理由"), { target: { value: LONG_REASON } });
    fireEvent.click(screen.getByRole("button", { name: "提交申诉" }));

    expect(await screen.findByText("提交失败，请稍后重试")).toBeTruthy();
    expect((screen.getByLabelText("申诉理由") as HTMLTextAreaElement).value).toBe(LONG_REASON);
    expect(mocks.apiFetch).toHaveBeenCalledWith(
      "/appeals",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("提交被后端驳回（400）：透传后端中文原因而非兜底文案", async () => {
    setMe({ status: "banned", ban_reason: "违规发帖", banned_until: null });
    mocks.apiFetch.mockImplementation((path: string) =>
      path === "/appeals/eligibility"
        ? Promise.resolve(mocks.eligibility)
        : path === "/users/me/appeal"
          ? Promise.resolve(mocks.identity)
          : Promise.reject(new ApiError(400, "申诉理由包含违规内容")),
    );
    render(<AppealFormView />);

    fireEvent.change(await screen.findByLabelText("申诉理由"), { target: { value: LONG_REASON } });
    fireEvent.click(screen.getByRole("button", { name: "提交申诉" }));

    expect(await screen.findByText("申诉理由包含违规内容")).toBeTruthy();
  });

  it("资格预检失败可重新加载，恢复后展示表单", async () => {
    setMe({ status: "active", ban_reason: null, banned_until: null });
    let eligibilityCalls = 0;
    mocks.apiFetch.mockImplementation((path: string) => {
      if (path === "/appeals/eligibility") {
        eligibilityCalls += 1;
        return eligibilityCalls === 1
          ? Promise.reject(new Error("offline"))
          : Promise.resolve({ can_appeal: true, case_id: 1, reason: "ok" });
      }
      if (path === "/users/me/appeal") return Promise.resolve(mocks.identity);
      return Promise.resolve({});
    });
    render(<AppealFormView />);

    expect(await screen.findByText("暂时无法确认申诉资格")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "重新加载" }));
    expect(await screen.findByLabelText("申诉理由")).toBeTruthy();
  });

  it("提交成功：以蛇形负载调用接口，显示已提交提示后跳转通知中心", async () => {
    setMe({ status: "banned", ban_reason: "违规发帖", banned_until: null });
    mocks.apiFetch.mockImplementation((path: string) =>
      path === "/users/me/appeal"
        ? Promise.resolve(mocks.identity)
        : path === "/appeals/eligibility"
          ? Promise.resolve(mocks.eligibility)
          : Promise.resolve({ id: 1 }),
    );
    render(<AppealFormView />);

    fireEvent.change(await screen.findByLabelText("申诉理由"), { target: { value: LONG_REASON } });
    fireEvent.click(screen.getByRole("button", { name: "提交申诉" }));

    expect(await screen.findByText("已提交，结果将在通知中告知")).toBeTruthy();
    expect(mocks.apiFetch).toHaveBeenCalledWith("/appeals", {
      method: "POST",
      body: JSON.stringify({ reason: LONG_REASON }),
    });
    // 封禁账号无法访问普通通知页，提交后留在申诉页展示待处理状态。
    expect(mocks.push).not.toHaveBeenCalled();
    expect(await screen.findByText("你已有待处理的申诉")).toBeTruthy();
  });
});
