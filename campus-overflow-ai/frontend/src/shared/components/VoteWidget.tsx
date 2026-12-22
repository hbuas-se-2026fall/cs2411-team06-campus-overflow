"use client";

export type VoteDirection = 1 | -1;

// 竖排投票：▲ 分数 ▼；再点同向 = 取消，由父层根据 myVote 处理，本组件只回调方向
export function VoteWidget({
  score,
  myVote,
  onVote,
  isLoggedIn = true,
  onNeedLogin,
  disabled = false,
}: {
  score: number;
  myVote: 1 | 0 | -1;
  onVote: (direction: VoteDirection) => void;
  isLoggedIn?: boolean;
  onNeedLogin?: () => void;
  disabled?: boolean;
}) {
  const handleVote = (direction: VoteDirection) => {
    if (disabled) return;
    if (!isLoggedIn) {
      onNeedLogin?.();
      return;
    }
    onVote(direction);
  };

  const buttonClass = (isActive: boolean) =>
    `co-focusable flex h-8 w-8 cursor-pointer items-center justify-center rounded-[6px] border-2 border-ink text-[13px] font-bold shadow-[2px_2px_0_var(--color-ink)] transition-[transform,background-color,color,box-shadow] duration-150 ease-standard active:translate-x-0.5 active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none ${
      isActive
        ? "bg-brand-soft text-brand-strong shadow-none"
        : "bg-canvas text-ink-subtle hover:-translate-y-0.5 hover:bg-highlight hover:text-ink"
    }`;

  return (
    <div
      role="group"
      aria-label="投票"
      className="flex w-11 flex-col items-center gap-1 rounded-[8px] border-2 border-ink bg-panel px-1 py-1.5"
    >
      <button
        type="button"
        aria-label="赞同"
        aria-pressed={myVote === 1}
        disabled={disabled}
        onClick={() => handleVote(1)}
        className={buttonClass(myVote === 1)}
      >
        ▲
      </button>
      {/* 分数全角色可见，仅投票动作受登录/权限约束 */}
      <span className="font-display text-[15px] font-black tabular-nums text-ink">{score}</span>
      <button
        type="button"
        aria-label="反对"
        aria-pressed={myVote === -1}
        disabled={disabled}
        onClick={() => handleVote(-1)}
        className={buttonClass(myVote === -1)}
      >
        ▼
      </button>
    </div>
  );
}
