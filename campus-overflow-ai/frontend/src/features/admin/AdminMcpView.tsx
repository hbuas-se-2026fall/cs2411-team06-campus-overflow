"use client";

import { useState } from "react";

import { AdminMcpCallsView } from "./AdminMcpCallsView";
import { AdminMcpUpstreamView } from "./AdminMcpUpstreamView";
import { TabNav } from "@/shared/components";
import { ObservatoryOrbArt } from "@/shared/components/EditorialArt";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";

// MCP 是一个能力的两个面：调用审计（发生了什么）+ 外部接入（能接什么）。
// 原来拆成两个侧栏入口，点进去像两个独立功能；这里合成一页两签。
const TABS = [
  { key: "calls", label: "调用审计" },
  { key: "upstream", label: "外部接入" },
];

export function AdminMcpView({ initialTab = "calls" }: { initialTab?: string }) {
  const routeTab = initialTab === "upstream" ? "upstream" : "calls";
  return <McpTabs key={routeTab} initialTab={routeTab} />;
}

function McpTabs({ initialTab }: { initialTab: string }) {
  const [tab, setTab] = useState(initialTab);

  return (
    <div className="flex flex-col gap-4">
      <SpotlightSurface
        tone="gilded"
        filigree
        className="co-ai-surface co-filigree-card group flex flex-wrap items-center justify-between gap-4 p-4 sm:px-5"
      >
        <div className="relative z-10 flex flex-col gap-2">
          <p className="co-kicker text-brand">协议枢纽 · MCP 治理观象台</p>
          <TabNav tabs={TABS} active={tab} onChange={setTab} />
        </div>
        <ObservatoryOrbArt className="relative z-10 size-14" />
      </SpotlightSurface>
      {tab === "calls" ? <AdminMcpCallsView /> : <AdminMcpUpstreamView />}
    </div>
  );
}
