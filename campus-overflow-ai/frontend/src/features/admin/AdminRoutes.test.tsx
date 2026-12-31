import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import AdminPage from "@/app/admin/page";
import AdminAgentRunTracePage from "@/app/admin/agent/runs/[id]/page";
import { AdminMcpView } from "./AdminMcpView";

vi.mock("./AdminMcpCallsView", () => ({ AdminMcpCallsView: () => <p>审计列表</p> }));
vi.mock("./AdminMcpUpstreamView", () => ({ AdminMcpUpstreamView: () => <p>接入列表</p> }));

afterEach(cleanup);

it("管理总览助手入口显式使用管理员模式", async () => {
  const page = await AdminPage({ searchParams: Promise.resolve({ panel: "assistant" }) });
  expect(page.props.mode).toBe("admin");
});

it.each([["run%3F1", "run?1"], ["run%zz", "run%zz"]])("调用链参数 %s 安全解码", async (id, expected) => {
  const page = await AdminAgentRunTracePage({ params: Promise.resolve({ id }) });
  expect(page.props.agentRunId).toBe(expected);
});

it("外部接入和调用审计随路由切换，同一路由保留手动选择", () => {
  const view = render(<AdminMcpView />);
  expect(screen.getByText("审计列表")).toBeTruthy();
  view.rerender(<AdminMcpView initialTab="upstream" />);
  expect(screen.getByText("接入列表")).toBeTruthy();
  fireEvent.click(screen.getByRole("tab", { name: "调用审计" }));
  view.rerender(<AdminMcpView initialTab="upstream" />);
  expect(screen.getByText("审计列表")).toBeTruthy();
  fireEvent.click(screen.getByRole("tab", { name: "外部接入" }));
  view.rerender(<AdminMcpView />);
  expect(screen.getByText("审计列表")).toBeTruthy();
});
