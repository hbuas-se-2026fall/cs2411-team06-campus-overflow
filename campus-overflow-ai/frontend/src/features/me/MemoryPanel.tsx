"use client";

// 个人记忆金库（T-14 M-01，AG-R04/Q-10）：当前登录账号的浏览器记忆
// 列表 / 新增 / 单条删除 / 全部清空（二次确认）。敏感内容写入被拦截（X-06）。
import { useEffect, useState, type CSSProperties } from "react";

import {
  clearMemoryEntries,
  addMemoryEntry,
  removeMemoryEntry,
  listMemoryEntries,
  isMemoryAutoUpdateEnabled,
  setMemoryAutoUpdateEnabled,
} from "@/shared/lib/browser-memory";
import { Button, ConfirmDialog } from "@/shared/components";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { ShieldCheckIcon, SparklesIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { useSessionStore } from "@/shared/stores/session-store";
import type { MemoryEntry } from "@/shared/lib/browser-memory";
import { ServerMemoryPanel } from "./ServerMemoryPanel";

export function MemoryPanel() {
  const me = useSessionStore(state => state.me);
  return me?.role === "admin" ? <ServerMemoryPanel key={me.id} ownerId={me.id} /> : <BrowserMemoryPanel key={me?.id} />;
}

function BrowserMemoryPanel() {
  const me = useSessionStore((state) => state.me);
  const [entries, setEntries] = useState<MemoryEntry[] | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [autoUpdate, setAutoUpdate] = useState<boolean | null>(null);

  const userId = me?.id;
  // 账号命名空间在挂载后异步读取，避免 SSR 水合不一致与 effect 同步级联渲染
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      if (userId === undefined) {
        setEntries(null);
        setAutoUpdate(null);
        return;
      }
      setEntries(listMemoryEntries(userId));
      setAutoUpdate(isMemoryAutoUpdateEnabled(userId));
    });
    return () => {
      active = false;
    };
  }, [userId]);

  if (userId === undefined) {
    return null; // 未登录不渲染（/me 页本身有守卫，此处兜底）
  }

  function handleAdd() {
    if (userId === undefined) return;
    const result = addMemoryEntry(userId, draft);
    if (!result.ok) {
      setError(result.reason);
      return;
    }
    setError(null);
    setDraft("");
    setEntries(result.entries);
  }

  function handleRemove(entryId: string) {
    if (userId === undefined) return;
    setEntries(removeMemoryEntry(userId, entryId));
  }

  function handleClearAll() {
    if (userId === undefined) return;
    clearMemoryEntries(userId);
    setEntries([]);
    setConfirmingClear(false);
  }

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
            <p className="co-kicker text-brand">记忆金库</p>
            <div className="flex items-center gap-2">
              <h3 className="co-heading text-[18px] text-ink">个人记忆</h3>
              <span className="co-number-rise rounded-full border border-line bg-panel px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-ink-muted">
                {entries?.length ?? 0} 条
              </span>
            </div>
          </div>
        </div>
        {entries !== null && entries.length > 0 ? (
          <Button variant="ghost" onClick={() => setConfirmingClear(true)}>
            全部清空
          </Button>
        ) : null}
      </div>

      <OrnateRuleDivider className="my-3.5" />

      <p className="flex items-start gap-2 text-[12px] leading-relaxed text-ink-subtle">
        <ShieldCheckIcon className="mt-0.5 size-3.5 shrink-0 text-success" />
        <span>仅保存在本浏览器中、按账号隔离，AI 对话时作为偏好参考；不云同步，他人不可见。</span>
      </p>

      <label className="mt-3 flex cursor-pointer items-center gap-2.5 rounded-[10px] border border-line/80 bg-highlight-soft/65 px-3 py-2 text-[13px] text-ink transition-colors hover:border-brand-line/70">
        <input
          type="checkbox"
          className="co-focusable h-3.5 w-3.5 accent-brand"
          checked={autoUpdate ?? false}
          onChange={(event) => {
            if (userId === undefined) return;
            setMemoryAutoUpdateEnabled(userId, event.target.checked);
            setAutoUpdate(event.target.checked);
          }}
        />
        AI 自动更新记忆（回答后只保存非敏感的长期偏好，可随时关闭）
      </label>

      {entries !== null && entries.length > 0 ? (
        <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {entries.map((entry, index) => (
            <li
              key={entry.id}
              style={{ "--co-stagger": Math.min(index, 10) } as CSSProperties}
              className="co-stagger-in co-card-kinetic flex items-start gap-2.5 rounded-[12px] border border-line/85 bg-panel/60 px-3.5 py-2.5 text-[13px]"
            >
              <span
                aria-hidden="true"
                className="mt-1.5 size-1.5 shrink-0 rotate-45 bg-pop-orange"
              />
              <span className="min-w-0 flex-1 break-words leading-relaxed text-ink">
                {entry.content}
              </span>
              <button
                type="button"
                className="co-focusable shrink-0 cursor-pointer rounded-[6px] border border-line bg-canvas px-2 py-0.5 text-[11px] font-bold text-danger-ink transition-colors hover:border-danger-line hover:bg-danger-soft"
                onClick={() => handleRemove(entry.id)}
              >
                删除
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-[10px] border border-dashed border-line bg-panel/45 px-4 py-3 text-[13px] text-ink-subtle">
          暂无记忆。可保存学习偏好或课程上下文，AI 建议会参考它们。
        </p>
      )}

      <div className="mt-4 flex gap-2">
        <input
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value.slice(0, 500));
            setError(null);
          }}
          placeholder="新增记忆（如：我偏好简洁的回答）"
          className="co-field co-focusable py-2 text-[13px]"
          aria-label="新增记忆内容"
        />
        <Button variant="ghost" onClick={() => handleAdd()} disabled={!draft.trim()} className="co-btn-sheen shrink-0">
          添加
        </Button>
      </div>
      {error !== null ? (
        <p className="mt-2 rounded-[8px] border border-danger-line bg-danger-soft px-3 py-1.5 text-[12px] text-danger-ink" role="alert">
          {error}
        </p>
      ) : null}

      {confirmingClear ? (
        <ConfirmDialog
          open
          danger
          title="清空全部个人记忆"
          description="清空后这些记忆不再参与 AI 请求与建议，且无法恢复。仅影响当前账号在本浏览器的记忆。"
          confirmLabel="确认清空"
          onConfirm={() => handleClearAll()}
          onCancel={() => setConfirmingClear(false)}
        />
      ) : null}
    </SpotlightSurface>
  );
}
