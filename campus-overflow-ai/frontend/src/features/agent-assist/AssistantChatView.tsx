"use client";

// AI 课程助手（T-14 端到端接线）：学生端最小聊天入口。
// 请求经 api/agent-chat 封装自动携带当前账号的个人记忆（浏览器隔离），
// 回复经 SSE 流式增量展示；AI 回答仅作建议参考（C-01 口径文案）。
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";

import { Button, ConfirmDialog, ForbiddenNotice, MarkdownView } from "@/shared/components";
import { AiStarburstMark, ObservatoryOrbArt, OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { WebGLArmillaryCanvas } from "@/shared/components/WebGLScenes";
import { useAsyncData } from "@/shared/hooks/useAsyncData";
import { listMemoryEntries } from "@/shared/lib/browser-memory";
import { useSessionStore } from "@/shared/stores/session-store";
import { fetchAgentSandboxes } from "@/api/agent-sandboxes";
import { useBrowserChat } from "@/features/agent-chat/useBrowserChat";
import { useServerChat } from "@/features/agent-chat/useServerChat";
import type { SessionMessage } from "@/features/agent-chat/browser-sessions";
import type { RunStep } from "@/features/agent-chat/run-steps";
import { ServerSessionImport } from "@/features/agent-chat/ServerSessionImport";
import { LearningContextPicker, type LearningContext } from "@/features/agent-chat/LearningContextPicker";
import { GovernanceReportPanel, isBatchGovernanceCommand } from "@/features/admin/GovernanceReportPanel";
import { RunStepList } from "./RunStepList";
import { SandboxCards } from "./SandboxCards";
import { busySandboxKeys } from "./sandbox-usage";

const MESSAGE_MAX = 2000;

/** 浏览器会话与服务端会话共用的聊天视图契约（记忆通知仅浏览器会话提供） */
interface ChatFlow {
  sessions: Array<{ id: string; title: string; messages: SessionMessage[] }>;
  active: { id: string; title: string; messages: SessionMessage[] };
  sending: boolean;
  error: string | null;
  memoryNotice?: string | null;
  /** 本次运行的步骤清单（随 step 事件逐步填充） */
  steps: RunStep[];
  send: (message: string, learningContext?: { course_id?: number; trusted_tag_ids?: number[] }) => Promise<unknown>;
  newSession: () => void | Promise<void>;
  selectSession: (id: string) => void;
  clearSession: () => void | Promise<void>;
  deleteSession?: () => Promise<void>;
}

const subscribeHydration = () => () => undefined;

export type AssistantMode = "student" | "teacher" | "admin";

export function AssistantChatView({ mode }: { mode?: AssistantMode }) {
  const me = useSessionStore((state) => state.me);
  const hydrated = useSyncExternalStore(subscribeHydration, () => true, () => false);
  if (!hydrated) return <p>正在读取本地会话…</p>;
  if (!me) return <p>登录后使用 AI 课程助手。</p>;
  // 路由身份优先：/teacher/assistant 永远显示教学助手，/admin/agent/assistant 永远显示治理助手。
  // 仅靠 me.role 会让会话串号时管理端身份污染教师端标题与服务器会话分支。
  const effectiveMode: AssistantMode =
    mode ?? (me.role === "admin" ? "admin" : me.role === "teacher" ? "teacher" : "student");
  if (effectiveMode === "admin" && me.role !== "admin") return <ForbiddenNotice />;
  return effectiveMode === "admin" ? (
    <ServerChatWindow key={me.id} userId={me.id} mode={effectiveMode} />
  ) : (
    <BrowserChatWindow key={me.id} userId={me.id} mode={effectiveMode} />
  );
}

function BrowserChatWindow({ userId, mode }: { userId: number; mode: AssistantMode }) {
  return <ChatWindow userId={userId} mode={mode} flow={useBrowserChat(userId)} />;
}
function ServerChatWindow({ userId, mode }: { userId: number; mode: AssistantMode }) {
  return <ChatWindow userId={userId} mode={mode} flow={useServerChat(userId)} />;
}
function ChatWindow({ userId, mode, flow }: { userId: number; mode: AssistantMode; flow: ChatFlow }) {
  const { sessions, active, sending, error, memoryNotice, steps, send, newSession, selectSession, clearSession } = flow;
  const messages = active.messages;
  const batchPanel = useRef<{ openBatch: () => void }>(null);
  const [draft, setDraft] = useState("");
  const [learningContext, setLearningContext] = useState<LearningContext>({});
  const role = mode;
  const listRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const memoryCount = role === "admin" ? 0 : listMemoryEntries(userId).length;
  const isAdmin = role === "admin";
  // 沙箱是治理助手的隔离运行环境，接口仅管理员可读
  const sandboxes = useAsyncData(() => (isAdmin ? fetchAgentSandboxes() : Promise.resolve(null)), [isAdmin]);
  // 运行中的步骤点亮它占用的沙箱卡（编排步骤→ROUTER、工具步骤→MUL）
  const sandboxBusyKeys = busySandboxKeys(steps);
  const isObservatoryActive = sending || sandboxBusyKeys.size > 0 || steps.some((step) => step.status === "running");
  // 删除服务器会话：居中组件按钮 + 二次确认对话框（删除类必须确认）
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  async function handleDeleteSession() {
    if (!flow.deleteSession) return;
    setDeleting(true);
    try {
      await flow.deleteSession();
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  // 新消息后滚动到底部
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, steps]);

  async function handleSend() {
    const message = draft.trim();
    if (!message || sending) return;
    setDraft("");
    if (isAdmin && isBatchGovernanceCommand(message) && batchPanel.current) {
      batchPanel.current.openBatch();
      return;
    }
    await send(message, learningContext);
  }

  function prefillPrompt(prompt: string) {
    setDraft(prompt.slice(0, MESSAGE_MAX));
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }

  const sessionControls = (
    <div className={isAdmin ? "flex flex-col gap-2" : "flex flex-wrap gap-2"}>
      <Button className="co-btn-sheen" onClick={() => { newSession(); setDraft(""); setLearningContext({}); }}>
        ＋ 新会话
      </Button>
      {sessions.map((session) => (
        <button
          key={session.id}
          type="button"
          aria-pressed={session.id === active.id}
          onClick={() => { selectSession(session.id); setDraft(""); setLearningContext({}); }}
          className={`co-focusable min-h-10 min-w-0 cursor-pointer truncate rounded-lg border px-3 py-2 text-left text-sm transition-all duration-200 ease-standard ${
            session.id === active.id
              ? "co-tab-active border-brand-line bg-brand-soft font-medium text-brand-strong shadow-card"
              : "border-transparent text-ink-muted hover:border-line/80 hover:bg-panel"
          }`}
          title={session.title}
        >
          {session.title}
        </button>
      ))}
      <button type="button" onClick={clearSession} className="co-focusable min-h-10 cursor-pointer rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink-muted transition-colors hover:border-brand-line hover:bg-panel">
        清空当前会话
      </button>
      {flow.deleteSession ? (
        <div className="flex justify-center">
          <Button
            variant="danger"
            size="sm"
            disabled={sending || deleting || !active.id}
            onClick={() => setConfirmDelete(true)}
          >
            删除当前会话
          </Button>
        </div>
      ) : null}
    </div>
  );

  const messageList = (
    <ol
      ref={listRef}
      aria-label="对话记录"
      className={`flex min-w-0 flex-col gap-4 overflow-y-auto rounded-xl border border-line bg-canvas/90 p-3.5 shadow-card sm:p-5 ${
        isAdmin ? "min-h-44 flex-1" : "max-h-[52dvh] min-h-[240px]"
      }`}
    >
      {messages.length === 0 ? (
        <li className="m-auto flex max-w-[38ch] flex-col items-center py-6 text-center text-sm leading-relaxed text-ink-muted">
          <ObservatoryOrbArt active={isObservatoryActive} className="mb-3 size-20" />
          <span>
            {isAdmin ? "输入治理问题，或从右侧工单生成分析请求。" : "输入课程问题开始对话，例如：帮我梳理死锁的四个必要条件。"}
          </span>
        </li>
      ) : messages.map((message, index) => (
        message.role === "user" ? (
          <li
            key={index}
            style={{ "--co-stagger": Math.min(index, 8) } as CSSProperties}
            className="co-stagger-in max-w-[92%] self-end whitespace-pre-wrap rounded-xl rounded-br-sm border border-brand-line/80 bg-brand-soft px-4 py-3 text-sm leading-relaxed text-brand-strong shadow-card [overflow-wrap:anywhere] sm:max-w-[85%]"
          >
            {message.text}
          </li>
        ) : (
          <li
            key={index}
            style={{ "--co-stagger": Math.min(index, 8) } as CSSProperties}
            className="co-stagger-in co-ai-surface max-w-[92%] self-start whitespace-pre-wrap rounded-xl rounded-bl-sm px-4 py-3 text-sm leading-relaxed text-ink [overflow-wrap:anywhere] sm:max-w-[85%]"
          >
            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-brand-strong">
              <AiStarburstMark className="size-3.5 text-brand" />
              <span>{isAdmin ? "观象台研判" : "AI 学术参考"}</span>
            </div>
            {message.text === "" && sending ? (
              <span className="inline-flex items-center gap-2 text-ink-muted">
                <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-brand text-brand" />
                <span>正在输入…</span>
              </span>
            ) : (
              <MarkdownView content={message.text} />
            )}
          </li>
        )
      ))}
    </ol>
  );

  // 运行步骤 + 沙箱：挂在对话区底部（输入框上方），随本次任务一步步展开
  const stepPanel = (
    <RunStepList
      steps={steps}
      sending={sending}
      idleHint={isAdmin
        ? "发出治理问题后，这里按本次任务的实际步骤逐条展开：拆解 → 检索 → 撰写 → 自检 → 下发。"
        : "发出问题后，这里按本次任务的实际步骤逐条展开。"}
    />
  );

  const composer = (
    <SpotlightSurface
      tone="paper"
      ornateCorners
      className="co-surface co-ornate-frame flex gap-2.5 p-2.5 sm:p-3"
    >
      <textarea
        ref={inputRef}
        value={draft}
        onChange={(event) => setDraft(event.target.value.slice(0, MESSAGE_MAX))}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            void handleSend();
          }
        }}
        placeholder={isAdmin ? "输入治理问题，或拖入工单，按回车发送" : "输入课程问题，按回车发送"}
        rows={2}
        aria-label="消息输入"
        aria-keyshortcuts="Enter Shift+Enter"
        title="按回车发送，按住上档键再按回车换行"
        className="co-field relative z-10 min-h-16 flex-1 resize-none py-2.5"
        disabled={sending}
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes("text/plain")) event.preventDefault();
        }}
        onDrop={(event) => {
          event.preventDefault();
          const prompt = event.dataTransfer.getData("text/plain");
          if (prompt) prefillPrompt(prompt);
        }}
      />
      <Button
        className="co-btn-sheen relative z-10 shrink-0 self-end whitespace-nowrap"
        onClick={() => void handleSend()}
        disabled={!draft.trim() || sending}
      >
        {sending ? "回答中…" : "发送"}
      </Button>
    </SpotlightSurface>
  );

  const notices = (
    <>
      {error !== null ? (
        <p className="text-[13px] text-danger-ink" role="alert">{error}</p>
      ) : null}
      {memoryNotice ? (
        <p className="text-[12px] text-ink-subtle" role="status">{memoryNotice}</p>
      ) : null}
    </>
  );

  const deleteConfirm = (
    <ConfirmDialog
      open={confirmDelete}
      title="删除当前服务器会话？"
      description="删除后不能恢复，确认删除当前会话。"
      confirmLabel="删除"
      danger
      busy={deleting}
      onConfirm={() => { void handleDeleteSession(); }}
      onCancel={() => setConfirmDelete(false)}
    />
  );

  // 治理助手占满整页：会话列表 / 对话区（含运行步骤与沙箱）/ 治理工单报告三栏
  if (isAdmin) {
    return (
      <div className="relative flex h-[calc(100dvh-7rem)] lg:h-[calc(100dvh-4rem)] w-full gap-3 overflow-hidden px-2 py-3 sm:px-4">
        <SpotlightSurface
          as="aside"
          aria-label="会话列表"
          ornateCorners
          className="hidden w-[232px] shrink-0 flex-col gap-3 overflow-y-auto co-surface co-ornate-frame p-3.5 lg:flex"
        >
          <div className="relative z-10 flex items-center justify-between border-b border-line pb-2">
            <h2 className="co-heading text-[16px] text-ink">会话列表</h2>
            <AiStarburstMark className="size-3.5 text-brand" />
          </div>
          <div className="relative z-10 flex flex-col gap-3">
            {sessionControls}
            <p className="text-[12px] leading-relaxed text-ink-subtle">会话与个人记忆保存在服务器私人目录，和中台会话隔离。</p>
            <RunStepList
              steps={steps}
              sending={sending}
              idleHint="发出治理问题后，这次任务的实际步骤会在这里逐条展开。"
            />
            <ServerSessionImport ownerId={userId} />
          </div>
        </SpotlightSurface>

        <section aria-label="对话" className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto co-surface p-3 sm:p-4">
          <SpotlightSurface
            tone="night"
            filigree
            className="co-night-surface co-filigree-card group relative flex shrink-0 flex-wrap items-center justify-between gap-3 overflow-hidden rounded-[16px] px-5 py-4 text-night-ink"
          >
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 opacity-90">
              <WebGLArmillaryCanvas mode="observatory" active={isObservatoryActive} offsetX={0.55} />
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-r from-night via-night/80 to-transparent"
            />
            <div className="relative z-10 min-w-0 flex-1">
              <p className="co-kicker inline-flex items-center gap-1.5 text-highlight">
                <AiStarburstMark className="size-3.5 text-pop-orange" />
                <span>藏书阁 AI 观象台</span>
              </p>
              <h1 className="co-display mt-1 text-2xl text-night-ink">治理助手</h1>
              <p className="mt-1 text-[12px] leading-relaxed text-night-muted">
                回答由 AI 生成、仅作治理参考；右侧工单可交给 AI 分析，实际处置仍须人工审批。
              </p>
            </div>
            <ObservatoryOrbArt active={isObservatoryActive} className="relative z-10 size-14 sm:size-16" />
          </SpotlightSurface>
          <details className="shrink-0 rounded-lg border border-line bg-panel/60 px-3 py-1.5 lg:hidden">
            <summary className="co-focusable cursor-pointer py-1.5 text-[13px] font-semibold text-ink">会话列表与运行步骤</summary>
            <div className="mt-2 space-y-3 pb-2">
              {sessionControls}
              <RunStepList
                steps={steps}
                sending={sending}
                idleHint="发出治理问题后，这次任务的实际步骤会在这里逐条展开。"
              />
            </div>
          </details>
          <div className="flex items-center justify-between gap-2">
            <h2 className="co-heading text-[13px] text-ink">对话记录</h2>
            <span className="text-[11px] text-ink-subtle">{isObservatoryActive ? "观象台运行中" : "待命"}</span>
          </div>
          {messageList}
          <div className="max-lg:order-last">
            <SandboxCards sandbox={sandboxes.data} busyKeys={sandboxBusyKeys} />
          </div>
          {notices}
          <div className="sticky bottom-0 z-10 shrink-0 bg-canvas/95 py-1 backdrop-blur-xs">{composer}</div>
        </section>

        <GovernanceReportPanel ref={batchPanel} onUseCase={prefillPrompt} />
        {deleteConfirm}
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-4 py-5 sm:px-4">
      <SpotlightSurface
        as="section"
        tone="night"
        filigree
        tilt
        className="co-night-surface co-filigree-card group relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-[20px] p-6 text-night-ink sm:p-7"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 opacity-95">
          <WebGLArmillaryCanvas mode="observatory" active={isObservatoryActive} offsetX={0.5} />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-r from-night via-night/80 to-transparent"
        />
        <div className="relative z-10 min-w-0 flex-1">
          <p className="co-kicker inline-flex items-center gap-1.5 text-highlight">
            <AiStarburstMark className="size-3.5 text-pop-orange" />
            <span>藏书阁 AI 观象台</span>
          </p>
          <h1 className="co-display mt-1.5 text-[clamp(26px,3vw,36px)] text-night-ink">
            {role === "teacher" ? "教学助手" : "AI 课程助手"}
          </h1>
          <p className="mt-2 text-pretty text-[13px] leading-relaxed text-night-muted">
            {`回答由 AI 生成、仅作学习参考；${memoryCount > 0
              ? `已有你的 ${memoryCount} 条个人记忆，发送时按索引、摘要、详情逐层选择（在个人中心管理，AI 只读）`
              : "在个人中心保存个人记忆后，回答会参考你的偏好"}。`}
          </p>
        </div>
        <ObservatoryOrbArt active={isObservatoryActive} className="relative z-10 size-16 sm:size-20" />
      </SpotlightSurface>

      <OrnateRuleDivider className="-my-1" />

      <nav aria-label="会话列表">{sessionControls}</nav>
      <p className="text-xs text-ink-subtle">会话保存在此浏览器，按账号隔离；新会话不复制旧历史。</p>
      <LearningContextPicker value={learningContext} onChange={setLearningContext} disabled={sending} canReport={role === "student"} />

      <div className="flex items-center justify-between gap-2">
        <h2 className="co-heading text-[15px] text-ink">对话记录</h2>
        <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-subtle">
          {isObservatoryActive ? (
            <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-brand text-brand" />
          ) : null}
          {isObservatoryActive ? "推理流式响应中" : "已就绪"}
        </span>
      </div>
      {messageList}
      {stepPanel}
      {notices}
      {composer}
      {deleteConfirm}
    </div>
  );
}
