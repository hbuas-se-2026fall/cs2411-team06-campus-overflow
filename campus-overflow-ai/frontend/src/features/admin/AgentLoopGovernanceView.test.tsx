import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AgentLoopGovernanceView } from "./AgentLoopGovernanceView";
import { OPEN_DRAWER_EVENT } from "./drawerEvent";

afterEach(cleanup);

// 沙箱（运行环境）与运行记录都在右侧治理助手抽屉里，
// 本页只保留治理闭环与 dry-run 语义，不再重复展示环境/运行列表。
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

  it("「查看运行记录」改为打开抽屉的运行页签", () => {
    render(<AgentLoopGovernanceView />);
    const handle = vi.fn();
    const listener = handle as unknown as EventListener;
    window.addEventListener(OPEN_DRAWER_EVENT, listener);
    fireEvent.click(screen.getByRole("button", { name: "查看运行记录" }));
    window.removeEventListener(OPEN_DRAWER_EVENT, listener);
    expect(handle).toHaveBeenCalledTimes(1);
    expect((handle.mock.calls[0][0] as CustomEvent).detail).toEqual({ tab: "runs" });
  });
});
