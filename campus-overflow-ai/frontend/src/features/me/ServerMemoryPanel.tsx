"use client";

import { useEffect, useState, type CSSProperties } from "react";

import { Button, ConfirmDialog } from "@/shared/components";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { ShieldCheckIcon, SparklesIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { MEMORY_CHANGED_EVENT, listMemoryEntries, isSensitiveContent } from "@/shared/lib/browser-memory";
import { createServerContextStore, type ServerMemory } from "@/features/agent-chat/server-sessions";
import { uid } from "@/shared/utils/uid";

export function ServerMemoryPanel({ ownerId }: { ownerId: number }) {
  const [document, setDocument] = useState<ServerMemory | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<"clear" | "import" | null>(null);

  useEffect(() => {
    const abort = new AbortController();
    createServerContextStore(ownerId, abort.signal).memory().then(setDocument).catch(() => {
      if (!abort.signal.aborted) setError("服务端记忆暂不可用，请刷新重试");
    });
    return () => abort.abort();
  }, [ownerId]);

  const update = async (entries: ServerMemory["entries"]) => {
    if (!document || busy) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await createServerContextStore(ownerId).writeMemory({
        version: document.version,
        entries,
      });
      setDocument(saved);
      setDraft("");
      setConfirm(null);
      window.dispatchEvent(new CustomEvent(MEMORY_CHANGED_EVENT, { detail: { userId: ownerId } }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "保存失败，请刷新后重试");
    } finally {
      setBusy(false);
    }
  };

  const add = () => {
    const content = draft.trim();
    if (!content || content.length > 500 || isSensitiveContent(content)) {
      setError("内容为空、过长或包含敏感信息");
      return;
    }
    if (document?.entries.some((entry) => entry.content === content)) {
      setError("该记忆已存在");
      return;
    }
    void update([...(document?.entries ?? []), { id: uid(), content, created_at: new Date().toISOString() }]);
  };

  const legacy = listMemoryEntries(ownerId);
  const importLegacy = () => {
    const existing = document?.entries ?? [];
    void update([
      ...existing,
      ...legacy.filter((entry) => !existing.some((item) => item.id === entry.id || item.content === entry.content)),
    ]);
  };

  const entries = document?.entries ?? [];

  return (
    <SpotlightSurface
      as="section"
      id="memory"
      aria-label="个人记忆"
      tone="paper"
      ornateCorners
      className="co-surface co-ornate-frame group relative overflow-hidden p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-8 items-center justify-center rounded-[10px] border border-brand-line/70 bg-brand-soft text-brand shadow-card">
            <SparklesIcon className="size-4" />
          </span>
          <div>
            <p className="co-kicker text-brand">服务端记忆金库</p>
            <div className="flex items-center gap-2">
              <h3 className="co-heading text-[18px] text-ink">个人记忆</h3>
              <span className="co-number-rise rounded-full border border-line bg-panel px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-ink-muted">
                {entries.length} 条
              </span>
            </div>
          </div>
        </div>
        <Button
          variant="ghost"
          disabled={busy || !entries.length}
          onClick={() => setConfirm("clear")}
        >
          全部清空
        </Button>
      </div>

      <OrnateRuleDivider className="my-3.5" />

      <p className="flex items-start gap-2 text-[13px] leading-relaxed text-ink-subtle">
        <ShieldCheckIcon className="mt-0.5 size-4 shrink-0 text-success" />
        <span>保存到服务器私人目录，按账号隔离；中台会话不能读取。AI只读，清空后不再参与后续请求。</span>
      </p>

      {entries.length > 0 ? (
        <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {entries.map((entry, index) => (
            <li
              key={entry.id}
              style={{ "--co-stagger": Math.min(index, 10) } as CSSProperties}
              className="co-stagger-in co-card-kinetic flex items-start justify-between gap-3 rounded-[12px] border border-line/85 bg-panel/65 px-3.5 py-2.5 text-[13px]"
            >
              <span className="min-w-0 flex-1 break-words leading-relaxed text-ink">
                {entry.content}
              </span>
              <button
                type="button"
                className="co-focusable shrink-0 cursor-pointer rounded-[6px] border border-line bg-canvas px-2 py-0.5 text-[11px] font-bold text-danger-ink transition-colors hover:border-danger-line hover:bg-danger-soft disabled:cursor-not-allowed disabled:opacity-50"
                disabled={busy}
                onClick={() => void update(entries.filter((item) => item.id !== entry.id))}
              >
                删除
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <input
          aria-label="新增记忆内容"
          placeholder="输入需长期记住的工作偏好（最多 500 字）"
          className="co-field co-focusable min-w-0 flex-1 py-2 text-[13px]"
          value={draft}
          maxLength={500}
          onChange={(e) => setDraft(e.target.value)}
        />
        <Button
          disabled={busy || !document || !draft.trim()}
          onClick={add}
          className="co-btn-sheen shrink-0"
        >
          添加
        </Button>
      </div>

      {legacy.length > 0 ? (
        <div className="mt-4 space-y-2 rounded-[12px] border border-brand-line/70 bg-highlight-soft/75 p-3.5 text-sm">
          <p className="text-[13px] text-ink-muted">
            检测到旧浏览器记忆，尚未上传。导入成功后可自行清理旧副本。
          </p>
          <details className="rounded-[8px] border border-line/70 bg-canvas/75 px-3 py-2 text-[13px]">
            <summary className="cursor-pointer font-medium text-ink">
              查看待导入的 {legacy.length} 条记忆
            </summary>
            <div className="mt-2 space-y-1 text-ink-muted">
              {legacy.map((entry) => (
                <p key={entry.id}>{entry.content}</p>
              ))}
            </div>
          </details>
          <Button disabled={busy || !document} onClick={() => setConfirm("import")} className="co-btn-sheen">
            导入旧浏览器记忆
          </Button>
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-[8px] border border-danger-line bg-danger-soft px-3 py-2 text-[12px] text-danger-ink"
        >
          {error}
        </p>
      ) : null}

      {confirm ? (
        <ConfirmDialog
          open
          title={confirm === "clear" ? "清空服务器个人记忆" : "导入浏览器记忆"}
          description={
            confirm === "clear"
              ? "仅清空本人服务器记忆，完成后不再注入回答。"
              : "将上方列出的旧记忆上传到本人服务器目录，重复条目跳过；不会自动删除本地副本。"
          }
          confirmLabel="确认"
          onCancel={() => setConfirm(null)}
          onConfirm={() => (confirm === "clear" ? void update([]) : importLegacy())}
        />
      ) : null}
    </SpotlightSurface>
  );
}
