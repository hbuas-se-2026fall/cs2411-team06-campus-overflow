import type { Context, Hono } from "hono";
import type { LanguageModel } from "ai";
import { z } from "zod";

import type { AgentEnvironment, UserClientFactory } from "../auth/request-context.js";
import { createLanguageModel, ModelNotConfiguredError } from "../config.js";
import { InternalApiError } from "../internal-client.js";
import { ChatStreamPersistenceError } from "../chat/event-store.js";
import { SelfCheckError } from "../loop/self-check.js";
import { ReviewFailure } from "../loop/source-check.js";
import { ModelCompletionError } from "../loop/model-completion.js";
import { RunStoppedError } from "../loop/abort.js";
import { RepairBudgetError } from "../loop/repair-budget.js";
import { PlanBudgetError } from "../loop/run-budget.js";
import { createRunContext, type RunTaskKind } from "../observability/run-context.js";
import { AuditPersistenceError, PersistentRunAudit } from "../observability/persistent-audit.js";
import { TaskRouterError } from "../tasks/index.js";
import type { AgentPool } from "../runtime/agent-pool.js";
import type { RunAttribution } from "../observability/audit-client.js";

export type AgentApp = Hono<AgentEnvironment>;

export interface AppDependencies {
  /** 服务端装配/协议验收注入，不属于HTTP请求参数。 */
  webTools?: Parameters<typeof import("../web/tools.js").createWebTools>[1];
  getModel?: () => LanguageModel;
  /** 每次请求创建客户端；测试替身也必须提供后端身份解析。 */
  createClient?: UserClientFactory;
  /** 子 Agent 池；缺省时由 createApp 创建，测试可注入独立实例。 */
  pool?: AgentPool;
}

export const resolveModel = (deps: AppDependencies): LanguageModel => deps.getModel?.() ?? createLanguageModel();

export const toErrorResponse = (error: unknown): { status: 400 | 401 | 403 | 408 | 500 | 503 | 504; message: string } => {
  if (error instanceof RunStoppedError) return { status: error.status, message: error.message };
  if (error instanceof RepairBudgetError) return { status: 500, message: "生成结果未通过自检，返工次数已耗尽" };
  if (error instanceof PlanBudgetError) return { status: 500, message: "执行预算已耗尽，请调整任务后重试" };
  if (error instanceof AuditPersistenceError) return { status: error.status, message: error.message };
  if (error instanceof InternalApiError) {
    if (error.status === 401 || error.status === 403) {
      return { status: error.status, message: "身份或数据访问权限已失效" };
    }
    return { status: 503, message: "站内数据服务暂不可用，请稍后重试" };
  }
  if (error instanceof z.ZodError) {
    const reason = error.issues.slice(0, 3)
      .map((issue) => `${issue.path.join(".") || "(root)"}:${issue.code}`).join(";");
    console.error(JSON.stringify({ event: "agent_zod_error", reason }));
    return { status: 400, message: "生成结果结构不合法，请重试" };
  }
  // 流式事件写不进事件库时不能再宣称可续接，直接让用户重问
  if (error instanceof ChatStreamPersistenceError) {
    console.error(JSON.stringify({ event: "chat_stream_append_failed", request_id: error.requestId }));
    return { status: 500, message: "回复写入失败，请重新提问" };
  }
  if (error instanceof TaskRouterError) return { status: 400, message: error.message };
  if (error instanceof ModelNotConfiguredError) return { status: 500, message: error.message };
  if (error instanceof ModelCompletionError) return { status: 500, message: error.message };
  // 自检不通过只回笼统文案给用户，但要留下是哪类问题，否则无法区分「引用越界」和「模型乱答」
  if (error instanceof ReviewFailure) {
    console.error(JSON.stringify({ event: "agent_review_rejected", issues: error.issues.join(",") }));
    return { status: 500, message: "生成结果未通过自检，请重试" };
  }
  if (error instanceof SelfCheckError) {
    console.error(JSON.stringify({
      event: "agent_self_check_failed",
      reason: error.message.replace(/\s+/g, " ").slice(0, 300),
    }));
    return { status: 500, message: "生成结果未通过自检，请重试" };
  }
  // 上游模型通道限流是暂时性的，给用户明确文案而不是笼统的「处理失败」
  if (error instanceof Error && /rate.?limit/i.test(error.message)) {
    console.error(JSON.stringify({ event: "agent_upstream_rate_limited" }));
    return { status: 503, message: "模型通道繁忙，请稍后再试" };
  }
  // 未归类异常只留脱敏诊断：没有这条日志时前端只能看到「Agent 处理失败」，无法定位
  console.error(JSON.stringify({
    event: "agent_error_unmapped",
    reason: (error instanceof Error ? `${error.name}: ${error.message}` : String(error))
      .replace(/\s+/g, " ").slice(0, 300),
  }));
  return { status: 500, message: "Agent 处理失败，请稍后重试" };
};

export const beginRun = (
  c: Context<AgentEnvironment>, taskType: RunTaskKind,
  attribution?: RunAttribution, extraSignal?: AbortSignal,
) => {
  const control = c.get("runControl");
  control.start();
  const signal = extraSignal ? AbortSignal.any([control.signal, extraSignal]) : control.signal;
  const runContext = createRunContext({ taskType, traceId: c.get("traceId"), principal: c.get("principal"), signal });
  return { runContext, control, audit: new PersistentRunAudit(c.get("internalClient").audit, runContext, attribution) };
};
