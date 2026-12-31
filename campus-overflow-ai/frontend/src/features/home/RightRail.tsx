"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

import { ApiError } from "@/api/client";
import { getRank } from "@/api/reputation";
import { listTags } from "@/api/tags";
import { UserLine } from "@/shared/components";
import { ScholarSealMark } from "@/shared/components/EditorialArt";
import { ArrowRightIcon, TagIcon, TrophyIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import type { RankingEntry } from "@/shared/types/reputation";
import type { TagListItem } from "@/shared/types/tag";

function rankSealTone(index: number): "brand" | "warning" | "slate" {
  if (index === 0) return "brand";
  if (index === 1) return "warning";
  return "slate";
}

function RailCard({
  title,
  eyebrow,
  icon,
  staggerIndex,
  children,
}: {
  title: string;
  eyebrow: string;
  icon: ReactNode;
  staggerIndex: number;
  children: ReactNode;
}) {
  return (
    <SpotlightSurface
      as="section"
      ornateCorners
      className="co-surface co-ornate-frame co-stagger-in group relative overflow-hidden bg-canvas/95 p-5 transition-[border-color,box-shadow] duration-200 ease-standard hover:border-brand-line hover:shadow-hover"
      style={{ "--co-stagger": staggerIndex } as CSSProperties}
    >
      <div className="relative z-[1]">
        <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
          <h2 className="co-heading inline-flex items-center gap-2 text-[18px] text-ink">
            <span className="inline-flex size-7 items-center justify-center rounded-[8px] border border-brand-line/70 bg-brand-soft/85 text-brand shadow-xs">
              {icon}
            </span>
            {title}
          </h2>
          <span className="co-kicker inline-flex items-center gap-1.5 text-ink-subtle">
            <span aria-hidden="true" className="size-1 rotate-45 bg-brand/70" />
            {eyebrow}
          </span>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </SpotlightSurface>
  );
}

// 右栏（§2.3）：热门用户（周榜 TOP5 + 完整榜单入口）与热门标签
export function RightRail() {
  const [tags, setTags] = useState<TagListItem[] | null>(null);
  const [rankRows, setRankRows] = useState<RankingEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [hotTags, ranking] = await Promise.all([
          listTags({ hot: true }),
          getRank({ period: "week" }),
        ]);
        if (cancelled) return;
        setTags(hotTags.items);
        setRankRows(ranking.items);
      } catch (caught) {
        if (cancelled) return;
        // 游客 401 不展示报错，由首页登录引导卡承接
        if (caught instanceof ApiError && caught.isUnauthorized) {
          setTags([]);
          setRankRows([]);
          return;
        }
        setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (failed) {
    return <p className="px-1 text-[12px] text-ink-subtle">边栏内容暂时无法加载，刷新页面可重试。</p>;
  }

  return (
    <div className="flex flex-col gap-5">
      {rankRows !== null && rankRows.length > 0 ? (
        <RailCard
          title="热门用户"
          eyebrow="本周前五"
          staggerIndex={1}
          icon={<TrophyIcon className="size-4 text-brand" />}
        >
          {/* 榜单接口只返回用户名与积分，公开场景统一按学生徽标展示 */}
          <ol className="flex flex-col gap-1.5">
            {rankRows.slice(0, 5).map((row, index) => (
              <li
                key={row.user_id}
                className="group/row relative flex items-center gap-2.5 rounded-[10px] px-2 py-1.5 transition-all duration-200 ease-pop hover:-translate-x-0.5 hover:bg-brand-soft/65"
              >
                {index < 3 ? (
                  <ScholarSealMark
                    tone={rankSealTone(index)}
                    label={String(index + 1)}
                    className="size-8 transition-transform duration-300 ease-pop group-hover/row:scale-110"
                  />
                ) : (
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-panel font-mono text-[11px] font-semibold tabular-nums text-ink-muted transition-colors duration-200 group-hover/row:border-brand-line group-hover/row:bg-canvas group-hover/row:text-brand">
                    {index + 1}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <UserLine
                    userId={row.user_id}
                    nickname={row.username}
                    role="student"
                    size="sm"
                  />
                </div>
                <span className="shrink-0 rounded-full border border-line bg-panel px-2.5 py-0.5 font-mono text-[12px] tabular-nums text-ink-muted transition-colors duration-200 group-hover/row:border-brand-line group-hover/row:bg-canvas group-hover/row:text-brand-strong">
                  {row.score}
                </span>
                <ArrowRightIcon
                  aria-hidden="true"
                  className="size-3.5 shrink-0 -translate-x-1 text-brand opacity-0 transition-all duration-200 ease-pop group-hover/row:translate-x-0 group-hover/row:opacity-100"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-3 bottom-0 h-px origin-left scale-x-0 bg-gradient-to-r from-brand via-pop-orange to-transparent transition-transform duration-300 ease-pop group-hover/row:scale-x-100"
                />
              </li>
            ))}
          </ol>
          <Link
            href="/rankings"
            className="co-focusable group/more mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-brand transition-colors duration-150 ease-standard hover:text-brand-strong"
          >
            查看完整榜单
            <span
              aria-hidden="true"
              className="inline-block transition-transform duration-200 ease-pop group-hover/more:translate-x-1"
            >
              →
            </span>
          </Link>
        </RailCard>
      ) : null}

      {tags !== null && tags.length > 0 ? (
        <RailCard
          title="热门标签"
          eyebrow="近期常用"
          staggerIndex={3}
          icon={<TagIcon className="size-4 text-brand" />}
        >
          <div className="flex flex-wrap gap-2">
            {tags.slice(0, 8).map((tag) => (
              <Link
                key={tag.id}
                href={`/tags/${tag.id}`}
                aria-label={tag.name}
                className="co-focusable inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-3 py-1 text-[12px] text-ink-muted transition-all duration-200 ease-pop motion-safe:hover:-translate-y-0.5 hover:border-brand-line hover:bg-brand-soft hover:text-brand-strong hover:shadow-card"
              >
                <span aria-hidden="true" className="font-medium text-brand">#</span>
                {tag.name}
                {typeof tag.question_count === "number" ? (
                  <span className="rounded-full bg-canvas px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-ink-subtle">
                    {tag.question_count}
                  </span>
                ) : null}
              </Link>
            ))}
          </div>
        </RailCard>
      ) : null}
    </div>
  );
}
