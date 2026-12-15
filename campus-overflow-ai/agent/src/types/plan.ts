// 受控规划契约（G-03 / AG-R02）：模型生成 PlanList，程序逐步校验并顺序执行。
// 本文件只定义计划契约与预算常量；校验/执行在 loop/plan-executor.ts，生成在 loop/plan-generator.ts。
import { z } from "zod";

/** 初始计划步数上限（AG-R02：限制总执行量，首轮计划最多 8 步） */
export const MAX_PLAN_STEPS = 8;

/** 单次运行累计工具调用预算（AG-R02：12 次；跨返工累计，返工不得重置预算） */
export const MAX_TOOL_CALLS = 12;

/** 计划步骤 ID：小写 s + 正整数（s1、s2…），计划内唯一 */
export const PLAN_STEP_ID_PATTERN = /^s\d+$/;

/** 任务输入引用保留名：$input.xxx 指向本次任务入参（同 $stepId.路径 一样只做静态路径解析） */
export const INPUT_REF_ID = "input";

/** 结果/输入引用语法：$s1.items[0].title 或 $input.questionTitle；
 * 仅允许已执行步骤/输入 + 标识符字段 + 纯数字数组索引，函数调用与表达式一律不匹配 */
export const STEP_REF_PATTERN = /^\$(?:s\d+|input)(?:(?:\.[A-Za-z_][A-Za-z0-9_]*)|(?:\[\d+\]))*$/;

/** 模型偶尔在标识符里混入零宽/双向控制字符（例如工具名后跟 64 个 U+200B），
 * 直接字符串比对会把合法工具误判成「未知工具」；标识符一律先净化再校验。 */
const IDENTIFIER_INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g;

export const sanitizeIdentifier = (value: string): string => value.replace(IDENTIFIER_INVISIBLE, "").trim();

const cleanIdentifier = (max: number) => z.preprocess(
  (value) => (typeof value === "string" ? sanitizeIdentifier(value) : value),
  z.string().min(1).max(max),
);

export const PlanStepSchema = z.object({
  stepId: cleanIdentifier(8).pipe(z.string().regex(PLAN_STEP_ID_PATTERN, "步骤 ID 必须形如 s1、s2")),
  // 上限放宽而非收紧：部分模型（deepseek 等）会把工具名写成一句描述，
  // 卡在 schema 上会直接判自检失败；放宽后交给白名单校验，可按「未知工具」返工。
  objective: z.string().min(1).max(300),
  toolName: cleanIdentifier(120),
  args: z.record(z.string(), z.unknown()).default({}),
});
export type PlanStep = z.infer<typeof PlanStepSchema>;

export const PlanListSchema = z.object({
  steps: z.array(PlanStepSchema).max(MAX_PLAN_STEPS),
});
export type PlanList = z.infer<typeof PlanListSchema>;
