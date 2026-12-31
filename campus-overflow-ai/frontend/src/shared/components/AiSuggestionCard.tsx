"use client";

import { useState } from "react";

import { Button } from "./Button";
import { LoadingSkeleton } from "./LoadingSkeleton";

// AI 建议卡片：三种状态（生成中 / 失败重试 / 待人工确认）+ 未确认不写入
// 见 docs/前端架构/设计系统.md §3.4
export type AiCardState = "loading" | "error" | "ready";

export interface AiSuggestion {
  id: string;
  label: string;
  reason?: string;
  confidence?: number;
}

export function AiSuggestionCard({
  title,
  state,
  items = [],
  onRetry,
  onConfirm,
  confirmLabel = "确认写入",
}: {
  title: string;
  state: AiCardState;
  items?: AiSuggestion[];
  onRetry?: () => void;
  onConfirm?: (ids: string[]) => void;
  confirmLabel?: string;
}) {
  const [selected, setSelected] = useState<string[]>([]);

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <section
      aria-label={title}
      className="rounded-[12px] border border-brand-line bg-brand-soft p-4"
    >
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="co-heading text-[15px] text-brand-strong">{title}</h3>
        <span className="rounded-full border border-brand-line bg-canvas px-2 py-0.5 text-xs text-brand-strong">
          智能辅助参考
        </span>
      </header>

      {state === "loading" ? (
        <div className="mt-3">
          <p className="mb-2 text-[13px] font-medium text-ink-muted">正在检索站内问题…</p>
          <LoadingSkeleton variant="list" count={2} />
        </div>
      ) : null}

      {state === "error" ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] font-medium text-ink-muted">智能建议暂不可用，不影响正常提问</p>
          {onRetry ? (
            <Button variant="ghost" onClick={onRetry}>
              重试
            </Button>
          ) : null}
        </div>
      ) : null}

      {state === "ready" ? (
        <div className="mt-3">
          {items.length === 0 ? (
            <p className="text-[13px] font-medium text-ink-muted">未找到站内相似问题</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {items.map((item) => (
                <li key={item.id} className="flex items-start gap-2">
                  <input
                    id={`ai-${item.id}`}
                    type="checkbox"
                    checked={selected.includes(item.id)}
                    onChange={() => toggle(item.id)}
                    className="co-focusable mt-1 size-4 shrink-0 cursor-pointer accent-brand"
                  />
                  <label htmlFor={`ai-${item.id}`} className="cursor-pointer text-[13px] text-ink">
                    <span className="font-semibold">{item.label}</span>
                    {item.reason ? (
                      <span className="ml-1 text-ink-muted">· {item.reason}</span>
                    ) : null}
                    {typeof item.confidence === "number" ? (
                      <span className="ml-1 text-ink-subtle">
                        · 置信度 {Math.round(item.confidence * 100)}%
                      </span>
                    ) : null}
                  </label>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[12px] font-medium text-ink-muted">未勾选确认前，不会写入任何数据</p>
            <Button
              size="sm"
              disabled={selected.length === 0}
              onClick={() => onConfirm?.(selected)}
            >
              {confirmLabel}
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
