// 后台任务槽位租约（审查 P0-2 复审）：周报、巡检、夜间整理、全量扫描与执行器
// 都不是用户请求槽位的一部分，但写内部接口时同样必须携带有效租约。
// 容量由后端配置决定；job_id 带实例标识，避免不同实例复用同一 job 互相顶替。
import { createSlotLeaseClient } from "../backend-lease.js";
import { resolveInternalConfig, type SlotLeaseRef } from "../internal-client.js";

export interface BackgroundLease {
  lease: SlotLeaseRef;
  release: () => Promise<void>;
}

export const instanceId = (): string =>
  process.env.AGENT_INSTANCE_ID?.trim() || `agent-${process.pid}`;

/** 申请后台租约；容量已满或后端不可用时返回 null，由调用方跳过本轮。 */
export const acquireBackgroundLease = async (
  kind: "governance" | "maintenance", jobPrefix: string, ttlSeconds = 900,
): Promise<BackgroundLease | null> => {
  const leases = createSlotLeaseClient(resolveInternalConfig(), fetch);
  const id = instanceId();
  const lease = await leases.claim({
    kind, capacity: 1, jobId: `${jobPrefix}:${id}`, instanceId: id, ttlSeconds,
  });
  if (!lease) return null;
  return {
    lease: { kind: lease.kind, slotNo: lease.slotNo, fencingToken: lease.fencingToken },
    release: () => leases.release(lease),
  };
};
