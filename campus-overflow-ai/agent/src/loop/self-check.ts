// 自检：结构化输出经 Zod schema 校验，失败重试一次；二次失败不返回任何未校验内容
// （agent端需求文档 §3.1 验收：自检失败时不得把未通过校验的输出返回给用户）
import { generateObject, NoObjectGeneratedError, type LanguageModel } from "ai";
import { z } from "zod";

import { assertModelCompleted, ModelCompletionError } from "./model-completion.js";
import { RunStoppedError, withUpstreamDeadline } from "./abort.js";
import type { RepairBudget } from "./repair-budget.js";

export class SelfCheckError extends Error {
  constructor(message: string) {
    super(`self-check failed: ${message}`);
    this.name = "SelfCheckError";
  }
}

export interface StructuredCallOptions<T> {
  feedback?: readonly string[];
  repairBudget?: RepairBudget;
  signal?: AbortSignal;
  model: LanguageModel;
  schema: z.ZodType<T>;
  system: string;
  prompt: string;
  /** 自检失败重试次数上限，默认 1 */
  maxRetries?: number;
}

/** 结构化失败的成因：只取 zod 的错误码与字段路径，不回显模型原文（可能含用户内容） */
const describeCause = (error: unknown): string => {
  const cause = (error as { cause?: unknown }).cause;
  if (!(cause instanceof Error)) return "no-cause";
  const detail = /Error message:\s*([\s\S]*)$/.exec(cause.message)?.[1] ?? cause.name;
  return detail.replace(/\s+/g, " ").slice(0, 200);
};

/** 自检失败的可观测描述：只带字段路径与错误码，不回显模型原文（可能含用户内容） */
export const describeStructuredFailure = (error: unknown): string => {
  if (NoObjectGeneratedError.isInstance(error)) return `no-object: ${describeCause(error)}`;
  if (error instanceof z.ZodError) {
    const issues = error.issues.slice(0, 3)
      .map((issue) => `${issue.path.join(".") || "(root)"}:${issue.code}`);
    return `zod ${issues.join(";")}`;
  }
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return String(error);
};

export const generateStructured = async <T>(options: StructuredCallOptions<T>): Promise<T> => {
  const maxRetries = options.maxRetries ?? 1;
  const call = async (attempt: number): Promise<T> => {
    const { object, finishReason } = await withUpstreamDeadline(options.signal, (abortSignal) => generateObject({
      model: options.model,
      schema: options.schema,
      system: options.system,
      prompt: options.prompt
        + (options.feedback?.length ? `\n上一轮自检问题代码：${options.feedback.join(",")}；请修正这些问题。` : "")
        + (attempt > 0 ? "\n上次结果结构不合法，请只输出符合所需结构的 JSON。" : ""),
      abortSignal,
      maxRetries: 0,
    }));
    assertModelCompleted(finishReason);
    // generateObject 已按 schema 解析，这里再显式 parse 一次作为自检兜底
    return options.schema.parse(object);
  };

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await call(attempt);
    } catch (error) {
      if (error instanceof ModelCompletionError) throw error;
      if (error instanceof RunStoppedError) throw error;
      // SDK 可能先因无文本或 JSON 解析失败抛错，仍需检查其中的结束原因。
      if (NoObjectGeneratedError.isInstance(error)) assertModelCompleted(error.finishReason);
      if (!NoObjectGeneratedError.isInstance(error) && !(error instanceof z.ZodError)) throw error;
      lastError = error;
      if (attempt < maxRetries) options.repairBudget?.consume();
    }
  }
  throw new SelfCheckError(describeStructuredFailure(lastError));
};
