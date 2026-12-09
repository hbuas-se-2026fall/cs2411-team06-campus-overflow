import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AgentLoopGovernanceView } from "./AgentLoopGovernanceView";

afterEach(cleanup);

// 沙箱（运行环境）与运行记录都不再挂在本页：运行记录是独立页，
// 治理工单在「治理助手」模块里，本页只保留治理闭环与 dry-run 语义。
describe("AgentLoopGovernanceView", () => {
  it("渲染治理闭环各阶段", () => {
    render(<AgentLoopGovernanceView />);
    expect(screen.getByText("治理闭环")).toBeTruthy();
    expect(screen.getByText("观察与发现")).toBeTruthy();
    expect(screen.getByText("人工审批")).toBeTruthy();
    expect(screen.getByText("受控执行")).toBeTruthy();
  });

  it("保留 dry-run 只读预演说明", () => {
    render(<AgentLoopGovernanceView />);
    expect(screen.getByText("治理预演 dry-run")).toBeTruthy();
    expect(screen.getByText("只读预演")).toBeTruthy();
  });

  it("不再把沙箱或运行列表当作页面内容展示", () => {
    render(<AgentLoopGovernanceView />);
    expect(screen.queryByText("隔离沙箱")).toBeNull();
    expect(screen.queryByText("最近 Agent 运行")).toBeNull();
  });

  it("「查看运行记录」是独立页面入口，不再依赖已移除的抽屉事件", () => {
    render(<AgentLoopGovernanceView />);
    expect(screen.getByRole("link", { name: "查看运行记录" }).getAttribute("href")).toBe("/admin/agent/runs");
  });
});
