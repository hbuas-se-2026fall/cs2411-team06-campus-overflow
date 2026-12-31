import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchAiAnswer: vi.fn(),
  retryAiAnswer: vi.fn(),
  streamAiAnswerProgress: vi.fn(),
}));

vi.mock("@/api/ai-answer", () => ({
  fetchAiAnswer: mocks.fetchAiAnswer,
  retryAiAnswer: mocks.retryAiAnswer,
  streamAiAnswerProgress: mocks.streamAiAnswerProgress,
}));

// 追问线程独立测试（CommentList.test）；这里只验证卡片编排
vi.mock("./CommentList", () => ({
  CommentList: (props: { variant?: string; currentUsername?: string | null; canModerate?: boolean }) => (
    <div
      data-testid="followup-thread"
      data-variant={props.variant ?? "comment"}
      data-username={props.currentUsername ?? ""}
      data-moderate={props.canModerate ? "1" : "0"}
    />
  ),
}));

import { AiAnswerCard } from "./AiAnswerCard";

const READY_VIEW = {
  answer_id: 7,
  question_id: 3,
  status: "ready",
  body: "顺序表适合随机访问，链表适合频繁插入删除。",
  sources: [
    { kind: "question", id: 9, title: "顺序表与链表的取舍", url: "/questions/9" },
    { kind: "knowledge", chunkId: "chunk-1", title: "线性表" },
  ],
  note: "参考答案由 AI 依据站内历史问题与课程资料生成，请自行核实、修改后再发布。",
  created_at: "2026-12-09T20:00:00",
};

beforeEach(() => {
  mocks.fetchAiAnswer.mockReset();
  mocks.retryAiAnswer.mockReset().mockResolvedValue({ answer_id: 7, status: "generating" });
  // 进度流默认「打开即挂起」：不产生事件、不结束，轮询用例仍按原节奏断言
  mocks.streamAiAnswerProgress.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("AiAnswerCard（提问即自动生成的 AI 回答）", () => {
  it("折叠预览也按 Markdown 渲染，不把 ** 记号原样露给用户", async () => {
    mocks.fetchAiAnswer.mockResolvedValue({
      ...READY_VIEW,
      body: "**结论**：顺序表适合随机访问。",
    });
    render(<AiAnswerCard questionId={3} />);

    await waitFor(() => expect(screen.getByText("AI 辅助参考")).toBeTruthy());
    // 未展开时也必须是渲染后的富文本：加粗文本存在，字面星号不存在
    expect(screen.getByText("结论").tagName).toBe("STRONG");
    expect(screen.queryByText(/\*\*结论\*\*/)).toBeNull();
  });

  it("生成中：进度流事件把「正在检索」阶段与已用时显示出来", async () => {
    mocks.fetchAiAnswer.mockResolvedValue({ ...READY_VIEW, status: "generating", body: "" });
    mocks.streamAiAnswerProgress.mockImplementation(
      async (_id: number, options: { onEvent: (event: unknown) => void }) => {
        options.onEvent({
          status: "generating",
          stage: "正在检索课程教材与历史问题",
          elapsed_s: 5,
        });
      },
    );
    render(<AiAnswerCard questionId={3} />);

    await waitFor(() =>
      expect(screen.getByText(/正在检索课程教材与历史问题/)).toBeTruthy());
    expect(screen.getByText(/已用时 5 秒/)).toBeTruthy();
  });

  it("就绪：展示回答与引用来源，追问按钮展开追问线程", async () => {
    mocks.fetchAiAnswer.mockResolvedValue(READY_VIEW);
    render(<AiAnswerCard questionId={3} />);

    await waitFor(() => expect(screen.getByText("AI 辅助参考")).toBeTruthy());
    expect(screen.getByText("AI 回答")).toBeTruthy();
    // 不计入回答数的定位提示
    expect(screen.getByText(/不计入回答数/)).toBeTruthy();
    fireEvent.click(screen.getByText("展开查看"));
    expect(screen.getByText(/顺序表适合随机访问/)).toBeTruthy();
    expect(screen.getByText("顺序表与链表的取舍")).toBeTruthy();
    expect(screen.getByText("线性表")).toBeTruthy();

    fireEvent.click(screen.getByText("追问"));
    const thread = screen.getByTestId("followup-thread");
    expect(thread.getAttribute("data-variant")).toBe("followup");
  });

  it("追问线程透传当前用户与治理权限", async () => {
    mocks.fetchAiAnswer.mockResolvedValue(READY_VIEW);
    render(
      <AiAnswerCard
        questionId={3}
        currentUsername="student01"
        canModerate
      />,
    );
    fireEvent.click(await screen.findByText("追问"));
    const thread = screen.getByTestId("followup-thread");
    expect(thread.getAttribute("data-username")).toBe("student01");
    expect(thread.getAttribute("data-moderate")).toBe("1");
  });

  it("不安全引用来源不渲染为链接", async () => {
    mocks.fetchAiAnswer.mockResolvedValue({
      ...READY_VIEW,
      sources: [
        { kind: "question", id: 9, title: "站内问题", url: "/questions/9" },
        { kind: "web", title: "危险来源", url: "/\\evil.com" },
        { kind: "web", title: "脚本协议", url: "javascript:alert(1)" },
      ],
    });
    render(<AiAnswerCard questionId={3} />);
    fireEvent.click(await screen.findByText("展开查看"));
    expect(screen.getByRole("link", { name: "站内问题" }).getAttribute("href")).toBe("/questions/9");
    expect(screen.queryByRole("link", { name: "危险来源" })).toBeNull();
    expect(screen.queryByRole("link", { name: "脚本协议" })).toBeNull();
    expect(screen.getByText("危险来源")).toBeTruthy();
  });

  it("复制成功与失败都会给出中文反馈", async () => {
    mocks.fetchAiAnswer.mockResolvedValue(READY_VIEW);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<AiAnswerCard questionId={3} />);
    fireEvent.click(await screen.findByRole("button", { name: "复制" }));
    expect(await screen.findByText("已复制到剪贴板")).toBeTruthy();

    writeText.mockRejectedValueOnce(new Error("denied"));
    fireEvent.click(screen.getByRole("button", { name: "复制" }));
    expect(await screen.findByText("复制失败，请手动选中文本复制")).toBeTruthy();
  });

  it("采纳会等待异步 onAccept 完成后再恢复按钮", async () => {
    let resolveAccept: (() => void) | undefined;
    const onAccept = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveAccept = resolve;
        }),
    );
    mocks.fetchAiAnswer.mockResolvedValue(READY_VIEW);
    render(<AiAnswerCard questionId={3} canAccept onAccept={onAccept} />);
    const button = await screen.findByRole("button", { name: "采纳 AI 回答为解决方案" });
    fireEvent.click(button);
    expect(await screen.findByText("采纳中…")).toBeTruthy();
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(button);
    expect(onAccept).toHaveBeenCalledTimes(1);
    resolveAccept?.();
    await waitFor(() => expect(screen.getByText("采纳为解决方案")).toBeTruthy());
  });

  it("生成中：提示正在生成并自动轮询", async () => {
    mocks.fetchAiAnswer.mockResolvedValueOnce({
      ...READY_VIEW,
      body: "",
      sources: [],
      status: "generating",
    });
    render(<AiAnswerCard questionId={3} />);
    await waitFor(() =>
      expect(screen.getByText(/正在根据站内资料生成回答/)).toBeTruthy(),
    );
  });

  it("连续生成中后自动显示正文，就绪后停止", async () => {
    vi.useFakeTimers();
    const pending = { ...READY_VIEW, body: "", status: "generating" };
    mocks.fetchAiAnswer.mockResolvedValueOnce(pending).mockResolvedValueOnce(pending)
      .mockResolvedValueOnce(pending).mockResolvedValue(READY_VIEW);
    await act(async () => { render(<AiAnswerCard questionId={3} />); });
    await act(async () => { await vi.advanceTimersByTimeAsync(29_999); });
    expect(mocks.fetchAiAnswer).toHaveBeenCalledTimes(3);
    expect(screen.getByText(/正在根据站内资料生成回答/)).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(screen.getByText(READY_VIEW.body)).toBeTruthy();
    await act(async () => { await vi.advanceTimersByTimeAsync(20_000); });
    expect(mocks.fetchAiAnswer).toHaveBeenCalledTimes(4);
  });

  it("初次读取后最多轮询 48 次", async () => {
    vi.useFakeTimers();
    mocks.fetchAiAnswer.mockResolvedValue({ ...READY_VIEW, status: "generating" });
    await act(async () => { render(<AiAnswerCard questionId={3} />); });
    await act(async () => { await vi.advanceTimersByTimeAsync(500_000); });
    expect(mocks.fetchAiAnswer).toHaveBeenCalledTimes(49);
    expect(screen.getByText(/已暂停自动刷新/)).toBeTruthy();
    mocks.fetchAiAnswer.mockResolvedValueOnce({ ...READY_VIEW, status: "generating" })
      .mockResolvedValue(READY_VIEW);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "刷新状态" })); });
    expect(screen.queryByText(/已暂停自动刷新/)).toBeNull();
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(screen.getByText(READY_VIEW.body)).toBeTruthy();
    expect(mocks.retryAiAnswer).not.toHaveBeenCalled();
  });

  it("无重新生成权限时不提示读者重试", async () => {
    mocks.fetchAiAnswer.mockResolvedValue({
      ...READY_VIEW, status: "failed", note: "AI 回答生成失败，请重试",
    });
    render(<AiAnswerCard questionId={3} />);
    expect(await screen.findByText(/可由提问者、教师或管理员重新生成/)).toBeTruthy();
    expect(screen.queryByText(/请重试/)).toBeNull();
    expect(screen.queryByRole("button", { name: "重新生成" })).toBeNull();
  });

  it("重新生成不沿用上轮进度，旧连接的延迟事件不会覆盖新状态", async () => {
    const pending = { ...READY_VIEW, status: "generating", body: "" };
    mocks.fetchAiAnswer.mockResolvedValueOnce(pending)
      .mockResolvedValueOnce({ ...pending, status: "failed" })
      .mockResolvedValue(pending);
    render(<AiAnswerCard questionId={3} canRetry />);
    await waitFor(() => expect(mocks.streamAiAnswerProgress).toHaveBeenCalledTimes(1));
    const previous = mocks.streamAiAnswerProgress.mock.calls[0][1];
    await act(async () => {
      previous.onEvent({ status: "failed", stage: "生成失败", elapsed_s: 22 });
    });
    fireEvent.click(await screen.findByText("重新生成"));
    await waitFor(() => expect(mocks.streamAiAnswerProgress).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(/已用时 22 秒/)).toBeNull();
    act(() => previous.onEvent({ status: "generating", stage: "旧任务", elapsed_s: 23 }));
    expect(screen.queryByText(/旧任务/)).toBeNull();
    expect(screen.getByText(/正在根据站内资料生成回答/)).toBeTruthy();
  });

  it.each(["", "  "])("空正文 %j 只保留有效操作和提示", async (body) => {
    mocks.fetchAiAnswer.mockResolvedValue({ ...READY_VIEW, body, sources: [], note: "未找到依据" });
    render(<AiAnswerCard questionId={3} canAccept canRetry onAccept={vi.fn()} />);
    await screen.findByText("未找到依据");
    expect(screen.queryByRole("button", { name: /采纳|复制|展开查看/ })).toBeNull();
    expect(screen.getByText("重新生成")).toBeTruthy();
  });

  it("重新生成请求失败时提示并保留正文", async () => {
    mocks.fetchAiAnswer.mockResolvedValue(READY_VIEW);
    mocks.retryAiAnswer.mockRejectedValueOnce(new Error("network"));
    render(<AiAnswerCard questionId={3} canRetry />);
    fireEvent.click(await screen.findByText("重新生成"));
    expect((await screen.findByRole("alert")).textContent).toContain("重新生成失败");
    expect(screen.getByText(READY_VIEW.body)).toBeTruthy();
  });

  it("失败：可点重新生成回到生成中", async () => {
    mocks.fetchAiAnswer.mockResolvedValue({
      ...READY_VIEW,
      body: "",
      sources: [],
      status: "failed",
      note: "AI 回答生成失败，请重试",
    });
    render(<AiAnswerCard questionId={3} canRetry />);
    await waitFor(() => expect(screen.getByText("重新生成")).toBeTruthy());

    mocks.fetchAiAnswer.mockResolvedValueOnce({
      ...READY_VIEW,
      body: "",
      sources: [],
      status: "generating",
    });
    fireEvent.click(screen.getByText("重新生成"));
    await waitFor(() => expect(mocks.retryAiAnswer).toHaveBeenCalledWith(3));
    await waitFor(() =>
      expect(screen.getByText(/正在根据站内资料生成回答/)).toBeTruthy(),
    );
  });

  it("404（历史问题无 AI 回答行）：不渲染卡片", async () => {
    const { ApiError } = await import("@/api/client");
    mocks.fetchAiAnswer.mockRejectedValue(new ApiError(404, "not found"));
    const { container } = render(<AiAnswerCard questionId={3} />);
    await waitFor(() => expect(container.querySelector("section")).toBeNull());
  });

  it("采纳：提问者可见「采纳为解决方案」，点击回传 AI 回答 id", async () => {
    const onAccept = vi.fn();
    mocks.fetchAiAnswer.mockResolvedValue(READY_VIEW);
    render(<AiAnswerCard questionId={3} canAccept onAccept={onAccept} />);

    const button = await screen.findByRole("button", { name: "采纳 AI 回答为解决方案" });
    expect(screen.getByText("采纳为解决方案")).toBeTruthy();
    fireEvent.click(button);
    expect(onAccept).toHaveBeenCalledWith(7);
  });

  it("已采纳：AI 回答 id 与 acceptedAnswerId 相等时显示徽标且无采纳按钮", async () => {
    mocks.fetchAiAnswer.mockResolvedValue(READY_VIEW);
    render(<AiAnswerCard questionId={3} canRetry canAccept acceptedAnswerId={7} onAccept={vi.fn()} />);

    await screen.findByText("已采纳为解决方案");
    expect(screen.queryByText("重新生成")).toBeNull();
    expect(screen.queryByRole("button", { name: "采纳 AI 回答为解决方案" })).toBeNull();
  });

  it("非提问者或问题已解决时：不出现采纳按钮", async () => {
    mocks.fetchAiAnswer.mockResolvedValue(READY_VIEW);
    render(<AiAnswerCard questionId={3} />);
    await screen.findByText("追问");
    expect(screen.queryByRole("button", { name: "采纳 AI 回答为解决方案" })).toBeNull();
  });
});
