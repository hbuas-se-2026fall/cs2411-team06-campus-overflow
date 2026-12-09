"use client";

import { useCallback, useRef, useState } from "react";

import { answerAssist, type AnswerAssistResult, type AnswerAssistSource } from "@/api/agent-assist";
import { Button, MarkdownBody } from "@/shared/components";

type CardState = "idle" | "loading" | "error" | "ready";

// AI 辅助回答（需求 5.7）：检索站内来源生成参考答案草稿——明确标注、附来源、
// 绝不自动发布；用户点「填入回答框」后仍需自行修改并点「发布回答」。
export function AnswerAssistCard({
  questionTitle,
  questionBody,
  courseId,
  onInsertDraft,
}: {
  questionTitle: string;
  questionBody: string;
  courseId?: number;
  onInsertDraft: (text: string) => void;
}) {
  const [state, setState] = useState<CardState>("idle");
  const [result, setResult] = useState<AnswerAssistResult | null>(null);
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const generate = useCallback(() => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setState("loading");
    setCopied(false);
    answerAssist(
      { questionTitle, questionBody, ...(courseId !== undefined ? { courseId } : {}) },
      controller.signal,
    )
      .then((data) => {
        if (controller.signal.aborted) return;
        setResult(data);
        setState("ready");
      })
      .catch(() => {
        // Agent 不可用/超时：给出可重试的失败态，不影响正常回答流程（X-02）
        if (!controller.signal.aborted) setState("error");
      });
  }, [questionTitle, questionBody, courseId]);

  const copyAnswer = useCallback(() => {
    if (!result?.answerMarkdown) return;
    void navigator.clipboard?.writeText(result.answerMarkdown).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }).catch(() => undefined);
  }, [result]);

  return (
    <section
      aria-label="AI 辅助回答"
      className="flex flex-col gap-3 rounded-lg border border-dashed border-brand-line bg-brand-soft p-4"
    >
      <header className="flex flex-wrap items-center gap-2">
        <span className="inline-block h-3 w-3 rounded-sm border border-brand" aria-hidden="true" />
        <h3 className="text-[14px] font-semibold text-brand-strong">AI 辅助回答</h3>
        <span className="rounded-sm bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-brand-strong">
          AI 辅助参考
        </span>
        <span className="text-[12px] text-ink-muted">只生成草稿，不会自动发布</span>
      </header>

      {state === "idle" ? (
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={generate}>
            生成参考答案
          </Button>
          <p className="text-[12px] text-ink-muted">依据站内历史问题与课程资料生成，发布前请自行核实。</p>
        </div>
      ) : null}

      {state === "loading" ? (
        <p role="status" className="text-[13px] text-ink-muted">正在检索站内来源并生成参考答案…</p>
      ) : null}

      {state === "error" ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13px] text-ink-muted">AI 辅助回答暂不可用，不影响正常回答</p>
          <Button size="sm" variant="ghost" onClick={generate}>
            重试
          </Button>
        </div>
      ) : null}

      {state === "ready" && result ? (
        <div className="flex flex-col gap-3">
          <p role="status" className="text-[13px] text-ink-muted">{result.note}</p>

          {result.hasInSiteEvidence && result.answerMarkdown ? (
            <>
              <article className="rounded-md border border-line bg-canvas p-4">
                <MarkdownBody content={result.answerMarkdown} />
              </article>

              {result.sources.length > 0 ? (
                <div className="flex flex-col gap-1.5">
                  <h4 className="text-[12px] font-semibold text-ink-muted">引用来源</h4>
                  <ul className="flex flex-col gap-1">
                    {result.sources.map((source: AnswerAssistSource) => (
                      <li key={`${source.kind}-${source.id ?? source.chunkId}`} className="text-[12px] text-ink-muted">
                        <span className="mr-1 rounded-sm bg-canvas px-1 py-0.5 text-[11px]">
                          {source.kind === "question" ? "站内问题" : "课程资料"}
                        </span>
                        {source.url ? (
                          <a
                            href={source.url}
                            className="co-focusable text-brand hover:underline"
                          >
                            {source.title}
                          </a>
                        ) : (
                          <span className="text-ink">{source.title}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  onClick={() => {
                    onInsertDraft(result.answerMarkdown);
                    document.querySelector("textarea")?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }}
                >
                  填入回答框
                </Button>
                <Button size="sm" variant="ghost" onClick={copyAnswer}>
                  {copied ? "已复制" : "复制"}
                </Button>
                <Button size="sm" variant="ghost" onClick={generate}>
                  重新生成
                </Button>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
