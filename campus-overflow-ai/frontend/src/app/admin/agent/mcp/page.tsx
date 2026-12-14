import { AdminMcpView } from "@/features/admin/AdminMcpView";

export const metadata = { title: "MCP 调用与接入 · CampusOverflow" };

export default async function AdminMcpPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  return <AdminMcpView initialTab={tab} />;
}
