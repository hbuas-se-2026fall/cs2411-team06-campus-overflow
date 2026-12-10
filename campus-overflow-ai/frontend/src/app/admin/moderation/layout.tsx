import type { ReactNode } from "react";

import { ModerationTabs } from "@/features/admin/ModerationTabs";

// 内容治理模块：共用模块头与子页导航，三个子页保持原深链不变。
export default function ModerationLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <ModerationTabs />
      {children}
    </div>
  );
}
