"use client";

import { CourseSelect } from "@/features/courses/CourseSelect";
import { TagSelect } from "@/features/tags/TagSelect";
import { Button, Select, TabNav } from "@/shared/components";
import { RefreshIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import type { QuestionSort } from "@/shared/types/question";

// 筛选状态（与 URL 参数一一对应：course_id/tag_id/sort/unresolved/within）
export interface QuestionFilters {
  courseId?: number;
  tagId?: number;
  sort: QuestionSort;
  unresolved: boolean;
  within: QuestionTimeRange;
}

export type QuestionTimeRange = "any" | "day" | "week" | "month";

export interface QuestionFilterBarProps {
  filters: QuestionFilters;
  // 变更回调：父级统一写入 URL（URL 为唯一筛选状态源）
  onChange: (patch: Partial<QuestionFilters>) => void;
  // ＋提问：登录 → /questions/new；游客 → /auth/login?returnTo=/questions/new（由父级分流）
  onAsk: () => void;
}

const SORT_TABS = [
  { key: "latest", label: "最新" },
  { key: "hot", label: "热门" },
];

const STATUS_TABS = [
  { key: "all", label: "全部" },
  { key: "unresolved", label: "未解决" },
];

const TIME_RANGE_OPTIONS = [
  { value: "any", label: "全部时间" },
  { value: "day", label: "24 小时内" },
  { value: "week", label: "7 天内" },
  { value: "month", label: "30 天内" },
];

/** 时间范围转为后端 created_from；只设起点，保持“至今”的语义。 */
export function createdFromForRange(within: QuestionTimeRange): string | undefined {
  const days = within === "day" ? 1 : within === "week" ? 7 : within === "month" ? 30 : 0;
  if (days === 0) return undefined;
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

// 问题广场筛选条（§2.3）：左侧课程/标签，右侧排序、状态、时间与提问；控件一律 h-10
export function QuestionFilterBar({
  filters,
  onChange,
  onAsk,
}: QuestionFilterBarProps) {
  const hasActiveFilters =
    filters.courseId !== undefined ||
    filters.tagId !== undefined ||
    filters.unresolved ||
    filters.within !== "any" ||
    filters.sort !== "latest";

  return (
    <SpotlightSurface
      as="div"
      ornateCorners
      className="co-surface group relative bg-panel/75 px-5 py-3.5 backdrop-blur-sm"
    >
      <div className="relative z-[1] flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="w-full min-w-[180px] sm:w-[200px]">
            <CourseSelect
              compact
              label="按课程筛选"
              value={filters.courseId}
              onChange={(courseId) => onChange({ courseId })}
              placeholder="全部课程"
            />
          </div>
          <div className="w-full min-w-[280px] sm:w-auto">
            <TagSelect
              inline
              label="按标签筛选"
              value={filters.tagId}
              onChange={(tagId) => onChange({ tagId })}
              placeholder="全部标签"
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 lg:justify-end">
          <TabNav
            tabs={SORT_TABS}
            active={filters.sort}
            onChange={(key) => onChange({ sort: key as QuestionSort })}
            className="h-10"
          />
          <TabNav
            tabs={STATUS_TABS}
            active={filters.unresolved ? "unresolved" : "all"}
            onChange={(key) => onChange({ unresolved: key === "unresolved" })}
            className="h-10"
          />
          <div className="w-[130px]">
            <Select
              aria-label="发布时间"
              value={filters.within}
              options={TIME_RANGE_OPTIONS}
              onChange={(event) => onChange({ within: event.target.value as QuestionTimeRange })}
              className="h-10"
            />
          </div>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={() =>
                onChange({
                  courseId: undefined,
                  tagId: undefined,
                  unresolved: false,
                  sort: "latest",
                  within: "any",
                })
              }
              title="重置全部筛选条件"
              className="co-focusable group/reset inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-[8px] border border-brand-line/80 bg-canvas px-3 text-[13px] font-medium text-ink-muted shadow-card transition-all duration-200 ease-pop motion-safe:hover:-translate-y-0.5 hover:border-brand hover:bg-brand-soft hover:text-brand-strong hover:shadow-hover active:scale-[0.97]"
            >
              <RefreshIcon className="size-3.5 text-brand transition-transform duration-300 ease-pop group-hover/reset:-rotate-180" />
              重置
            </button>
          ) : null}
          <Button onClick={onAsk} className="h-10 shrink-0">
            <span aria-hidden="true">＋</span> 提问
          </Button>
        </div>
      </div>
    </SpotlightSurface>
  );
}
