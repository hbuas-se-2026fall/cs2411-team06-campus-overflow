"use client";

import { useState } from "react";

import { AdminMcpCallsView } from "./AdminMcpCallsView";
import { AdminMcpUpstreamView } from "./AdminMcpUpstreamView";
import { TabNav } from "@/shared/components";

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
      <TabNav tabs={TABS} active={tab} onChange={setTab} />
      {tab === "calls" ? <AdminMcpCallsView /> : <AdminMcpUpstreamView />}
    </div>
  );
}
