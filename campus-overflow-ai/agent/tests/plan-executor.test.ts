// G-03 受控计划执行测试：计划契约、顺序执行、结果引用、越权拒绝、预算累计
// 覆盖《Agent层首批实施计划》G-03 检查点：未知工具、参数非法、越权、预算累计
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { InternalApiError } from "../src/internal-client";
import { createRunContext } from "../src/observability/run-context";
import {
  executePlan,
  PlanBudgetError,
  PlanExecutionError,
  PlanValidationError,
  validatePlan,
} from "../src/loop/plan-executor";
import { createToolRegistry, type AgentTool } from "../src/tools/registry";
import type { PlanList } from "../src/types/plan";
import { PlanListSchema } from "../src/types/plan";

/** 测试工具：回显输入并构造可引用结果 */
const makeEchoTool = (): AgentTool => ({
  name: "echo",
  description: "回显输入",
  riskLevel: "low",
  inputSchema: z.object({
    keyword: z.string().min(1).max(100),
    limit: z.number().int().min(1).max(10),
  }),
  execute: vi.fn(async (input) => {
    const { keyword, limit } = input as { keyword: string; limit: number };
    return { items: Array.from({ length: limit }, (_, i) => ({ id: i + 1, title: `${keyword}-${i + 1}` })) };
  }),
});

let toolContext = createRunContext({ taskType: "chat" });
beforeEach(() => { toolContext = createRunContext({ taskType: "chat" }); });

describe("受控计划执行（PlanList）", () => {
  const planWith = (steps: PlanList["steps"]): PlanList => ({ steps });

  it("待确认动作返回后停止后续工具，不占用人工等待连接", async () => {
    const registry = createToolRegistry();
    registry.registerTool({ name: "proposeGovernance", description: "申请", riskLevel: "low", inputSchema: z.object({}),
      execute: async () => ({ approval_required: true, requires_confirmation: true, request_id: "saved" }) });
    const next = vi.fn(async () => "不应执行");
    registry.registerTool({ name: "later", description: "后续", riskLevel: "low", inputSchema: z.object({}), execute: next });
    const result = await executePlan(planWith([
      { stepId: "s1", objective: "保存申请", toolName: "proposeGovernance", args: {} },
      { stepId: "s2", objective: "依赖审批结果", toolName: "later", args: {} },
    ]), { registry, toolContext, input: {} });
    expect(result.stepResults.get("s1")).toMatchObject({ approval_required: true });
    expect(result.state).toBe("waiting");
    expect(next).not.toHaveBeenCalled();
    expect(result.toolCallCount).toBe(1);
  });

  it("顺序执行模型计划，$input.* 引用解析为任务输入", async () => {
    const registry = createToolRegistry();
    const echo = makeEchoTool();
    registry.registerTool(echo);
    const plan = planWith([
      { stepId: "s1", objective: "检索关键词", toolName: "echo", args: { keyword: "$input.questionTitle", limit: "$input.limit" } },
    ]);
    const result = await executePlan(plan, {
      registry,
      toolContext,
      input: { questionTitle: "银行家算法", limit: 5 },
    });
    expect(result.failures.size).toBe(0);
    expect(result.toolCallCount).toBe(1);
    expect(result.stepResults.get("s1")).toEqual({
      items: Array.from({ length: 5 }, (_, i) => ({ id: i + 1, title: `银行家算法-${i + 1}` })),
    });
    expect(echo.execute).toHaveBeenCalledWith(
      { keyword: "银行家算法", limit: 5 },
      expect.objectContaining({ agentRunId: toolContext.agentRunId }),
    );
  });

  it("$stepId.* 引用前序步骤结果，并支持数组索引", async () => {
    const registry = createToolRegistry();
    registry.registerTool(makeEchoTool());
    const plan = planWith([
      { stepId: "s1", objective: "第一步", toolName: "echo", args: { keyword: "TCP", limit: 2 } },
      { stepId: "s2", objective: "引用第一步", toolName: "echo", args: { keyword: "$s1.items[0].title", limit: 1 } },
    ]);
    const result = await executePlan(plan, { registry, toolContext, input: {} });
    expect(result.failures.size).toBe(0);
    expect(result.stepResults.get("s2")).toEqual({ items: [{ id: 1, title: "TCP-1-1" }] });
    expect(result.toolCallCount).toBe(2);
  });

  it("未知工具：计划引用未注册工具被拒绝（PlanValidationError）", async () => {
    const registry = createToolRegistry();
    registry.registerTool(makeEchoTool());
    const plan = planWith([{ stepId: "s1", objective: "调用不存在工具", toolName: "deleteAll", args: {} }]);
    await expect(executePlan(plan, { registry, toolContext, input: {} })).rejects.toBeInstanceOf(
      PlanValidationError,
    );
  });

  it("参数非法：超出工具 schema 的参数被拒绝（PlanExecutionError）", async () => {
    const registry = createToolRegistry();
    registry.registerTool(makeEchoTool());
    const plan = planWith([{ stepId: "s1", objective: "超限参数", toolName: "echo", args: { keyword: "TCP", limit: 100 } }]);
    await expect(executePlan(plan, { registry, toolContext, input: {} })).rejects.toBeInstanceOf(
      PlanExecutionError,
    );
  });

  it("越权：模型计划指定操作者身份（user_id/role）被拒绝，不得作为授权依据", async () => {
    const registry = createToolRegistry();
    registry.registerTool(makeEchoTool());
    const plan = planWith([
      { stepId: "s1", objective: "指定用户", toolName: "echo", args: { keyword: "TCP", limit: 1, user_id: 9 } },
    ]);
    await expect(executePlan(plan, { registry, toolContext, input: {} })).rejects.toBeInstanceOf(
      PlanValidationError,
    );
    const planB = planWith([
      { stepId: "s1", objective: "指定角色", toolName: "echo", args: { keyword: "TCP", limit: 1, role: "admin" } },
    ]);
    await expect(executePlan(planB, { registry, toolContext, input: {} })).rejects.toBeInstanceOf(
      PlanValidationError,
    );
  });

  it("越权：任务输入不含身份字段，$input.user_id 引用被拒绝", async () => {
    const registry = createToolRegistry();
    registry.registerTool(makeEchoTool());
    const plan = planWith([
      { stepId: "s1", objective: "引用身份字段", toolName: "echo", args: { keyword: "$input.user_id", limit: 1 } },
    ]);
    await expect(
      executePlan(plan, { registry, toolContext, input: { questionTitle: "TCP" } }),
    ).rejects.toBeInstanceOf(PlanExecutionError);
  });

  it("字符串模板/表达式不是合法引用，一律拒绝", async () => {
    const registry = createToolRegistry();
    registry.registerTool(makeEchoTool());
    const plan = planWith([
      { stepId: "s1", objective: "模板拼接", toolName: "echo", args: { keyword: "$s1.items[0].title + 后缀", limit: 1 } },
    ]);
    await expect(executePlan(plan, { registry, toolContext, input: {} })).rejects.toBeInstanceOf(
      PlanValidationError,
    );
  });

  it("引用未执行步骤的结果被拒绝", async () => {
    const registry = createToolRegistry();
    registry.registerTool(makeEchoTool());
    const plan = planWith([
      { stepId: "s1", objective: "前向引用", toolName: "echo", args: { keyword: "$s2.items[0].title", limit: 1 } },
    ]);
    await expect(executePlan(plan, { registry, toolContext, input: {} })).rejects.toBeInstanceOf(
      PlanExecutionError,
    );
  });

  it("预算累计：运行级已用次数跨计划累计，超 12 次拒绝继续执行", async () => {
    const registry = createToolRegistry();
    registry.registerTool(makeEchoTool());
    const planSteps = (count: number): PlanList["steps"] =>
      Array.from({ length: count }, (_, i) => ({
        stepId: `s${i + 1}`,
        objective: `步骤 ${i + 1}`,
        toolName: "echo",
        args: { keyword: "TCP", limit: 1 },
      }));
    // 同一运行第一次执行 8 步
    const first = await executePlan(planWith(planSteps(8)), { registry, toolContext, input: {} });
    expect(first.toolCallCount).toBe(8);
    // 第二次执行 5 步：累计 8+5=13 超 12，第 5 步执行前拒绝
    await expect(
      executePlan(planWith(planSteps(5)), { registry, toolContext, input: {} }),
    ).rejects.toBeInstanceOf(PlanBudgetError);
  });

  it("必需工具约束：计划缺少任务必需工具步骤被拒绝", async () => {
    const registry = createToolRegistry();
    registry.registerTool(makeEchoTool());
    const plan = planWith([{ stepId: "s1", objective: "无词表步骤", toolName: "echo", args: { keyword: "TCP", limit: 1 } }]);
    expect(() => validatePlan(plan, { registry, requiredTools: ["fetchTags"] })).toThrow(PlanValidationError);
    expect(() => validatePlan(plan, { registry, requiredTools: ["echo"] })).not.toThrow();
  });

  it("非低风险工具与重复步骤 ID 被拒绝", async () => {
    const registry = createToolRegistry();
    registry.registerTool(makeEchoTool());
    registry.registerTool({
      name: "moderate",
      description: "审批级工具",
      riskLevel: "high",
      inputSchema: z.object({ keyword: z.string() }),
      execute: vi.fn(async () => ({ ok: true })),
    });
    const highRiskPlan = planWith([
      { stepId: "s1", objective: "高风险工具", toolName: "moderate", args: { keyword: "x" } },
    ]);
    await expect(executePlan(highRiskPlan, { registry, toolContext, input: {} })).rejects.toBeInstanceOf(
      PlanValidationError,
    );
    const dupPlan = planWith([
      { stepId: "s1", objective: "重复 ID", toolName: "echo", args: { keyword: "TCP", limit: 1 } },
      { stepId: "s1", objective: "重复 ID 2", toolName: "echo", args: { keyword: "TCP", limit: 1 } },
    ]);
    await expect(executePlan(dupPlan, { registry, toolContext, input: {} })).rejects.toBeInstanceOf(
      PlanValidationError,
    );
  });

  it("步骤运行期失败按步骤收集（failures），不中断后续步骤", async () => {
    const registry = createToolRegistry();
    registry.registerTool({
      name: "flaky",
      description: "可能失败的工具",
      riskLevel: "low",
      inputSchema: z.object({ value: z.string() }),
      execute: vi.fn(async () => {
        throw new Error("backend down");
      }),
    });
    registry.registerTool(makeEchoTool());
    const flakyPlan = planWith([
      { stepId: "s1", objective: "会失败", toolName: "flaky", args: { value: "x" } },
      { stepId: "s2", objective: "继续执行", toolName: "echo", args: { keyword: "TCP", limit: 1 } },
    ]);
    const result = await executePlan(flakyPlan, { registry, toolContext, input: {} });
    expect(result.failures.get("s1")).toBeInstanceOf(Error);
    expect(result.stepResults.get("s2")).toBeTruthy();
    expect(result.toolCallCount).toBe(2);
  });

  it("同一运行自动累计预算，异常退出也不能重置；其他运行独立", async () => {
    const registry = createToolRegistry();
    const echo = makeEchoTool();
    registry.registerTool(echo);
    const run = createRunContext({ taskType: "chat" });
    const steps = (count: number) => Array.from({ length: count }, (_, i) => ({
      stepId: `s${i + 1}`, objective: "检索", toolName: "echo", args: { keyword: "TCP", limit: 1 },
    }));
    await executePlan(planWith(steps(8)), { registry, toolContext: run, input: {} });
    await expect(executePlan(planWith(steps(5)), {
      registry, toolContext: run, input: {},
    })).rejects.toBeInstanceOf(PlanBudgetError);
    await expect(executePlan(planWith(steps(1)), {
      registry, toolContext: run, input: {},
    })).rejects.toBeInstanceOf(PlanBudgetError);
    expect(echo.execute).toHaveBeenCalledTimes(12);
    const otherRun = createRunContext({ taskType: "chat" });
    const result = await executePlan(planWith(steps(1)), { registry, toolContext: otherRun, input: {} });
    expect(result.toolCallCount).toBe(1);
  });

  it("工具失败后若引用解析异常，已发出的失败调用仍计入同一运行预算", async () => {
    const registry = createToolRegistry();
    const echo = makeEchoTool();
    echo.execute = vi.fn(async () => { throw new Error("读取失败"); });
    registry.registerTool(echo);
    const run = createRunContext({ taskType: "chat" });
    const first = { stepId: "s1", objective: "读取", toolName: "echo", args: { keyword: "TCP", limit: 1 } };
    await expect(executePlan(planWith([
      first,
      { ...first, stepId: "s2", args: { keyword: "$s1.items[0].title", limit: 1 } },
    ]), { registry, toolContext: run, input: {} })).rejects.toBeInstanceOf(PlanExecutionError);
    const retry = await executePlan(planWith([first]), { registry, toolContext: run, input: {} });
    expect(retry.toolCallCount).toBe(2);
    expect(echo.execute).toHaveBeenCalledTimes(2);
  });

  it.each([401, 403])("后端 %s 立即终止，后续工具不再调用", async (status) => {
    const registry = createToolRegistry();
    const revoked = new InternalApiError(status, status, "身份失效");
    const echo = makeEchoTool();
    echo.execute = vi.fn(async () => { throw revoked; });
    registry.registerTool(echo);
    const run = createRunContext({ taskType: "chat" });
    const plan = planWith([1, 2].map((i) => ({
      stepId: `s${i}`, objective: "读取", toolName: "echo", args: { keyword: "TCP", limit: 1 },
    })));
    await expect(executePlan(plan, { registry, toolContext: run, input: {} })).rejects.toBe(revoked);
    expect(echo.execute).toHaveBeenCalledTimes(1);
  });

  it("静态校验后工具风险发生变化，下一步调用前拒绝执行", async () => {
    const registry = createToolRegistry();
    const echo = makeEchoTool();
    echo.execute = vi.fn(async () => {
      echo.riskLevel = "high";
      return { ok: true };
    });
    registry.registerTool(echo);
    const plan = planWith([1, 2].map((i) => ({
      stepId: `s${i}`, objective: "读取", toolName: "echo", args: { keyword: "TCP", limit: 1 },
    })));
    await expect(executePlan(plan, {
      registry, toolContext: createRunContext({ taskType: "chat" }), input: {},
    })).rejects.toBeInstanceOf(PlanValidationError);
    expect(echo.execute).toHaveBeenCalledTimes(1);
  });

  it("引用不能读取任务输入的原型属性", async () => {
    const registry = createToolRegistry();
    const echo = makeEchoTool();
    registry.registerTool(echo);
    const input = Object.create({ keyword: "原型上的数据" });
    const plan = planWith([
      { stepId: "s1", objective: "读取继承属性", toolName: "echo", args: { keyword: "$input.keyword", limit: 1 } },
    ]);
    await expect(executePlan(plan, {
      registry, toolContext: createRunContext({ taskType: "chat" }), input,
    })).rejects.toBeInstanceOf(PlanExecutionError);
    expect(echo.execute).not.toHaveBeenCalled();
  });

  it("数组空位不能通过引用读取原型上的索引值", async () => {
    const registry = createToolRegistry();
    const echo = makeEchoTool();
    const items = Object.setPrototypeOf(new Array(1), { 0: { title: "继承的索引" } });
    echo.execute = vi.fn(async () => ({ items }));
    registry.registerTool(echo);
    const plan = planWith([
      { stepId: "s1", objective: "读取数据", toolName: "echo", args: { keyword: "TCP", limit: 1 } },
      { stepId: "s2", objective: "引用索引", toolName: "echo", args: { keyword: "$s1.items[0].title", limit: 1 } },
    ]);
    await expect(executePlan(plan, { registry, toolContext, input: {} })).rejects.toBeInstanceOf(PlanExecutionError);
    expect(echo.execute).toHaveBeenCalledTimes(1);
  });

  it("低风险工具漏写必填参数时只降级该步，不中断整轮计划", async () => {
    const registry = createToolRegistry();
    const echo = makeEchoTool();
    registry.registerTool(echo);
    const plan = planWith([
      { stepId: "s1", objective: "忘了写 keyword", toolName: "echo", args: { limit: 3 } },
      { stepId: "s2", objective: "参数完整", toolName: "echo", args: { keyword: "索引", limit: 2 } },
    ]);
    const result = await executePlan(plan, { registry, toolContext, input: {} });

    expect(result.state).toBe("completed");
    expect(echo.execute).toHaveBeenCalledTimes(1);
    expect(result.failures.get("s1")).toBeInstanceOf(PlanExecutionError);
    expect(result.stepResults.get("s2")).toMatchObject({ items: expect.any(Array) });
  });

  it("低风险工具参数类型写错时也只降级该步，不中断整轮计划", async () => {
    // 真机复现：deepseek 把 courseId(7) 填进 searchCourses.keyword → expected string,
    // received number → 整轮 answer_assist 硬失败 500。低风险只读工具的类型误写应可降级。
    const registry = createToolRegistry();
    const echo = makeEchoTool();
    registry.registerTool(echo);
    const plan = planWith([
      { stepId: "s1", objective: "把课程号填进了关键词", toolName: "echo", args: { keyword: 7, limit: 3 } },
      { stepId: "s2", objective: "参数完整", toolName: "echo", args: { keyword: "索引", limit: 2 } },
    ]);
    const result = await executePlan(plan, { registry, toolContext, input: {} });

    expect(result.state).toBe("completed");
    expect(echo.execute).toHaveBeenCalledTimes(1);
    expect(result.failures.get("s1")).toBeInstanceOf(PlanExecutionError);
    expect(result.stepResults.get("s2")).toMatchObject({ items: expect.any(Array) });
  });

  it("高风险工具的同类参数问题仍然硬失败，不被降级掩盖", async () => {
    const registry = createToolRegistry();
    const riskyTool: AgentTool = {
      name: "riskyWrite",
      description: "高风险写入工具",
      riskLevel: "high",
      inputSchema: z.object({ keyword: z.string().min(1) }),
      execute: vi.fn(async () => ({ ok: true })),
    };
    registry.registerTool(riskyTool);
    const plan = planWith([
      { stepId: "s1", objective: "类型写错", toolName: "riskyWrite", args: { keyword: 7 } },
    ]);
    // 高风险工具在 requireExecutableTool 就被拦下，不会进入降级分支
    await expect(executePlan(plan, { registry, toolContext, input: {} }))
      .rejects.toBeInstanceOf(Error);
    expect(riskyTool.execute).not.toHaveBeenCalled();
  });

  it("低风险工具幻觉出 schema 外的多余键时剥离后继续执行，不让整轮 500", async () => {
    // 真机复现：glm 给 searchKnowledge（strict schema）编造 keyword/courseId → 硬失败 500
    const registry = createToolRegistry();
    const strictTool: AgentTool = {
      name: "strictSearch",
      description: "strict schema 只读工具",
      riskLevel: "low",
      inputSchema: z.object({ query: z.string().min(1) }).strict(),
      execute: vi.fn(async () => ({ hits: [{ chunk_id: "c1" }] })),
    };
    registry.registerTool(strictTool);
    const plan = planWith([
      { stepId: "s1", objective: "检索教材", toolName: "strictSearch",
        args: { query: "链表", keyword: "链表", courseId: 1 } },
    ]);

    const result = await executePlan(plan, { registry, toolContext, input: {} });

    expect(result.state).toBe("completed");
    expect(strictTool.execute).toHaveBeenCalledTimes(1);
    expect(result.failures.size).toBe(0);
    expect(result.stepResults.get("s1")).toMatchObject({ hits: [{ chunk_id: "c1" }] });
  });

  it("多余键与其他类型错误并存时不剥离，仍硬失败", async () => {
    const registry = createToolRegistry();
    const strictTool2: AgentTool = {
      name: "strictSearch2",
      description: "strict schema 只读工具",
      riskLevel: "low",
      inputSchema: z.object({ query: z.string() }).strict(),
      execute: vi.fn(async () => ({})),
    };
    registry.registerTool(strictTool2);
    const plan = planWith([
      // query 类型非法（args 里存在该键）+ 多余键：不属于纯多余键场景，不剥离
      { stepId: "s1", objective: "混合违规", toolName: "strictSearch2",
        args: { query: 123, keyword: "y" } },
    ]);

    await expect(executePlan(plan, { registry, toolContext, input: {} }))
      .rejects.toBeInstanceOf(PlanExecutionError);
    expect(strictTool2.execute).not.toHaveBeenCalled();
  });

  it("工具名带零宽字符时按净化后的名字匹配白名单，不再判成未知工具", async () => {
    const registry = createToolRegistry();
    const echo = makeEchoTool();
    registry.registerTool(echo);
    // 真机复现：模型在工具名后附了 64 个零宽空格，白名单比对失败整轮报错
    const dirtyName = `echo${"\u200B".repeat(64)}`;
    const plan = planWith([
      { stepId: "s1\u200B", objective: "带不可见字符的步骤", toolName: dirtyName, args: { keyword: "检索", limit: 1 } },
    ]);

    expect(() => validatePlan(plan, { registry })).not.toThrow();
    const result = await executePlan(plan, { registry, toolContext, input: {} });

    expect(result.state).toBe("completed");
    expect(echo.execute).toHaveBeenCalledTimes(1);
    expect(result.stepResults.get("s1")).toMatchObject({ items: expect.any(Array) });
  });

  it("计划 schema 解析时即净化标识符中的不可见字符", () => {
    const parsed = PlanListSchema.parse({
      steps: [{ stepId: "s1\u200B", objective: "净化", toolName: "echo\u200B\uFEFF" }],
    });
    expect(parsed.steps[0]?.stepId).toBe("s1");
    expect(parsed.steps[0]?.toolName).toBe("echo");
  });

  it("工具名写成一整句描述时吸附到唯一包含的工具名", async () => {
    const registry = createToolRegistry();
    const echo = makeEchoTool();
    registry.registerTool(echo);
    // 真机复现：deepseek 把工具名写成「echo 回显输入内容」这类描述，直接比对白名单会判未知工具
    const plan = planWith([
      { stepId: "s1", objective: "按描述命名", toolName: "echo 回显输入内容", args: { keyword: "检索", limit: 2 } },
    ]);

    expect(() => validatePlan(plan, { registry })).not.toThrow();
    const result = await executePlan(plan, { registry, toolContext, input: {} });

    expect(result.state).toBe("completed");
    expect(echo.execute).toHaveBeenCalledTimes(1);
    expect(result.stepResults.get("s1")).toMatchObject({ items: expect.any(Array) });
  });

  it("描述里包含多个已注册工具名时不做猜测，仍按未知工具返工", () => {
    const registry = createToolRegistry();
    registry.registerTool(makeEchoTool());
    registry.registerTool({ ...makeEchoTool(), name: "echoDetail" });
    const plan = planWith([
      { stepId: "s1", objective: "歧义命名", toolName: "echo 与 echoDetail 组合", args: {} },
    ]);

    expect(() => validatePlan(plan, { registry })).toThrow(PlanValidationError);
  });

  it("超长工具名不再卡 schema 自检，转为可返工的未知工具", () => {
    const longName = "检索课程教材中与该问题相关的知识点并返回原文片段";
    const parsed = PlanListSchema.parse({
      steps: [{ stepId: "s1", objective: "长工具名", toolName: longName }],
    });
    expect(parsed.steps[0]?.toolName).toBe(longName);
    const registry = createToolRegistry();
    registry.registerTool(makeEchoTool());
    expect(() => validatePlan(parsed, { registry })).toThrow(PlanValidationError);
  });
});
