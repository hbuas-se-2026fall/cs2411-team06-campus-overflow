import { describe, expect, it } from "vitest";

import { stepSummary, upsertStep, type RunStep } from "./run-steps";

describe("运行步骤视图模型", () => {
  it("新步骤追加到底部，同 id 覆盖且保持首次出现位置", () => {
    let steps: RunStep[] = [];
    steps = upsertStep(steps, { id: "plan", label: "拆解问题", status: "running" });
    steps = upsertStep(steps, { id: "a1-s1", label: "检索课程教材", status: "pending" });
    steps = upsertStep(steps, { id: "plan", label: "拆解问题", detail: "2 个检索步骤", status: "done" });
    expect(steps.map((step) => step.id)).toEqual(["plan", "a1-s1"]);
    // 覆盖时保留未重发的字段（label 来自首次推送）
    expect(steps[0]).toMatchObject({ label: "拆解问题", detail: "2 个检索步骤", status: "done" });
  });

  it("摘要优先显示进行中的步骤，其次失败，最后完成", () => {
    expect(stepSummary([
      { id: "a", label: "拆解问题", status: "done" },
      { id: "b", label: "检索课程教材", status: "running" },
      { id: "c", label: "撰写回答", status: "pending" },
    ])).toBe("检索课程教材");
    expect(stepSummary([
      { id: "a", label: "拆解问题", status: "failed" },
      { id: "b", label: "检索课程教材", status: "done" },
    ])).toBe("未通过：拆解问题");
    expect(stepSummary([
      { id: "a", label: "拆解问题", status: "done" },
      { id: "b", label: "撰写回答", status: "done" },
    ])).toBe("已完成");
    expect(stepSummary([])).toBe("0 个步骤");
  });
});
