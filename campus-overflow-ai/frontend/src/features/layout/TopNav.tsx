"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { useNotificationStore } from "@/shared/stores/notification-store";
import { homePathFor, useSessionStore } from "@/shared/stores/session-store";

const navLinkClass =
  "co-focusable-dark rounded-[6px] px-3 py-2 text-[13px] font-bold text-night-muted transition-[background-color,color,transform] duration-150 ease-standard hover:bg-night-soft hover:text-night-ink";

const drawerItemClass =
  "co-focusable-dark flex min-h-[44px] items-center justify-between gap-2 rounded-[6px] border-2 border-transparent px-3 py-2.5 text-[14px] font-bold text-night-muted transition-colors duration-150 ease-standard hover:border-highlight hover:bg-night-soft hover:text-night-ink";

const searchInputClass =
  "co-focusable-dark h-10 w-full rounded-[6px] border-2 border-night-line bg-night-soft px-3.5 text-[13px] font-medium text-night-ink transition-[border-color,box-shadow] duration-150 ease-standard placeholder:text-night-muted hover:border-night-muted focus:border-highlight focus:shadow-[3px_3px_0_var(--color-highlight)] focus:outline-none";

function linkActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * 学生端顶栏：深色编辑部导航，宽屏（≥1024）一行平铺；窄屏把主导航折叠进「菜单」抽屉。
 */
export function TopNav() {
  const router = useRouter();
  const pathname = usePathname();
  const me = useSessionStore((state) => state.me);
  const status = useSessionStore((state) => state.status);
  const loadMe = useSessionStore((state) => state.loadMe);
  const logout = useSessionStore((state) => state.logout);
  const unreadCount = useNotificationStore((state) => state.unreadCount);
  const loadUnreadCount = useNotificationStore((state) => state.load);
  const [search, setSearch] = useState("");
  const isAuthed = status === "authed" && me !== null;
  // 根路径不强制分流：教师/管理员仍可浏览问题广场，只在顶栏提供工作台入口
  const workspaceLink =
    me && (me.role === "teacher" || me.role === "admin")
      ? { href: homePathFor(me.role), label: me.role === "teacher" ? "教师工作台" : "管理后台" }
      : null;

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  useEffect(() => {
    void loadUnreadCount();
  }, [loadUnreadCount]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = search.trim();
    router.push(value ? `/search?q=${encodeURIComponent(value)}` : "/");
  }

  async function handleSignOut() {
    await logout();
    router.replace("/auth/login");
  }

  const unreadBadge =
    unreadCount > 0 ? (
      <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-highlight px-1.5 py-0.5 text-[10px] font-bold leading-none text-night">
        {unreadCount > 99 ? "99+" : unreadCount}
      </span>
    ) : null;

  return (
    <header className="sticky top-0 z-40 border-b-[3px] border-ink bg-night text-night-ink">
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[4px] bg-highlight" />
      <div className="mx-auto flex h-[68px] max-w-[1320px] items-center gap-3 px-4 sm:px-8">
        <Link
          href="/"
          className="co-focusable-dark flex shrink-0 items-center gap-2.5"
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 rotate-[-3deg] items-center justify-center rounded-[6px] border-2 border-highlight bg-highlight font-mono text-[11px] font-black tracking-[-0.04em] text-night shadow-[3px_3px_0_var(--color-brand)]"
          >
            CO
          </span>
          <span className="text-[15px] font-black tracking-[-0.03em] text-night-ink">
            CampusOverflow
          </span>
        </Link>

        <form className="ml-2 hidden max-w-[380px] flex-1 md:block" onSubmit={handleSearch} role="search">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="搜索问题、课程、标签"
            aria-label="全站搜索"
            className={searchInputClass}
          />
        </form>

        <div className="ml-auto flex items-center gap-2">
          {/* 宽屏主导航 */}
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="主导航">
            <Link
              href="/"
              aria-current={linkActive(pathname, "/") ? "page" : undefined}
              className={
                linkActive(pathname, "/")
                  ? "co-focusable-dark -rotate-1 rounded-[6px] border-2 border-ink bg-highlight px-3 py-1.5 text-[13px] font-black text-night shadow-[2px_2px_0_var(--color-brand)]"
                  : navLinkClass
              }
            >
              问题广场
            </Link>
            {workspaceLink ? (
              <Link
                href={workspaceLink.href}
                className="co-focusable-dark rounded-[6px] px-3 py-2 text-[13px] font-bold text-highlight transition-colors duration-150 ease-standard hover:bg-night-soft"
              >
                {workspaceLink.label}
              </Link>
            ) : null}
            <Link href="/courses" className={navLinkClass}>
              课程
            </Link>
            <Link href="/rankings" className={navLinkClass}>
              榜单
            </Link>
            <Link href="/search" className={navLinkClass}>
              搜索记录
            </Link>
            <Link href="/notifications" className={`${navLinkClass} flex items-center gap-1.5`}>
              通知
              {unreadBadge}
            </Link>
            <Link
              href="/questions/new"
              className="co-focusable-dark ml-2 inline-flex h-9 items-center rounded-[8px] border-2 border-ink bg-highlight px-4 text-[13px] font-black text-night shadow-[3px_3px_0_var(--color-brand)] transition-[transform,box-shadow,background-color] duration-150 ease-standard hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-highlight-soft hover:shadow-[4px_4px_0_var(--color-brand)] active:translate-x-0 active:translate-y-0 active:shadow-none"
            >
              ＋ 提问
            </Link>
            {isAuthed ? (
              <>
                <Link href="/me" className={`${navLinkClass} ml-1`}>
                  {me.username}
                </Link>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="co-focusable-dark ml-0.5 cursor-pointer rounded-[6px] border-2 border-night-line px-3 py-1.5 text-[12px] font-bold text-night-muted transition-colors duration-150 ease-standard hover:border-highlight hover:text-highlight"
                >
                  退出
                </button>
              </>
            ) : (
              <Link
                href="/auth/login"
                className="co-focusable-dark ml-1 inline-flex h-9 items-center rounded-[8px] border-2 border-night-line px-4 text-[13px] font-bold text-night-ink transition-colors duration-150 ease-standard hover:border-highlight hover:text-highlight"
              >
                登录
              </Link>
            )}
          </nav>

          {/* 窄屏：保留提问按钮，更窄收进抽屉 */}
          <Link
            href="/questions/new"
            className="co-focusable-dark hidden h-9 shrink-0 items-center rounded-[8px] border-2 border-ink bg-highlight px-4 text-[13px] font-black text-night shadow-[3px_3px_0_var(--color-brand)] sm:inline-flex lg:hidden"
          >
            ＋ 提问
          </Link>

          <details className="relative lg:hidden">
            <summary
              aria-label="打开主导航菜单"
              className="co-focusable-dark flex h-10 cursor-pointer list-none items-center rounded-[8px] border-2 border-night-line px-4 text-[13px] font-bold text-night-ink transition-colors duration-150 ease-standard hover:border-highlight hover:text-highlight [&::-webkit-details-marker]:hidden"
            >
              菜单
            </summary>
            <nav
              aria-label="窄屏主导航"
              className="absolute right-0 z-50 mt-3 flex w-64 flex-col gap-1 rounded-[10px] border-2 border-highlight bg-night p-2.5 shadow-[5px_5px_0_var(--color-brand)]"
            >
              <form className="p-1 md:hidden" onSubmit={handleSearch} role="search">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="搜索问题、课程、标签"
                  aria-label="全站搜索"
                  className={`${searchInputClass} h-10`}
                />
              </form>
              <Link href="/" className={drawerItemClass}>
                问题广场
              </Link>
              {workspaceLink ? (
                <Link href={workspaceLink.href} className={`${drawerItemClass} text-highlight`}>
                  {workspaceLink.label}
                </Link>
              ) : null}
              <Link href="/courses" className={drawerItemClass}>
                课程
              </Link>
              <Link href="/rankings" className={drawerItemClass}>
                榜单
              </Link>
              <Link href="/search" className={drawerItemClass}>
                搜索记录
              </Link>
              <Link href="/notifications" className={drawerItemClass}>
                <span>通知</span>
                {unreadBadge}
              </Link>
              <Link href="/questions/new" className={`${drawerItemClass} sm:hidden`}>
                ＋ 提问
              </Link>
              {isAuthed ? (
                <>
                  <Link href="/me" className={drawerItemClass}>
                    <span>个人中心</span>
                    <span className="text-[12px] text-night-muted">{me.username}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className={`${drawerItemClass} cursor-pointer border-t border-night-line text-left`}
                  >
                    退出登录
                  </button>
                </>
              ) : (
                <Link href="/auth/login" className={drawerItemClass}>
                  登录
                </Link>
              )}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
