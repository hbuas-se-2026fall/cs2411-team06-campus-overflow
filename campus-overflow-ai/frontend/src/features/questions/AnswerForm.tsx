"use client";

import { forwardRef, useImperativeHandle, useState, type FormEvent } from "react";

import { ApiError } from "@/api/client";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { MessageSquareIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";

export interface AnswerFormHandle {
  /** 把 AI 草稿写入回答框（需求 5.7：只进草稿，发布仍由用户确认） */
  fill: (text: string) => void;
}

export const AnswerForm = forwardRef<AnswerFormHandle, { onSubmit: (body: string) => Promise<void> }>(
  function AnswerForm({ onSubmit }, ref) {
    const [body, setBody] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [pending, setPending] = useState(false);

    useImperativeHandle(ref, () => ({
      fill: (text: string) => {
        setBody(text);
        setError(null);
      },
    }), []);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      if (!body.trim()) {
        setError("回答内容不能为空");
        return;
      }
      setPending(true);
      setError(null);
      try {
        await onSubmit(body.trim());
        setBody("");
      } catch (caught) {
        // E-01 空内容 400 / E-07 封禁 403 / 500：都保留用户已填内容
        setError(caught instanceof ApiError ? caught.message : "提交失败，请稍后重试");
      } finally {
        setPending(false);
      }
    }

    return (
      <SpotlightSurface
        as="section"
        tone="paper"
        ornateCorners
        className="co-surface co-ornate-frame co-stagger-in group relative overflow-hidden p-5 sm:p-6"
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <label className="flex flex-col gap-2">
            <span className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2">
                <span className="inline-flex size-7 items-center justify-center rounded-[8px] border border-brand-line/60 bg-brand-soft text-brand">
                  <MessageSquareIcon className="size-3.5" />
                </span>
                <span className="co-heading text-[16px] text-ink">写回答</span>
              </span>
              <span className="rounded-full border border-line bg-panel px-2.5 py-0.5 text-[11px] font-medium text-ink-subtle">
                支持 Markdown
              </span>
            </span>
            <OrnateRuleDivider />
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              rows={5}
              placeholder="支持 Markdown，尽量把思路写清楚"
              className="co-field co-focusable mt-1 resize-y py-2.5 text-[14px] leading-relaxed"
            />
          </label>

          {error ? (
            <p role="alert" className="rounded-[10px] border border-danger-line bg-danger-soft px-3.5 py-2 text-[13px] font-bold text-danger-ink">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={pending}
              className="co-focusable co-btn-sheen cursor-pointer rounded-[10px] border border-brand-strong/20 bg-brand px-5 py-2 text-[14px] font-bold text-white shadow-card transition-[transform,background-color,box-shadow] duration-200 ease-pop hover:-translate-y-0.5 hover:bg-brand-strong hover:shadow-hover active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:border-line disabled:bg-panel disabled:text-ink-subtle disabled:shadow-none"
            >
              {pending ? "发布中…" : "发布回答"}
            </button>
          </div>
        </form>
      </SpotlightSurface>
    );
  },
);
