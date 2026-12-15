// 受控计划生成（G-03 / AG-R02）：模型按任务目标与可用工具生成 PlanList，
// 生成后立即程序校验（步骤数、白名单、必需工具、引用语法、拒绝身份字段），校验不过即失败。
import type { LanguageModel } from "ai";
import { z } from "zod";

import { MAX_PLAN_STEPS, PlanListSchema, type PlanList } from "../types/plan.js";
import {
  PlanValidationError,
  snapToolName,
  validatePlan,
  type PlanValidationOptions,
} from "./plan-executor.js";
import type { ToolRegistry } from "../tools/registry.js";
import { describeStructuredFailure, generateStructured, SelfCheckError } from "./self-check.js";
import type { RepairBudget } from "./repair-budget.js";

// 模型看到的契约必须简单明确：规范字段 + 全部必填。
// 之前把十几个字段别名都塞进 schema 且不声明 required，glm 等模型会挑着回、
// 甚至漏掉 objective（实测只回 stepId/toolName），自检直接失败；
// 规范 schema 下 glm / kimi / Sage 实测都稳定输出。字段名兼容放在归一化层，不再进 schema。
const PlanStepWireSchema = z.object({
  stepId: z.string(),
  objective: z.string(),
  toolName: z.string(),
  args: z.record(z.string(), z.unknown()).default({}),
});
const PlanWireSchema = z.object({ steps: z.array(PlanStepWireSchema).max(MAX_PLAN_STEPS) });
type PlanWire = z.infer<typeof PlanWireSchema>;

type LooseStep = Record<string, unknown>;
type LooseWire = { steps: LooseStep[] };

const pickString = (step: LooseStep, keys: readonly string[]): string | undefined => {
  for (const key of keys) {
    const value = step[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return undefined;
};

const pickStepId = (step: LooseStep): string => {
  for (const key of ["stepId", "step_id", "id", "stepNo", "step_no"]) {
    const value = step[key];
    if (typeof value === "string" && value.trim()) {
      const trimmed = value.trim();
      // 纯数字步骤号（1）补成契约要求的 s1 形态
      return /^\d+$/.test(trimmed) ? `s${trimmed}` : trimmed;
    }
    if (typeof value === "number" && Number.isFinite(value)) return `s${value}`;
  }
  return "";
};

const pickArgs = (step: LooseStep): Record<string, unknown> => {
  for (const key of ["args", "arguments", "parameters", "params"]) {
    const value = step[key];
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  }
  return {};
};

/** 字段别名归一化：模型偶发用别名（或多给几组别名）时映射回规范字段；缺失的必填字段仍由 PlanListSchema 给出精确路径错误。 */
export const normalizePlanWire = (wire: LooseWire): unknown => ({
  steps: wire.steps.map((step) => ({
    stepId: pickStepId(step),
    objective: pickString(step, ["objective", "description", "goal", "task", "purpose", "subtask", "desc", "aim", "instruction", "summary", "title"]),
    toolName: pickString(step, ["toolName", "tool_name", "tool", "name", "function"]),
    args: pickArgs(step),
  })),
});

/**
 * schema 之前的工具名吸附：模型常把工具名写成一整句描述（deepseek 偶发，超过 toolName 的
 * 120 字符上限），此时 PlanListSchema 会先在 zod 层判自检失败，轮不到 validatePlan 里的
 * snapToolName 兜底。这里在归一化阶段先吸附一次，命中唯一注册名就换掉，
 * 命不中则原样保留，仍由 schema/白名单给出精确错误。
 */
export const snapWireToolNames = (wire: unknown, registry: ToolRegistry): unknown => {
  if (typeof wire !== "object" || wire === null) return wire;
  const steps = (wire as { steps?: unknown }).steps;
  if (!Array.isArray(steps)) return wire;
  return {
    ...wire,
    steps: steps.map((step) =>
      typeof step === "object" && step !== null && typeof (step as { toolName?: unknown }).toolName === "string"
        ? { ...step, toolName: snapToolName(registry, (step as { toolName: string }).toolName) }
        : step,
    ),
  };
};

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
  const attempt = async (repairHint?: string): Promise<PlanList> => {
    const wire = await generateStructured<PlanWire>({
      model: options.model,
      signal: options.signal,
      repairBudget: options.repairBudget,
      schema: PlanWireSchema,
      system: options.system,
      prompt: repairHint ? `${options.prompt}\n${repairHint}` : options.prompt,
    });
    let plan: PlanList;
    try {
      plan = PlanListSchema.parse(
        snapWireToolNames(normalizePlanWire(wire), options.registry),
      );
    } catch (error) {
      // 归一后仍不合法时按自检失败处理，日志带字段路径，便于定位模型的字段名变体
      throw new SelfCheckError(`plan ${describeStructuredFailure(error)}`);
    }
    validatePlan(plan, { registry: options.registry, requiredTools: options.requiredTools });
    return plan;
  };
  try {
    return await attempt();
  } catch (error) {
    // 未知工具幻觉（如 glm 编造 draftAnswer 之类「写答案」工具）给一次返工机会，
    // 把失败原因回灌模型；缺必需步骤等结构性失败与返工预算耗尽照旧直接失败。
    if (!(error instanceof PlanValidationError) || !error.repairable) throw error;
    options.repairBudget?.consume();
    return await attempt(
      `上一轮计划未通过：${error.message}。只能使用工具清单内的工具；撰写答案/总结/输出结果不是工具步骤，不要为其编造工具`,
    );
  }
};
