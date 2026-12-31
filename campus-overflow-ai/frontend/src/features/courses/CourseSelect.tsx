"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { ApiError } from "@/api/client";
import { fetchCourseDetail, fetchCourses } from "@/api/courses";
import { ErrorState, LoadingSkeleton } from "@/shared/components";
import type { CourseListItem } from "@/shared/types/course";

type LoadStatus = "loading" | "ready" | "error";

// 每页 50 门
const PAGE_SIZE = 50;

const FIELD_CLASS =
  "co-focusable h-10 w-full cursor-pointer rounded-[8px] border border-line bg-canvas px-3 text-[14px] font-medium text-ink transition-[border-color] duration-150 ease-standard placeholder:text-ink-subtle hover:border-brand-line focus:border-brand focus:outline-none disabled:cursor-not-allowed disabled:bg-panel disabled:text-ink-subtle";

/**
 * 课程选择器：课程列表是分页接口（没有"全量"接口），所以
 * 课程数超过一页时提供关键词搜索 + 逐页「加载更多」，避免把第一页当成全部课程。
 */
export function CourseSelect({
  label,
  value,
  onChange,
  placeholder = "请选择课程",
  disabled = false,
  autoSelectFirst = false,
  compact = false,
}: {
  label: string;
  value?: number;
  onChange: (id: number | undefined) => void;
  placeholder?: string;
  disabled?: boolean;
  /** 无初始选择时，首次加载完成后自动选中第一门课程（排行榜等连续查询场景）。 */
  autoSelectFirst?: boolean;
  /** 筛选栏紧凑高度：搜索框与下拉同为 h-10，可并排。 */
  compact?: boolean;
}) {
  const [keyword, setKeyword] = useState("");
  const [items, setItems] = useState<CourseListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [unauthorized, setUnauthorized] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const hasAutoSelected = useRef(value !== undefined);
  const onChangeRef = useRef(onChange);
  // 深链接带入的课程可能不在当前页，单独取一次详情补进选项
  const [pinned, setPinned] = useState<{ id: number; name: string; code: string } | null>(null);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      // 先让出一次微任务：避免在 effect 中同步 setState（react-hooks/set-state-in-effect）
      await Promise.resolve();
      if (cancelled) return;
      setStatus("loading");
      try {
        const result = await fetchCourses({
          page,
          page_size: PAGE_SIZE,
          keyword: keyword.trim() || undefined,
        });
        if (cancelled) return;
        setItems((prev) => (page === 1 ? result.items : [...prev, ...result.items]));
        setTotal(result.total);
        setUnauthorized(false);
        setStatus("ready");
        if (
          autoSelectFirst &&
          page === 1 &&
          keyword.trim() === "" &&
          !hasAutoSelected.current &&
          result.items[0]
        ) {
          hasAutoSelected.current = true;
          onChangeRef.current(result.items[0].id);
        }
      } catch (caught) {
        if (!cancelled) {
          setUnauthorized(caught instanceof ApiError && caught.isUnauthorized);
          setStatus("error");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [autoSelectFirst, keyword, page, reloadToken]);

  /**
   * /questions/new?course_id=75、/rankings?course_id=75 这类深链接：初始课程可能不在第一页。
   * 补取一次课程详情并放进选项，避免"下拉显示为空、状态里却还留着 id"的展示与状态不一致。
   */
  useEffect(() => {
    if (!value) return;
    if (items.some((course) => course.id === value)) return;
    let cancelled = false;
    void fetchCourseDetail(value)
      .then((detail) => {
        if (!cancelled) setPinned({ id: detail.id, name: detail.name, code: detail.code });
      })
      .catch(() => {
        // 取不到详情就不补选项：值仍保留，提交/查询以后端校验为准
      });
    return () => {
      cancelled = true;
    };
  }, [value, items]);

  if (status === "error" && !keyword.trim()) {
    if (unauthorized) {
      return (
        <p className="flex h-10 items-center gap-2 text-[12px] text-ink-muted">
          登录后可选择课程
          <Link href="/auth/login" className="co-focusable font-medium text-brand hover:text-brand-strong">
            去登录
          </Link>
        </p>
      );
    }
    return (
      <ErrorState
        message="课程列表加载失败，请检查网络后重试。"
        onRetry={() => setReloadToken((token) => token + 1)}
      />
    );
  }

  if (status === "loading" && items.length === 0 && !keyword.trim()) {
    return <LoadingSkeleton variant="list" count={1} />;
  }

  // 课程超过一页时才需要搜索（课程不多时保持原来的下拉体验）；
  // 关键词非空时必须保留搜索框，否则搜到 0 条后用户无法修改或清除关键词。
  const searchable = total > PAGE_SIZE || keyword.trim() !== "";
  const pinnedOption =
    value && !items.some((course) => course.id === value) && pinned?.id === value ? pinned : null;
  const hint =
    status === "ready" && items.length === 0
      ? "没有匹配的课程，换个关键词试试。"
      : status === "loading" && keyword.trim()
        ? "正在加载课程…"
        : status === "error" && keyword.trim()
          ? "课程加载失败，请重试"
          : null;

  return (
    <div className={compact ? "relative flex min-w-0 flex-col gap-2" : "flex flex-col gap-2"}>
      <div className={compact && searchable ? "flex items-center gap-2" : "flex flex-col gap-2"}>
        {searchable ? (
          <input
            value={keyword}
            disabled={disabled}
            onChange={(event) => {
              const next = event.target.value;
              setKeyword(next);
              setPage(1);
              setItems([]);
              setTotal(0);
              setStatus(next.trim() ? "loading" : "ready");
            }}
            placeholder="搜索课程名或编码"
            aria-label="搜索课程名或编码"
            className={`${FIELD_CLASS} ${compact ? "min-w-0 flex-1" : ""}`}
          />
        ) : null}

        <select
          disabled={disabled}
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value ? Number(event.target.value) : undefined)}
          aria-label={label}
          className={`${FIELD_CLASS} ${compact && searchable ? "min-w-0 flex-1" : ""}`}
        >
          <option value="">{placeholder}</option>
          {pinnedOption ? (
            <option value={pinnedOption.id}>
              {pinnedOption.name}（{pinnedOption.code}）
            </option>
          ) : null}
          {items.map((course) => (
            <option key={course.id} value={course.id}>
              {course.name}（{course.code}）
            </option>
          ))}
        </select>
      </div>

      {hint ? (
        <p
          className={
            compact
              ? `absolute left-0 top-full z-10 mt-1 text-[12px] ${status === "error" ? "text-danger-ink" : "text-ink-subtle"}`
              : `text-[12px] ${status === "error" ? "text-danger-ink" : "text-ink-subtle"}`
          }
        >
          {hint}
        </p>
      ) : null}

      {items.length < total ? (
        <button
          type="button"
          disabled={disabled || status === "loading"}
          onClick={() => setPage((current) => current + 1)}
          className="co-focusable cursor-pointer self-start rounded-[6px] border border-line bg-canvas px-3 py-1.5 text-[13px] font-medium text-ink transition-colors duration-150 ease-standard hover:bg-panel disabled:cursor-not-allowed disabled:text-ink-subtle"
        >
          加载更多课程（已显示 {items.length} / {total}）
        </button>
      ) : null}
    </div>
  );
}
