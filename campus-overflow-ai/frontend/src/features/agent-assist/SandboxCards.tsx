"use client";

// 沙箱卡片（仅管理端）：治理助手的隔离运行环境，共 8 张（ROUTER 1-3 / MUL 1-5）。
// 本次任务的运行步骤占用到某张卡时，该卡显示「使用中」并带品牌色渐变流动动效。
import type { CSSProperties } from "react";

import type { AgentSandboxList } from "@/api/agent-sandboxes";
import { AiStarburstMark } from "@/shared/components/EditorialArt";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";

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
    <SpotlightSurface
      as="section"
      aria-label="沙箱"
      tone={busyCount > 0 ? "gilded" : "paper"}
      ornateCorners
      className="overflow-hidden co-surface co-ornate-frame tabular-nums"
    >
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-panel/85 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <AiStarburstMark className={`size-3.5 ${busyCount > 0 ? "text-brand" : "text-ink-subtle"}`} />
          <h3 className="co-heading text-[13px] text-ink">沙箱</h3>
        </div>
        <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-subtle">
          <span>隔离运行环境 · {items.length} 个</span>
          {busyCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-line bg-brand-soft px-2 py-0.5 font-medium text-brand-strong">
              <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-brand text-brand" />
              · 使用中 {busyCount}
            </span>
          ) : null}
          <span>{sandbox?.online_probe ? " · 在线探测" : " · 手动验证"}</span>
        </span>
      </div>
      {items.length === 0 ? (
        <p className="relative z-10 px-3.5 py-2.5 text-[12px] text-ink-subtle">沙箱清单暂不可用。</p>
      ) : (
        <div className="relative z-10 grid grid-cols-2 gap-2 p-2.5 sm:grid-cols-3 xl:grid-cols-5">
          {items.map((item, index) => {
            const busy = busyKeys?.has(item.key) ?? false;
            return (
              <SpotlightSurface
                key={item.key}
                tone={busy ? "gilded" : "paper"}
                ornateCorners
                style={{ "--co-stagger": index } as CSSProperties}
                title={`${busy ? "使用中" : "空闲"}；${item.purpose}；${item.boundary}`}
                className={`co-stagger-in co-card-kinetic group flex flex-col items-center gap-1 rounded-lg border px-2.5 py-2 text-center font-mono text-[11px] ${
                  busy
                    ? "co-sandbox-busy border-brand-line text-brand-strong shadow-card"
                    : "border-line/90 bg-canvas/85 text-ink-muted"
                }`}
              >
                <span className="relative z-10 max-w-full truncate font-semibold tracking-tight">{item.name}</span>
                <span
                  className={`relative z-10 flex items-center gap-1.5 text-[11px] ${
                    busy ? "font-medium text-brand-strong" : "text-ink-subtle"
                  }`}
                >
                  {busy ? (
                    <span
                      aria-hidden="true"
                      className="co-pulse-ring size-1.5 rounded-full bg-brand text-brand"
                    />
                  ) : (
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-line" />
                  )}
                  {busy ? "使用中" : "空闲"}
                </span>
              </SpotlightSurface>
            );
          })}
        </div>
      )}
    </SpotlightSurface>
  );
}
