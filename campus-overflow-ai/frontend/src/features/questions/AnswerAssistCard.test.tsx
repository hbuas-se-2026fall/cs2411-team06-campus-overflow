import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AnswerAssistCard } from "./AnswerAssistCard";

const RESULT = {
  code: 200,
  data: {
    answerMarkdown: "顺序表适合随机访问，链表适合频繁插入删除。",
    sources: [
      { kind: "question", id: 9, title: "顺序表与链表的取舍", url: "/questions/9" },
      { kind: "knowledge", chunkId: "chunk-1", title: "线性表" },
    ],
    hasInSiteEvidence: true,
    note: "参考答案由 AI 依据站内历史问题与课程资料生成，请自行核实、修改后再发布。",
  },
  message: "ok",
};

const NO_EVIDENCE_RESULT = {
  code: 200,
  data: {
    answerMarkdown: "",
    sources: [],
    hasInSiteEvidence: false,
    note: "检索不到可用的站内来源，依据不足，无法生成可靠参考答案。",
  },
  message: "ok",
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AnswerAssistCard（需求 5.7）", () => {
  it("生成参考答案：展示 AI 标注、来源链接，填入回答框不自动发布", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(RESULT));
    vi.stubGlobal("fetch", fetchMock);
    const onInsertDraft = vi.fn();

    render(
      <AnswerAssistCard
        questionTitle="顺序表和链表分别适合什么场景"
        questionBody="简要分析"
        courseId={1}
        onInsertDraft={onInsertDraft}
      />,
    );

    expect(screen.getByText("AI 辅助参考")).toBeTruthy();
    expect(screen.getByText("只生成草稿，不会自动发布")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "生成参考答案" }));
    await waitFor(() => {
      expect(screen.getByText(RESULT.data.answerMarkdown)).toBeTruthy();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/agent/agent/tasks/answer_assist",
      expect.objectContaining({ method: "POST" }),
    );
    // 来源标题与链接取自站内数据
    expect(screen.getByText("顺序表与链表的取舍")).toBeTruthy();
    expect(screen.getByText("线性表")).toBeTruthy();
    expect(screen.getByRole("link", { name: "顺序表与链表的取舍" }).getAttribute("href")).toBe("/questions/9");
    // 依据说明可见
    expect(screen.getByText(RESULT.data.note)).toBeTruthy();

    // 只进草稿：点「填入回答框」回调传给父组件，由用户决定是否发布
    fireEvent.click(screen.getByRole("button", { name: "填入回答框" }));
    expect(onInsertDraft).toHaveBeenCalledWith(RESULT.data.answerMarkdown);
  });

  it("无站内来源：说明依据不足，不展示答案与填入按钮", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(NO_EVIDENCE_RESULT));
    vi.stubGlobal("fetch", fetchMock);
    const onInsertDraft = vi.fn();

    render(
      <AnswerAssistCard
        questionTitle="题目"
        questionBody="正文"
        courseId={1}
        onInsertDraft={onInsertDraft}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "生成参考答案" }));

    await waitFor(() => {
      expect(screen.getByText(NO_EVIDENCE_RESULT.data.note)).toBeTruthy();
    });
    expect(screen.queryByRole("button", { name: "填入回答框" })).toBeNull();
    expect(onInsertDraft).not.toHaveBeenCalled();
  });

  it("接口失败：展示可重试失败态，不影响回答主流程", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({ code: 503, data: null, message: "Agent 服务繁忙，请稍后重试" }, { status: 503 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AnswerAssistCard
        questionTitle="题目"
        questionBody="正文"
        courseId={1}
        onInsertDraft={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "生成参考答案" }));

    await waitFor(() => {
      expect(screen.getByText("AI 辅助回答暂不可用，不影响正常回答")).toBeTruthy();
    });
    expect(screen.getByRole("button", { name: "重试" })).toBeTruthy();
  });
});
