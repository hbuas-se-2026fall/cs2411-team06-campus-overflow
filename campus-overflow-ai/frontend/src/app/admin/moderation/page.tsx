import { redirect } from "next/navigation";

// 内容治理默认落到审核队列，子页由模块头部的标签切换。
export default function AdminModerationPage() {
  redirect("/admin/moderation/cases");
}
