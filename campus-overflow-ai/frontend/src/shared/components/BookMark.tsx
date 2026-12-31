// 页脊与下沿之间留出纸色间隙，在浅色顶栏和深色展板上保持同一轮廓。
export function BookMark({ className = "h-7 w-8" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 36 30"
      fill="currentColor"
      className={`shrink-0 ${className}`}
    >
      <path d="M2 2Q10 2 17 6V25Q10 21 2 21ZM0 5H1V23Q9 23 17 27V29Q9 25 0 25Z" />
      <path
        className="fill-brand"
        d="M34 2Q26 2 19 6V25Q26 21 34 21ZM36 5H35V23Q27 23 19 27V29Q27 25 36 25Z"
      />
    </svg>
  );
}
