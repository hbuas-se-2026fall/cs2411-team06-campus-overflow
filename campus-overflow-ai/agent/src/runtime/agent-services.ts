import { createInternalClient, resolveInternalConfig } from "../internal-client.js";
import { randomUUID } from "node:crypto";
import { createGovernanceWorkerClient } from "../governance-worker-client.js";
import { getKnowledgeCatalog } from "../knowledge/runtime.js";
import { startGovernanceExecutor } from "../scheduler/governance-executor.js";
import { startModerationPatrolScheduler } from "../scheduler/moderation-patrol.js";
import { startNightlyConsolidationScheduler } from "../scheduler/nightly-scheduler.js";
import { buildQaSnapshot, qaSnapshotSlots } from "../knowledge/qa-snapshot.js";
import { asTraceId } from "../types/index.js";
import { startWeeklyReportScheduler } from "../scheduler/weekly-report.js";
import { acquireBackgroundLease } from "./background-lease.js";
import { createBackgroundServices } from "./background-services.js";
import { startMcpService } from "./mcp-service.js";

export const startKnowledgeService = (catalog: { start: (intervalMs: number) => Promise<void>; stop: () => void } | undefined) => {
  const starting = catalog?.start(Number(process.env.KNOWLEDGE_RECONCILE_MS ?? 60_000)).catch(() => {
    console.error(JSON.stringify({ event: "knowledge_catalog_start_failed" }));
  });
  // 不阻塞健康探针；关闭时等待首次扫描，并清理可能在等待期间创建的watcher。
  return async () => { catalog?.stop(); await starting; catalog?.stop(); };
};

export const createAgentBackgroundServices = () => createBackgroundServices([
  () => startKnowledgeService(getKnowledgeCatalog()),
  () => startWeeklyReportScheduler({
    createClient: signal => createInternalClient({ ...resolveInternalConfig(), fetchImpl: fetch, signal }),
    acquireLease: () => acquireBackgroundLease("maintenance", "weekly-report"),
  }),
  () => startModerationPatrolScheduler({
    createClient: signal => createInternalClient({ ...resolveInternalConfig(), fetchImpl: fetch, signal }),
    acquireLease: () => acquireBackgroundLease("governance", "moderation-patrol"),
  }),
  () => startNightlyConsolidationScheduler({
    createClient: signal => createInternalClient({ ...resolveInternalConfig(), fetchImpl: fetch, signal }),
    // P0-1：夜间整理跨实例互斥；后端不可用或租约已满时跳过本轮
    acquireLease: () => acquireBackgroundLease("maintenance", "nightly-consolidation"),
    getCatalog: getKnowledgeCatalog,
    syncQaSnapshot: async () => {
      const client = createInternalClient({ ...resolveInternalConfig(), fetchImpl: fetch });
      const snapshot = await buildQaSnapshot(client, asTraceId(randomUUID()));
      qaSnapshotSlots.stage(snapshot);
      qaSnapshotSlots.promote();
      return { version: snapshot.version, items: snapshot.items.length };
    },
  }),
  () => startGovernanceExecutor(async signal => {
    const held = await acquireBackgroundLease("governance", "governance-executor");
    if (!held) {
      // 容量已满/租约不可用：本轮不认领，避免无租约写入直接 409
      return {
        client: {
          claim: async () => null,
          read: async () => ({ executed: false }),
          execute: async () => undefined,
          report: async () => undefined,
        },
      };
    }
    return {
      client: createGovernanceWorkerClient({
        ...resolveInternalConfig(), executorToken: process.env.GOVERNANCE_EXECUTOR_TOKEN ?? "",
        // 续租失败或 tick 超时任一发生都必须中止在途执行
        signal: AbortSignal.any([signal, held.signal]), lease: held.lease,
      }),
      release: held.release,
    };
  }),
  startMcpService,
]);
