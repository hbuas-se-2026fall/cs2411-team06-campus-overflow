// 状态徽标：色块 + 细线 + 文字（状态不能只靠颜色区分）
export type StatusTone =
  | "open"
  | "done"
  | "risk"
  | "hidden"
  | "banned"
  | "active"
  | "closed";

const TONE_MAP: Record<StatusTone, { label: string; className: string }> = {
  open: { label: "未解决", className: "bg-warning-soft text-warning-ink" },
  done: { label: "已解决", className: "bg-success-soft text-success-ink" },
  risk: { label: "高风险", className: "bg-danger-soft text-danger-ink" },
  hidden: { label: "已隐藏", className: "bg-panel text-ink-muted" },
  banned: { label: "已封禁", className: "bg-danger-soft text-danger-ink" },
  active: { label: "进行中", className: "bg-brand-soft text-brand-strong" },
  closed: { label: "已结课", className: "bg-panel text-ink-muted" },
};

export function StatusBadge({ tone, label }: { tone: StatusTone; label?: string }) {
  const item = TONE_MAP[tone];
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border border-current/15 px-2.5 py-0.5 text-xs font-medium ${item.className}`}
    >
      {label ?? item.label}
    </span>
  );
}
