"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";

import { fetchTag } from "@/api/tags";
import { toErrorMessage } from "@/shared/hooks/useAsyncData";
import { QuestionList } from "@/features/questions/QuestionList";
import { ErrorState, LoadingSkeleton } from "@/shared/components";
import { CourseDisciplinePattern, OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { TagIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { TAG_TYPE_LABEL, type TagType } from "@/shared/constants/domain";
import type { TagListItem } from "@/shared/types/tag";
import type { QuestionSort } from "@/shared/types/question";

type LoadStatus = "loading" | "ready" | "error";

/**
 * 标签详情（P-S06）：直接读取 GET /api/tags/{id}，不存在时展示错误态。
 * 零关联问题仍是有效标签，不用全量标签列表猜测资源是否存在。
 */
export function TagDetailView({
  tagId,
  initialKeyword = "",
  initialSort = "latest",
  initialUnresolved = false,
  initialPage = 1,
}: {
  tagId: number;
  initialKeyword?: string;
  initialSort?: QuestionSort;
  initialUnresolved?: boolean;
  initialPage?: number;
}) {
  const [tag, setTag] = useState<TagListItem | null>(null);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [reloadToken, setReloadToken] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      // 先让出一次微任务：避免在 effect 中同步 setState（react-hooks/set-state-in-effect）
      await Promise.resolve();
      if (cancelled) return;
      setStatus("loading");
      try {
        const result = await fetchTag(tagId);
        if (cancelled) return;
        setTag(result);
        setStatus("ready");
      } catch (caught) {
        if (!cancelled) {
          setError(toErrorMessage(caught));
          setStatus("error");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tagId, reloadToken]);

  if (status === "loading") {
    return <LoadingSkeleton variant="detail" count={2} />;
  }

  if (status === "error") {
    return (
      <ErrorState
        message={error ?? "标签加载失败，请检查网络后重试。"}
        onRetry={() => setReloadToken((token) => token + 1)}
      />
    );
  }

  const typeLabel = tag ? TAG_TYPE_LABEL[tag.type as TagType] : undefined;

  return (
    <div className="flex flex-col gap-5">
      <nav className="flex items-center gap-1.5 text-[12px] text-ink-subtle" aria-label="面包屑">
        <Link href="/" className="co-focusable transition-colors hover:text-brand">
          问题广场
        </Link>
        <span aria-hidden="true">/</span>
        <span className="font-medium text-ink-muted">标签</span>
      </nav>

      {/* 标签专题展幅：卷草雕花 + 专题徽章 + 学术菱星饰带 */}
      <SpotlightSurface
        as="section"
        tone="paper"
        filigree
        className="co-surface co-filigree-card co-stagger-in group relative overflow-hidden p-6 sm:p-7"
      >
        <CourseDisciplinePattern
          variant={tagId}
          className="absolute -right-6 -top-2 h-32 w-60 text-brand-line/35"
        />
        <span
          aria-hidden="true"
          className="absolute inset-y-5 left-0 w-[3px] rounded-full bg-gradient-to-b from-brand via-pop-orange to-brand-line"
        />

        <div className="relative flex flex-wrap items-start gap-4 pl-2">
          <span
            aria-hidden="true"
            className="inline-flex size-12 shrink-0 items-center justify-center rounded-[12px] border border-brand-line bg-brand-soft text-brand shadow-card transition-transform duration-300 ease-pop group-hover:scale-105 group-hover:-rotate-3"
          >
            <TagIcon className="size-6" />
          </span>

          <div className="min-w-0 flex-1">
            <p className="co-kicker inline-flex items-center gap-1.5 text-brand">
              <span aria-hidden="true" className="inline-block size-1.5 rotate-45 bg-pop-orange" />
              知识标签
            </p>
            <h1 className="co-display mt-1 text-[clamp(26px,3.2vw,34px)] text-ink">
              {tag?.name ?? `标签 #${tagId}`}
            </h1>
            <p className="mt-3 flex flex-wrap items-center gap-2.5 text-[12px] font-medium text-ink-subtle">
              {typeLabel ? (
                <span className="co-ribbon-shine rounded-full border border-brand-line/70 bg-highlight px-2.5 py-0.5 text-[11px] font-bold text-ink">
                  {typeLabel}
                </span>
              ) : null}
              {tag ? (
                <span className="co-number-rise inline-flex items-center rounded-full border border-line bg-panel px-2.5 py-0.5 font-mono font-bold tabular-nums text-brand-strong">
                  {tag.question_count} 个问题
                </span>
              ) : (
                <span>未找到标签资料</span>
              )}
            </p>
          </div>
        </div>

        <OrnateRuleDivider className="relative mt-5" />
      </SpotlightSurface>

      <div style={{ "--co-stagger": 1 } as CSSProperties} className="co-stagger-in">
        <QuestionList
          tagId={tagId}
          initialKeyword={initialKeyword}
          initialSort={initialSort}
          initialUnresolved={initialUnresolved}
          initialPage={initialPage}
          title="标签下的问题"
          headingLevel="h2"
          basePath={`/tags/${tagId}`}
        />
      </div>
    </div>
  );
}
