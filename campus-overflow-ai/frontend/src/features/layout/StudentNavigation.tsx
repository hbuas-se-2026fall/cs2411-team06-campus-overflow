"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { apiFetch } from "@/api/client";
import { useSessionStore } from "@/shared/stores/session-store";

import { TopNav } from "./TopNav";

function AppealNavigation() {
  const router = useRouter();
  const logout = useSessionStore((state) => state.logout);
  const [status, setStatus] = useState<"checking" | "active" | "restricted" | "error">("checking");
  const [exiting, setExiting] = useState(false);
  const [exitError, setExitError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ status: string }>("/users/me/appeal")
      .then((identity) => {
        if (!cancelled) setStatus(identity.status === "active" ? "active" : "restricted");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => { cancelled = true; };
  }, []);

  async function exitAppeal() {
    if (exiting) return;
    setExiting(true);
    setExitError(false);
    try {
      await logout();
      router.replace("/auth/login");
      router.refresh();
    } catch {
      setExitError(true);
    } finally {
      setExiting(false);
    }
  }

  if (status === "active") return <TopNav />;

  return (
    <header className="border-b border-line bg-canvas px-4 py-4 sm:px-8">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3">
        <span className="text-[15px] font-semibold text-ink">CampusOverflow · 申诉</span>
        {status !== "checking" ? (
          <button type="button" onClick={() => void exitAppeal()} disabled={exiting}
            className="co-focusable rounded-md border border-line px-3 py-1.5 text-[13px] text-ink-muted disabled:opacity-60">
            {exiting ? "退出中…" : "退出申诉"}
          </button>
        ) : null}
        {exitError ? <p role="alert" className="w-full text-sm text-danger-ink">退出失败，请重试。</p> : null}
      </div>
    </header>
  );
}

/** 申诉页按服务端身份展示导航，其他页面沿用普通导航。 */
export function StudentNavigation() {
  const pathname = usePathname();
  return pathname === "/appeals/new" || pathname === "/appeals/new/"
    ? <AppealNavigation />
    : <TopNav />;
}
