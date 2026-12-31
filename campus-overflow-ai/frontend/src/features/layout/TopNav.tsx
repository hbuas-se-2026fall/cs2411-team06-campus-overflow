"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Avatar } from "@/shared/components/Avatar";
import { BookMark } from "@/shared/components/BookMark";
import { BellIcon, SearchIcon } from "@/shared/components/Icons";
import { useNotificationStore } from "@/shared/stores/notification-store";
import { homePathFor, useSessionStore } from "@/shared/stores/session-store";
import { isGraduateAssistant } from "@/shared/utils/assistant";

const navIndicator =
  "relative after:pointer-events-none after:absolute after:inset-x-2 after:-bottom-1 after:h-0.5 after:scale-x-0 after:rounded-full after:bg-pop-orange after:shadow-[0_1px_6px_var(--color-brand-line)] after:transition-transform after:duration-300 after:ease-pop hover:after:scale-x-100 focus-visible:after:scale-x-100";
const navLinkBase =
  `${navIndicator} co-focusable whitespace-nowrap rounded-md px-1.5 py-2 text-[13px] transition-colors duration-150 xl:px-3`;
const navLinkClass = `${navLinkBase} font-medium text-ink-muted hover:bg-panel hover:text-ink`;
const navLinkActiveClass = `${navLinkBase} bg-highlight font-semibold text-ink shadow-card`;

const drawerItemBaseClass =
  "co-focusable flex min-h-11 items-center justify-between gap-2 rounded-md px-3 py-2.5 text-sm transition-colors duration-150";
const drawerItemInactiveClass = `${drawerItemBaseClass} font-medium text-ink-muted hover:bg-panel hover:text-ink`;
const drawerItemActiveClass = `${drawerItemBaseClass} bg-highlight font-semibold text-ink shadow-card`;

const searchInputClass =
  "co-focusable h-10 w-full min-w-0 rounded-md border border-line bg-panel/80 pl-9 pr-3 text-[13px] text-ink shadow-inner transition-colors placeholder:text-ink-subtle hover:border-brand-line focus:border-brand focus:bg-canvas";
const askLinkClass =
  "co-btn-sheen co-focusable h-9 shrink-0 items-center whitespace-nowrap rounded-md bg-brand px-3 text-[13px] font-medium text-white inset-shadow-[0_1px_0] inset-shadow-canvas/20 shadow-[0_2px_6px_-2px] shadow-brand/45 transition-[background-color,box-shadow,scale] hover:bg-brand-strong hover:shadow-[0_5px_12px_-4px] hover:shadow-brand/50 motion-safe:active:scale-[0.98]";

export function linkActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function ReadingProgress() {
  const barRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const syncProgress = () => {
      const range = document.documentElement.scrollHeight - window.innerHeight;
      const fraction = range > 0 ? Math.min(1, Math.max(0, window.scrollY / range)) : 0;
      bar.style.transform = `scaleX(${fraction})`;
    };

    // 课程列表异步加载、正文展开时也要重算可滚动距离。
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(syncProgress);
    observer?.observe(document.body);
    window.addEventListener("scroll", syncProgress, { passive: true });
    window.addEventListener("resize", syncProgress);
    syncProgress();
    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", syncProgress);
      window.removeEventListener("resize", syncProgress);
    };
  }, []);

  return (
    <span
      ref={barRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 -bottom-px h-0.5 origin-left bg-linear-to-r from-brand via-pop-orange to-brand [transform:scaleX(0)] motion-safe:transition-transform motion-safe:duration-100 motion-safe:ease-out"
    />
  );
}

/**
 * 学生端顶栏：宽屏（≥1024）一行平铺；窄屏把主导航折叠进「菜单」抽屉。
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
  const [menuState, setMenuState] = useState<{ pathname: string | null; open: boolean }>({
    pathname,
    open: false,
  });
  if (menuState.pathname !== pathname) {
    // 路径变化时重置抽屉状态，确保离开后返回旧路径不会沿用之前的展开状态
    setMenuState({ pathname, open: false });
  }
  const menuOpen = menuState.open && menuState.pathname === pathname;
  const menuSummaryRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const desktop = window.matchMedia?.("(min-width: 64rem)");
    const dismiss = () => setMenuState({ pathname, open: false });
    // 顶栏搜索与菜单在平板上同时可见。外部操作只收起菜单，不把焦点抢回按钮。
    function dismissOutside(event: Event) {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) dismiss();
    }
    document.addEventListener("pointerdown", dismissOutside, true);
    document.addEventListener("focusin", dismissOutside, true);
    desktop?.addEventListener("change", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside, true);
      document.removeEventListener("focusin", dismissOutside, true);
      desktop?.removeEventListener("change", dismiss);
    };
  }, [menuOpen, pathname]);
  const isAuthed = status === "authed" && me !== null;
  // 根路径不强制分流：教师/管理员仍可浏览问题广场，只在顶栏提供工作台入口
  const courseIds = useSessionStore((state) => state.assistantCourseIds);
  const workspaceLink =
    me && isGraduateAssistant(me, courseIds)
      ? { href: "/teacher", label: "助教工作台" }
      : me && (me.role === "teacher" || me.role === "admin")
        ? { href: homePathFor(me.role), label: me.role === "teacher" ? "教师工作台" : "管理后台" }
        : null;

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  useEffect(() => {
    if (!isAuthed) return;
    void loadUnreadCount();
  }, [isAuthed, loadUnreadCount]);

  // 抽屉展开状态绑定当前路径：路由切换后自然收起，避免新页面仍停在旧菜单上
  function setMenuOpen(open: boolean) {
    setMenuState({ pathname, open });
  }

  function closeMobileMenu() {
    setMenuOpen(false);
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = search.trim();
    setMenuOpen(false);
    router.push(value ? `/search?q=${encodeURIComponent(value)}` : "/");
  }

  async function handleSignOut() {
    setMenuOpen(false);
    await logout();
    router.replace("/auth/login");
  }

  const searchField = (
    <div className="relative text-ink-subtle focus-within:text-brand">
      <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
      <input
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="搜索问题、课程、标签"
        aria-label="全站搜索"
        className={searchInputClass}
      />
    </div>
  );
  const userIdentity = isAuthed ? (
    <>
      <Avatar
        name={me.username}
        size="sm"
        className="border-brand-line! bg-brand-soft! text-brand-strong! uppercase shadow-card"
      />
      <span className="truncate">{me.username}</span>
    </>
  ) : null;

  const unreadBadge =
    isAuthed && unreadCount > 0 ? (
      <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-brand-soft px-1.5 py-0.5 text-[10px] font-medium leading-none tabular-nums text-brand-strong">
        {unreadCount > 99 ? "99+" : unreadCount}
      </span>
    ) : null;

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-line/90 bg-canvas/90 text-ink shadow-[0_2px_12px_-6px_var(--color-line)] backdrop-blur-xl">
      <div className="mx-auto flex h-full max-w-[1320px] items-center gap-3 px-4 sm:px-8 lg:gap-2 lg:px-4 xl:gap-3 xl:px-8">
        <Link
          href="/"
          className="co-focusable group flex shrink-0 items-center gap-2.5"
        >
          <BookMark className="h-7 w-8 origin-bottom transition-transform duration-300 ease-pop motion-safe:group-hover:-rotate-6 motion-safe:group-focus-visible:-rotate-6" />
          <span className="font-editorial text-[19px] font-semibold tracking-tight text-ink lg:max-xl:text-base">
            CampusOverflow
          </span>
        </Link>

        <form className="hidden min-w-0 max-w-[380px] flex-1 md:block xl:ml-2" onSubmit={handleSearch} role="search">
          {searchField}
        </form>

        <div className="ml-auto flex items-center gap-2">
          {/* 宽屏主导航 */}
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="主导航">
            <Link
              href="/"
              aria-current={linkActive(pathname, "/") ? "page" : undefined}
              className={linkActive(pathname, "/") ? navLinkActiveClass : navLinkClass}
            >
              问题广场
            </Link>
            {workspaceLink ? (
              <Link
                href={workspaceLink.href}
                aria-current={linkActive(pathname, workspaceLink.href) ? "page" : undefined}
                className={
                  linkActive(pathname, workspaceLink.href)
                    ? navLinkActiveClass
                    : navLinkClass
                }
              >
                {workspaceLink.label}
              </Link>
            ) : null}
            <Link
              href="/courses"
              aria-current={linkActive(pathname, "/courses") ? "page" : undefined}
              className={linkActive(pathname, "/courses") ? navLinkActiveClass : navLinkClass}
            >
              课程
            </Link>
            <Link
              href="/rankings"
              aria-current={linkActive(pathname, "/rankings") ? "page" : undefined}
              className={linkActive(pathname, "/rankings") ? navLinkActiveClass : navLinkClass}
            >
              榜单
            </Link>
            <Link
              href="/search"
              aria-current={linkActive(pathname, "/search") ? "page" : undefined}
              className={linkActive(pathname, "/search") ? navLinkActiveClass : navLinkClass}
            >
              搜索记录
            </Link>
            <Link
              href="/notifications"
              aria-current={linkActive(pathname, "/notifications") ? "page" : undefined}
              className={`${
                linkActive(pathname, "/notifications") ? navLinkActiveClass : navLinkClass
              } flex items-center gap-1.5`}
            >
              <BellIcon />
              通知
              {unreadBadge}
            </Link>
            <Link
              href="/questions/new"
              aria-current={linkActive(pathname, "/questions/new") ? "page" : undefined}
              className={`${askLinkClass} ml-1 inline-flex xl:ml-2 before:absolute before:inset-x-3 before:bottom-0.5 before:h-0.5 before:scale-x-0 before:rounded-full before:bg-brand-line before:transition-transform before:duration-300 hover:before:scale-x-100 focus-visible:before:scale-x-100 ${
                linkActive(pathname, "/questions/new")
                  ? "ring-2 ring-brand-line ring-offset-2 ring-offset-canvas"
                  : ""
              }`}
            >
              ＋ 提问
            </Link>
            {isAuthed ? (
              <>
                <Link
                  href="/me"
                  aria-current={linkActive(pathname, "/me") ? "page" : undefined}
                  className={`${navIndicator} co-focusable ml-1 inline-flex h-9 max-w-24 items-center gap-1.5 rounded-full border pl-1 pr-2.5 text-[13px] font-medium transition-colors xl:max-w-36 ${
                    linkActive(pathname, "/me")
                      ? "border-brand-line bg-highlight text-ink"
                      : "border-line bg-canvas text-ink-muted hover:border-brand-line hover:bg-panel"
                  }`}
                >
                  {userIdentity}
                </Link>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="co-focusable ml-0.5 cursor-pointer rounded-md border border-line bg-canvas px-3 py-1.5 text-[12px] font-medium text-ink-muted transition-colors duration-150 ease-standard motion-reduce:transition-none hover:bg-panel hover:text-ink"
                >
                  退出
                </button>
              </>
            ) : (
              <Link
                href="/auth/login"
                aria-current={linkActive(pathname, "/auth/login") ? "page" : undefined}
                className={`${navIndicator} co-focusable ml-1 inline-flex h-9 items-center rounded-md border border-line bg-canvas px-4 text-[13px] font-medium text-ink transition-colors duration-150 ease-standard motion-reduce:transition-none hover:bg-panel hover:text-ink`}
              >
                登录
              </Link>
            )}
          </nav>

          {/* 窄屏：保留提问按钮，更窄收进抽屉 */}
          <Link
            href="/questions/new"
            aria-current={linkActive(pathname, "/questions/new") ? "page" : undefined}
            className={`${askLinkClass} hidden sm:inline-flex lg:hidden`}
          >
            ＋ 提问
          </Link>

          <details
            ref={menuRef}
            open={menuOpen}
            onToggle={(event) => setMenuOpen(event.currentTarget.open)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && menuOpen) {
                event.preventDefault();
                event.stopPropagation();
                setMenuOpen(false);
                menuSummaryRef.current?.focus();
              }
            }}
            className="relative lg:hidden"
          >
            <summary
              ref={menuSummaryRef}
              aria-label="打开主导航菜单"
              aria-controls="topnav-mobile-menu"
              aria-expanded={menuOpen}
              onClick={(event) => {
                event.preventDefault();
                setMenuOpen(!menuOpen);
              }}
              className="co-focusable flex h-10 cursor-pointer list-none items-center rounded-md border border-line bg-canvas px-4 text-[13px] font-medium text-ink transition-colors duration-150 ease-standard motion-reduce:transition-none hover:bg-panel hover:text-ink [&::-webkit-details-marker]:hidden"
            >
              菜单
            </summary>
            <nav
              id="topnav-mobile-menu"
              aria-label="窄屏主导航"
              className="absolute right-0 z-50 mt-3 flex max-h-[calc(100dvh-5rem)] w-64 max-w-[calc(100vw-2rem)] flex-col gap-1 overflow-y-auto overscroll-contain rounded-[12px] border border-line bg-canvas p-2.5 shadow-floating"
            >
              <form className="p-1 md:hidden" onSubmit={handleSearch} role="search">
                {searchField}
              </form>
              <Link
                href="/"
                aria-current={linkActive(pathname, "/") ? "page" : undefined}
                className={
                  linkActive(pathname, "/") ? drawerItemActiveClass : drawerItemInactiveClass
                }
                onClick={closeMobileMenu}
              >
                问题广场
              </Link>
              {workspaceLink ? (
                <Link
                  href={workspaceLink.href}
                  aria-current={linkActive(pathname, workspaceLink.href) ? "page" : undefined}
                  className={
                    linkActive(pathname, workspaceLink.href)
                      ? drawerItemActiveClass
                      : drawerItemInactiveClass
                  }
                  onClick={closeMobileMenu}
                >
                  {workspaceLink.label}
                </Link>
              ) : null}
              <Link
                href="/courses"
                aria-current={linkActive(pathname, "/courses") ? "page" : undefined}
                className={
                  linkActive(pathname, "/courses") ? drawerItemActiveClass : drawerItemInactiveClass
                }
                onClick={closeMobileMenu}
              >
                课程
              </Link>
              <Link
                href="/rankings"
                aria-current={linkActive(pathname, "/rankings") ? "page" : undefined}
                className={
                  linkActive(pathname, "/rankings")
                    ? drawerItemActiveClass
                    : drawerItemInactiveClass
                }
                onClick={closeMobileMenu}
              >
                榜单
              </Link>
              <Link
                href="/search"
                aria-current={linkActive(pathname, "/search") ? "page" : undefined}
                className={
                  linkActive(pathname, "/search") ? drawerItemActiveClass : drawerItemInactiveClass
                }
                onClick={closeMobileMenu}
              >
                搜索记录
              </Link>
              <Link
                href="/notifications"
                aria-current={linkActive(pathname, "/notifications") ? "page" : undefined}
                className={
                  linkActive(pathname, "/notifications")
                    ? drawerItemActiveClass
                    : drawerItemInactiveClass
                }
                onClick={closeMobileMenu}
              >
                <span className="flex items-center gap-2"><BellIcon />通知</span>
                {unreadBadge}
              </Link>
              <Link
                href="/questions/new"
                aria-current={linkActive(pathname, "/questions/new") ? "page" : undefined}
                className={`${askLinkClass} flex min-h-11 justify-center sm:hidden`}
                onClick={closeMobileMenu}
              >
                ＋ 提问
              </Link>
              {isAuthed ? (
                <>
                  <Link
                    href="/me"
                    aria-current={linkActive(pathname, "/me") ? "page" : undefined}
                    className={
                      linkActive(pathname, "/me") ? drawerItemActiveClass : drawerItemInactiveClass
                    }
                    onClick={closeMobileMenu}
                  >
                    <span className="shrink-0">个人中心</span>
                    <span className="flex min-w-0 items-center gap-1.5 text-xs">{userIdentity}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="co-focusable mt-1 flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-md border-t border-line px-3 py-2.5 text-left text-[14px] font-medium text-ink-muted transition-colors duration-150 ease-standard motion-reduce:transition-none hover:bg-panel hover:text-ink"
                  >
                    退出登录
                  </button>
                </>
              ) : (
                <Link
                  href="/auth/login"
                  aria-current={linkActive(pathname, "/auth/login") ? "page" : undefined}
                  className={
                    linkActive(pathname, "/auth/login")
                      ? drawerItemActiveClass
                      : `${drawerItemBaseClass} border border-line bg-canvas font-medium text-ink hover:bg-panel`
                  }
                  onClick={closeMobileMenu}
                >
                  登录
                </Link>
              )}
            </nav>
          </details>
        </div>
      </div>
      <ReadingProgress />
    </header>
  );
}
