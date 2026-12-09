import { AdminMcpView } from "@/features/admin/AdminMcpView";

// 兼容旧深链：/admin/agent/mcp/upstream 直接落在「外部接入」签上，不再作为独立入口
export const metadata = { title: "MCP 调用与接入 · CampusOverflow" };

export default function AdminMcpUpstreamPage() {
  return <AdminMcpView initialTab="upstream" />;
}
