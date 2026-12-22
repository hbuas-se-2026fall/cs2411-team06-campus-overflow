"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { getRank } from "@/api/reputation";
import { listTags } from "@/api/tags";
import { UserLine } from "@/shared/components";
import type { RankingEntry } from "@/shared/types/reputation";
import type { TagListItem } from "@/shared/types/tag";

function RailCard({ title, eyebrow, children }: { title: string; eyebrow: string; children: React.ReactNode }) {
  return (
    <section className="co-scroll-reveal rounded-[10px] border-2 border-ink bg-canvas p-5 shadow-[5px_5px_0_var(--color-ink)]">
      <div className="flex items-baseline justify-between gap-3 border-b-2 border-ink pb-3">
        <h2 className="co-display text-[22px] text-ink">{title}</h2>
        <span className="co-kicker -rotate-1 border-2 border-ink bg-highlight px-2 py-0.5 text-ink shadow-[2px_2px_0_var(--color-ink)]">
          {eyebrow}
        </span>
      </div>
      <div className="mt-4">{children}</div>
    </section>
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
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (failed) {
    return <p className="px-1 text-[12px] font-medium text-ink-subtle">边栏内容暂时无法加载，刷新页面可重试。</p>;
  }

  return (
    <div className="flex flex-col gap-5">
      {rankRows !== null && rankRows.length > 0 ? (
        <RailCard title="热门用户" eyebrow="TOP 5">
          {/* 榜单接口只返回用户名与积分，公开场景统一按学生徽标展示 */}
          <ol className="flex flex-col gap-3">
            {rankRows.slice(0, 5).map((row, index) => (
              <li key={row.user_id} className="flex items-center gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center border-2 border-ink bg-highlight font-mono text-[11px] font-black text-ink shadow-[2px_2px_0_var(--color-ink)]">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <UserLine
                    userId={row.user_id}
                    nickname={row.username}
                    role="student"
                    size="sm"
                  />
                </div>
                <span className="shrink-0 rounded-[4px] border-2 border-ink bg-brand-soft px-2 py-0.5 font-mono text-[12px] font-black text-ink tabular-nums">
                  {row.score}
                </span>
              </li>
            ))}
          </ol>
          <Link
            href="/rankings"
            className="co-focusable mt-4 inline-flex items-center gap-1.5 rounded-[8px] border-2 border-ink bg-canvas px-3 py-1.5 text-[12px] font-bold text-ink shadow-[3px_3px_0_var(--color-ink)] transition-[transform,box-shadow,background-color] duration-150 ease-standard hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-highlight hover:shadow-[4px_4px_0_var(--color-ink)] active:translate-x-0 active:translate-y-0 active:shadow-none"
          >
            查看完整榜单
            <span aria-hidden="true" className="font-mono text-[11px]">→</span>
          </Link>
        </RailCard>
      ) : null}

      {tags !== null && tags.length > 0 ? (
        <RailCard title="热门标签" eyebrow="TRENDING">
          <div className="flex flex-wrap gap-2">
            {tags.slice(0, 8).map((tag, index) => (
              <Link
                key={tag.id}
                href={`/tags/${tag.id}`}
                className={`co-focusable rounded-full border-2 border-ink px-3 py-1 text-[12px] font-bold text-ink shadow-[2px_2px_0_var(--color-ink)] transition-[transform,box-shadow,background-color] duration-150 ease-standard hover:-translate-y-0.5 hover:bg-brand hover:text-white active:translate-y-px active:shadow-none ${
                  index % 3 === 0 ? "bg-highlight" : index % 3 === 1 ? "bg-canvas" : "bg-brand-soft"
                }`}
              >
                {tag.name}
              </Link>
            ))}
          </div>
        </RailCard>
      ) : null}
    </div>
  );
}
