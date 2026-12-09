import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  me: { id: 1, username: "admin", role: "admin" } as { id: number; role: string; username: string } | null,
  send: vi.fn(),
  fetchCases: vi.fn(),
  resolveCase: vi.fn(),
}));

vi.mock("@/shared/stores/session-store", () => ({
  useSessionStore: (selector: (state: { me: typeof mocks.me }) => unknown) => selector({ me: mocks.me }),
}));

vi.mock("@/features/agent-chat/useServerChat", () => ({
  useServerChat: () => ({
    sessions: [],
    active: { id: "s1", title: "新会话", messages: [] },
    sending: false,
    error: null,
    send: mocks.send,
    newSession: vi.fn(),
    selectSession: vi.fn(),
    clearSession: vi.fn(),
    deleteSession: vi.fn(),
  }),
}));

vi.mock("@/api/governance", () => ({
  fetchModerationCases: mocks.fetchCases,
  resolveModerationCase: mocks.resolveCase,
}));

import {
  BATCH_DECISIONS,
  batchFeedbackText,
  GovernanceAssistantDrawer,
  isBatchGovernanceCommand,
} from "./GovernanceAssistantDrawer";

beforeEach(() => {
  mocks.me = { id: 1, username: "admin", role: "admin" };
  mocks.fetchCases.mockReset().mockResolvedValue({ items: [], total: 3, page: 1, page_size: 20 });
  mocks.resolveCase.mockReset().mockResolvedValue({});
  mocks.send.mockReset().mockResolvedValue({});
});

afterEach(cleanup);

describe("isBatchGovernanceCommand", () => {
  it("「全部治理」「一键治理」等指令进入批量处置", () => {
    for (const text of ["全部治理", "帮我全部治理", "一键治理", "批量治理一下吧", "全部工单都处理"]) {
      expect(isBatchGovernanceCommand(text)).toBe(true);
    }
  });

  it("普通描述不会被误判成批量指令", () => {
    for (const text of ["这条工单怎么治理", "把 #12 隐藏掉", "说明一下风险"]) {
      expect(isBatchGovernanceCommand(text)).toBe(false);
    }
  });
});

describe("batchFeedbackText", () => {
  it("说明里带条数与处置方式，便于留痕", () => {
    expect(batchFeedbackText(7, "隐藏内容")).toContain("7 条");
    expect(batchFeedbackText(7, "隐藏内容")).toContain("隐藏内容");
  });
});

describe("GovernanceAssistantDrawer 收起态", () => {
  it("未登录不渲染任何入口", () => {
    mocks.me = null;
    render(<GovernanceAssistantDrawer />);
    expect(screen.queryByLabelText("展开治理助手")).toBeNull();
  });

  it("收起时仍有一条竖排导轨作为常驻入口，并显示待审数量", async () => {
    render(<GovernanceAssistantDrawer />);
    const rail = screen.getByLabelText("展开治理助手");
    expect(rail.textContent).toContain("治理助手");
    expect(await screen.findByText("3")).toBeTruthy();
  });

  it("点导轨展开后出现输入框与「全部治理」入口", async () => {
    render(<GovernanceAssistantDrawer />);
    fireEvent.click(screen.getByLabelText("展开治理助手"));
    expect(screen.getByLabelText("消息输入")).toBeTruthy();
    expect(screen.getByRole("button", { name: "全部治理" })).toBeTruthy();
    expect(screen.getByLabelText("收起治理助手")).toBeTruthy();
  });
});

describe("GovernanceAssistantDrawer 批量治理", () => {
  it("说「全部治理」直接进入批量面板而不是发给模型", async () => {
    mocks.fetchCases.mockResolvedValue({
      items: [{ id: 12, target_type: "question", target_id: 5, risk_level: "high", reason: "违规内容", source: "agent", status: "pending" }],
      total: 1,
      page: 1,
      page_size: 50,
    });
    render(<GovernanceAssistantDrawer />);
    fireEvent.click(screen.getByLabelText("展开治理助手"));

    const input = screen.getByLabelText("消息输入") as HTMLTextAreaElement;
    fireEvent.change(input, { target: { value: "全部治理" } });
    fireEvent.click(screen.getByRole("button", { name: "发送" }));

    expect(mocks.send).not.toHaveBeenCalled();
    expect(await screen.findByText(/批量治理 · 1 条待审/)).toBeTruthy();
  });

  it("批量处置前必须二次确认，确认后逐条调用 resolve", async () => {
    mocks.fetchCases.mockResolvedValue({
      items: [
        { id: 12, target_type: "question", target_id: 5, risk_level: "high", reason: "违规", source: "agent", status: "pending" },
        { id: 13, target_type: "answer", target_id: 8, risk_level: "mid", reason: "抄答案", source: "manager", status: "pending" },
      ],
      total: 2,
      page: 1,
      page_size: 50,
    });
    render(<GovernanceAssistantDrawer />);
    fireEvent.click(screen.getByLabelText("展开治理助手"));
    fireEvent.click(screen.getByRole("button", { name: "全部治理" }));

    const run = await screen.findByRole("button", { name: /确认治理全部 2 条/ });
    fireEvent.click(run);
    // 未确认前不执行
    expect(mocks.resolveCase).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "确认执行" }));

    expect(await screen.findByText(/已处置 2 条/)).toBeTruthy();
    expect(mocks.resolveCase).toHaveBeenCalledTimes(2);
    expect(mocks.resolveCase).toHaveBeenCalledWith(12, expect.objectContaining({ decision: BATCH_DECISIONS[0].value }));
  });
});
