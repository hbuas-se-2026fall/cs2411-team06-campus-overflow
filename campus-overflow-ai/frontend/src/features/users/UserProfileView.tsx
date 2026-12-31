"use client";

import type { CSSProperties } from "react";
import { useRouter } from "next/navigation";

import { getUser, getUserReputation } from "@/api/users";
import {
  Avatar,
  ErrorState,
  LoadingSkeleton,
  TabNav,
} from "@/shared/components";
import {
  CourseDisciplinePattern,
  OrnateRuleDivider,
  ScholarSealMark,
} from "@/shared/components/EditorialArt";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { useAsyncData } from "@/shared/hooks/useAsyncData";
import type { UserRole } from "@/shared/types/auth";
import { ProfileContent } from "./ProfileContent";

export type ProfileTab = "questions" | "answers" | "hot";

const PROFILE_TABS: { key: ProfileTab; label: string }[] = [
  { key: "questions", label: "TA 的提问" },
  { key: "answers", label: "TA 的回答" },
  { key: "hot", label: "热门" },
];

function isProfileTab(value: string): value is ProfileTab {
  return value === "questions" || value === "answers" || value === "hot";
}

// 角色中文徽标与印章（与 UserLine 的角色徽标同款样式；头卡非链接场景单独渲染）
const ROLE_BADGE: Record<
  UserRole,
  { label: string; className: string; sealTone: "slate" | "brand" | "warning"; sealLabel: string }
> = {
  student: {
    label: "学生",
    className: "border-line bg-panel text-ink",
    sealTone: "slate",
    sealLabel: "学",
  },
  teacher: {
    label: "教师",
    className: "border-brand-line bg-brand-soft text-brand-strong",
    sealTone: "brand",
    sealLabel: "师",
  },
  admin: {
    label: "管理员",
    className: "border-danger-line bg-danger-soft text-danger-ink",
    sealTone: "warning",
    sealLabel: "管",
  },
};

// "加入于 YYYY-MM"：直接截取 ISO 日期前 7 位，避免时区换算导致月份漂移
export function formatJoinedMonth(iso: string): string {
  return /^\d{4}-\d{2}/.test(iso) ? iso.slice(0, 7) : "—";
}

// 用户或页签变化时重挂载内容列表，分页从第一页开始。
function ProfileTabContent({ tab, userId }: { tab: ProfileTab; userId: number }) {
  return <ProfileContent key={`${userId}-${tab}`} userId={userId} tab={tab} />;
}

// 用户公开主页（§2.11）：学者档案名片（大头像/昵称/旋转印章/加入时间/声望摘要）+ 页内 Tab
// 公开接口不含邮箱/手机号，本组件不渲染任何联系方式字段
export function UserProfileView({ userId, initialTab }: { userId: number; initialTab: ProfileTab }) {
  const router = useRouter();
  const userState = useAsyncData(() => getUser(userId), [userId]);
  // 公开声誉失败不阻塞头卡：声望回退到 UserPublic.reputation_score
  const reputationState = useAsyncData(() => getUserReputation(userId), [userId]);

  // Tab 写 URL（?tab= 仅 answers/hot 出现，默认 questions 不写入），
  // server 壳解析后经 props 回传，浏览器回退/前进同路径生效
  function handleTabChange(key: string) {
    if (!isProfileTab(key) || key === initialTab) return;
    router.replace(key === "questions" ? `/users/${userId}` : `/users/${userId}?tab=${key}`);
  }

  if (userState.isLoading) {
    return (
      <div className="flex flex-col gap-4" role="status" aria-live="polite">
        <span className="sr-only">正在加载用户主页</span>
        <div className="co-skeleton h-28 rounded-[14px]" />
        <LoadingSkeleton variant="list" count={3} />
      </div>
    );
  }

  if (userState.error !== null) {
    return <ErrorState message={userState.error} onRetry={userState.reload} />;
  }

  const user = userState.data;
  if (user === null) {
    return <ErrorState onRetry={userState.reload} />;
  }

  const reputation = reputationState.data;
  const roleBadge = ROLE_BADGE[user.role];

  return (
    <div className="flex flex-col gap-6">
      {/* 学者档案名片：卷草雕花 + 3D 微倾 + 旋转学术印章 + 跃动声望指标 */}
      <SpotlightSurface
        as="section"
        tone="paper"
        filigree
        tilt
        className="co-surface co-filigree-card co-stagger-in group relative overflow-hidden p-6 sm:p-7"
      >
        <CourseDisciplinePattern
          variant={user.id}
          className="absolute -right-8 -top-2 h-36 w-64 text-brand-line/30"
        />

        <div className="relative flex flex-wrap items-center gap-5">
          <div className="relative">
            <div className="rounded-full border border-brand-line/70 bg-canvas p-1 shadow-card">
              <Avatar name={user.username} src={user.avatar_url ?? undefined} size="lg" />
            </div>
            <div className="absolute -bottom-2 -right-2 rounded-full bg-canvas/95 p-0.5 shadow-card">
              <ScholarSealMark
                tone={roleBadge.sealTone}
                label={roleBadge.sealLabel}
                className="size-8"
              />
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <p className="co-kicker inline-flex items-center gap-1.5 text-brand">
              <span aria-hidden="true" className="inline-block size-1.5 rotate-45 bg-pop-orange" />
              公开主页
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <h1 className="co-display text-[clamp(26px,3.2vw,34px)] text-ink">{user.username}</h1>
              <span
                className={`co-ribbon-shine inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${roleBadge.className}`}
              >
                {roleBadge.label}
              </span>
            </div>
            <p className="mt-1 font-mono text-[12px] text-ink-subtle">
              加入于 {formatJoinedMonth(user.created_at)}
            </p>
            {user.bio ? (
              <p className="mt-2 max-w-[60ch] text-[13px] leading-relaxed text-ink-muted">
                {user.bio}
              </p>
            ) : null}
          </div>

          {/* 声望摘要块：周变动与采纳率均来自公开声誉接口 */}
          <div className="ml-auto flex flex-wrap gap-2.5 text-center">
            <div
              style={{ "--co-stagger": 0 } as CSSProperties}
              className="co-stagger-in co-card-kinetic flex min-w-[94px] flex-col rounded-[12px] border border-brand-line/65 bg-highlight-soft/90 px-3.5 py-2.5 shadow-card"
            >
              <span className="co-number-rise font-display text-[26px] font-black leading-none tabular-nums text-brand-strong">
                {reputation?.reputation_score ?? user.reputation_score}
              </span>
              <span className="mt-1.5 text-[11px] font-bold text-ink-muted">当前声望</span>
            </div>
            <div
              style={{ "--co-stagger": 1 } as CSSProperties}
              className="co-stagger-in co-card-kinetic flex min-w-[94px] flex-col rounded-[12px] border border-line bg-brand-soft/80 px-3.5 py-2.5 shadow-card"
            >
              <span
                className={`co-number-rise font-display text-[26px] font-black leading-none tabular-nums ${
                  (reputation?.week_delta ?? 0) > 0
                    ? "text-success-ink"
                    : (reputation?.week_delta ?? 0) < 0
                      ? "text-danger-ink"
                      : "text-ink"
                }`}
              >
                {reputation
                  ? `${reputation.week_delta > 0 ? "+" : ""}${reputation.week_delta}`
                  : "—"}
              </span>
              <span className="mt-1.5 text-[11px] font-bold text-ink-muted">周变动</span>
            </div>
            <div
              style={{ "--co-stagger": 2 } as CSSProperties}
              className="co-stagger-in co-card-kinetic flex min-w-[94px] flex-col rounded-[12px] border border-line bg-canvas/90 px-3.5 py-2.5 shadow-card"
            >
              <span className="co-number-rise font-display text-[26px] font-black leading-none tabular-nums text-ink">
                {reputation ? `${reputation.acceptance_rate.toFixed(1)}%` : "—"}
              </span>
              <span className="mt-1.5 text-[11px] font-bold text-ink-muted">采纳率</span>
            </div>
          </div>
        </div>

        {reputation ? (
          <>
            <OrnateRuleDivider className="relative mt-5" />
            <p className="relative mt-3 inline-flex items-center gap-2 rounded-full border border-line bg-panel/85 px-3 py-1 font-mono text-[11px] font-bold text-ink-muted">
              提问 {reputation.question_count} · 回答 {reputation.answer_count} ·
              被采纳 {reputation.accepted_answer_count}
            </p>
          </>
        ) : null}
      </SpotlightSurface>

      {/* TODO(AI 二期)：用户画像/相似用户推荐槽位，随 Agent 服务开放 */}
      <div style={{ "--co-stagger": 1 } as CSSProperties} className="co-stagger-in">
        <TabNav tabs={PROFILE_TABS} active={initialTab} onChange={handleTabChange} />
        <div className="pt-4">
          <ProfileTabContent tab={initialTab} userId={userId} />
        </div>
      </div>
    </div>
  );
}
