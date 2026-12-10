import { redirect } from "next/navigation";

// 「Agent Loop 治理」说明页已并入治理助手：七步闭环改成对话里的实时运行步骤，
// 沙箱说明挂在对话区，运行记录仍在「Agent 运行」。旧入口只做跳转，避免书签失效。
export default function AdminAgentPage() {
  redirect("/admin/agent/assistant");
}
