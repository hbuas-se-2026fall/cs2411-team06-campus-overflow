import type { ReactNode } from "react";

/** 路由切换时轻微下落淡入，减少动效时由 CSS 关闭。 */
export default function Template({ children }: { children: ReactNode }) {
  return <div className="co-route-in">{children}</div>;
}
