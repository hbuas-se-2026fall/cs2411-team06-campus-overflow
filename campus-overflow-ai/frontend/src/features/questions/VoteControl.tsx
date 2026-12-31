"use client";

// 投票控件（纯展示）：分数与我的票向由父组件传入，点击回调交父组件做乐观更新
export function VoteControl({
  score,
  myVote,
  disabled = false,
  onVote,
  label = "票数",
}: {
  score: number;
  myVote: number;
  disabled?: boolean;
  onVote: (value: 1 | -1) => void;
  label?: string;
}) {
  const base =
    "co-focusable h-8 w-8 rounded-[7px] border text-[13px] font-bold transition-[transform,background-color,border-color,box-shadow,color] duration-200 ease-pop active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none";

  const dockClass =
    myVote === 1
      ? "border-brand-line bg-brand-soft/65 shadow-card"
      : myVote === -1
        ? "border-danger-line bg-danger-soft/55 shadow-card"
        : "border-line bg-panel/85 shadow-card";

  return (
    <div className={`flex w-11 shrink-0 flex-col items-center gap-1 rounded-[10px] border px-1 py-1.5 transition-colors duration-200 ${dockClass}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onVote(1)}
        aria-label={`赞同（${label}）`}
        aria-pressed={myVote === 1}
        className={`${base} cursor-pointer ${
          myVote === 1
            ? "co-vote-pop border-brand-strong/20 bg-brand text-white shadow-card"
            : "border-line bg-canvas text-ink-muted hover:-translate-y-0.5 hover:border-brand-line hover:bg-highlight hover:text-brand"
        }`}
      >
        ▲
      </button>
      <span
        className={`co-number-rise font-display text-[15px] font-black tabular-nums ${
          myVote === 1 ? "text-brand-strong" : myVote === -1 ? "text-danger-ink" : "text-ink"
        }`}
        aria-live="polite"
      >
        {score}
      </span>
      <button
        type="button"
        disabled={disabled}
        onClick={() => onVote(-1)}
        aria-label={`反对（${label}）`}
        aria-pressed={myVote === -1}
        className={`${base} cursor-pointer ${
          myVote === -1
            ? "co-vote-pop border-danger/30 bg-danger text-white shadow-card"
            : "border-line bg-canvas text-ink-muted hover:translate-y-0.5 hover:border-danger-line hover:bg-danger-soft/60 hover:text-danger-ink"
        }`}
      >
        ▼
      </button>
    </div>
  );
}
