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
    "co-focusable h-8 w-8 rounded-[6px] border border-line text-[13px] font-bold shadow-card transition-[transform,background-color,box-shadow] duration-150 ease-standard active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none";

  return (
    <div className="flex w-11 shrink-0 flex-col items-center gap-1 rounded-[8px] border border-line bg-panel px-1 py-1.5">
      <button
        type="button"
        disabled={disabled}
        onClick={() => onVote(1)}
        aria-label={`赞同（${label}）`}
        aria-pressed={myVote === 1}
        className={`${base} cursor-pointer ${
          myVote === 1
            ? "border-line bg-brand text-white shadow-none"
            : "border-line bg-white text-ink-muted hover:-translate-y-0.5 hover:bg-highlight"
        }`}
      >
        ▲
      </button>
      <span className="font-display text-[15px] font-black tabular-nums text-ink" aria-live="polite">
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
            ? "border-line bg-danger text-white shadow-none"
            : "border-line bg-white text-ink-muted hover:-translate-y-0.5 hover:bg-highlight"
        }`}
      >
        ▼
      </button>
    </div>
  );
}
