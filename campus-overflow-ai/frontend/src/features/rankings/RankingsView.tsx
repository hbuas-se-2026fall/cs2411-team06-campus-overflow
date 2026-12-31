"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useRouter } from "next/navigation";

import { getRank } from "@/api/reputation";
import { CourseSelect } from "@/features/courses/CourseSelect";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  TabNav,
  UserLine,
} from "@/shared/components";
import {
  ArchivalFiligreeCorners,
  OrnateRuleDivider,
  ScholarSealMark,
} from "@/shared/components/EditorialArt";
import { TrophyIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { WebGLGildedBackdrop } from "@/shared/components/WebGLScenes";
import { useAsyncData } from "@/shared/hooks/useAsyncData";
import type { RankingEntry, RankPeriod } from "@/shared/types/reputation";

export type RankingTab = "week" | "month" | "course";

const RANK_TABS = [
  { key: "week", label: "周榜" },
  { key: "month", label: "月榜" },
  { key: "course", label: "课程榜" },
];

// 课程榜维度 = period=all + course_id（后端 period 仅接受 week|month|all，无 course 枚举）
const TAB_PERIOD: Record<RankingTab, RankPeriod> = {
  week: "week",
  month: "month",
  course: "all",
};

const TAB_SUMMARY: Record<RankingTab, string> = {
  week: "近七日活跃答疑声望排行",
  month: "近三十日持续贡献荣誉排行",
  course: "单门课程累计学术贡献排行",
};

const PODIUM_META = [
  {
    sealTone: "warning" as const,
    sealLabel: "壹",
    ribbon: "殿魁 · 榜首",
    ribbonClass: "border-warning/40 bg-warning-soft text-warning-ink",
    badgeClass: "border-warning/45 bg-warning-soft text-warning-ink",
    cardClass: "co-ai-surface co-filigree-card co-spotlight co-spotlight-gilded co-tilt-3d",
    scoreClass: "text-brand-strong",
  },
  {
    sealTone: "slate" as const,
    sealLabel: "贰",
    ribbon: "亚军 · 榜眼",
    ribbonClass: "border-slate-accent/35 bg-slate-soft text-slate-ink",
    badgeClass: "border-slate-accent/35 bg-slate-soft text-slate-ink",
    cardClass: "co-surface co-ornate-frame co-spotlight co-spotlight-paper co-tilt-3d",
    scoreClass: "text-slate-ink",
  },
  {
    sealTone: "brand" as const,
    sealLabel: "叁",
    ribbon: "季军 · 探花",
    ribbonClass: "border-brand-line bg-brand-soft text-brand-strong",
    badgeClass: "border-brand-line bg-brand-soft text-brand-strong",
    cardClass: "co-surface co-ornate-frame co-spotlight co-spotlight-paper co-tilt-3d",
    scoreClass: "text-brand",
  },
] as const;

const PLAIN_BADGE =
  "inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-line/70 bg-panel/70 font-mono text-[13px] font-bold text-ink-muted transition-colors duration-200 group-hover/row:border-brand-line group-hover/row:bg-brand-soft group-hover/row:text-brand-strong";

const TABLE_GRID =
  "grid min-w-[600px] grid-cols-[72px_minmax(180px,1.8fr)_110px_84px_84px_92px] items-center";

function isRankingTab(key: string): key is RankingTab {
  return RANK_TABS.some((tab) => tab.key === key);
}

/** 领奖台前三甲卡片行：保留 tr/td 表格结构与单份 DOM，同时呈现 3D 追光雕花领奖台 */
function PodiumRow({
  entry,
  rank,
  hasFullPodium,
  onOpen,
}: {
  entry: RankingEntry;
  rank: 1 | 2 | 3;
  hasFullPodium: boolean;
  onOpen: () => void;
}) {
  const rowRef = useRef<HTMLTableRowElement | null>(null);
  const meta = PODIUM_META[rank - 1];
  const isChampion = rank === 1;
  const orderClass = !hasFullPodium
    ? ""
    : rank === 1
      ? "md:order-2 md:pb-6 md:pt-7"
      : rank === 2
        ? "md:order-1"
        : "md:order-3";

  function handlePointerMove(event: PointerEvent<HTMLTableRowElement>) {
    const node = rowRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    node.style.setProperty("--co-mx", `${x}px`);
    node.style.setProperty("--co-my", `${y}px`);
    if (rect.width > 0 && rect.height > 0) {
      const nx = (x / rect.width - 0.5) * 2;
      const ny = (y / rect.height - 0.5) * 2;
      node.style.setProperty("--co-rx", `${(-ny * 2.4).toFixed(2)}deg`);
      node.style.setProperty("--co-ry", `${(nx * 2.4).toFixed(2)}deg`);
    }
  }

  function handlePointerLeave() {
    const node = rowRef.current;
    if (!node) return;
    node.style.setProperty("--co-rx", "0deg");
    node.style.setProperty("--co-ry", "0deg");
  }

  return (
    <tr
      ref={rowRef}
      onClick={onOpen}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ "--co-stagger": rank - 1 } as CSSProperties}
      className={`group co-stagger-in co-curved-bevel relative grid cursor-pointer grid-cols-3 gap-x-2 gap-y-3 overflow-hidden rounded-[20px] p-5 hover:shadow-hover ${meta.cardClass} ${orderClass}`}
    >
      {/* 第 0 格严格仅输出数字名次，保证榜单单元格语义纯粹 */}
      <td className="relative z-10 col-span-1 flex items-center">
        <span
          className={`inline-flex h-7 w-7 items-center justify-center rounded-[7px] border font-mono text-[13px] font-black shadow-card ${meta.badgeClass}`}
        >
          {rank}
        </span>
      </td>

      {/* 第 1 格承载印章、鎏金饰带、四角雕花、冠军 3D 曲面流光与学者署名 */}
      <td className="static col-span-2 flex flex-col items-end gap-2">
        {isChampion ? (
          <>
            <WebGLGildedBackdrop tone="gilded" />
            <ArchivalFiligreeCorners tone="gilded" />
          </>
        ) : (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-2 top-2 z-10 h-3.5 w-3.5 border-l-[1.5px] border-t-[1.5px] border-brand-line transition-all duration-300 ease-pop group-hover:left-1.5 group-hover:top-1.5 group-hover:h-4 group-hover:w-4"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-2 top-2 z-10 h-3.5 w-3.5 border-r-[1.5px] border-t-[1.5px] border-brand-line transition-all duration-300 ease-pop group-hover:right-1.5 group-hover:top-1.5 group-hover:h-4 group-hover:w-4"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 left-2 z-10 h-3.5 w-3.5 border-b-[1.5px] border-l-[1.5px] border-brand-line transition-all duration-300 ease-pop group-hover:bottom-1.5 group-hover:left-1.5 group-hover:h-4 group-hover:w-4"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-2 right-2 z-10 h-3.5 w-3.5 border-b-[1.5px] border-r-[1.5px] border-brand-line transition-all duration-300 ease-pop group-hover:bottom-1.5 group-hover:right-1.5 group-hover:h-4 group-hover:w-4"
            />
          </>
        )}
        <div className="relative z-10 flex items-center gap-2">
          <span
            className={`co-ribbon-shine inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wide ${meta.ribbonClass}`}
          >
            {meta.ribbon}
          </span>
          <ScholarSealMark
            tone={meta.sealTone}
            label={meta.sealLabel}
            className={isChampion ? "size-12" : "size-10"}
          />
        </div>
        <div className="relative z-10 w-full pt-1 text-left">
          {/* 榜单条目无角色字段，暂按学生徽标展示（同课程活跃用户做法） */}
          <UserLine
            userId={entry.user_id}
            nickname={entry.username}
            role="student"
            size="sm"
          />
        </div>
      </td>

      {/* 第 2 格：大号声望积分（点击气泡可跳转用户主页） */}
      <td className="relative z-10 col-span-3 flex items-baseline justify-between border-y border-line/70 py-2.5">
        <span className="text-[11px] font-semibold tracking-wider text-ink-subtle">荣誉声望</span>
        <span
          className={`co-number-rise font-display font-black tabular-nums leading-none ${isChampion ? "text-[34px]" : "text-[28px]"} ${meta.scoreClass}`}
        >
          {entry.score}
        </span>
      </td>

      {/* 第 3~5 格用伪元素标注指标名，保持单元格 DOM textContent 纯净 */}
      <td className="relative z-10 col-span-1 flex flex-col items-center rounded-[8px] border border-line/70 bg-canvas/75 px-1.5 py-2 font-mono text-[13px] font-bold tabular-nums text-ink before:mb-0.5 before:font-sans before:text-[10px] before:font-medium before:text-ink-subtle before:content-['提问']">
        {entry.question_count}
      </td>
      <td className="relative z-10 col-span-1 flex flex-col items-center rounded-[8px] border border-line/70 bg-canvas/75 px-1.5 py-2 font-mono text-[13px] font-bold tabular-nums text-ink before:mb-0.5 before:font-sans before:text-[10px] before:font-medium before:text-ink-subtle before:content-['回答']">
        {entry.answer_count}
      </td>
      <td className="relative z-10 col-span-1 flex flex-col items-center rounded-[8px] border border-line/70 bg-canvas/75 px-1.5 py-2 font-mono text-[13px] font-bold tabular-nums text-ink before:mb-0.5 before:font-sans before:text-[10px] before:font-medium before:text-ink-subtle before:content-['采纳率']">
        {entry.acceptance_rate.toFixed(1)}%
      </td>
    </tr>
  );
}

// 排行榜（页面控件级设计说明 §2.10）：周榜/月榜/课程榜 Tab + 课程 Select + 荣誉领奖台与榜单表
// Tab/课程切换写 URL（默认周榜不写参数），刷新后由服务端解析回填 initialTab
export function RankingsView({
  initialTab,
  initialCourseId,
}: {
  initialTab: RankingTab;
  initialCourseId: number | null;
}) {
  const router = useRouter();

  const [tab, setTab] = useState<RankingTab>(initialTab);
  const [courseId, setCourseId] = useState<number | null>(initialCourseId);

  // 课程榜单首次进入自动选中第一门已加载课程；之后可按关键词搜索或继续加载。
  const effectiveCourseId = tab === "course" ? courseId : null;

  // Tab/课程切换写 URL：period/course_id 直接映射后端查询参数
  useEffect(() => {
    const params = new URLSearchParams();
    if (tab === "month") params.set("period", "month");
    if (tab === "course" && effectiveCourseId !== null) {
      params.set("period", "all");
      params.set("course_id", String(effectiveCourseId));
    }
    const query = params.toString();
    window.history.replaceState(null, "", query ? `/rankings?${query}` : "/rankings");
  }, [tab, effectiveCourseId]);

  const rankState = useAsyncData(
    async () => {
      if (tab === "course" && effectiveCourseId === null) return { items: [] };
      return getRank({
        period: TAB_PERIOD[tab],
        course_id:
          tab === "course" && effectiveCourseId !== null ? effectiveCourseId : undefined,
      });
    },
    [tab, effectiveCourseId],
  );
  const entries = rankState.data?.items ?? [];
  const topEntries = entries.slice(0, 3);
  const restEntries = entries.slice(3);
  const isReady = !rankState.isLoading && rankState.error === null;
  const waitingForCourse = tab === "course" && effectiveCourseId === null;

  function handleTabChange(key: string) {
    if (!isRankingTab(key)) return;
    setTab(key);
    // 离开课程榜时清空课程选择，回到周/月维度
    if (key !== "course") setCourseId(null);
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        kicker="声望榜"
        title="排行榜"
        description="周榜、月榜与课程榜按声望变动实时排序，点击任意条目查看用户主页。"
      />

      <SpotlightSurface
        as="div"
        tone="paper"
        ornateCorners
        className="co-surface co-ornate-frame group flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
      >
        <TabNav tabs={RANK_TABS} active={tab} onChange={handleTabChange} />
        <div className="flex flex-wrap items-center gap-3">
          <span className="hidden items-center gap-1.5 text-[12px] text-ink-subtle md:inline-flex">
            <TrophyIcon className="size-3.5 text-brand" />
            {TAB_SUMMARY[tab]}
          </span>
          {tab === "course" ? (
            <div className="w-full sm:w-64">
              <CourseSelect
                label="选择课程"
                value={effectiveCourseId ?? undefined}
                onChange={(next) => setCourseId(next ?? null)}
                placeholder="请选择课程"
                autoSelectFirst
              />
            </div>
          ) : null}
        </div>
      </SpotlightSurface>

      {rankState.isLoading ? <LoadingSkeleton variant="list" count={6} /> : null}

      {rankState.error !== null ? (
        <ErrorState message={rankState.error} onRetry={rankState.reload} />
      ) : null}

      {isReady && !waitingForCourse && entries.length === 0 ? (
        <EmptyState
          title="暂无榜单数据"
          description={
            tab === "course"
              ? "该课程在当前统计窗口内还没有声望变动。"
              : "当前统计窗口内还没有声望变动。"
          }
        />
      ) : null}

      {isReady && entries.length > 0 ? (
        <SpotlightSurface
          as="section"
          tone="paper"
          ornateCorners
          className="co-surface co-ornate-frame group overflow-hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5">
            <div className="flex items-center gap-2">
              <TrophyIcon className="size-4 text-brand" />
              <span className="co-kicker text-brand">三甲荣誉领奖台</span>
            </div>
            <span className="font-mono text-[12px] text-ink-subtle">共上榜 {entries.length} 位学者</span>
          </div>
          <OrnateRuleDivider className="mx-5 mt-2.5" />

          <div className="overflow-x-auto">
            <table className="flex w-full flex-col border-collapse text-left">
              <thead
                className={
                  restEntries.length > 0
                    ? "order-2 border-y border-line bg-highlight/70"
                    : "sr-only"
                }
              >
                <tr className={`${TABLE_GRID} text-[12px] font-black text-ink`}>
                  <th scope="col" className="py-3 pl-5 pr-4">名次</th>
                  <th scope="col" className="py-3 pr-4">用户</th>
                  <th scope="col" className="py-3 pr-4">声望值</th>
                  <th scope="col" className="py-3 pr-4">提问数</th>
                  <th scope="col" className="py-3 pr-4">回答数</th>
                  <th scope="col" className="py-3 pr-4">采纳率</th>
                </tr>
              </thead>

              {/* 前三甲荣誉领奖台（order-1 位于表头上方，同时保持 DOM 顺序与单份数据） */}
              <tbody className="order-1 grid grid-cols-1 gap-4 p-5 md:grid-cols-3 md:items-end">
                {topEntries.map((entry, index) => (
                  <PodiumRow
                    key={entry.user_id}
                    entry={entry}
                    rank={(index + 1) as 1 | 2 | 3}
                    hasFullPodium={topEntries.length >= 3}
                    onOpen={() => router.push(`/users/${entry.user_id}`)}
                  />
                ))}
              </tbody>

              {/* 第 4 名起荣誉名录：错峰浮现 + 悬停左侧赤陶亮边与轻抬反馈 */}
              {restEntries.length > 0 ? (
                <tbody className="order-3 divide-y divide-line/80 bg-canvas/85">
                  {restEntries.map((entry, index) => {
                    const rank = index + 4;
                    return (
                      <tr
                        key={entry.user_id}
                        onClick={() => router.push(`/users/${entry.user_id}`)}
                        style={{ "--co-stagger": index } as CSSProperties}
                        className={`${TABLE_GRID} group/row co-stagger-in cursor-pointer border-l-[3px] border-l-transparent transition-[transform,background-color,border-color,box-shadow] duration-200 ease-pop hover:-translate-y-0.5 hover:border-l-brand hover:bg-highlight-soft/90 hover:shadow-card`}
                      >
                        <td className="py-3.5 pl-4 pr-4">
                          <span className={PLAIN_BADGE}>{rank}</span>
                        </td>
                        <td className="py-3.5 pr-4">
                          {/* 榜单条目无角色字段，暂按学生徽标展示（同课程活跃用户做法） */}
                          <UserLine
                            userId={entry.user_id}
                            nickname={entry.username}
                            role="student"
                            size="sm"
                          />
                        </td>
                        <td className="py-3.5 pr-4 font-display text-[17px] font-black tabular-nums text-ink">
                          <span className="co-number-rise inline-block">{entry.score}</span>
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-[13px] tabular-nums text-ink-muted">
                          {entry.question_count}
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-[13px] tabular-nums text-ink-muted">
                          {entry.answer_count}
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-[13px] tabular-nums text-ink-muted">
                          {entry.acceptance_rate.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              ) : null}
            </table>
          </div>
        </SpotlightSurface>
      ) : null}
    </div>
  );
}
