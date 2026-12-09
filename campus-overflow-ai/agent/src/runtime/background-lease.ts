// 后台任务槽位租约（审查 P0-2 复审）：周报、巡检、夜间整理、全量扫描与执行器
// 都不是用户请求槽位的一部分，但写内部接口时同样必须携带有效租约。
// 容量由后端配置决定；job_id 带实例标识，避免不同实例复用同一 job 互相顶替。
import { createSlotLeaseClient } from "../backend-lease.js";
import { resolveInternalConfig, type SlotLeaseRef } from "../internal-client.js";

export interface BackgroundLease {
  lease: SlotLeaseRef;
  /** 续租失败时中止；调用方应停止后续写入，避免持过期租约收到 409。 */
  signal: AbortSignal;
  release: () => Promise<void>;
}

export const instanceId = (): string =>
  process.env.AGENT_INSTANCE_ID?.trim() || `agent-${process.pid}`;

const RENEW_DIVISOR = 2;

/** 申请后台租约并周期续租；容量已满或后端不可用时返回 null，由调用方跳过本轮。 */
export const acquireBackgroundLease = async (
  kind: "governance" | "maintenance", jobPrefix: string, ttlSeconds = 900,
): Promise<BackgroundLease | null> => {
  const leases = createSlotLeaseClient(resolveInternalConfig(), fetch);
  const id = instanceId();
  const lease = await leases.claim({
    kind, capacity: 1, jobId: `${jobPrefix}:${id}`, instanceId: id, ttlSeconds,
  });
  if (!lease) return null;

  const controller = new AbortController();
  let timer: ReturnType<typeof setInterval> | undefined;
  let stopped = false;
  const stopRenew = () => {
    if (timer) clearInterval(timer);
    timer = undefined;
  };
  const markLost = () => {
    if (stopped) return;
    stopped = true;
    stopRenew();
    console.error(JSON.stringify({
      event: "background_lease_lost", kind: lease.kind, slot_no: lease.slotNo,
    }));
    controller.abort();
  };
  const renewMs = Math.max(1000, Math.floor(ttlSeconds * 1000 / RENEW_DIVISOR));
  timer = setInterval(() => {
    void leases.renew(lease, ttlSeconds)
      .then(ok => { if (!ok) markLost(); })
      .catch(markLost);
  }, renewMs);
  timer.unref?.();

  return {
    lease: { kind: lease.kind, slotNo: lease.slotNo, fencingToken: lease.fencingToken },
    signal: controller.signal,
    release: async () => {
      stopped = true;
      stopRenew();
      await leases.release(lease).catch(() => undefined);
    },
  };
};
