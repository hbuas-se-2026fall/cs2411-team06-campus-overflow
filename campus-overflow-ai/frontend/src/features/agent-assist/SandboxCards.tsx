"use client";

// 沙箱卡片（仅管理端）：治理助手的隔离运行环境，共 8 张（ROUTER 1-3 / MUL 1-5）。
// 本次任务的运行步骤占用到某张卡时，该卡显示「使用中」并带品牌色渐变流动动效。
import type { AgentSandboxList } from "@/api/agent-sandboxes";

export function SandboxCards({
  sandbox,
  busyKeys,
}: {
  sandbox: AgentSandboxList | null;
  busyKeys?: ReadonlySet<string>;
}) {
  const items = sandbox?.items ?? [];
  const busyCount = items.reduce((count, item) => count + (busyKeys?.has(item.key) ? 1 : 0), 0);
  return (
    <section aria-label="沙箱" className="overflow-hidden rounded-lg border border-line bg-white tabular-nums">
      <div className="flex items-center justify-between gap-2 border-b border-line bg-panel px-3 py-2">
        <h3 className="co-heading text-[13px] text-ink">沙箱</h3>
        <span className="text-[11px] text-ink-subtle">
          隔离运行环境 · {items.length} 个
          {busyCount > 0 ? <span className="text-brand-strong"> · 使用中 {busyCount}</span> : null}
          {sandbox?.online_probe ? " · 在线探测" : " · 手动验证"}
        </span>
      </div>
      {items.length === 0 ? (
        <p className="px-3 py-2 text-[12px] text-ink-subtle">沙箱清单暂不可用。</p>
      ) : (
        <div className="grid grid-cols-2 gap-1.5 p-2 sm:grid-cols-3 xl:grid-cols-5">
          {items.map((item) => {
            const busy = busyKeys?.has(item.key) ?? false;
            return (
              <div
                key={item.key}
                title={`${busy ? "使用中" : "空闲"}；${item.purpose}；${item.boundary}`}
                className={`flex flex-col items-center gap-0.5 rounded-md border px-2 py-1.5 text-center font-mono text-[11px] ${
                  busy
                    ? "co-sandbox-busy border-brand-line text-brand-strong"
                    : "border-line bg-panel text-ink-muted"
                }`}
              >
                <span className="max-w-full truncate">{item.name}</span>
                <span
                  className={`flex items-center gap-1 text-[11px] ${busy ? "text-brand-strong" : "text-ink-subtle"}`}
                >
                  {busy ? (
                    <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
                  ) : null}
                  {busy ? "使用中" : "空闲"}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
