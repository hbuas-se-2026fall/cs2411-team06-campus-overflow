"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";

import { fetchRelatedQuestions } from "@/api/questions";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { ArrowRightIcon, CompassIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import type { QuestionListItem } from "@/shared/types/question";

export function RelatedQuestions({ questionId }: { questionId: number }) {
  const [items, setItems] = useState<QuestionListItem[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const result = await fetchRelatedQuestions(questionId);
        if (!cancelled) setItems(Array.isArray(result?.items) ? result.items : []);
      } catch {
        // AI/相关问题不可用不影响主流程：右上角直接不展示
        if (!cancelled) setItems([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [questionId]);

  return (
    <SpotlightSurface
      as="section"
      tone="paper"
      ornateCorners
      className="co-surface co-ornate-frame co-stagger-in group relative overflow-hidden p-4 sm:p-5"
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] border border-brand-line/60 bg-brand-soft/75 text-brand">
          <CompassIcon className="size-3.5" />
        </span>
        <h2 className="co-heading text-[15px] text-ink">相关问题</h2>
      </div>
      <OrnateRuleDivider className="mt-2.5" />
      <div className="mt-3">
        {items === null ? (
          <div className="flex flex-col gap-2" role="status" aria-live="polite">
            <span className="sr-only">正在加载相关问题</span>
            {[0, 1, 2].map((row) => (
              <div key={row} className="co-skeleton h-4 rounded-sm" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="text-[12px] text-ink-muted">暂无相关问题</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {items.slice(0, 5).map((item, index) => (
              <li
                key={item.id}
                style={{ "--co-stagger": index } as CSSProperties}
                className="co-stagger-in"
              >
                <Link
                  href={`/questions/${item.id}`}
                  className="co-focusable group/item flex items-start gap-2 rounded-[10px] border border-transparent px-2.5 py-2 text-[13px] leading-snug text-ink transition-[transform,background-color,border-color,color] duration-200 ease-pop hover:-translate-y-0.5 hover:border-brand-line/60 hover:bg-highlight-soft/85 hover:text-brand"
                >
                  <span
                    aria-hidden="true"
                    className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-[5px] border border-line bg-panel font-mono text-[10px] font-bold text-ink-muted transition-colors group-hover/item:border-brand-line group-hover/item:bg-brand-soft group-hover/item:text-brand-strong"
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 line-clamp-2">{item.title}</span>
                  <ArrowRightIcon className="mt-0.5 size-3.5 shrink-0 text-ink-subtle opacity-0 transition-[opacity,transform] duration-200 ease-pop group-hover/item:translate-x-0.5 group-hover/item:opacity-100 group-hover/item:text-brand" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SpotlightSurface>
  );
}
