"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { listQuestions } from "@/api/questions";
import { usePagedList } from "@/shared/hooks/usePagedList";
import { useSessionStore } from "@/shared/stores/session-store";
import { EmptyState, ErrorState, LoadingSkeleton, Pagination } from "@/shared/components";
import type { QuestionListParams, QuestionSort } from "@/shared/types/question";

import { QuestionCard } from "@/features/questions/QuestionCard";

import {
  createdFromForRange,
  QuestionFilterBar,
  type QuestionFilters,
  type QuestionTimeRange,
} from "./QuestionFilterBar";
import { KineticTitle } from "./KineticTitle";
import { RightRail } from "./RightRail";
import { SignalStrings } from "./SignalStrings";

const PAGE_SIZE = 10;
const MARQUEE_ITEMS = ["ASK", "ANSWER", "VERIFY", "CITE", "GOVERN", "LEARN", "REPEAT"];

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

  // 长按蓄力（Hold to Blast）：按住主按钮 560ms 触发标题炸裂与转场；普通点击仍立即进入提问。
  const [blasting, setBlasting] = useState(false);
  const chargeBarRef = useRef<HTMLSpanElement | null>(null);
  const chargeRafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const blastTriggeredRef = useRef(false);
  const suppressClickRef = useRef(false);
  const blastTimerRef = useRef<number | null>(null);

  const clearCharge = useCallback(() => {
    if (chargeRafRef.current !== null) {
      cancelAnimationFrame(chargeRafRef.current);
      chargeRafRef.current = null;
    }
    holdStartRef.current = null;
    if (chargeBarRef.current) chargeBarRef.current.style.transform = "scaleX(0)";
  }, []);

  useEffect(
    () => () => {
      if (chargeRafRef.current !== null) cancelAnimationFrame(chargeRafRef.current);
      if (blastTimerRef.current !== null) window.clearTimeout(blastTimerRef.current);
    },
    [],
  );

  const triggerBlast = useCallback(() => {
    if (blastTriggeredRef.current) return;
    blastTriggeredRef.current = true;
    suppressClickRef.current = true;
    setBlasting(true);
    if (chargeBarRef.current) chargeBarRef.current.style.transform = "scaleX(1)";
    blastTimerRef.current = window.setTimeout(() => {
      setBlasting(false);
      blastTriggeredRef.current = false;
      handleAsk();
    }, 320);
  }, [handleAsk]);

  const handleHoldStart = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    blastTriggeredRef.current = false;
    clearCharge();
    holdStartRef.current = performance.now();
    const startedAt = holdStartRef.current;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / 560);
      if (chargeBarRef.current) chargeBarRef.current.style.transform = `scaleX(${progress})`;
      if (progress >= 1) {
        chargeRafRef.current = null;
        triggerBlast();
        return;
      }
      chargeRafRef.current = requestAnimationFrame(tick);
    };
    chargeRafRef.current = requestAnimationFrame(tick);
  };

  const handleHoldEnd = () => {
    if (blastTriggeredRef.current) return;
    clearCharge();
  };

  const currentFilters = parseBoardFilters(searchParams);
  // 只看会减少结果集的筛选（排序不算），决定 0 条时用哪种空态文案
  const hasActiveFilter =
    currentFilters.courseId !== undefined ||
    currentFilters.tagId !== undefined ||
    currentFilters.unresolved ||
    currentFilters.within !== "any";

  return (
    <div className="flex flex-col gap-8">
      {/* 首页主视觉：新粗野主义海报 + 动态字体舞台 + 滚动收缩 */}
      <section
        className={`co-hero-stage relative overflow-hidden rounded-[12px] border-[3px] border-ink bg-canvas text-ink shadow-[10px_10px_0_var(--color-ink)] ${
          blasting ? "co-blast" : ""
        }`}
      >
        <div aria-hidden="true" className="co-grid-bg absolute inset-0 opacity-80" />
        <span
          aria-hidden="true"
          className="co-blast-flash pointer-events-none absolute inset-0 z-30 bg-highlight opacity-0"
        />
        <div
          aria-hidden="true"
          className="absolute -right-10 top-16 h-48 w-48 rotate-12 border-[3px] border-ink bg-brand sm:h-64 sm:w-64"
        />
        <div
          aria-hidden="true"
          className="absolute right-44 top-6 hidden h-20 w-20 rounded-full border-[3px] border-ink bg-pop-orange lg:block"
        />

        <div className="relative grid gap-9 p-5 pb-8 sm:p-9 sm:pb-10 lg:grid-cols-[1.25fr_0.75fr] lg:items-center lg:p-10 lg:pb-12">
          <div className="min-w-0">
            <span className="co-sticker">
              <span className="co-pulse-dot inline-block h-1.5 w-1.5 rounded-full bg-ink" />
              Campus Overflow / AI 学习场
            </span>

            <KineticTitle />

            <p className="co-kinetic-side co-delay-2 mt-6 max-w-[34ch] text-[17px] font-bold leading-relaxed text-ink sm:text-[19px]">
              把模糊的困惑，变成可讨论、可验证、可沉淀的答案。
            </p>

            <div className="co-kinetic-side co-delay-3 mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onPointerDown={handleHoldStart}
                onPointerUp={handleHoldEnd}
                onPointerLeave={handleHoldEnd}
                onPointerCancel={handleHoldEnd}
                onClick={() => {
                  if (suppressClickRef.current) {
                    suppressClickRef.current = false;
                    return;
                  }
                  if (!blasting) handleAsk();
                }}
                className="co-focusable relative inline-flex h-12 cursor-pointer items-center gap-2 overflow-hidden rounded-[8px] border-2 border-ink bg-highlight px-6 text-[15px] font-black text-ink shadow-[5px_5px_0_var(--color-ink)] transition-[transform,box-shadow,background-color] duration-150 ease-standard hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-highlight-soft hover:shadow-[7px_7px_0_var(--color-ink)] active:translate-x-0 active:translate-y-0 active:shadow-none"
              >
                <span
                  aria-hidden="true"
                  ref={chargeBarRef}
                  className="co-charge-bar absolute inset-x-0 bottom-0 z-0 h-1.5 bg-ink"
                />
                <span className="relative z-10">写下问题</span>
                <span aria-hidden="true" className="relative z-10 font-mono text-[9px] font-black tracking-[0.12em] opacity-60">
                  HOLD
                </span>
                <span aria-hidden="true" className="relative z-10 font-mono text-[14px]">↗</span>
              </button>
              <a
                href="#board"
                className="co-focusable inline-flex h-12 items-center rounded-[8px] border-2 border-ink bg-canvas px-5 text-[14px] font-bold text-ink shadow-[4px_4px_0_var(--color-ink)] transition-[transform,box-shadow,background-color] duration-150 ease-standard hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-highlight hover:shadow-[6px_6px_0_var(--color-ink)] active:translate-x-0 active:translate-y-0 active:shadow-none"
              >
                查看当前问题
              </a>
            </div>

            <div className="co-kinetic-side co-delay-4 mt-9 flex flex-wrap gap-2.5">
              {["AI 辅助回答", "课程教材混合检索", "教师与助教人工认证"].map((label, index) => (
                <span
                  key={label}
                  className={`inline-flex rotate-[-1deg] items-center gap-2 rounded-[4px] border-2 border-ink bg-canvas px-3 py-1.5 text-[12px] font-bold shadow-[2px_2px_0_var(--color-ink)] ${
                    index === 1 ? "rotate-[1deg] bg-brand-soft" : index === 2 ? "rotate-[-1deg] bg-highlight-soft" : ""
                  }`}
                >
                  <span aria-hidden="true" className="font-mono text-[10px] text-brand">0{index + 1}</span>
                  {label}
                </span>
              ))}
            </div>
          </div>

          <div className="co-kinetic-side co-delay-2 relative min-w-0">
            <span className="co-sticker absolute -top-4 right-3 z-10 rotate-[3deg] bg-pop-orange text-white">
              Live / 今日看板
            </span>
            <div className="rotate-[-1.5deg] rounded-[10px] border-[3px] border-ink bg-highlight p-5 text-ink shadow-[8px_8px_0_var(--color-ink)] sm:p-6">
              <div className="flex items-center justify-between gap-3 border-b-2 border-ink pb-3">
                <span className="co-kicker">Questions in flow</span>
                <span className="flex items-center gap-2 border-2 border-ink bg-canvas px-2 py-0.5 font-mono text-[10px] font-black">
                  <span className="co-pulse-dot inline-block h-1.5 w-1.5 rounded-full bg-brand" />
                  ACTIVE
                </span>
              </div>
              <div className="mt-4 flex items-end justify-between gap-3">
                <p className="font-display text-[96px] font-black leading-[0.78] tracking-[-0.08em] tabular-nums sm:text-[112px]">
                  {total}
                </p>
                <p className="pb-2 text-right text-[13px] font-black leading-snug">
                  道问题
                  <br />
                  正在流动
                </p>
              </div>
              <div aria-hidden="true" className="co-stripe mt-5 h-3 rounded-[2px] border-2 border-ink" />
            </div>

            <div className="ml-auto mt-5 w-[88%] rotate-[1.5deg] rounded-[10px] border-[3px] border-ink bg-brand p-4 text-white shadow-[6px_6px_0_var(--color-ink)]">
              <p className="co-kicker text-highlight">Signal Stack</p>
              <div className="mt-3 flex flex-col gap-2.5">
                {[
                  ["智能检索", "站内问题 + 教材", "w-[88%]"],
                  ["引用核对", "真实来源才保留", "w-[70%]"],
                  ["人工确认", "高风险逐次审批", "w-[52%]"],
                ].map(([label, detail, width]) => (
                  <div key={label}>
                    <div className="flex items-baseline justify-between gap-2 text-[12px] font-bold">
                      <span>{label}</span>
                      <span className="truncate font-mono text-[10px] font-medium text-brand-soft">{detail}</span>
                    </div>
                    <div className="mt-1 h-2 border-2 border-ink bg-night">
                      <div className={`h-full bg-highlight ${width}`} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 单条滚动字带：E 风格 kinetic marquee */}
        <div className="co-marquee relative flex select-none py-2.5" aria-hidden="true">
          <div className="co-marquee-track">
            {[0, 1].map((copy) => (
              <div key={copy} className="flex shrink-0 items-center">
                {MARQUEE_ITEMS.map((item) => (
                  <span key={`${copy}-${item}`} className="flex items-center whitespace-nowrap px-3 font-mono text-[12px] font-black tracking-[0.14em]">
                    {item}
                    <span className="ml-6 text-pop-orange">/</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      <QuestionFilterBar
        filters={currentFilters}
        onChange={updateFilters}
        onAsk={handleAsk}
      />

      {/* 主区 8 列 + 右栏 4 列；窄屏右栏下沉（§0.1） */}
      <div id="board" className="grid scroll-mt-24 grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <div className="mb-4 flex items-end justify-between gap-3 border-b-[3px] border-ink pb-3">
            <div>
              <p className="co-kicker text-brand">Discussion Stream</p>
              <h2 className="co-display mt-1 text-[30px] text-ink">正在发生</h2>
            </div>
            <span className="hidden -rotate-1 rounded-[4px] border-2 border-ink bg-highlight px-3 py-1 font-mono text-[11px] font-bold shadow-[2px_2px_0_var(--color-ink)] sm:inline-flex">
              {currentFilters.sort === "hot" ? "按热度" : "按时间"}
            </span>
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
                {items.map((question) => (
                  <li key={question.id} className="co-scroll-reveal">
                    <QuestionCard question={question} />
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t-2 border-ink pt-4">
                <p className="font-mono text-[12px] font-bold text-ink-subtle">共 {total} 条</p>
                <Pagination
                  page={page}
                  pageSize={pageSize}
                  total={total}
                  onChange={(next) => updateFilters({ page: next })}
                />
              </div>
            </>
          ) : null}
        </div>
        <aside className="min-w-0 lg:col-span-4">
          <div className="mb-4 border-b-[3px] border-ink pb-3">
            <p className="co-kicker text-brand">Campus Signals</p>
            <h2 className="co-display mt-1 text-[30px] text-ink">热度侧写</h2>
          </div>
          <RightRail />
        </aside>
      </div>

      <SignalStrings />
    </div>
  );
}
