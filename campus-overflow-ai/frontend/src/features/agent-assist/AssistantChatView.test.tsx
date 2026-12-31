// AI 课程助手视图测试（T-14 端到端接线）：流式回复渲染、记忆条数提示、
// 发送交互（Enter/禁用）、错误展示与空占位移除。
import "@testing-library/jest-dom/vitest";

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  send: vi.fn(),
  fetchModerationCases: vi.fn(),
  me: { id: 7, username: "alice", role: "student" } as { id: number; username: string; role: string },
  serverFlow: {
    sessions: [{ id: "admin-session", title: "治理会话", messages: [] }],
    active: { id: "admin-session", title: "治理会话", messages: [] },
    sending: false,
    error: null,
    steps: [] as Array<{ id: string; label?: string; detail?: string; status: "pending" | "running" | "done" | "failed" }>,
    send: vi.fn(),
    newSession: vi.fn(),
    selectSession: vi.fn(),
    clearSession: vi.fn(),
    deleteSession: vi.fn(),
  },
}));

vi.mock("@/api/agent-chat", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/agent-chat")>();
  return { ...actual, sendAgentChat: mocks.send };
});

vi.mock("@/shared/stores/session-store", () => ({
  useSessionStore: (selector: (state: { me: unknown }) => unknown) =>
    selector({ me: mocks.me }),
  getState: () => ({ me: mocks.me }),
}));

vi.mock("@/features/agent-chat/useServerChat", () => ({
  useServerChat: () => mocks.serverFlow,
}));

vi.mock("@/api/agent-sandboxes", () => ({
  fetchAgentSandboxes: vi.fn(async () => ({
    items: [
      ...[1, 2, 3].map((index) => ({
        key: `router-agent-${index}`, name: `ROUTER AGENT${index}`,
        purpose: "治理路由沙箱", boundary: "只读", mode: "manual" as const,
      })),
      ...[1, 2, 3, 4, 5].map((index) => ({
        key: `mul-agent-${index}`, name: `MUL AGENT${index}`,
        purpose: "多智能体协作沙箱", boundary: "请求级只读工具", mode: "manual" as const,
      })),
    ],
    online_probe: false,
  })),
}));

vi.mock("@/api/governance", () => ({
  fetchModerationCases: mocks.fetchModerationCases,
  fetchModerationCase: vi.fn(async () => ({
    id: 9, target_type: "user", target_id: 5, status: "pending", snapshot: null,
  })),
  fetchAdminOverview: vi.fn(async () => ({
    users: 47, today_questions: 50, pending_cases: 1, agent_proposed_cases: 0, pending_appeals: 0,
  })),
  resolveModerationCase: vi.fn(),
}));

// 课程条常驻渲染：课程列表与知识库概况都要隔离，否则失败态会插入额外 role="alert"
vi.mock("@/api/courses", () => ({
  fetchCourses: vi.fn(async () => ({ items: [], total: 0, page: 1, page_size: 50 })),
  fetchCourseDetail: vi.fn(),
}));

vi.mock("@/api/materials", () => ({
  fetchMaterialStats: vi.fn(async () => ({
    course_id: 1, material_count: 0, chunk_count: 0, indexed_count: 0,
  })),
}));

import { AssistantChatView } from "./AssistantChatView";
import { clearMemoryEntries } from "@/shared/lib/browser-memory";

beforeEach(() => {
  window.localStorage.clear();
  mocks.send.mockReset();
  mocks.fetchModerationCases.mockReset().mockResolvedValue({
    items: [{
      id: 9, target_type: "user", target_id: 5, risk_level: "high", source: "agent",
      reason: "多次辱骂用户", snapshot: null, status: "pending", resolution: null,
      resolved_by: null, resolved_at: null, manager_feedback: null, agent_decision: null,
      decision_source: null, decision_trace: null, trace_id: "trace-9", agent_run_id: "run-9",
      created_at: "2026-12-01T10:00:00+08:00", updated_at: "2026-12-01T10:00:00+08:00",
    }],
    total: 1,
    page: 1,
    page_size: 8,
  });
  mocks.me.id = 7;
  mocks.me.username = "alice";
  mocks.me.role = "student";
  // jsdom 未实现 scrollTo（组件新消息滚动底部），补空实现
  window.HTMLElement.prototype.scrollTo = () => {};
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const flush = async (times = 20) => {
  for (let i = 0; i < times; i += 1) await Promise.resolve();
};

describe("AssistantChatView AI 课程助手", () => {
  it("管理员显示会话、对话与右侧治理工单面板；学生不显示面板", async () => {
    mocks.me.role = "admin";

    const admin = render(<AssistantChatView />);
    expect((await screen.findAllByText("会话列表")).length).toBeGreaterThan(0);
    expect(screen.getByText("对话记录")).toBeInTheDocument();
    // 面板默认收起为导轨（入口常驻），展开后才渲染工单卡片
    fireEvent.click(screen.getByRole("button", { name: "展开治理工单报告" }));
    fireEvent.click(await screen.findByRole("button", { name: "带入对话" }));
    expect((screen.getByLabelText("消息输入") as HTMLTextAreaElement).value).toContain("工单 #9");
    expect(mocks.send).not.toHaveBeenCalled();
    admin.unmount();

    mocks.me.role = "student";
    render(<AssistantChatView />);
    expect(screen.queryByRole("button", { name: "展开治理工单报告" })).toBeNull();
  });

  it("步骤清单在管理端左侧逐条展开，沙箱卡片留在对话区底部", async () => {
    mocks.me.role = "admin";
    mocks.serverFlow.steps = [
      { id: "plan", label: "拆解问题", detail: "1 个检索步骤", status: "done" },
      { id: "a1-s1", label: "检索课程教材", detail: "searchKnowledge", status: "running" },
    ];
    const admin = render(<AssistantChatView />);
    // 步骤清单挂在左侧会话栏，右侧对话区底部是沙箱实例卡片
    expect(await screen.findByText("ROUTER AGENT1")).toBeInTheDocument();
    expect(screen.getByText("MUL AGENT5")).toBeInTheDocument();
    expect(screen.getAllByText("拆解问题").length).toBeGreaterThan(0);
    // 摘要行与步骤行都会出现同一个动作名
    expect(screen.getAllByText("检索课程教材").length).toBeGreaterThan(0);
    expect(screen.getAllByText("searchKnowledge").length).toBeGreaterThan(0);
    expect(screen.getAllByText("进行中").length).toBeGreaterThan(0);
    // 8 张卡（ROUTER 1-3 / MUL 1-5）；工具步骤 a1-s1 运行中 → MUL AGENT1 使用中
    expect(screen.getAllByText("空闲").length).toBe(7);
    expect(screen.getAllByText("使用中").length).toBe(1);
    admin.unmount();

    mocks.me.role = "teacher";
    mocks.serverFlow.steps = [];
    render(<AssistantChatView mode="teacher" />);
    expect(await screen.findByLabelText("运行步骤")).toBeInTheDocument();
    expect(screen.queryByText("ROUTER AGENT1")).toBeNull();
  });

  it("规划步骤运行中点亮 ROUTER 卡，步骤完成后沙箱回到空闲", async () => {
    mocks.me.role = "admin";
    mocks.serverFlow.steps = [{ id: "plan", label: "拆解问题", status: "running" }];
    const admin = render(<AssistantChatView />);
    expect(await screen.findByText("ROUTER AGENT1")).toBeInTheDocument();
    expect(screen.getAllByText("使用中").length).toBe(1);
    expect(screen.getAllByText("空闲").length).toBe(7);
    admin.unmount();

    mocks.serverFlow.steps = [{ id: "plan", label: "拆解问题", status: "done" }];
    render(<AssistantChatView />);
    expect(await screen.findByText("ROUTER AGENT1")).toBeInTheDocument();
    expect(screen.queryByText("使用中")).toBeNull();
    expect(screen.getAllByText("空闲").length).toBe(8);
  });

  it("删除当前会话是居中组件按钮，走 ConfirmDialog 二次确认", async () => {
    mocks.me.role = "admin";
    mocks.serverFlow.deleteSession = vi.fn(async () => {});
    render(<AssistantChatView />);
    const deleteButtons = await screen.findAllByRole("button", { name: "删除当前会话" });
    expect(deleteButtons.length).toBeGreaterThan(0);
    fireEvent.click(deleteButtons[0]);
    // 居中确认对话框（role=dialog）而不是浏览器 window.confirm
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("删除当前服务器会话？");
    fireEvent.click(screen.getByRole("button", { name: "删除" }));
    await waitFor(() => expect(mocks.serverFlow.deleteSession).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("点击加号创建独立会话，可以切回原会话且历史按账号保存", async () => {
    mocks.send.mockImplementation(async (_message, handlers) => { handlers.onDelta?.("原回复"); return { finishReason: "stop" }; });
    render(<AssistantChatView />);
    fireEvent.change(screen.getByLabelText("消息输入"), { target: { value: "原问题" } });
    fireEvent.click(screen.getByRole("button", { name: "发送" }));
    await screen.findByText("原回复");
    fireEvent.click(screen.getByRole("button", { name: "＋ 新会话" }));
    expect(screen.queryByText("原回复")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "原问题" }));
    expect(screen.getByText("原回复")).toBeInTheDocument();
    expect(window.localStorage.getItem("co_chat_user_7")).toContain("原回复");
  });

  it("切换会话中止请求，旧响应不能回写新会话", async () => {
    let emit: ((text: string) => void) | undefined;
    mocks.send.mockImplementation((_message, handlers) => { emit = handlers.onDelta; return new Promise(() => undefined); });
    render(<AssistantChatView />);
    fireEvent.change(screen.getByLabelText("消息输入"), { target: { value: "旧问题" } });
    fireEvent.click(screen.getByRole("button", { name: "发送" }));
    await waitFor(() => expect(mocks.send).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "＋ 新会话" }));
    expect(mocks.send.mock.calls[0][2].signal.aborted).toBe(true);
    emit?.("迟到的旧回复");
    expect(screen.queryByText("迟到的旧回复")).toBeNull();
  });

  it("清空记忆或切换账号中止在途回复，不带入新账号", async () => {
    let emit: ((text: string) => void) | undefined;
    mocks.send.mockImplementation((_message, handlers) => { emit = handlers.onDelta; return new Promise(() => undefined); });
    const view = render(<AssistantChatView />);
    fireEvent.change(screen.getByLabelText("消息输入"), { target: { value: "账号七的问题" } });
    fireEvent.click(screen.getByRole("button", { name: "发送" }));
    await waitFor(() => expect(mocks.send).toHaveBeenCalled());
    clearMemoryEntries(7);
    expect(mocks.send.mock.calls[0][2].signal.aborted).toBe(true);
    mocks.me.id = 8;
    view.rerender(<AssistantChatView />);
    emit?.("旧账号迟到回复");
    expect(screen.queryByText("旧账号迟到回复")).toBeNull();
    expect(screen.queryByText("账号七的问题", { selector: "li" })).toBeNull();
    expect(window.localStorage.getItem("co_chat_user_8")).not.toContain("账号七的问题");
  });
  it("无记忆时提示可在个人中心保存；有记忆时显示携带条数", () => {
    const { unmount } = render(<AssistantChatView />);
    expect(screen.getByText(/在个人中心保存个人记忆后/)).toBeInTheDocument();
    unmount();

    window.localStorage.setItem(
      "co_memory_user_7",
      JSON.stringify([{ id: "a", content: "偏好简洁回答", created_at: "2026-10-24T01:00:00Z" }]),
    );
    render(<AssistantChatView />);
    expect(screen.getByText(/已有你的 1 条个人记忆/)).toBeInTheDocument();
  });

  it("发送消息：流式增量渲染回复，调用携带正确 message", async () => {
    mocks.send.mockImplementation(async (message: string, handlers: {
      onMeta?: (meta: unknown) => void;
      onDelta?: (text: string) => void;
    }) => {
      expect(message).toBe("帮我梳理死锁的必要条件");
      handlers.onMeta?.({ agentRunId: "r", traceId: "t", ai: true });
      handlers.onDelta?.("死锁的");
      handlers.onDelta?.("四个必要条件");
      return { finishReason: "stop" };
    });
    render(<AssistantChatView />);
    fireEvent.change(screen.getByLabelText("消息输入"), {
      target: { value: "帮我梳理死锁的必要条件" },
    });
    fireEvent.click(screen.getByRole("button", { name: "发送" }));
    await waitFor(() => {
      expect(screen.getByText("死锁的四个必要条件")).toBeInTheDocument();
    });
    expect(mocks.send).toHaveBeenCalledTimes(1);
  });

  it("Enter 发送；空消息与发送中禁用按钮", async () => {
    mocks.send.mockImplementation(() => new Promise(() => undefined)); // 永不完成的发送
    render(<AssistantChatView />);
    const input = screen.getByLabelText("消息输入");
    // 状态断言一律重新查询 DOM，避免持有陈旧节点引用
    expect(screen.getByRole("button", { name: "发送" })).toBeDisabled(); // 空消息

    fireEvent.change(input, { target: { value: "问题" } });
    await waitFor(() => expect(screen.getByRole("button", { name: "发送" })).toBeEnabled());
    fireEvent.keyDown(input, { key: "Enter", shiftKey: false });
    await waitFor(() => expect(mocks.send).toHaveBeenCalledTimes(1));
    // 发送中按钮文案为"回答中…"且禁用；完成后的恢复由"发送消息"用例的成功路径覆盖
    await waitFor(() => expect(screen.getByRole("button", { name: "回答中…" })).toBeDisabled());
  });

  it("请求失败：错误提示展示，空回复占位移除", async () => {
    mocks.send.mockRejectedValue(new Error("任务运行超时"));
    render(<AssistantChatView />);
    fireEvent.change(screen.getByLabelText("消息输入"), { target: { value: "问题" } });
    fireEvent.click(screen.getByRole("button", { name: "发送" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("AI 助手暂不可用");
    // 仅剩用户消息，无空 assistant 占位
    expect(screen.getByText("问题", { selector: "li" })).toBeInTheDocument();
    expect(screen.queryByText("正在输入…")).toBeNull();
  });

  it("教师路由即使会话是管理员，也只显示教学助手", () => {
    mocks.me = { id: 7, username: "admin01", role: "admin" };
    render(<AssistantChatView mode="teacher" />);

    expect(screen.getByRole("heading", { name: "教学助手" })).toBeInTheDocument();
    expect(screen.queryByText("治理助手")).toBeNull();
  });

  it("管理路由非管理员显示无权限，不进入治理助手", () => {
    mocks.me = { id: 7, username: "teacher01", role: "teacher" };
    render(<AssistantChatView mode="admin" />);

    expect(screen.getByText("你当前的角色没有访问权限")).toBeInTheDocument();
    expect(screen.queryByText("治理助手")).toBeNull();
  });
});

it("管理员输入全部治理只打开待确认面板，不向模型发送", async () => {
  mocks.me.role = "admin";
  mocks.serverFlow.send.mockClear();
  render(<AssistantChatView />);
  const input = screen.getByLabelText("消息输入");
  fireEvent.change(input, { target: { value: "全部治理" } });
  fireEvent.keyDown(input, { key: "Enter", isComposing: true });
  expect(screen.queryByLabelText("批量治理")).toBeNull();
  fireEvent.keyDown(input, { key: "Enter" });
  expect(await screen.findByText(/批量治理 · 1 条待审/)).toBeTruthy();
  expect(mocks.serverFlow.send).not.toHaveBeenCalled();
});
