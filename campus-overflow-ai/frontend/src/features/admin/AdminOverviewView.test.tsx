import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchAdminOverview: vi.fn(),
  fetchRecentGovernanceEvents: vi.fn(),
}));

vi.mock("@/api/governance", () => ({
  fetchAdminOverview: mocks.fetchAdminOverview,
  fetchRecentGovernanceEvents: mocks.fetchRecentGovernanceEvents,
}));

import { AdminOverviewView } from "./AdminOverviewView";

beforeEach(() => {
  mocks.fetchAdminOverview.mockReset().mockResolvedValue({
    users: 42,
    today_questions: 3,
    pending_cases: 5,
    agent_proposed_cases: 2,
    pending_appeals: 1,
  });
  mocks.fetchRecentGovernanceEvents.mockReset().mockResolvedValue({ items: [] });
});

// 治理总览：5 个指标由一次聚合请求返回
describe("AdminOverviewView", () => {
  afterEach(() => {
    cleanup();
  });

  it("指标卡一行×5：一次聚合请求取数并导航到对应子页", async () => {
    render(<AdminOverviewView />);

    await waitFor(() => {
      expect(screen.getByText("42")).toBeTruthy();
      expect(screen.getByText("3")).toBeTruthy();
      expect(screen.getByText("5")).toBeTruthy();
      expect(screen.getByText("2")).toBeTruthy();
      expect(screen.getByText("1")).toBeTruthy();
    });
    expect(mocks.fetchAdminOverview).toHaveBeenCalledTimes(1);

    const metricExpectations: Array<[RegExp, string]> = [
      [/注册用户/, "/admin/users"],
      [/今日新增问题/, "/"],
      [/待审工单/, "/admin/moderation/cases"],
      [/待审批/, "/admin/moderation/approvals"],
      [/申诉待处理/, "/admin/moderation/appeals"],
    ];
    for (const [name, href] of metricExpectations) {
      expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(href);
    }
  });

  it("聚合接口失败：所有指标显示 '-'，不伪造数值", async () => {
    mocks.fetchAdminOverview.mockRejectedValue(new Error("boom"));
    render(<AdminOverviewView />);

    await waitFor(() => expect(screen.getAllByText("-")).toHaveLength(5));
  });

  it("快捷入口卡：均可点导航（含 Agent Loop 治理）", () => {
    render(<AdminOverviewView />);

    expect(screen.getByRole("link", { name: /用户治理/ }).getAttribute("href")).toBe("/admin/users");
    expect(screen.getByRole("link", { name: /课程治理/ }).getAttribute("href")).toBe("/admin/courses");
    expect(screen.getByRole("link", { name: /审核队列/ }).getAttribute("href")).toBe(
      "/admin/moderation/cases",
    );
    expect(screen.getByRole("link", { name: /审批中心/ }).getAttribute("href")).toBe(
      "/admin/moderation/approvals",
    );

    expect(screen.getByRole("link", { name: /Agent Loop 治理/ }).getAttribute("href")).toBe(
      "/admin/agent",
    );
    expect(screen.getByRole("link", { name: /MCP 调用审计/ }).getAttribute("href")).toBe(
      "/admin/agent/mcp",
    );
    expect(screen.getByRole("link", { name: /外部 MCP 接入/ }).getAttribute("href")).toBe(
      "/admin/agent/mcp/upstream",
    );
    expect(screen.getByRole("link", { name: /运行设置/ }).getAttribute("href")).toBe(
      "/admin/agent/settings",
    );
    expect(screen.getByRole("link", { name: /工作流 Skill/ }).getAttribute("href")).toBe(
      "/admin/agent/skills",
    );
    expect(screen.getByRole("link", { name: /Agent 运行/ }).getAttribute("href")).toBe(
      "/admin?panel=runs",
    );
  });

  it("右侧最近事件流：按接口结果显示脱敏动作、时间与 trace", async () => {
    mocks.fetchRecentGovernanceEvents.mockResolvedValue({
      items: [
        {
          id: "case-12",
          event_type: "case_resolved",
          title: "工单已处置",
          summary: "工单 #12 · question #3 · hide",
          target_type: "question",
          target_id: 3,
          actor_id: 1,
          trace_id: "trace-123",
          created_at: "2026-12-07T12:00:00",
        },
      ],
    });
    render(<AdminOverviewView />);

    expect(await screen.findByText("工单已处置")).toBeTruthy();
    expect(screen.getByText("工单 #12 · question #3 · hide")).toBeTruthy();
    expect(screen.getByText(/trace-123/)).toBeTruthy();
    expect(mocks.fetchRecentGovernanceEvents).toHaveBeenCalledWith(8);
  });

  it("最近事件为空时说明事件产生条件", async () => {
    render(<AdminOverviewView />);

    expect(await screen.findByText("暂无治理事件")).toBeTruthy();
  });

  it("最近事件加载中显示骨架，不提前展示空态", () => {
    mocks.fetchRecentGovernanceEvents.mockImplementationOnce(() => new Promise(() => {}));
    render(<AdminOverviewView />);

    expect(screen.getByText("正在加载内容")).toBeTruthy();
    expect(screen.queryByText("暂无治理事件")).toBeNull();
  });

  it("最近事件加载失败时展示错误与重试，不伪装为空列表", async () => {
    mocks.fetchRecentGovernanceEvents.mockRejectedValueOnce(new Error("最近事件加载失败"));
    render(<AdminOverviewView />);

    expect(await screen.findByText("最近事件加载失败")).toBeTruthy();
    expect(screen.getByRole("button", { name: "重新加载" })).toBeTruthy();
    expect(screen.queryByText("暂无治理事件")).toBeNull();
  });
});
