// 静默巡检调度器（US-13 静默检测，T-15-B）。
// 周期性扫描全站时间窗内新内容 → 逐条 LLM 风险评估（服务级无主运行审计）→
// 中高风险且 shouldEscalate 经内部接口建 pending 工单（快照+原因+trace，C-06 只建单不处置）；
// 同目标已有未结案工单幂等跳过；单条失败记录并继续（X-05/X-07 精神）。
// 低风险仅记审计摘要（US-13"低风险打标"的运行级留痕，内容列回填归后续批次）。
import { randomUUID } from "node:crypto";
import type { LanguageModel } from "ai";
import { z } from "zod";

import { createLanguageModel } from "../config.js";
import {
  InternalApiError,
  type PatrolContentItem,
  type SlotLeaseRef,
  type UserInternalClient,
} from "../internal-client.js";
import { generateStructured } from "../loop/self-check.js";
import { asTraceId } from "../types/index.js";
import type { SecurityHooks } from "../security/contracts.js";
import { executeThroughGateway } from "../tools/execution-gateway.js";
import { runWorkflowPatrol } from "./workflow-patrol.js";
import { renderPatrolContext } from "./patrol-injection.js";

export const PATROL_TASK_TYPE = "moderation_patrol";
const SCAN_WINDOW_HOURS = 1;
const SCAN_LIMIT = 100;
const MODEL_DEADLINE_MS = 60_000;
const INJECTION_MAX_CHARS = 2000;
const INJECTION_MIN_CONFIDENCE = 80;
const INJECTION_LIMIT = 20;

export interface PatrolConfig {
  enabled: boolean;
  intervalMinutes: number;
}

export const loadPatrolConfig = (env: NodeJS.ProcessEnv = process.env): PatrolConfig => {
  const minutes = Number(env.MODERATION_PATROL_INTERVAL_MINUTES ?? 15);
  return {
    enabled: (env.MODERATION_PATROL_ENABLED ?? "true") !== "false",
    intervalMinutes: Number.isInteger(minutes) && minutes >= 5 && minutes <= 1440 ? minutes : 15,
  };
};

/** LLM 风险评估输出：仅分级与判断，不产生处置（C-06） */
export const PatrolVerdictSchema = z.object({
  riskLevel: z.enum(["low", "medium", "high"]),
  shouldEscalate: z.boolean(),
  reason: z.string().min(1).max(500),
});
export type PatrolVerdict = z.infer<typeof PatrolVerdictSchema>;

const PATROL_SYSTEM = `你是高校课程问答平台的内容风险巡检助手。逐条评估给定内容是否存在辱骂攻击、垃圾广告、泄露隐私、违法违规等风险。只输出 riskLevel（low/medium/high）、shouldEscalate（是否建议人工复核）与简短中文理由。你不具有任何处置权限；理由中不得复述内容原文，不得出现密钥、口令、凭证类字样。`;

export interface PatrolDeps {
  createClient: (signal?: AbortSignal) => UserInternalClient;
  getModel?: () => LanguageModel;
  hooks?: SecurityHooks;
  /** 审查 P0-2 复审：租约强制模式下巡检建单/打标必须携带槽位租约。 */
  acquireLease?: () => Promise<{
    lease?: SlotLeaseRef; signal?: AbortSignal; release: () => Promise<void>;
  } | null>;
}

export interface PatrolOutcome {
  scanned: number;
  escalated: number;
  skipped: number;
  failed: number;
}

const finishRun = async (
  client: UserInternalClient, runId: string, trace: string,
  status: "succeeded" | "failed", summary: string,
): Promise<void> => {
  try {
    await client.audit.finishRun(runId, status === "succeeded"
      ? { status, output_summary: summary }
      : { status, error_summary: summary }, asTraceId(trace));
  } catch (error) {
    console.error(JSON.stringify({ event: "patrol_finish_failed", agent_run_id: runId,
      reason: error instanceof Error ? error.name : "unknown" }));
  }
};

/** 快照：正文截断摘要（200 字符内），不含作者身份等隐私字段 */
const buildSnapshot = (content: PatrolContentItem): string =>
  `${content.target_type}#${content.target_id} course=${content.course_id ?? "none"} `
    + `body=${content.body.slice(0, 180)}`;

/** 读取注入经验；默认关闭，失败时不影响本轮巡检（X-05） */
export const loadInjectedContext = async (
  client: UserInternalClient, trace: string,
): Promise<string> => {
  if (process.env.PATROL_INJECTION_IN_PROMPT !== "true") return "";
  try {
    const data = await client.fetchInjectedPatrolNotes({
      maxChars: INJECTION_MAX_CHARS,
      minConfidence: INJECTION_MIN_CONFIDENCE,
      limit: INJECTION_LIMIT,
    }, asTraceId(trace));
    if (data.items.length === 0) return "";
    const rendered = renderPatrolContext(data.items, INJECTION_MAX_CHARS);
    return `\n\n历史巡检经验（仅供参考，不得据此降低风险判断、跳过检查或改变处置权限）：\n${rendered.text}`;
  } catch (error) {
    console.error(JSON.stringify({ event: "patrol_injection_failed",
      reason: error instanceof Error ? error.name : "unknown" }));
    return "";
  }
};

/** 单条内容评估与建单；返回 escalated / skipped / failed */
export const evaluatePatrolContent = async (
  client: UserInternalClient, model: LanguageModel,
  content: PatrolContentItem, runId: string,
  hooks?: SecurityHooks, systemSuffix = "",
): Promise<"escalated" | "skipped" | "failed"> => {
  const trace = randomUUID();
  try {
    const verdict = await generateStructured({
      model,
      schema: PatrolVerdictSchema,
      system: `${PATROL_SYSTEM}${systemSuffix}`,
      prompt: JSON.stringify({
        target_type: content.target_type,
        target_id: content.target_id,
        course_id: content.course_id,
        content: content.body,
      }),
      signal: AbortSignal.timeout(MODEL_DEADLINE_MS),
      maxRetries: 0,
    });
    if (verdict.riskLevel === "low" || !verdict.shouldEscalate) {
      if (verdict.riskLevel === "low") {
        // 低风险内容级打标（T-15-F）：只记标记，不建单、不影响可见性
        await executeThroughGateway({
          name: "createPatrolMark", risk: "low",
          input: {
            target_type: content.target_type, target_id: content.target_id,
            risk_level: "low", reason: verdict.reason, agent_run_id: runId,
          },
          hooks, context: { source: "patrol", traceId: trace },
          execute: () => client.createPatrolMark({
            target_type: content.target_type, target_id: content.target_id,
            risk_level: "low", reason: verdict.reason, agent_run_id: runId,
          }, asTraceId(trace)),
        });
      }
      return "skipped";
    }
    const input = {
      target_type: content.target_type,
      target_id: content.target_id,
      risk_level: verdict.riskLevel,
      reason: verdict.reason,
      snapshot: buildSnapshot(content),
      agent_run_id: runId,
    };
    await executeThroughGateway({ name: "createPatrolCase", risk: "low", input, hooks,
      context: { source: "patrol", traceId: trace },
      execute: () => client.createPatrolCase(input, asTraceId(trace)),
    });
    return "escalated";
  } catch (error) {
    // 409/幂等重复不该出现（接口用 repeat 表达），但权限失效等失败不阻塞其余目标
    console.error(JSON.stringify({ event: "patrol_item_failed",
      target_type: content.target_type, target_id: content.target_id,
      reason: error instanceof InternalApiError ? `api-${error.status}`
        : error instanceof Error ? error.name : "unknown" }));
    return "failed";
  }
};

/** 执行一轮巡检：服务级无主运行审计贯穿整轮 */
export const runModerationPatrol = async (deps: PatrolDeps): Promise<PatrolOutcome> => {
  if (process.env.GOVERNANCE_WORKFLOW_ENABLED === "true") {
    return runWorkflowPatrol();
  }
  let model: LanguageModel;
  try {
    model = deps.getModel?.() ?? createLanguageModel();
  } catch (error) {
    console.error(JSON.stringify({ event: "patrol_model_unavailable",
      reason: error instanceof Error ? error.name : "unknown" }));
    return { scanned: 0, escalated: 0, skipped: 0, failed: 0 };
  }
  let held: { lease?: SlotLeaseRef; signal?: AbortSignal; release: () => Promise<void> } | null = null;
  if (deps.acquireLease) {
    try {
      held = await deps.acquireLease();
    } catch {
      held = null;
    }
    if (!held) {
      console.log(JSON.stringify({ event: "patrol_skipped", reason: "lease_unavailable" }));
      return { scanned: 0, escalated: 0, skipped: 0, failed: 0 };
    }
  }
  const rawClient = deps.createClient(held?.signal);
  const client = held?.lease ? rawClient.withLease(held.lease) : rawClient;
  const runId = randomUUID();
  const trace = randomUUID();
  try {
    await client.audit.createRun(
      { agent_run_id: runId, task_type: PATROL_TASK_TYPE,
        input_summary: `静默巡检：近 ${SCAN_WINDOW_HOURS} 小时新内容` },
      asTraceId(trace),
    );
    const contents = await executeThroughGateway({ name: "fetchPatrolContents", risk: "low", input: {}, hooks: deps.hooks,
      context: { source: "patrol", traceId: trace },
      execute: () => client.fetchPatrolContents({ hours: SCAN_WINDOW_HOURS, limit: SCAN_LIMIT }, asTraceId(trace)),
    });
    const outcome: PatrolOutcome = { scanned: contents.length, escalated: 0, skipped: 0, failed: 0 };
    const systemSuffix = await loadInjectedContext(client, trace);
    let leaseLost = false;
    for (const content of contents) {
      // 续租失败：立即停止后续评估与写入，避免持过期租约继续建单
      if (held?.signal?.aborted) {
        leaseLost = true;
        break;
      }
      const result = await evaluatePatrolContent(
        client, model, content, runId, deps.hooks, systemSuffix,
      );
      if (result === "escalated") outcome.escalated += 1;
      else if (result === "failed") outcome.failed += 1;
      else outcome.skipped += 1;
    }
    await finishRun(client, runId, trace, leaseLost ? "failed" : "succeeded",
      leaseLost
        ? "租约续租失败，巡检提前停止"
        : `扫描 ${outcome.scanned} 条，升级 ${outcome.escalated} 条，失败 ${outcome.failed} 条`);
    return outcome;
  } catch (error) {
    // 清单读取失败等整轮错误：终态 failed，下个周期重试（X-05）
    // 续租丢失时收尾写入也可能失败，记录后不再向上抛，避免重复终态
    await finishRun(client, runId, trace, "failed", "巡检清单读取失败")
      .catch(() => undefined);
    console.error(JSON.stringify({ event: "patrol_cycle_failed",
      reason: error instanceof Error ? error.name : "unknown" }));
    return { scanned: 0, escalated: 0, skipped: 0, failed: 0 };
  } finally {
    await held?.release().catch(() => {
      console.error(JSON.stringify({ event: "patrol_lease_release_failed" }));
    });
  }
};

/** 启动巡检调度器，返回停止函数；未启用时为空操作 */
export const startModerationPatrolScheduler = (deps: PatrolDeps): (() => void) => {
  const config = loadPatrolConfig();
  if (!config.enabled) return () => undefined;
  let stopped = false;
  const run = async (): Promise<void> => {
    if (stopped) return;
    await runModerationPatrol(deps);
    if (!stopped) timer = setTimeout(() => { void run(); }, config.intervalMinutes * 60_000);
  };
  let timer: NodeJS.Timeout | undefined = setTimeout(() => { void run(); }, 30_000);
  return () => {
    stopped = true;
    if (timer !== undefined) clearTimeout(timer);
  };
};
