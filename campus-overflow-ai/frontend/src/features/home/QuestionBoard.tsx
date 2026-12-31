"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import { listQuestions } from "@/api/questions";
import { usePagedList } from "@/shared/hooks/usePagedList";
import { useSessionStore } from "@/shared/stores/session-store";
import { Button, EmptyState, ErrorState, LoadingSkeleton, Pagination } from "@/shared/components";
import {
  GuestEditorialArtwork,
  HeroEditorialArtwork,
  OrnateRuleDivider,
} from "@/shared/components/EditorialArt";
import { ArrowRightIcon, CompassIcon, PlusIcon, SparklesIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { WebGLArmillaryCanvas, WebGLGildedBackdrop } from "@/shared/components/WebGLScenes";
import type { QuestionListParams } from "@/shared/types/question";

import { QuestionCard } from "@/features/questions/QuestionCard";

import { isGuestAuthError } from "./guest-auth";
import {
  createdFromForRange,
  QuestionFilterBar,
  type QuestionFilters,
  type QuestionTimeRange,
} from "./QuestionFilterBar";
import { RightRail } from "./RightRail";

const PAGE_SIZE = 10;

const PLATFORM_PRINCIPLES = [
  { index: "01", label: "课程与教材混合检索" },
  { index: "02", label: "真实来源核验引用" },
  { index: "03", label: "教师与助教人工认证" },
] as const;

const CAPABILITY_TAGS = ["教材溯源", "来源核验", "师资认证"] as const;

// URL 持有的全部筛选条件（course_id/tag_id/sort/unresolved/page）
interface BoardFilters extends QuestionFilters {
  page: number;
}

function parsePositiveInt(raw: string | null): number | undefined {
  if (raw === null || raw.trim() === "") return undefined;
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : undefined;
}

export function parseBoardFilters(params: URLSearchParams): BoardFilters {
  return {
    courseId: parsePositiveInt(params.get("course_id")),
    tagId: parsePositiveInt(params.get("tag_id")),
    sort: params.get("sort") === "hot" ? "hot" : "latest",
    unresolved: params.get("unresolved") === "1" || params.get("unresolved") === "true",
    within: parseTimeRange(params.get("within")),
    page: parsePositiveInt(params.get("page")) ?? 1,
  };
}

function parseTimeRange(raw: string | null): QuestionTimeRange {
  return raw === "day" || raw === "week" || raw === "month" ? raw : "any";
}

// 发给接口的查询：缺省值不传（unresolved=false、latest 均为后端默认）
function filtersToQuery(filters: BoardFilters): QuestionListParams {
  return {
    course_id: filters.courseId,
    tag_id: filters.tagId,
    sort: filters.sort,
    unresolved: filters.unresolved ? true : undefined,
    created_from: createdFromForRange(filters.within),
  };
}

// 筛选条件 → URL 路径：默认值不写入，保持 URL 简洁且可完整回填
function filtersToPath(filters: BoardFilters): string {
  const params = new URLSearchParams();
  if (filters.courseId !== undefined) params.set("course_id", String(filters.courseId));
  if (filters.tagId !== undefined) params.set("tag_id", String(filters.tagId));
  if (filters.sort === "hot") params.set("sort", "hot");
  if (filters.unresolved) params.set("unresolved", "1");
  if (filters.within !== "any") params.set("within", filters.within);
  if (filters.page > 1) params.set("page", String(filters.page));
  const query = params.toString();
  return query ? `/?${query}` : "/";
}

function filtersSignature(filters: BoardFilters): string {
  return [
    filters.courseId ?? "",
    filters.tagId ?? "",
    filters.sort,
    filters.unresolved ? "1" : "0",
    filters.within,
    filters.page,
  ].join("|");
}

function GuestLoginCard() {
  return (
    <SpotlightSurface
      as="section"
      tone="gilded"
      filigree
      aria-labelledby="guest-login-title"
      className="co-surface co-filigree-card group relative overflow-hidden bg-gradient-to-br from-highlight-soft via-canvas to-brand-soft/45 px-6 py-8 sm:px-9 sm:py-10"
    >
      <WebGLGildedBackdrop tone="gilded" />
      <div className="relative z-[1] grid items-center gap-8 lg:grid-cols-12">
        <div className="flex flex-col items-start gap-3 lg:col-span-8">
          <GuestEditorialArtwork className="h-20 w-32 transition-transform duration-500 ease-pop group-hover:scale-105" />
          <h2 id="guest-login-title" className="co-heading text-[26px] text-ink sm:text-[28px]">
            登录后浏览课程问答
          </h2>
          <p className="max-w-[46ch] text-[15px] leading-relaxed text-ink-muted">
            登录校园账号即可浏览全校课程讨论、检索教材问答与发起提问。
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-3 lg:col-span-4 lg:justify-end">
          <Link
            href="/auth/login"
            className="co-focusable co-btn-sheen group/login inline-flex h-11 items-center gap-2 rounded-md bg-brand px-6 text-[14px] font-medium text-white shadow-[0_2px_8px_-2px] shadow-brand/45 transition-all duration-200 ease-pop hover:bg-brand-strong hover:shadow-[0_6px_16px_-4px] hover:shadow-brand/50 active:scale-[0.98]"
          >
            去登录
            <ArrowRightIcon
              aria-hidden="true"
              className="size-4 transition-transform duration-200 ease-pop group-hover/login:translate-x-0.5"
            />
          </Link>
          <Link
            href="/auth/register"
            className="co-focusable inline-flex h-11 items-center rounded-md border border-line bg-canvas px-5 text-[14px] font-medium text-ink-muted shadow-card transition-all duration-200 ease-pop motion-safe:hover:-translate-y-0.5 hover:border-brand-line hover:bg-highlight-soft hover:text-brand-strong hover:shadow-hover"
          >
            注册账号
          </Link>
        </div>
      </div>
    </SpotlightSurface>
  );
}

function BoardHero({
  guestAuthError,
  total,
  onAsk,
}: {
  guestAuthError: boolean;
  total: number;
  onAsk: () => void;
}) {
  return (
    <section className="grid gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(260px,0.8fr)] lg:items-center lg:gap-16">
      <div className="min-w-0">
        <p
          className="co-stagger-in co-ribbon-shine inline-flex items-center gap-1.5 rounded-full border border-brand-line bg-brand-soft/95 px-3.5 py-1 text-[12px] font-medium text-brand-strong shadow-xs"
          style={{ "--co-stagger": 0 } as CSSProperties}
        >
          <SparklesIcon className="co-star-pulse size-3.5 text-brand" />
          高校课程问答与知识沉淀
        </p>
        <h1
          className="co-display co-stagger-in mt-4 text-[clamp(40px,5.2vw,60px)] leading-[1.08] text-ink"
          style={{ "--co-stagger": 1 } as CSSProperties}
        >
          问题广场
        </h1>
        <p
          className="co-stagger-in mt-5 max-w-[44ch] text-pretty text-[17px] leading-relaxed text-ink-muted"
          style={{ "--co-stagger": 2 } as CSSProperties}
        >
          把模糊的困惑，变成可讨论、可验证、可沉淀的答案。
        </p>
        <div
          className="co-stagger-in mt-8 flex flex-wrap items-center gap-3"
          style={{ "--co-stagger": 3 } as CSSProperties}
        >
          <Button onClick={onAsk} className="group/ask h-11 shrink-0 px-6">
            <PlusIcon className="size-4 transition-transform duration-200 ease-pop group-hover/ask:rotate-90" />
            写下问题
          </Button>
          <a
            href="#board"
            className="co-focusable group/browse inline-flex h-11 shrink-0 items-center gap-2 rounded-md border border-line bg-canvas px-5 text-[14px] font-medium text-ink-muted shadow-card transition-all duration-200 ease-pop motion-safe:hover:-translate-y-0.5 hover:border-brand-line hover:bg-brand-soft hover:text-brand-strong hover:shadow-hover"
          >
            <CompassIcon className="size-4 transition-transform duration-300 ease-pop group-hover/browse:rotate-45 group-hover/browse:scale-110" />
            浏览讨论
          </a>
        </div>
        <p
          className="co-stagger-in mt-6 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12px] text-ink-subtle"
          style={{ "--co-stagger": 4 } as CSSProperties}
        >
          {CAPABILITY_TAGS.map((tag, index) => (
            <span key={tag} className="inline-flex items-center gap-2.5">
              {index > 0 ? (
                <span aria-hidden="true" className="size-1.5 rotate-45 bg-brand/60" />
              ) : null}
              <span className="transition-colors duration-150 hover:text-ink-muted">{tag}</span>
            </span>
          ))}
        </p>
      </div>

      <SpotlightSurface
        as="aside"
        tone="night"
        filigree
        tilt
        aria-label="平台索引"
        className="co-night-surface co-filigree-card co-curved-bevel group relative overflow-hidden rounded-[24px] p-7 text-night-ink"
      >
        <div
          aria-hidden="true"
          className="co-dots-dark pointer-events-none absolute inset-0 opacity-45"
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 opacity-100">
          <WebGLArmillaryCanvas mode="hero" offsetX={0.44} />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-r from-night/85 via-night/45 to-transparent"
        />
        <HeroEditorialArtwork className="absolute -right-6 -top-5 z-0 h-[228px] w-[340px] opacity-35 transition-transform duration-500 ease-pop group-hover:scale-[1.03]" />
        <div className="relative z-[1]">
          <p className="co-ribbon-shine inline-flex items-center gap-2 rounded-full border border-night-line bg-night-soft/85 px-3 py-1 text-[11px] font-medium text-highlight backdrop-blur-xs">
            <span
              aria-hidden="true"
              className="co-pulse-ring inline-block size-2 rounded-full bg-pop-orange text-pop-orange"
            />
            {guestAuthError ? "学术索引" : "实时收录"}
          </p>
          <p className="co-number-rise mt-4 font-editorial text-[48px] font-medium leading-none tracking-[-0.04em] tabular-nums text-night-ink sm:text-[56px]">
            {guestAuthError ? "—" : total}
          </p>
          <p className="mt-2 border-b border-night-line/80 pb-4 text-[13px] text-night-muted">
            道课程讨论
          </p>
          <ol className="mt-5 flex flex-col gap-2">
            {PLATFORM_PRINCIPLES.map((item, idx) => (
              <li
                key={item.index}
                className="co-stagger-in group/principle flex items-center gap-3 rounded-[10px] px-2 py-1.5 text-[13px] text-night-muted transition-all duration-200 ease-pop hover:translate-x-1 hover:bg-night-soft/65 hover:text-night-ink"
                style={{ "--co-stagger": idx + 2 } as CSSProperties}
              >
                <span className="inline-flex h-6 min-w-8 items-center justify-center rounded-full border border-highlight/30 bg-highlight/10 px-2 font-mono text-[11px] tabular-nums text-highlight transition-all duration-200 ease-pop group-hover/principle:scale-105 group-hover/principle:border-pop-orange group-hover/principle:bg-pop-orange/25 group-hover/principle:text-night-ink">
                  {item.index}
                </span>
                <span>{item.label}</span>
              </li>
            ))}
          </ol>
        </div>
      </SpotlightSurface>
    </section>
  );
}

// 问题广场主组件（§2.3）：URL searchParams 为唯一筛选状态源——
// 控件变更只写 URL（router.replace），列表同步统一由 URL 变化驱动（浏览器回退/前进同路径生效）
export function QuestionBoard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionStatus = useSessionStore((state) => state.status);

  // 初始筛选只在首挂载读取一次，作为 usePagedList 的初始查询，避免首帧后二次拉取
  const [initialFilters] = useState<BoardFilters>(() => parseBoardFilters(searchParams));
  const {
    items,
    total,
    page,
    pageSize,
    isLoading,
    error,
    reload,
    setParams,
    setPage,
  } = usePagedList(listQuestions, filtersToQuery(initialFilters), PAGE_SIZE);

  // URL → 列表同步。appliedRef 记录已应用的筛选签名：控件事先 replace 的导航不重复应用，
  // 仅响应外部变化（浏览器回退/前进、代码改 URL）。初始签名视为 page=1（usePagedList 恒从 1 起拉）
  const appliedRef = useRef<string>(filtersSignature({ ...initialFilters, page: 1 }));
  useEffect(() => {
    const next = parseBoardFilters(searchParams);
    const signature = filtersSignature(next);
    if (signature === appliedRef.current) return;
    appliedRef.current = signature;
    if (next.page > 1) {
      // setParams + setPage 同批提交，只触发一次重取（deep link 直达第 N 页）
      setParams(filtersToQuery({ ...next, page: 1 }));
      setPage(next.page);
    } else {
      setParams(filtersToQuery(next)); // setParams 内部会重置回第 1 页
    }
  }, [searchParams, setParams, setPage]);

  // 控件变更 → 写 URL；列表更新由上方 effect 在 searchParams 变化后统一执行
  const updateFilters = useCallback(
    (patch: Partial<QuestionFilters> & { page?: number }) => {
      const current = parseBoardFilters(searchParams);
      // 筛选变更回第 1 页；翻页时显式携带 page
      const next: BoardFilters = { ...current, ...patch, page: patch.page ?? 1 };
      router.replace(filtersToPath(next));
    },
    [router, searchParams],
  );

  // 提问登录态分流：游客先去登录并带回跳（§2.3）
  const handleAsk = useCallback(() => {
    if (sessionStatus === "authed") {
      router.push("/questions/new");
      return;
    }
    router.push(`/auth/login?returnTo=${encodeURIComponent("/questions/new")}`);
  }, [router, sessionStatus]);

  const currentFilters = parseBoardFilters(searchParams);
  // 只看会减少结果集的筛选（排序不算），决定 0 条时用哪种空态文案
  const hasActiveFilter =
    currentFilters.courseId !== undefined ||
    currentFilters.tagId !== undefined ||
    currentFilters.unresolved ||
    currentFilters.within !== "any";
  const guestAuthError = isGuestAuthError(error);

  return (
    <div className="flex flex-col gap-10">
      <BoardHero guestAuthError={guestAuthError} total={total} onAsk={handleAsk} />

      {guestAuthError ? null : (
        <QuestionFilterBar
          filters={currentFilters}
          onChange={updateFilters}
          onAsk={handleAsk}
        />
      )}

      {/* 主区 8 列 + 右栏 4 列；游客态无右栏时主区铺满 12 列 */}
      <div id="board" className="grid scroll-mt-24 grid-cols-1 gap-8 lg:grid-cols-12">
        <div className={guestAuthError ? "min-w-0 lg:col-span-12" : "min-w-0 lg:col-span-8"}>
          {guestAuthError ? (
            <GuestLoginCard />
          ) : (
            <>
              <div className="mb-5 flex flex-col gap-2.5">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="co-kicker inline-flex items-center gap-1.5 text-brand">
                      <span aria-hidden="true" className="size-1.5 rotate-45 bg-pop-orange" />
                      讨论列表
                    </p>
                    <h2 className="co-heading mt-1 text-[26px] text-ink">正在发生</h2>
                  </div>
                  <span className="co-ribbon-shine hidden rounded-full border border-brand-line/70 bg-panel px-3 py-1 text-[12px] font-medium text-ink-muted sm:inline-flex">
                    {currentFilters.sort === "hot" ? "按热度" : "按时间"}
                  </span>
                </div>
                <OrnateRuleDivider />
              </div>
              {/* 列表三态（§2.3）：骨架 / 错误重试 / 空态，就绪后卡片 + 分页。 */}
              {isLoading ? <LoadingSkeleton variant="list" count={5} /> : null}
              {error !== null ? <ErrorState message={error} onRetry={reload} /> : null}
              {!isLoading && error === null && items.length === 0 ? (
                hasActiveFilter ? (
                  <EmptyState
                    title="没有找到符合条件的问题"
                    description="换个关键词，或取消筛选条件再试一次。"
                    actionLabel="清除筛选"
                    onAction={() =>
                      updateFilters({
                        courseId: undefined,
                        tagId: undefined,
                        unresolved: false,
                        sort: "latest",
                        within: "any",
                      })
                    }
                  />
                ) : (
                  <EmptyState
                    title="还没有问题，来提第一个"
                    description="好问题从提问开始，选择课程并添加标签，更容易获得解答。"
                    actionLabel="＋ 提问"
                    onAction={handleAsk}
                  />
                )
              ) : null}
              {!isLoading && error === null && items.length > 0 ? (
                <>
                  <ul className="flex flex-col gap-4">
                    {items.map((question, index) => (
                      <li
                        key={question.id}
                        className="co-stagger-in"
                        style={{ "--co-stagger": Math.min(index, 10) } as CSSProperties}
                      >
                        <QuestionCard question={question} />
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                    <p className="font-mono text-[12px] text-ink-subtle">共 {total} 条</p>
                    <Pagination
                      page={page}
                      pageSize={pageSize}
                      total={total}
                      onChange={(next) => updateFilters({ page: next })}
                    />
                  </div>
                </>
              ) : null}
            </>
          )}
        </div>
        {guestAuthError ? null : (
          <aside className="min-w-0 lg:col-span-4">
            <div className="mb-5 flex flex-col gap-2.5">
              <div>
                <p className="co-kicker inline-flex items-center gap-1.5 text-brand">
                  <span aria-hidden="true" className="size-1.5 rotate-45 bg-pop-orange" />
                  侧栏索引
                </p>
                <h2 className="co-heading mt-1 text-[26px] text-ink">热度侧写</h2>
              </div>
              <OrnateRuleDivider />
            </div>
            <RightRail />
          </aside>
        )}
      </div>
    </div>
  );
}
