import { describe, expect, it } from "vitest";

import { normalizePlanWire } from "../src/loop/plan-generator";
import { PlanListSchema } from "../src/types/plan";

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
