// 治理工单报告面板：收起态导轨、KPI、工单卡片拖拽、批量治理二次确认
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchCases: vi.fn(),
  detail: vi.fn(),
  resolveCase: vi.fn(),
  overview: vi.fn(),
}));

vi.mock("@/api/governance", () => ({
  fetchModerationCases: mocks.fetchCases,
  fetchModerationCase: mocks.detail,
  resolveModerationCase: mocks.resolveCase,
  fetchAdminOverview: mocks.overview,
}));

import {
  BATCH_DECISIONS,
  batchFeedbackText,
  formatRelative,
  GovernanceReportPanel,
  isBatchGovernanceCommand,
} from "./GovernanceReportPanel";

const CASES = [
  {
    id: 12,
    target_type: "question",
    target_id: 88,
    risk_level: "high",
    source: "agent",
    reason: "标题含人身攻击",
    status: "pending",
    decision_source: null,
    resolution: null,
    resolved_by: null,
    resolved_at: null,
    trace_id: null,
    agent_run_id: null,
    created_at: new Date(Date.now() - 5 * 60_000).toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 13,
    target_type: "answer",
    target_id: 91,
    risk_level: "low",
    source: "report",
    reason: "内容与课程无关",
    status: "pending",
    decision_source: null,
    resolution: null,
    resolved_by: null,
    resolved_at: null,
    trace_id: null,
    agent_run_id: null,
    created_at: new Date(Date.now() - 26 * 3_600_000).toISOString(),
    updated_at: new Date().toISOString(),
  },
];

beforeEach(() => {
  mocks.fetchCases.mockReset().mockResolvedValue({ items: CASES, total: 7, page: 1, page_size: 20 });
  mocks.detail.mockReset().mockImplementation(async (id) => ({
    ...CASES.find((item) => item.id === id), snapshot: null,
  }));
  mocks.resolveCase.mockReset().mockResolvedValue({});
  mocks.overview.mockReset().mockResolvedValue({
    users: 47,
    today_questions: 50,
    pending_cases: 7,
    agent_proposed_cases: 2,
    pending_appeals: 1,
  });
});
afterEach(cleanup);

describe("治理工单报告面板", () => {
  it("收起态只露导轨，并显示待处理徽标", async () => {
    render(<GovernanceReportPanel />);
    const rail = screen.getByRole("button", { name: "展开治理工单报告" });
    expect(rail.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByText("治理工单报告")).toBeTruthy();
    await waitFor(() => expect(within(rail).getByText("7")).toBeTruthy());
  });

  it("展开后显示 KPI、工单卡片与相对时间", async () => {
    render(<GovernanceReportPanel />);
    fireEvent.click(screen.getByRole("button", { name: "展开治理工单报告" }));
    await waitFor(() => expect(screen.getByText(/标题含人身攻击/)).toBeTruthy());
    expect(screen.getByText("待处理")).toBeTruthy();
    expect(screen.getByText("AI 提案")).toBeTruthy();
    expect(screen.getByText("5 分钟前")).toBeTruthy();
    expect(screen.getByText("1 天前")).toBeTruthy();
  });

  it("工单卡片可拖拽，写入对话用的纯文本提示", async () => {
    render(<GovernanceReportPanel />);
    fireEvent.click(screen.getByRole("button", { name: "展开治理工单报告" }));
    const card = await screen.findByText(/标题含人身攻击/);
    const article = card.closest("article");
    expect(article?.getAttribute("draggable")).toBe("true");
    const setData = vi.fn();
    fireEvent.dragStart(article as HTMLElement, { dataTransfer: { setData, effectAllowed: "" } });
    expect(setData).toHaveBeenCalledWith("text/plain", expect.stringContaining("审核工单 #12"));
  });

  it("「带入对话」把工单转成分析请求", async () => {
    const onUseCase = vi.fn();
    render(<GovernanceReportPanel onUseCase={onUseCase} />);
    fireEvent.click(screen.getByRole("button", { name: "展开治理工单报告" }));
    const card = (await screen.findByText(/标题含人身攻击/)).closest("li") as HTMLElement;
    fireEvent.click(within(card).getByRole("button", { name: "带入对话" }));
    expect(onUseCase).toHaveBeenCalledWith(expect.stringContaining("#12"));
  });

  it("批量治理要先二次确认，再逐条调用处置接口", async () => {
    render(<GovernanceReportPanel />);
    fireEvent.click(screen.getByRole("button", { name: "展开治理工单报告" }));
    await waitFor(() => expect(mocks.fetchCases).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "全部治理" }));
    await waitFor(() => expect(screen.getByText(/批量治理 · 2 条待审/)).toBeTruthy());

    fireEvent.change(screen.getByRole("combobox"), { target: { value: "hide" } });
    fireEvent.click(screen.getByRole("button", { name: "确认治理全部 2 条" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/隐藏内容/)).toBeTruthy();
    expect(mocks.resolveCase).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole("button", { name: "确认执行" }));
    await waitFor(() => expect(mocks.resolveCase).toHaveBeenCalledTimes(2));
    expect(mocks.resolveCase).toHaveBeenCalledWith(12, expect.objectContaining({ decision: "hide" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("已处置 2 条"));
  });

  it("批量处置跳过外部调用和专用审批，未确认不写入", async () => {
    mocks.fetchCases.mockResolvedValue({ items: [...CASES, { id: 14, target_type: "mcp_tool" }] });
    mocks.detail.mockResolvedValueOnce({ ...CASES[0], snapshot: '{"contract":"approval-v2"}' });
    render(<GovernanceReportPanel />);
    fireEvent.click(screen.getByRole("button", { name: "展开治理工单报告" }));
    fireEvent.click(screen.getByRole("button", { name: "全部治理" }));
    expect(await screen.findByText(/批量治理 · 1 条待审/)).toBeTruthy();
    expect(mocks.detail).not.toHaveBeenCalledWith(14);
    expect(mocks.resolveCase).not.toHaveBeenCalled();
  });

  it("加载失败给出可读错误而不是空白", async () => {
    mocks.fetchCases.mockRejectedValue(new Error("boom"));
    render(<GovernanceReportPanel />);
    fireEvent.click(screen.getByRole("button", { name: "展开治理工单报告" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("工单加载失败"));
  });
});

describe("批量治理指令与文案", () => {
  it("识别口语化的批量治理指令", () => {
    expect(isBatchGovernanceCommand("全部治理")).toBe(true);
    expect(isBatchGovernanceCommand("把剩下的一键治理掉")).toBe(true);
    expect(isBatchGovernanceCommand("帮我看看这条工单")).toBe(false);
  });

  it("处置说明带条数与动作", () => {
    expect(batchFeedbackText(3, BATCH_DECISIONS[1].label)).toContain("3 条待审工单");
    expect(batchFeedbackText(3, BATCH_DECISIONS[1].label)).toContain("隐藏内容");
  });

  it("相对时间按分钟/小时/天收敛", () => {
    const now = Date.parse("2026-12-09T12:00:00Z");
    expect(formatRelative("2026-12-09T11:59:30Z", now)).toBe("刚刚");
    expect(formatRelative("2026-12-09T11:30:00Z", now)).toBe("30 分钟前");
    expect(formatRelative("2026-12-09T09:00:00Z", now)).toBe("3 小时前");
    expect(formatRelative("2026-12-07T12:00:00Z", now)).toBe("2 天前");
  });
});
