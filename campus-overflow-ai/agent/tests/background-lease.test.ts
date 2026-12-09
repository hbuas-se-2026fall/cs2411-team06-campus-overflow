// 审查 P2：后台租约必须周期续租；续租失败要中止调用方，释放后停止续租。
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  claim: vi.fn(),
  renew: vi.fn(),
  release: vi.fn(),
}));

vi.mock("../src/backend-lease.js", () => ({
  createSlotLeaseClient: () => mocks,
}));

import { acquireBackgroundLease } from "../src/runtime/background-lease.js";

const lease = { kind: "maintenance" as const, slotNo: 1, fencingToken: "f" };

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("后台租约续租", () => {
  it("每半个 TTL 续租一次，续租失败后中止并停止续租", async () => {
    vi.useFakeTimers();
    mocks.claim.mockResolvedValue(lease);
    mocks.renew.mockResolvedValue(true);
    mocks.release.mockResolvedValue(undefined);

    const held = await acquireBackgroundLease("maintenance", "weekly-report", 900);
    expect(held).not.toBeNull();
    expect(held?.signal.aborted).toBe(false);

    await vi.advanceTimersByTimeAsync(450_000);
    expect(mocks.renew).toHaveBeenCalledTimes(1);
    expect(mocks.renew).toHaveBeenCalledWith(lease, 900);

    mocks.renew.mockResolvedValue(false);
    await vi.advanceTimersByTimeAsync(450_000);
    expect(held?.signal.aborted).toBe(true);

    // 丢失后不再续租
    const callsWhenLost = mocks.renew.mock.calls.length;
    await vi.advanceTimersByTimeAsync(1_800_000);
    expect(mocks.renew.mock.calls.length).toBe(callsWhenLost);

    await held?.release();
    expect(mocks.release).toHaveBeenCalledWith(lease);
  });

  it("续租抛错同样按丢失处理", async () => {
    vi.useFakeTimers();
    mocks.claim.mockResolvedValue(lease);
    mocks.renew.mockRejectedValue(new Error("network"));

    const held = await acquireBackgroundLease("governance", "patrol", 60);
    await vi.advanceTimersByTimeAsync(30_000);

    expect(held?.signal.aborted).toBe(true);
  });

  it("释放后停止续租", async () => {
    vi.useFakeTimers();
    mocks.claim.mockResolvedValue(lease);
    mocks.renew.mockResolvedValue(true);
    mocks.release.mockResolvedValue(undefined);

    const held = await acquireBackgroundLease("maintenance", "nightly", 900);
    await held?.release();
    await vi.advanceTimersByTimeAsync(900_000);

    expect(mocks.renew).not.toHaveBeenCalled();
    expect(mocks.release).toHaveBeenCalledTimes(1);
  });

  it("容量已满时返回 null", async () => {
    mocks.claim.mockResolvedValue(null);
    await expect(acquireBackgroundLease("maintenance", "nightly", 900)).resolves.toBeNull();
  });
});
