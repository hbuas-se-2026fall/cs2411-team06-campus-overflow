export type AvatarSize = "sm" | "md" | "lg";

const SIZE_CLASS: Record<AvatarSize, string> = {
  sm: "h-6 w-6 text-[11px]",
  md: "h-8 w-8 text-[13px]",
  lg: "h-16 w-16 text-[26px]",
};

// 头像：圆形；无图时用昵称首字 fallback
export function Avatar({
  name,
  src,
  size = "md",
  className = "",
}: {
  name?: string | null;
  src?: string;
  size?: AvatarSize;
  className?: string;
}) {
  const safeName = typeof name === "string" ? name : "";
  const fallbackChar = safeName.trim().charAt(0) || "？";
  if (!src) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 select-none items-center justify-center rounded-full border border-line bg-panel font-semibold text-ink ${SIZE_CLASS[size]} ${className}`}
      >
        {fallbackChar}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- 头像来自用户填写的任意外链 URL，无法用 next/image 的域名白名单优化
    <img
      src={src}
      alt={safeName}
      className={`shrink-0 rounded-full border border-line object-cover ${SIZE_CLASS[size]} ${className}`}
    />
  );
}
