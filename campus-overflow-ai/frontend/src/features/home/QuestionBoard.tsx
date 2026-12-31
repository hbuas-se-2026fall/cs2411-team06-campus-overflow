"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { listQuestions } from "@/api/questions";
import { usePagedList } from "@/shared/hooks/usePagedList";
import { useSessionStore } from "@/shared/stores/session-store";
import { Button, EmptyState, ErrorState, LoadingSkeleton, Pagination } from "@/shared/components";
import type { QuestionListParams } from "@/shared/types/question";

import { QuestionCard } from "@/features/questions/QuestionCard";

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

  const currentFilters = parseBoardFilters(searchParams);
  // 只看会减少结果集的筛选（排序不算），决定 0 条时用哪种空态文案
  const hasActiveFilter =
    currentFilters.courseId !== undefined ||
    currentFilters.tagId !== undefined ||
    currentFilters.unresolved ||
    currentFilters.within !== "any";

  return (
    <div className="flex flex-col gap-10">
      <section className="grid gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(260px,0.8fr)] lg:items-end lg:gap-16">
        <div className="min-w-0">
          <p className="co-kicker text-brand">高校课程问答与知识沉淀</p>
          <h1 className="co-display mt-3 text-[clamp(36px,5vw,56px)] text-ink">问题广场</h1>
          <p className="mt-5 max-w-[36ch] text-[17px] leading-relaxed text-ink-muted">
            把模糊的困惑，变成可讨论、可验证、可沉淀的答案。
          </p>
          <div className="mt-8 flex flex-nowrap items-center gap-3">
            <Button onClick={handleAsk} className="h-11 shrink-0 px-6">
              写下问题
            </Button>
            <a
              href="#board"
              className="co-focusable inline-flex h-11 shrink-0 items-center rounded-md border border-line bg-white px-5 text-[14px] font-semibold text-ink-muted transition-colors duration-150 ease-standard hover:border-brand-line hover:bg-brand-soft hover:text-brand-strong"
            >
              浏览讨论
            </a>
          </div>
        </div>

        <aside
          aria-label="平台索引"
          className="rounded-[14px] border border-line bg-white p-6 shadow-card"
        >
          <p className="font-mono text-[48px] font-semibold leading-none tracking-[-0.04em] tabular-nums text-ink sm:text-[56px]">
            {total}
          </p>
          <p className="mt-2 text-[13px] text-ink-muted">道课程讨论</p>
          <ol className="mt-6 flex flex-col">
            {PLATFORM_PRINCIPLES.map((item) => (
              <li
                key={item.index}
                className="flex items-baseline gap-3 border-t border-line py-3 text-[13px] text-ink-muted"
              >
                <span className="font-mono text-[12px] tabular-nums text-brand">{item.index}</span>
                <span>{item.label}</span>
              </li>
            ))}
          </ol>
        </aside>
      </section>

      <QuestionFilterBar
        filters={currentFilters}
        onChange={updateFilters}
        onAsk={handleAsk}
      />

      {/* 主区 8 列 + 右栏 4 列；窄屏右栏下沉（§0.1） */}
      <div id="board" className="grid scroll-mt-24 grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <div className="mb-5 flex items-end justify-between gap-3 border-b border-line pb-3">
            <div>
              <p className="co-kicker text-brand">讨论列表</p>
              <h2 className="co-heading mt-1 text-[26px] text-ink">正在发生</h2>
            </div>
            <span className="hidden rounded-full border border-line bg-panel px-3 py-1 text-[12px] text-ink-muted sm:inline-flex">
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
                  <li key={question.id}>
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
        </div>
        <aside className="min-w-0 lg:col-span-4">
          <div className="mb-5 border-b border-line pb-3">
            <p className="co-kicker text-brand">侧栏索引</p>
            <h2 className="co-heading mt-1 text-[26px] text-ink">热度侧写</h2>
          </div>
          <RightRail />
        </aside>
      </div>
    </div>
  );
}
