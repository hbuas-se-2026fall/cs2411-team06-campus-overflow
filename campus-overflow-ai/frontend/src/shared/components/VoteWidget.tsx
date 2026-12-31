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
    `co-focusable flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border text-[13px] font-semibold transition-all duration-200 ease-pop motion-safe:active:scale-90 disabled:cursor-not-allowed disabled:opacity-50 ${
      isActive
        ? "co-vote-pop border-brand-line bg-brand-soft text-brand-strong shadow-card"
        : "border-transparent text-ink-subtle hover:border-brand-line/60 hover:bg-brand-soft hover:text-brand"
    }`;

  return (
    <div
      role="group"
      aria-label="投票"
      className="flex w-11 flex-col items-center gap-1 rounded-xl border border-line bg-canvas px-1 py-1.5 shadow-card transition-[border-color,box-shadow] duration-200 hover:border-brand-line hover:shadow-hover"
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
      <span
        key={score}
        className="co-vote-pop font-mono text-[15px] font-semibold tabular-nums text-ink"
      >
        {score}
      </span>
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
