"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { useNotificationStore } from "@/shared/stores/notification-store";
import { homePathFor, useSessionStore } from "@/shared/stores/session-store";
import { isGraduateAssistant } from "@/shared/utils/assistant";

const navLinkBase =
  "co-focusable-dark whitespace-nowrap rounded-md px-2 py-2 text-[13px] font-medium transition-colors duration-150 xl:px-3";
const navLinkClass = `${navLinkBase} text-night-muted hover:bg-night-soft hover:text-night-ink`;
const navLinkActiveClass = `${navLinkBase} bg-highlight/10 text-highlight`;
const workspaceNavLinkClass = `${navLinkBase} text-highlight hover:bg-night-soft`;

const drawerItemBaseClass =
  "co-focusable-dark flex min-h-11 items-center justify-between gap-2 rounded-md px-3 py-2.5 text-sm font-medium transition-colors duration-150";
const drawerItemInactiveClass = `${drawerItemBaseClass} text-night-muted hover:bg-night-soft hover:text-night-ink`;
const drawerWorkspaceItemInactiveClass = `${drawerItemBaseClass} text-highlight hover:bg-night-soft hover:text-night-ink`;
const drawerItemActiveClass = `${drawerItemBaseClass} bg-highlight/10 text-highlight`;

const searchInputClass =
  "co-focusable-dark h-10 w-full min-w-0 rounded-md border border-night-line bg-night-soft px-3 text-[13px] text-night-ink transition-colors placeholder:text-night-muted hover:border-night-muted focus:border-brand-line";
const askLinkClass =
  "co-focusable-dark h-9 shrink-0 items-center whitespace-nowrap rounded-md bg-brand px-3 text-[13px] font-semibold text-white transition-colors hover:bg-brand-strong";

export function linkActive(pathname: string | null, href: string): boolean {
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
    void loadUnreadCount();
  }, [loadUnreadCount]);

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

  const unreadBadge =
    unreadCount > 0 ? (
      <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-highlight px-1.5 py-0.5 text-[10px] font-medium leading-none text-night">
        {unreadCount > 99 ? "99+" : unreadCount}
      </span>
    ) : null;

  return (
    <header className="sticky top-0 z-40 border-b border-night-line bg-night/95 text-night-ink backdrop-blur-md">
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-brand" />
      <div className="mx-auto flex h-[68px] max-w-[1320px] items-center gap-3 px-4 sm:px-8 lg:px-4 xl:px-8">
        <Link
          href="/"
          className="co-focusable-dark flex shrink-0 items-center gap-2.5"
        >
          <span aria-hidden="true" className="co-bookmark text-highlight" />
          <span className="text-[15px] font-semibold tracking-tight text-night-ink">
            CampusOverflow
          </span>
        </Link>

        <form className="ml-2 hidden min-w-0 max-w-[380px] flex-1 md:block" onSubmit={handleSearch} role="search">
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
                    : workspaceNavLinkClass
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
              通知
              {unreadBadge}
            </Link>
            <Link
              href="/questions/new"
              aria-current={linkActive(pathname, "/questions/new") ? "page" : undefined}
              className={`${askLinkClass} ml-2 inline-flex ${
                linkActive(pathname, "/questions/new")
                  ? "ring-2 ring-highlight ring-offset-2 ring-offset-night"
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
                  className={`${
                    linkActive(pathname, "/me") ? navLinkActiveClass : navLinkClass
                  } ml-1 max-w-20 truncate xl:max-w-36`}
                >
                  {me.username}
                </Link>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="co-focusable-dark ml-0.5 cursor-pointer rounded-md border border-night-line px-3 py-1.5 text-[12px] font-medium text-night-muted transition-colors duration-150 ease-standard motion-reduce:transition-none hover:border-highlight hover:text-highlight"
                >
                  退出
                </button>
              </>
            ) : (
              <Link
                href="/auth/login"
                aria-current={linkActive(pathname, "/auth/login") ? "page" : undefined}
                className="co-focusable-dark ml-1 inline-flex h-9 items-center rounded-md border border-night-line px-4 text-[13px] font-medium text-night-ink transition-colors duration-150 ease-standard motion-reduce:transition-none hover:border-highlight hover:text-highlight"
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
              className="co-focusable-dark flex h-10 cursor-pointer list-none items-center rounded-md border border-night-line px-4 text-[13px] font-medium text-night-ink transition-colors duration-150 ease-standard motion-reduce:transition-none hover:border-highlight hover:text-highlight [&::-webkit-details-marker]:hidden"
            >
              菜单
            </summary>
            <nav
              id="topnav-mobile-menu"
              aria-label="窄屏主导航"
              className="absolute right-0 z-50 mt-3 flex max-h-[calc(100dvh-5rem)] w-64 max-w-[calc(100vw-2rem)] flex-col gap-1 overflow-y-auto overscroll-contain rounded-[14px] border border-night-line bg-night p-2.5 shadow-floating"
            >
              <form className="p-1 md:hidden" onSubmit={handleSearch} role="search">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="搜索问题、课程、标签"
                  aria-label="全站搜索"
                  className={searchInputClass}
                />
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
                      : drawerWorkspaceItemInactiveClass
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
                <span>通知</span>
                {unreadBadge}
              </Link>
              <Link
                href="/questions/new"
                aria-current={linkActive(pathname, "/questions/new") ? "page" : undefined}
                className={`${
                  linkActive(pathname, "/questions/new")
                    ? drawerItemActiveClass
                    : drawerItemInactiveClass
                } sm:hidden`}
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
                    <span className="truncate text-[12px] opacity-75">{me.username}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="co-focusable-dark mt-1 flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-md border-t border-night-line px-3 py-2.5 text-left text-[14px] font-medium text-night-muted transition-colors duration-150 ease-standard motion-reduce:transition-none hover:bg-night-soft hover:text-night-ink"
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
                      : drawerItemInactiveClass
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
    </header>
  );
}
