"use client";

// 治理助手右侧手风琴抽屉（管理端常驻）：
// - 收起态只露一条 44px 竖排「治理助手」导轨，带待审工单数徽标（保证入口曝光）
// - 展开后向左占约 1/4 视宽（clamp 320~460px），左侧内容区同时被压缩，不做浮层遮挡
// - 支持把工单卡片拖进来（AdminReviewPanel / 审核队列卡片都写 text/plain）
// - 输入「全部治理」或点顶部「全部治理」即进入批量处置：先列出全部待审工单，
//   选定处置方式并二次确认后逐条调用 resolve 接口，逐条回报结果
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { fetchModerationCases, resolveModerationCase } from "@/api/governance";
import { MarkdownView } from "@/shared/components";
import { ConfirmDialog } from "@/shared/components";
import { useServerChat } from "@/features/agent-chat/useServerChat";
import { useSessionStore } from "@/shared/stores/session-store";
import type { ModerationCaseListItem } from "@/shared/types/governance";

const MESSAGE_MAX = 2000;
/** 批量治理指令：用户直接说「全部治理」就走本地批量处置，不绕模型 */
const BATCH_PATTERN = /(全部治理|一键治理|批量治理|全部处理|全部工单)/;

export const BATCH_DECISIONS = [
  { value: "skip", label: "驳回（不改动内容）" },
  { value: "hide", label: "隐藏内容" },
  { value: "warn", label: "警告作者" },
  { value: "delete", label: "删除内容（不可恢复）" },
] as const;

/** 命中即进入批量处置面板；纯文本判定，便于单测 */
export function isBatchGovernanceCommand(text: string): boolean {
  return BATCH_PATTERN.test(text.trim());
}

export function batchFeedbackText(count: number, decisionLabel: string): string {
  return `批量治理：${count} 条待审工单统一处置为「${decisionLabel}」`;
}

interface BatchState {
  cases: ModerationCaseListItem[];
  decision: string;
  feedback: string;
  running: boolean;
  result: string | null;
}

export function GovernanceAssistantDrawer() {
  const me = useSessionStore((state) => state.me);
  // 未登录（含外壳单测里的访客态）不挂聊天 hook，避免无主请求
  if (!me) return null;
  return <DrawerBody userId={me.id} />;
}

function DrawerBody({ userId }: { userId: number }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [pendingTotal, setPendingTotal] = useState<number | null>(null);
  const [batch, setBatch] = useState<BatchState | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const droppingRef = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const listRef = useRef<HTMLOListElement | null>(null);

  const flow = useServerChat(userId);
  const messages = useMemo(() => flow.active.messages, [flow.active.messages]);

  // 待审数量：收起态用它做徽标，展开后也提示还有多少存量
  useEffect(() => {
    let alive = true;
    void fetchModerationCases({ status: "pending", page: 1, page_size: 20 })
      .then((data) => {
        if (alive) setPendingTotal(data.total);
      })
      .catch(() => {
        if (alive) setPendingTotal(null);
      });
    return () => {
      alive = false;
    };
  }, [userId]);

  useEffect(() => {
    const node = listRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, flow.sending]);

  const startBatch = useCallback(async () => {
    setOpen(true);
    setBatch({ cases: [], decision: "skip", feedback: "批量治理：待审工单统一处置", running: false, result: null });
    try {
      const data = await fetchModerationCases({ status: "pending", page: 1, page_size: 50 });
      setBatch((prev) => (prev ? { ...prev, cases: data.items } : prev));
      setPendingTotal(data.total);
    } catch {
      setBatch((prev) => (prev ? { ...prev, result: "待审工单加载失败，请稍后重试" } : prev));
    }
  }, []);

  const handleSend = useCallback(async () => {
    const text = draft.trim();
    if (!text || flow.sending) return;
    if (isBatchGovernanceCommand(text)) {
      setDraft("");
      await startBatch();
      return;
    }
    setDraft("");
    await flow.send(text);
  }, [draft, flow, startBatch]);

  const runBatch = useCallback(async () => {
    if (!batch || batch.cases.length === 0) return;
    const label = BATCH_DECISIONS.find((item) => item.value === batch.decision)?.label ?? batch.decision;
    const feedback = batch.feedback.trim() || batchFeedbackText(batch.cases.length, label);
    setConfirmOpen(false);
    setBatch((prev) => (prev ? { ...prev, running: true, result: null } : prev));
    let done = 0;
    let failed = 0;
    for (const item of batch.cases) {
      try {
        await resolveModerationCase(item.id, { decision: batch.decision, manager_feedback: feedback });
        done += 1;
      } catch {
        failed += 1;
      }
    }
    const result = failed === 0
      ? `已处置 ${done} 条`
      : `已处置 ${done} 条，${failed} 条失败（权限或状态已变），请到审批中心复核`;
    setBatch((prev) => (prev ? { ...prev, running: false, result } : prev));
    setPendingTotal((prev) => (prev === null ? prev : Math.max(0, prev - done)));
  }, [batch]);

  const badge = pendingTotal !== null && pendingTotal > 0 ? (
    <span className="rounded-full bg-danger px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
      {pendingTotal > 99 ? "99+" : pendingTotal}
    </span>
  ) : null;

  if (!open) {
    return (
      <div className="sticky top-0 flex h-screen shrink-0 border-l border-line bg-canvas">
        <button
          type="button"
          aria-label="展开治理助手"
          aria-expanded={false}
          onClick={() => setOpen(true)}
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes("text/plain")) return;
            event.preventDefault();
            if (!droppingRef.current) {
              droppingRef.current = true;
              setOpen(true);
              setDragging(true);
            }
          }}
          onDragLeave={() => {
            droppingRef.current = false;
          }}
          className="co-focusable flex w-11 cursor-pointer flex-col items-center gap-3 py-4 text-ink-muted transition-colors duration-150 ease-standard hover:bg-panel hover:text-ink"
        >
          <span className="text-[11px]">◧</span>
          <span className="text-[13px] font-medium [writing-mode:vertical-rl]">治理助手</span>
          {badge}
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="治理助手"
      className="sticky top-0 flex h-screen w-[clamp(320px,25vw,460px)] shrink-0 border-l border-line bg-canvas transition-[width] duration-250 ease-standard"
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("text/plain")) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const prompt = event.dataTransfer.getData("text/plain");
        if (prompt) {
          setDraft(prompt.slice(0, MESSAGE_MAX));
          inputRef.current?.focus();
        }
      }}
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line px-3">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="truncate text-[14px] font-semibold text-ink">治理助手</h2>
            {badge}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => void startBatch()}
              className="co-focusable rounded border border-line px-2 py-1 text-[12px] text-ink-muted transition-colors duration-150 ease-standard hover:bg-panel hover:text-ink"
            >
              全部治理
            </button>
            <button
              type="button"
              aria-label="收起治理助手"
              aria-expanded
              onClick={() => setOpen(false)}
              className="co-focusable rounded px-2 py-1 text-[13px] text-ink-subtle transition-colors duration-150 ease-standard hover:bg-panel hover:text-ink"
            >
              ⟩
            </button>
          </div>
        </header>

        <ol
          ref={listRef}
          aria-label="对话记录"
          className={`flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-3 ${dragging ? "bg-brand/5 outline-2 outline-dashed outline-brand/40" : ""}`}
        >
          {messages.length === 0 ? (
            <li className="text-[12px] leading-relaxed text-ink-subtle">
              把右侧工单卡片拖进来，或直接描述治理方式；说「全部治理」会列出全部待审工单批量处置（执行前需二次确认）。
            </li>
          ) : messages.map((message, index) => (
            <li
              key={`${index}-${message.role}`}
              className={`max-w-[92%] whitespace-pre-wrap rounded-md px-3 py-2 text-[12.5px] ${
                message.role === "user"
                  ? "self-end bg-brand/10 text-ink"
                  : "self-start border border-line bg-panel text-ink"
              }`}
            >
              {message.text === "" && message.role === "assistant" && flow.sending
                ? "正在输入…"
                : message.role === "assistant" ? <MarkdownView content={message.text} /> : message.text}
            </li>
          ))}
        </ol>

        {batch ? (
          <section aria-label="批量治理" className="shrink-0 border-t border-line bg-panel px-3 py-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-semibold text-ink">
                批量治理 · {batch.cases.length} 条待审
              </h3>
              <button
                type="button"
                onClick={() => setBatch(null)}
                className="co-focusable text-[12px] text-ink-subtle hover:text-ink"
              >
                取消
              </button>
            </div>
            {batch.cases.length === 0 ? (
              <p className="mt-2 text-[12px] text-ink-subtle">{batch.result ?? "没有待审工单。"}</p>
            ) : (
              <>
                <ul className="mt-2 max-h-24 overflow-y-auto text-[12px] text-ink-muted">
                  {batch.cases.map((item) => (
                    <li key={item.id} className="truncate">#{item.id} {item.target_type} #{item.target_id} · {item.reason}</li>
                  ))}
                </ul>
                <label className="mt-2 flex items-center gap-2 text-[12px] text-ink-muted">
                  处置方式
                  <select
                    value={batch.decision}
                    onChange={(event) => setBatch((prev) => (prev ? { ...prev, decision: event.target.value } : prev))}
                    className="rounded border border-line bg-canvas px-2 py-1 text-[12px] text-ink"
                  >
                    {BATCH_DECISIONS.map((item) => (
                      <option key={item.value} value={item.value}>{item.label}</option>
                    ))}
                  </select>
                </label>
                <input
                  value={batch.feedback}
                  onChange={(event) => setBatch((prev) => (prev ? { ...prev, feedback: event.target.value } : prev))}
                  aria-label="处置说明"
                  className="mt-2 w-full rounded border border-line px-2 py-1 text-[12px]"
                />
                <button
                  type="button"
                  disabled={batch.running}
                  onClick={() => setConfirmOpen(true)}
                  className="co-focusable mt-2 w-full rounded-md bg-danger px-3 py-2 text-[12.5px] font-medium text-white transition-colors duration-150 ease-standard hover:bg-danger-strong disabled:opacity-60"
                >
                  {batch.running ? "执行中…" : `确认治理全部 ${batch.cases.length} 条`}
                </button>
                {batch.result ? <p role="status" className="mt-2 text-[12px] text-ink-muted">{batch.result}</p> : null}
              </>
            )}
          </section>
        ) : null}

        <div className="shrink-0 border-t border-line px-3 py-3">
          {flow.error !== null ? <p role="alert" className="mb-2 text-[12px] text-danger">{flow.error}</p> : null}
          <div className="flex gap-2">
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value.slice(0, MESSAGE_MAX))}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void handleSend();
                }
              }}
              rows={2}
              aria-label="消息输入"
              placeholder="描述治理方式，或说「全部治理」（Enter 发送）"
              disabled={flow.sending}
              className="min-w-0 flex-1 resize-none rounded border border-line px-2 py-1.5 text-[12.5px]"
            />
            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={!draft.trim() || flow.sending}
              className="co-focusable shrink-0 self-end rounded-md bg-brand px-3 py-2 text-[12.5px] font-medium text-white transition-colors duration-150 ease-standard hover:bg-brand-strong disabled:opacity-60"
            >
              {flow.sending ? "回答中…" : "发送"}
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        danger
        busy={batch?.running ?? false}
        title="批量治理确认"
        description={
          batch
            ? `将对 ${batch.cases.length} 条待审工单执行「${BATCH_DECISIONS.find((item) => item.value === batch.decision)?.label ?? batch.decision}」，不可撤销。`
            : ""
        }
        confirmLabel="确认执行"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void runBatch()}
      />
    </aside>
  );
}
