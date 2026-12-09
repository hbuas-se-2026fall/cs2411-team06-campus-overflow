"use client";

// 沙箱卡片（仅管理端）：治理助手与连接池的隔离运行环境，按实例逐张展示。
import type { AgentSandboxList } from "@/api/agent-sandboxes";

export function SandboxCards({ sandbox }: { sandbox: AgentSandboxList | null }) {
  const items = sandbox?.items ?? [];
  return (
    <section aria-label="沙箱" className="rounded-lg border border-line bg-canvas">
      <div className="flex items-center justify-between gap-2 border-b border-line-subtle px-3 py-1.5">
        <h3 className="text-[12px] font-semibold text-ink">沙箱</h3>
        <span className="text-[11px] text-ink-subtle">
          隔离运行环境 · {items.length} 个{sandbox?.online_probe ? " · 在线探测" : " · 手动验证"}
        </span>
      </div>
      {items.length === 0 ? (
        <p className="px-3 py-2 text-[12px] text-ink-subtle">沙箱清单暂不可用。</p>
      ) : (
        <div className="grid grid-cols-2 gap-1.5 p-2 sm:grid-cols-3 xl:grid-cols-5">
          {items.map((item) => (
            <div
              key={item.key}
              title={`${item.purpose}；${item.boundary}`}
              className="truncate rounded-md border border-line-subtle bg-panel px-2 py-1.5 text-center font-mono text-[11px] text-ink-muted"
            >
              {item.name}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
