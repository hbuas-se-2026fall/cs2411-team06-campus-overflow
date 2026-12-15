// 需求 5.7 AI 辅助回答测试：mock 模型 + mock 内部客户端，零真实网络
// 覆盖：有来源 happy path、来源标识过滤（防编造）、无来源依据不足、检索失败明确失败、只读断言
import { describe, expect, it, vi } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { z } from "zod";

import type { InternalClient } from "../src/internal-client";
import { createRunContext } from "../src/observability/run-context";
// 装配副作用导入：内置 handler 在模块导入时注册进 task router
import "../src/tasks";
import { ensureBuiltinTools } from "../src/tools";
import { createToolRegistry } from "../src/tools/registry";
import { dispatchTask } from "../src/tasks/router";
import type { TaskContext } from "../src/tasks/router";

const zeroUsage = {
  inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 0, text: 0, reasoning: 0 },
};

const modelWithText = (...texts: string[]) =>
  new MockLanguageModelV4({
    doGenerate: texts.map((text) => ({
      content: [{ type: "text", text }],
      finishReason: { unified: "stop", raw: undefined },
      usage: zeroUsage,
      warnings: [],
    })),
  });

/** 检索计划：一次 searchQuestions + 一次 searchKnowledge */
const ANSWER_PLAN = JSON.stringify({
  steps: [
    { stepId: "s1", objective: "检索站内历史问题", toolName: "searchQuestions", args: { keyword: "$input.questionTitle", courseId: "$input.courseId", limit: 5 } },
    { stepId: "s2", objective: "检索课程资料", toolName: "searchKnowledge", args: { query: "$input.questionTitle", limit: 3 } },
  ],
});

/** 无课程限定的检索计划（输入不带 courseId 时使用） */
const ANSWER_PLAN_NO_COURSE = JSON.stringify({
  steps: [
    { stepId: "s1", objective: "检索站内历史问题", toolName: "searchQuestions", args: { keyword: "$input.questionTitle", limit: 5 } },
  ],
});

const buildContext = (model: TaskContext["model"], client?: InternalClient): TaskContext => {
  const registry = createToolRegistry();
  if (client) ensureBuiltinTools(client, registry);
  return {
    runContext: createRunContext({ taskType: "answer_assist", traceId: "trace-answer-assist-1" }),
    model,
    internalClient: client,
    toolRegistry: registry,
  };
};

const buildClientMock = (
  questions: Array<{ id: number; title: string; courseId: number }>,
  rejectSearch = false,
) => {
  const writeProbes = { post: vi.fn(), patch: vi.fn(), put: vi.fn() };
  const client = {
    searchCourses: vi.fn().mockResolvedValue([]),
    searchQuestions: rejectSearch
      ? vi.fn().mockRejectedValue(new Error("backend down"))
      : vi.fn().mockResolvedValue(questions),
    fetchTags: vi.fn().mockResolvedValue([]),
    ...writeProbes,
  } as unknown as InternalClient;
  return { client, writeProbes };
};

/** searchKnowledge 是请求级工具，测试里直接注册一个 stub 进注册表 */
const registerKnowledgeStub = (context: TaskContext, hits: Array<{ chunk_id: string; title?: string; text: string }>) => {
  context.toolRegistry?.registerTool({
    name: "searchKnowledge",
    description: "stub",
    riskLevel: "low",
    inputSchema: z.object({ query: z.string().optional(), limit: z.number().optional() }),
    execute: async () => ({ configured: true, hits }),
  });
};

describe("answer_assist（需求 5.7）", () => {
  it("有来源：生成参考答案，来源标题/链接取自站内检索结果", async () => {
    const { client, writeProbes } = buildClientMock([
      { id: 9, title: "顺序表与链表的取舍", courseId: 1 },
      { id: 12, title: "数组随机访问原理", courseId: 1 },
    ]);
    const model = modelWithText(
      ANSWER_PLAN,
      JSON.stringify({
        answerMarkdown: "顺序表适合随机访问，链表适合频繁插入删除。",
        citedQuestionIds: [9, 99],
        citedKnowledgeChunks: ["chunk-1"],
      }),
    );
    const context = buildContext(model, client);
    registerKnowledgeStub(context, [
      { chunk_id: "chunk-1", title: "线性表", text: "顺序表支持 O(1) 随机访问。" },
      { chunk_id: "chunk-2", title: "链表", text: "链表插入删除为 O(1)。" },
    ]);
    const result = (await dispatchTask(
      "answer_assist",
      { questionTitle: "顺序表和链表分别适合什么场景", questionBody: "简要分析", courseId: 1 },
      context,
    )) as {
      answerMarkdown: string;
      sources: Array<{ kind: string; id?: number; chunkId?: string; title: string; url?: string }>;
      hasInSiteEvidence: boolean;
      note: string;
    };

    expect(result.answerMarkdown).toContain("顺序表");
    expect(result.hasInSiteEvidence).toBe(true);
    // 99 不在检索结果里，被丢弃；9 的标题/链接来自站内数据
    expect(result.sources).toEqual([
      { kind: "question", id: 9, title: "顺序表与链表的取舍", url: "/questions/9" },
      { kind: "knowledge", chunkId: "chunk-1", title: "线性表" },
    ]);
    expect(result.note).toContain("请自行核实");
    // 只读：不触碰任何写通道
    expect(writeProbes.post).not.toHaveBeenCalled();
    expect(writeProbes.patch).not.toHaveBeenCalled();
    expect(writeProbes.put).not.toHaveBeenCalled();
  });

  it("无来源：直接说明依据不足，不生成无依据答案", async () => {
    const { client } = buildClientMock([]);
    const model = modelWithText(ANSWER_PLAN);
    const context = buildContext(model, client);
    registerKnowledgeStub(context, []);
    const result = (await dispatchTask(
      "answer_assist",
      { questionTitle: "题目", questionBody: "正文", courseId: 1 },
      context,
    )) as { answerMarkdown: string; sources: unknown[]; hasInSiteEvidence: boolean; note: string };

    expect(result.answerMarkdown).toBe("");
    expect(result.sources).toEqual([]);
    expect(result.hasInSiteEvidence).toBe(false);
    expect(result.note).toContain("依据不足");
  });

  it("检索执行失败：明确失败，不用「依据不足」掩盖故障", async () => {
    const { client } = buildClientMock([], true);
    const model = modelWithText(ANSWER_PLAN);
    const context = buildContext(model, client);
    registerKnowledgeStub(context, []);
    await expect(
      dispatchTask("answer_assist", { questionTitle: "题目", questionBody: "正文", courseId: 1 }, context),
    ).rejects.toThrow("backend down");
  });

  it("附带检索（searchCourses）参数写错时不影响整轮回答：按已有证据继续作答", async () => {
    // 真机复现：deepseek 把 courseId 填进 searchCourses.keyword，此前会让整轮 500。
    // 现在 searchCourses 只补充课程上下文，它降级不应连累 searchQuestions 的证据。
    const { client } = buildClientMock([{ id: 11, title: "红黑树旋转条件", courseId: 1 }]);
    const model = modelWithText(JSON.stringify({
      steps: [
        { stepId: "s1", objective: "检索站内历史问题", toolName: "searchQuestions",
          args: { keyword: "$input.questionTitle", courseId: "$input.courseId", limit: 5 } },
        { stepId: "s2", objective: "补充课程上下文", toolName: "searchCourses",
          args: { keyword: 1, limit: 3 } },
      ],
    }), JSON.stringify({
      answerMarkdown: "只有当变色无法消除红红相连时才需要旋转。",
      citedQuestionIds: [11],
      citedKnowledgeChunks: [],
    }));
    const context = buildContext(model, client);
    registerKnowledgeStub(context, []);
    const result = (await dispatchTask(
      "answer_assist", { questionTitle: "红黑树插入后为什么一定要旋转", questionBody: "正文", courseId: 1 }, context,
    )) as { answerMarkdown: string; sources: unknown[]; hasInSiteEvidence: boolean };
    expect(result.hasInSiteEvidence).toBe(true);
    expect(result.sources.length).toBeGreaterThan(0);
    expect(result.answerMarkdown.length).toBeGreaterThan(0);
  });

  it("取证必需工具 searchQuestions 失败仍然整轮报错，不被附带工具降级带过", async () => {
    const { client } = buildClientMock([], true);
    const model = modelWithText(JSON.stringify({
      steps: [
        { stepId: "s1", objective: "检索站内历史问题", toolName: "searchQuestions",
          args: { keyword: "$input.questionTitle", courseId: "$input.courseId", limit: 5 } },
        { stepId: "s2", objective: "补充课程上下文", toolName: "searchCourses",
          args: { keyword: 1, limit: 3 } },
      ],
    }));
    const context = buildContext(model, client);
    registerKnowledgeStub(context, []);
    await expect(
      dispatchTask("answer_assist", { questionTitle: "题目", questionBody: "正文", courseId: 1 }, context),
    ).rejects.toThrow("backend down");
  });

  it("无客户端：以依据不足模式返回，不空转模型", async () => {
    const model = modelWithText(ANSWER_PLAN);
    const result = (await dispatchTask(
      "answer_assist",
      { questionTitle: "题目", questionBody: "正文" },
      buildContext(model),
    )) as { hasInSiteEvidence: boolean; note: string };
    expect(result.hasInSiteEvidence).toBe(false);
    expect(result.note).toContain("依据不足");
  });

  it("模型漏写检索词时服务端钉死（keyword/query 补自问题标题）", async () => {
    const { client } = buildClientMock([{ id: 3, title: "链表真题", courseId: 1 }]);
    // 计划漏写 searchQuestions.keyword 与 searchKnowledge.query：不能降级失败，也不能空检索
    const model = modelWithText(
      JSON.stringify({
        steps: [
          { stepId: "s1", objective: "检索站内历史问题", toolName: "searchQuestions", args: { courseId: "$input.courseId", limit: 5 } },
          { stepId: "s2", objective: "检索课程资料", toolName: "searchKnowledge", args: { limit: 3 } },
        ],
      }),
      JSON.stringify({
        answerMarkdown: "参考：先走 k 步再同步走。",
        citedQuestionIds: [3],
        citedKnowledgeChunks: ["chunk-1"],
      }),
    );
    const context = buildContext(model, client);
    const knowledgeExecute = vi.fn(async () => ({
      configured: true,
      hits: [{ chunk_id: "chunk-1", title: "线性表", text: "顺序表支持 O(1) 随机访问。" }],
    }));
    context.toolRegistry?.registerTool({
      name: "searchKnowledge",
      description: "stub",
      riskLevel: "low",
      inputSchema: z.object({ query: z.string().optional(), limit: z.number().optional() }),
      execute: knowledgeExecute,
    });
    const result = (await dispatchTask(
      "answer_assist",
      { questionTitle: "顺序表和链表分别适合什么场景", questionBody: "简要分析", courseId: 1 },
      context,
    )) as { sources: Array<{ id?: number; chunkId?: string }>; hasInSiteEvidence: boolean };

    // 检索词按问题标题钉死，检索正常执行而不是降级进 failures
    expect(client.searchQuestions).toHaveBeenCalledWith(
      expect.objectContaining({ keyword: "顺序表和链表分别适合什么场景", courseId: 1 }),
      context.runContext.traceId,
    );
    expect(knowledgeExecute).toHaveBeenCalledWith(
      expect.objectContaining({ query: "顺序表和链表分别适合什么场景" }),
      expect.anything(),
    );
    expect(result.hasInSiteEvidence).toBe(true);
    expect(result.sources).toEqual([
      { kind: "question", id: 3, title: "链表真题", url: "/questions/3" },
      { kind: "knowledge", chunkId: "chunk-1", title: "线性表" },
    ]);
  });

  it("模型漏写课程参数时服务端钉死检索范围（不按越界失败）", async () => {
    const { client } = buildClientMock([{ id: 3, title: "链表真题", courseId: 1 }]);
    const model = modelWithText(
      ANSWER_PLAN_NO_COURSE,
      JSON.stringify({
        answerMarkdown: "参考：先走 k 步再同步走。",
        citedQuestionIds: [3],
        citedKnowledgeChunks: [],
      }),
    );
    const context = buildContext(model, client);
    const result = (await dispatchTask(
      "answer_assist",
      { questionTitle: "题目", questionBody: "正文", courseId: 1 },
      context,
    )) as { sources: Array<{ id?: number }>; hasInSiteEvidence: boolean };

    // 检索按请求课程范围执行，而不是放开到全站
    expect(client.searchQuestions).toHaveBeenCalledWith(
      expect.objectContaining({ courseId: 1 }),
      context.runContext.traceId,
    );
    expect(result.hasInSiteEvidence).toBe(true);
    expect(result.sources).toEqual([
      { kind: "question", id: 3, title: "链表真题", url: "/questions/3" },
    ]);
  });
});
