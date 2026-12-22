import type { ReactNode } from "react";

/** 路由级“换台”入场：每次切页短暂出现扫描条与瞬态错位，减少动效时由 CSS 关闭。 */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="co-route-in">{children}</div>;
}
