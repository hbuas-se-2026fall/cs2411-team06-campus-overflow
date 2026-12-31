"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/api/notifications";
import { timeAgo } from "@/features/questions/timeAgo";
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  Pagination,
  Toast,
  type ToastTone,
} from "@/shared/components";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import {
  ArrowRightIcon,
  BellIcon,
  CheckCircleIcon,
  MessageSquareIcon,
  ScaleIcon,
} from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { toErrorMessage, useAsyncData } from "@/shared/hooks/useAsyncData";
import { useNotificationStore } from "@/shared/stores/notification-store";
import type { Notification } from "@/shared/types/notification";
import { toInternalPath } from "@/shared/utils/redirect";

const PAGE_SIZE = 10;

type NotificationTab = "all" | "unread";

interface ToastState {
  tone: ToastTone;
  message: string;
}

interface NotificationTypeMeta {
  icon: ReactNode;
  label: string;
  badgeClass: string;
}

// 通知类型 → 矢量徽章/标签（§2.14）：被回答 / 被评论 / 被采纳 / 审核结果 / 系统
// 后端当前产出 answered/commented/accepted；moderation 留给二期治理，未知类型回退系统
const TYPE_META: Record<string, NotificationTypeMeta> = {
  answered: {
    icon: <MessageSquareIcon className="size-4" />,
    label: "被回答",
    badgeClass: "border-brand-line/70 bg-brand-soft text-brand",
  },
  commented: {
    icon: <MessageSquareIcon className="size-4" />,
    label: "被评论",
    badgeClass: "border-slate-accent/35 bg-slate-soft text-slate-accent",
  },
  accepted: {
    icon: <CheckCircleIcon className="size-4" />,
    label: "被采纳",
    badgeClass: "border-success/35 bg-success-soft text-success",
  },
  moderation: {
    icon: <ScaleIcon className="size-4" />,
    label: "审核结果",
    badgeClass: "border-warning/35 bg-warning-soft text-warning",
  },
};

const SYSTEM_META: NotificationTypeMeta = {
  icon: <BellIcon className="size-4" />,
  label: "系统",
  badgeClass: "border-line bg-highlight text-ink-muted",
};

const TAB_BASE =
  "co-focusable relative h-10 cursor-pointer px-3.5 text-[14px] font-medium transition-colors duration-150 ease-standard";

// 通知中心（P-S12 / §2.14）：全部/未读 Tab（未读红字）+ 行点击已读跳转 + 全部已读 + 分页
export function NotificationsView() {
  const router = useRouter();
  // 与顶栏铃铛共用同一份未读态：标记已读后立刻回落徽标，不必等重新进本页
  const setUnreadCount = useNotificationStore((state) => state.setUnreadCount);

  const [tab, setTab] = useState<NotificationTab>("all");
  const [page, setPage] = useState(1);
  // 已读动作回包的最新未读数（后端 read/read-all 均返回），优先于列表响应
  const [unreadOverride, setUnreadOverride] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const { data, isLoading, error, reload } = useAsyncData(
    () =>
      listNotifications({
        unread_only: tab === "unread",
        page,
        page_size: PAGE_SIZE,
      }),
    [tab, page],
  );

  // Toast 自动消失：倒计时回调里 setState，不在 effect 同步路径上
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // unread_count 恒为本人全部未读数（接口文档 §8），不受 Tab 与分页影响
  const unreadCount = unreadOverride ?? data?.unread_count ?? 0;

  function handleTabChange(next: NotificationTab) {
    if (next === tab) return;
    setTab(next);
    setPage(1);
    setUnreadOverride(null);
  }

  function handlePageChange(next: number) {
    setPage(next);
    setUnreadOverride(null);
  }

  async function handleItemClick(item: Notification) {
    if (!item.is_read) {
      try {
        const result = await markNotificationRead(item.id);
        setUnreadOverride(result.unread_count);
        setUnreadCount(result.unread_count);
      } catch {
        // 已读失败不阻塞跳转：来源页仍可达
      }
    }
    // 后端 link 为站内路径（如 /questions/9#answer-4）；非法外链只标记已读不跳转
    const nextPath = toInternalPath(item.link);
    if (nextPath) router.push(nextPath);
  }

  async function handleReadAll() {
    try {
      const result = await markAllNotificationsRead();
      setUnreadOverride(result.unread_count);
      setUnreadCount(result.unread_count);
      reload();
    } catch (caught) {
      setToast({ tone: "error", message: toErrorMessage(caught) });
    }
  }

  const items = data?.items ?? [];

  return (
    <div className="flex flex-col gap-5">
      {toast ? (
        <div className="fixed left-1/2 top-20 z-50 w-[min(90vw,360px)] -translate-x-1/2">
          <Toast tone={toast.tone} message={toast.message} onClose={() => setToast(null)} />
        </div>
      ) : null}

      <PageHeader
        kicker="消息中心"
        title="通知中心"
        description="回答、采纳与审核结果会汇总在这里；未读消息可一键标记全部已读。"
      />

      <SpotlightSurface
        as="div"
        tone="paper"
        ornateCorners
        className="co-surface co-ornate-frame group flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
      >
        <div role="tablist" aria-label="通知筛选" className="flex items-end gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "all"}
            onClick={() => handleTabChange("all")}
            className={`${TAB_BASE} ${tab === "all" ? "co-tab-active font-semibold text-brand" : "text-ink-muted hover:text-ink"}`}
          >
            全部
            {tab === "all" ? (
              <span
                aria-hidden="true"
                className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand"
              />
            ) : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "unread"}
            onClick={() => handleTabChange("unread")}
            className={`${TAB_BASE} ${tab === "unread" ? "co-tab-active font-semibold text-brand" : "text-ink-muted hover:text-ink"}`}
          >
            未读
            {unreadCount > 0 ? (
              <span
                aria-label={`${unreadCount} 条未读`}
                className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full border border-danger-line bg-danger-soft px-1.5 py-0.5 font-mono text-[11px] font-bold leading-none tabular-nums text-danger"
              >
                {unreadCount}
              </span>
            ) : null}
            {tab === "unread" ? (
              <span
                aria-hidden="true"
                className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand"
              />
            ) : null}
          </button>
        </div>

        <Button
          variant="ghost"
          onClick={() => void handleReadAll()}
          disabled={unreadCount === 0}
        >
          全部已读
        </Button>
      </SpotlightSurface>

      {isLoading ? (
        <LoadingSkeleton variant="list" count={5} />
      ) : error !== null ? (
        <ErrorState message={error} onRetry={reload} />
      ) : items.length === 0 ? (
        <EmptyState
          title={tab === "unread" ? "没有未读通知" : "暂无通知"}
          description={
            tab === "unread"
              ? "有新回答、采纳或审核结果时会第一时间在这里提醒你。"
              : undefined
          }
        />
      ) : (
        <>
          <SpotlightSurface
            as="section"
            tone="paper"
            ornateCorners
            className="co-surface co-ornate-frame group overflow-hidden p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-2 pb-1">
              <span className="co-kicker inline-flex items-center gap-1.5 text-brand">
                <BellIcon className="size-3.5" />
                动态简报
              </span>
              <span className="font-mono text-[12px] text-ink-subtle">
                共 {data?.total ?? 0} 条
              </span>
            </div>
            <OrnateRuleDivider className="my-2.5" />

            <ul className="flex flex-col gap-2">
              {items.map((item, index) => {
                const meta = TYPE_META[item.type] ?? SYSTEM_META;
                return (
                  <li
                    key={item.id}
                    style={{ "--co-stagger": index } as CSSProperties}
                    className="co-stagger-in"
                  >
                    <button
                      type="button"
                      onClick={() => void handleItemClick(item)}
                      className={`co-focusable group/row relative flex min-h-16 w-full cursor-pointer items-center gap-3.5 rounded-[12px] border px-4 py-3 text-left transition-[transform,background-color,border-color,box-shadow] duration-200 ease-pop hover:-translate-y-0.5 hover:border-brand-line hover:bg-highlight-soft/90 hover:shadow-card ${
                        item.is_read
                          ? "border-line/70 bg-canvas/75"
                          : "border-brand-line/70 bg-brand-soft/35"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute inset-y-2.5 left-0 w-[3px] rounded-full transition-colors ${
                          item.is_read
                            ? "bg-transparent group-hover/row:bg-brand-line"
                            : "bg-brand"
                        }`}
                      />
                      <span
                        aria-hidden="true"
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border shadow-card transition-transform duration-200 ease-pop group-hover/row:scale-105 ${meta.badgeClass}`}
                      >
                        {meta.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-[14px] transition-colors group-hover/row:text-brand-strong ${
                            item.is_read ? "text-ink-muted" : "font-semibold text-ink"
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="mt-0.5 block text-[12px] text-ink-subtle">
                          {meta.label} · {timeAgo(item.created_at)}
                        </span>
                      </span>
                      {item.is_read ? null : (
                        <span
                          aria-label="未读"
                          className="co-pulse-ring size-2.5 shrink-0 rounded-full bg-brand text-brand"
                        />
                      )}
                      <ArrowRightIcon className="size-4 shrink-0 text-ink-subtle opacity-0 transition-[opacity,transform] duration-200 ease-pop group-hover/row:translate-x-0.5 group-hover/row:opacity-100 group-hover/row:text-brand" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </SpotlightSurface>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[12px] text-ink-subtle">共 {data?.total ?? 0} 条</p>
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={data?.total ?? 0}
              onChange={handlePageChange}
            />
          </div>
        </>
      )}
    </div>
  );
}
