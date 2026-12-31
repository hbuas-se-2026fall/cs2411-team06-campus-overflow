"use client";
import { useState } from "react";
import { Button, ConfirmDialog } from "@/shared/components";
import { InboxIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { readBrowserSessions } from "./browser-sessions";
import { createServerContextStore } from "./server-sessions";

export function ServerSessionImport({ ownerId }: { ownerId: number }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const legacy = readBrowserSessions(ownerId);
  if (!legacy.length) return null;
  const run = async () => {
    setBusy(true); setConfirm(false);
    try {
      const store = createServerContextStore(ownerId);
      for (const session of legacy) await store.createSession({ title: session.title, messages: session.messages }, session.id);
      setMessage("导入成功。刷新可查看服务器会话；旧浏览器副本尚未删除。");
    } catch (caught) { setMessage(caught instanceof Error ? caught.message : "导入未完成，重试会跳过已导入会话"); }
    finally { setBusy(false); }
  };
  return (
    <SpotlightSurface
      as="aside"
      ornateCorners
      className="co-surface co-ornate-frame space-y-3 bg-panel/75 p-3.5 text-[13px] leading-relaxed tabular-nums [overflow-wrap:anywhere]"
    >
      <div className="relative z-10 flex items-start gap-2 text-ink">
        <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-md bg-brand-soft text-brand">
          <InboxIcon className="size-3.5" />
        </span>
        <p className="text-[12.5px] leading-relaxed text-ink-muted">
          检测到 {legacy.length} 个旧浏览器会话，尚未自动上传。
        </p>
      </div>
      <details className="relative z-10 rounded-md border border-line/80 bg-canvas/80 px-2.5 py-1.5">
        <summary className="co-focusable cursor-pointer py-1 text-[12px] font-medium text-brand hover:text-brand-strong">
          查看待导入会话
        </summary>
        <div className="mt-1 space-y-1.5 border-t border-line/70 pt-1.5">
          {legacy.map((session) => (
            <details key={session.id} className="rounded bg-panel/60 px-2 py-1">
              <summary className="co-focusable cursor-pointer py-0.5 text-[12px] text-brand">
                {session.title}（{session.messages.length} 条消息）
              </summary>
              <div className="mt-1 space-y-1 text-[11.5px] text-ink-muted">
                {session.messages.map((item, index) => (
                  <p key={index}>
                    {item.role === "user" ? "我" : "助手"}：{item.text}
                  </p>
                ))}
              </div>
            </details>
          ))}
        </div>
      </details>
      <Button size="sm" className="co-btn-sheen relative z-10 w-full" disabled={busy} onClick={() => setConfirm(true)}>
        导入旧浏览器会话
      </Button>
      {message ? <p role="status" className="relative z-10 text-[12px] text-success-ink">{message}</p> : null}
      {confirm ? (
        <ConfirmDialog
          open
          title="导入旧浏览器会话"
          description="将上方会话上传到本账号服务器私人目录；重复导入不重复创建，不删除本地副本。"
          confirmLabel="确认导入"
          onConfirm={() => void run()}
          onCancel={() => setConfirm(false)}
        />
      ) : null}
    </SpotlightSurface>
  );
}
