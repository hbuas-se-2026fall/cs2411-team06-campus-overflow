// 受控计划生成（G-03 / AG-R02）：模型按任务目标与可用工具生成 PlanList，
// 生成后立即程序校验（步骤数、白名单、必需工具、引用语法、拒绝身份字段），校验不过即失败。
import type { LanguageModel } from "ai";
import { z } from "zod";

import { MAX_PLAN_STEPS, PlanListSchema, type PlanList } from "../types/plan.js";
import { validatePlan, type PlanValidationOptions } from "./plan-executor.js";
import { generateStructured } from "./self-check.js";
import type { RepairBudget } from "./repair-budget.js";

// 模型偶尔把驼峰字段写成下划线（step_id / tool_name），直接用严格契约接会整轮自检失败。
// 这里只描述「模型可能给出的两种字段名」，归一化后再交给 PlanListSchema 做真正的校验。
const PlanStepWireSchema = z.object({
  stepId: z.string().optional(),
  step_id: z.string().optional(),
  objective: z.string(),
  toolName: z.string().optional(),
  tool_name: z.string().optional(),
  args: z.record(z.string(), z.unknown()).default({}),
});
const PlanWireSchema = z.object({ steps: z.array(PlanStepWireSchema).max(MAX_PLAN_STEPS) });
type PlanWire = z.infer<typeof PlanWireSchema>;

/** 字段别名归一化；缺失的必填字段仍由 PlanListSchema 给出精确的字段路径错误。 */
export const normalizePlanWire = (wire: PlanWire): unknown => ({
  steps: wire.steps.map((step) => ({
    stepId: step.stepId ?? step.step_id,
    objective: step.objective,
    toolName: step.toolName ?? step.tool_name,
    args: step.args,
  })),
});

export interface GeneratePlanOptions extends PlanValidationOptions {
  repairBudget?: RepairBudget;
  signal?: AbortSignal;
  model: LanguageModel;
  /** 计划层系统提示词（buildPlanningSystem 产出） */
  system: string;
  /** 计划阶段提示词（任务输入 + 可用工具清单 + 要求） */
  prompt: string;
}

export const generatePlan = async (options: GeneratePlanOptions): Promise<PlanList> => {
  const wire = await generateStructured<PlanWire>({
    model: options.model,
    signal: options.signal,
    repairBudget: options.repairBudget,
    schema: PlanWireSchema,
    system: options.system,
    prompt: options.prompt,
  });
  const plan = PlanListSchema.parse(normalizePlanWire(wire));
  validatePlan(plan, { registry: options.registry, requiredTools: options.requiredTools });
  return plan;
};
