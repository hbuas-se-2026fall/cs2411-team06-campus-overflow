"use client";

import { useEffect, useState } from "react";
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
import { useAsyncData } from "@/shared/hooks/useAsyncData";
import type { RankPeriod } from "@/shared/types/reputation";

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

// 前三名红底徽标 + 其余名次纯文本（设计系统语义色）
const TOP_BADGE =
  "inline-flex h-7 w-7 items-center justify-center rounded-[6px] border-2 border-ink bg-highlight text-[13px] font-black text-ink shadow-[2px_2px_0_var(--color-ink)]";
const PLAIN_BADGE =
  "inline-flex h-7 w-7 items-center justify-center font-mono text-[13px] font-bold text-ink-muted";

function isRankingTab(key: string): key is RankingTab {
  return RANK_TABS.some((tab) => tab.key === key);
}

// 排行榜（页面控件级设计说明 §2.10）：周榜/月榜/课程榜 Tab + 课程 Select + 榜单表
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
        kicker="Leaderboard / 声望榜"
        title="排行榜"
        description="周榜、月榜与课程榜按声望变动实时排序，点击任意条目查看用户主页。"
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabNav tabs={RANK_TABS} active={tab} onChange={handleTabChange} />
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
        <div className="overflow-x-auto rounded-[10px] border-2 border-ink bg-canvas shadow-[4px_4px_0_var(--color-ink)]">
          <table className="w-full border-collapse text-left">
            <thead className="bg-highlight">
              <tr className="border-b-2 border-ink text-[12px] font-black text-ink">
                <th scope="col" className="py-3 pl-5 pr-4">名次</th>
                <th scope="col" className="py-3 pr-4">用户</th>
                <th scope="col" className="py-3 pr-4">声望值</th>
                <th scope="col" className="py-3 pr-4">提问数</th>
                <th scope="col" className="py-3 pr-4">回答数</th>
                <th scope="col" className="py-3 pr-4">采纳率</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, index) => {
                const rank = index + 1;
                return (
                  <tr
                    key={entry.user_id}
                    onClick={() => router.push(`/users/${entry.user_id}`)}
                    className="cursor-pointer border-b-2 border-ink transition-colors duration-150 ease-standard last:border-b-0 hover:bg-highlight-soft"
                  >
                    <td className="py-3 pl-5 pr-4">
                      {rank <= 3 ? (
                        <span className={TOP_BADGE}>{rank}</span>
                      ) : (
                        <span className={PLAIN_BADGE}>{rank}</span>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      {/* 榜单条目无角色字段，暂按学生徽标展示（同课程活跃用户做法） */}
                      <UserLine
                        userId={entry.user_id}
                        nickname={entry.username}
                        role="student"
                        size="sm"
                      />
                    </td>
                    <td className="py-3 pr-4 font-display text-[16px] font-black tabular-nums text-ink">{entry.score}</td>
                    <td className="py-3 pr-4 text-[13px] text-ink-muted">
                      {entry.question_count}
                    </td>
                    <td className="py-3 pr-4 text-[13px] text-ink-muted">
                      {entry.answer_count}
                    </td>
                    <td className="py-3 pr-4 text-[13px] text-ink-muted">
                      {entry.acceptance_rate.toFixed(1)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
