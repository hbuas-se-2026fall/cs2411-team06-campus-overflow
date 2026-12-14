"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import { AppealStatusContext, type AppealStatus } from "../appeals/appeal-status";
import { useSessionStore } from "@/shared/stores/session-store";

import { TopNav } from "./TopNav";

function AppealNavigation() {
  const router = useRouter();
  const logout = useSessionStore((state) => state.logout);
  const [exiting, setExiting] = useState(false);
  const [exitError, setExitError] = useState(false);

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

  return (
    <header className="border-b border-line bg-canvas px-4 py-4 sm:px-8">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3">
        <span className="text-[15px] font-semibold text-ink">CampusOverflow · 申诉</span>
        <button
          type="button"
          onClick={() => void exitAppeal()}
          disabled={exiting}
          className="co-focusable rounded-md border border-line px-3 py-1.5 text-[13px] text-ink-muted disabled:opacity-60"
        >
          {exiting ? "退出中…" : "退出申诉"}
        </button>
        {exitError ? <p role="alert" className="w-full text-sm text-danger-ink">退出失败，请重试。</p> : null}
      </div>
    </header>
  );
}

/** 申诉页按服务端身份展示导航，其他页面沿用普通导航。 */
type Props = { active?: boolean; children?: ReactNode };

function AppealShell({ active, children }: Props) {
  const [status, setStatus] = useState<AppealStatus>(active ? "active" : "checking");
  return (
    <AppealStatusContext.Provider value={setStatus}>
      {status === "active" ? <TopNav /> : status === "checking" ? null : <AppealNavigation />}
      {children}
    </AppealStatusContext.Provider>
  );
}

export function StudentNavigation({ active, children }: Props) {
  const pathname = usePathname();
  return pathname === "/appeals/new" || pathname === "/appeals/new/"
    ? <AppealShell active={active}>{children}</AppealShell>
    : <><TopNav />{children}</>;
}
