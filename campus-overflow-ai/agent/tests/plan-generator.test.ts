import { describe, expect, it } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { z } from "zod";

import { generatePlan, normalizePlanWire, snapWireToolNames } from "../src/loop/plan-generator";
import { createRepairBudget } from "../src/loop/repair-budget";
import { createToolRegistry } from "../src/tools/registry";
import { PlanListSchema } from "../src/types/plan";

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

const registryWithSearch = () => {
  const registry = createToolRegistry();
  registry.registerTool({
    name: "searchQuestions",
    description: "检索站内问题",
    riskLevel: "low",
    inputSchema: z.object({ keyword: z.string() }),
    execute: async () => [],
  });
  return registry;
};

/** 幻觉计划：模型编造 draftAnswer 之类不存在的「写答案」工具（生产实测 glm-5.3 会犯） */
const BAD_PLAN = JSON.stringify({
  steps: [{ stepId: "s1", objective: "撰写参考答案", toolName: "draftAnswer", args: {} }],
});
const GOOD_PLAN = JSON.stringify({
  steps: [{ stepId: "s1", objective: "检索站内问题", toolName: "searchQuestions", args: { keyword: "链表" } }],
});

describe("generatePlan 计划校验返工（未知工具幻觉）", () => {
  it("首次计划含幻觉工具时回灌错误返工一次，返回合法计划", async () => {
    const plan = await generatePlan({
      model: modelWithText(BAD_PLAN, GOOD_PLAN),
      system: "规划",
      prompt: "任务",
      registry: registryWithSearch(),
      requiredTools: ["searchQuestions"],
      repairBudget: createRepairBudget(),
    });
    expect(plan.steps).toHaveLength(1);
    expect(plan.steps[0].toolName).toBe("searchQuestions");
  });

  it("返工后仍用未知工具则照旧失败（明确失败，不无限重试）", async () => {
    await expect(generatePlan({
      model: modelWithText(BAD_PLAN, BAD_PLAN),
      system: "规划",
      prompt: "任务",
      registry: registryWithSearch(),
      requiredTools: ["searchQuestions"],
      repairBudget: createRepairBudget(),
    })).rejects.toThrow("未知工具");
  });

  it("返工预算耗尽时不再重试", async () => {
    await expect(generatePlan({
      model: modelWithText(BAD_PLAN),
      system: "规划",
      prompt: "任务",
      registry: registryWithSearch(),
      requiredTools: ["searchQuestions"],
      repairBudget: createRepairBudget(1),
    })).rejects.toThrow("返工次数已耗尽");
  });
});

describe("计划字段别名归一", () => {
  it("下划线字段名归一为契约字段名，零宽字符仍由最终契约净化", () => {
    const plan = PlanListSchema.parse(normalizePlanWire({
      steps: [{
        step_id: "s1\u200B",
        objective: "检索课程教材",
        tool_name: "searchKnowledge\u200B",
        args: { query: "顺序表" },
      }],
    }));
    expect(plan.steps[0]).toMatchObject({
      stepId: "s1", toolName: "searchKnowledge", args: { query: "顺序表" },
    });
  });

  it("驼峰字段名仍按原样解析", () => {
    const plan = PlanListSchema.parse(normalizePlanWire({
      steps: [{ stepId: "s2", objective: "读取标签", toolName: "fetchTags" }],
    }));
    expect(plan.steps[0]).toMatchObject({ stepId: "s2", toolName: "fetchTags", args: {} });
  });

  it("其他常见字段别名也能归一", () => {
    const plan = PlanListSchema.parse(normalizePlanWire({
      steps: [{ id: "s3", description: "读取课程", tool: "listCourses", arguments: { limit: 5 } }],
    }));
    expect(plan.steps[0]).toMatchObject({ stepId: "s3", objective: "读取课程", toolName: "listCourses" });
  });

  it("objective 的近义别名与纯数字步骤号同样归一", () => {
    const plan = PlanListSchema.parse(normalizePlanWire({
      steps: [{ id: 2, task: "检索教材", name: "searchKnowledge", params: { query: "线程" } }],
    }));
    expect(plan.steps[0]).toMatchObject({
      stepId: "s2", objective: "检索教材", toolName: "searchKnowledge", args: { query: "线程" },
    });
  });

  it("两种字段名都缺失时由契约给出字段路径错误", () => {
    expect(() => PlanListSchema.parse(normalizePlanWire({
      steps: [{ objective: "检索", tool_name: "searchQuestions" }],
    }))).toThrow();
  });
});

describe("schema 之前的工具名吸附", () => {
  it("超长描述型工具名先吸附，不再被 zod 长度上限判死", () => {
    const registry = registryWithSearch();
    // 线上实测：deepseek 把工具名写成一句话，超过 toolName 的 120 字符上限，
    // 原流程在 PlanListSchema 就炸（plan zod steps.0.toolName:too_big），轮不到白名单校验。
    const verbose = `searchQuestions ${"检索站内问题并返回相关标题与摘要，".repeat(8)}`;
    expect(verbose.length).toBeGreaterThan(120);

    const wire = snapWireToolNames(
      normalizePlanWire({
        steps: [{ stepId: "s1", objective: "检索站内问题", toolName: verbose, args: { keyword: "红黑树" } }],
      }),
      registry,
    );
    expect(PlanListSchema.parse(wire).steps[0]).toMatchObject({
      stepId: "s1", toolName: "searchQuestions",
    });
  });

  it("吸附不到唯一工具时原样保留，交给白名单给出精确错误", () => {
    const registry = registryWithSearch();
    const wire = snapWireToolNames(
      normalizePlanWire({
        steps: [{ stepId: "s1", objective: "撰写答案", toolName: "draftAnswer", args: {} }],
      }),
      registry,
    );
    expect(PlanListSchema.parse(wire).steps[0].toolName).toBe("draftAnswer");
  });
});
