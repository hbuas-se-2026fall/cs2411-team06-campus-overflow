export type AvatarSize = "sm" | "md" | "lg";

const SIZE_CLASS: Record<AvatarSize, string> = {
  sm: "h-6 w-6 text-[11px]",
  md: "h-8 w-8 text-[13px]",
  lg: "h-16 w-16 text-[26px]",
};

// 头像：圆形；无图时用昵称首字 fallback（荧光黄底 + 墨黑字，不留空白）
export function Avatar({
  name,
  src,
  size = "md",
  className = "",
}: {
  name: string;
  src?: string;
  size?: AvatarSize;
  className?: string;
}) {
  const fallbackChar = name.trim().charAt(0) || "？";
  if (!src) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 select-none items-center justify-center rounded-full border-2 border-ink bg-highlight font-display font-black text-ink shadow-[2px_2px_0_var(--color-ink)] ${SIZE_CLASS[size]} ${className}`}
      >
        {fallbackChar}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- 头像来自用户填写的任意外链 URL，无法用 next/image 的域名白名单优化
    <img
      src={src}
      alt={name}
      className={`shrink-0 rounded-full border-2 border-ink object-cover shadow-[2px_2px_0_var(--color-ink)] ${SIZE_CLASS[size]} ${className}`}
    />
  );
}
