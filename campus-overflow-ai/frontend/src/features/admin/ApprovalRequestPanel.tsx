"use client";
import { GovernanceApprovalV2Panel } from "./GovernanceApprovalV2Panel";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { useSessionStore } from "@/shared/stores/session-store";
import { useApprovalRequest } from "./useApprovalRequest";
import type { ApprovalDraft } from "./approval-request-client";

const noSubscribe = () => () => undefined;
const stateLabels = { waiting: "等待人工审核", completed: "反馈已恢复", rejected: "已拒绝", cancelled: "已取消等待", expired: "等待已过期" };
const targetLabels = { question: "问题", answer: "回答", comment: "评论", user: "用户" };
const currentLabels: Record<string, string> = { ready: "可治理", active: "账号正常", hidden: "已隐藏", deleted: "已删除", missing: "不存在", banned: "已封禁" };
const actionLabels: Record<string, string> = { hide: "隐藏", delete: "删除", warn: "警告", ban_temp: "限时封禁", ban: "永久封禁" };

export function ApprovalRequestPanel() {
  const me = useSessionStore(state => state.me);
  const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
  if (!hydrated || me?.role !== "admin") return null;
  return <ApprovalPanel key={me.id} userId={me.id} />;
}

function ApprovalDraftForm({ draft, change, busy, preview }: {
  draft: ApprovalDraft; change: (draft: ApprovalDraft) => void; busy: boolean; preview: () => void;
}) {
  return <div className="relative z-10 grid gap-3 sm:grid-cols-2">
    <label className="text-sm text-ink">目标类型<select aria-label="目标类型" value={draft.target_type} onChange={event => change({ ...draft,
      target_type: event.target.value, action: event.target.value === "user" ? "warn" : "hide", duration_days: undefined })} className="co-field mt-1 block h-10">
      {Object.entries(targetLabels).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select></label>
    <label className="text-sm text-ink">目标编号<input aria-label="目标编号" type="number" min={1} value={draft.target_id || ""}
      onChange={event => change({ ...draft, target_id: Number(event.target.value) })} className="co-field mt-1 block h-10" /></label>
    <label className="text-sm text-ink">拟执行动作<select aria-label="拟执行动作" value={draft.action} onChange={event => change({ ...draft,
      action: event.target.value, duration_days: event.target.value === "ban_temp" ? 7 : undefined })} className="co-field mt-1 block h-10">
      {(draft.target_type === "user" ? ["warn", "ban_temp", "ban"] : ["hide", "delete"]).map(value => <option key={value} value={value}>{actionLabels[value]}</option>)}
    </select></label>
    {draft.action === "ban_temp" ? <label className="text-sm text-ink">封禁天数<input aria-label="封禁天数" type="number" min={1} max={30} value={draft.duration_days ?? 7}
      onChange={event => change({ ...draft, duration_days: Number(event.target.value) })} className="co-field mt-1 block h-10" /></label> : null}
    <label className="text-sm text-ink sm:col-span-2">治理原因<textarea aria-label="治理原因" maxLength={500} value={draft.reason}
      onChange={event => change({ ...draft, reason: event.target.value })} className="co-field mt-1 block py-2" /></label>
    <button type="button" onClick={preview} disabled={busy || !Number.isInteger(draft.target_id) || draft.target_id < 1 || !draft.reason.trim()}
      className="co-focusable co-card-kinetic cursor-pointer rounded-md border border-line bg-canvas px-3 py-2 text-sm font-medium text-ink hover:border-brand-line hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50">读取现状并预览</button>
  </div>;
}

function ApprovalPanel({ userId }: { userId: number }) {
  const flow = useApprovalRequest(userId);
  return (
    <SpotlightSurface
      as="section"
      aria-label="治理申请"
      ornateCorners
      className="co-surface co-ornate-frame space-y-3 p-4 text-ink tabular-nums sm:p-5"
    >
      <p className="relative z-10 text-sm text-ink-muted">先核对后端现状，再提交待审核工单；实际处置需在原审批中心由管理员确认。</p>
      <ApprovalDraftForm draft={flow.draft} change={flow.updateDraft} busy={flow.busy} preview={() => void flow.loadPreview()} />
      {flow.preview ? (
        <SpotlightSurface tone="gilded" ornateCorners className="co-ai-surface relative z-10 space-y-2 p-3.5 text-sm">
          <p className="relative z-10 font-medium text-ink">后端现状：{currentLabels[flow.preview.current_state] ?? flow.preview.current_state}</p>
          <p className="relative z-10 text-ink-muted">{flow.preview.effect}</p>
          {flow.preview.blocked_reason ? <p className="relative z-10 text-danger-ink">{flow.preview.blocked_reason}</p> : null}
          <button
            type="button"
            disabled={flow.busy || !flow.preview.can_request_approval}
            onClick={() => void flow.submit()}
            className="co-focusable co-btn-sheen relative z-10 cursor-pointer rounded-md border border-transparent bg-brand px-3.5 py-2 text-[13px] font-medium text-white transition-[border-color,background-color,box-shadow] duration-150 ease-standard hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-50"
          >
            提交待审核
          </button>
        </SpotlightSurface>
      ) : null}
      {flow.record ? (
        <div className="relative z-10 space-y-2 rounded-lg border border-line bg-panel/75 p-3.5 text-sm">
          <p>{flow.record.case_id ? `工单 #${flow.record.case_id}；` : "申请已记录；"}默认最多等待 7 天。</p>
          <p className="break-all font-mono text-xs text-ink-subtle">申请标识：{flow.record.request_id}</p>
          {flow.record.case_id ? (
            <Link href={`/admin/moderation/approvals?case_id=${flow.record.case_id}`} className="inline-block font-medium text-brand underline">
              去审批中心处理工单
            </Link>
          ) : null}
          {flow.record.contract_version === 2 ? (
            <GovernanceApprovalV2Panel requestId={flow.record.request_id} />
          ) : flow.wait ? (
            <>
              <p role="status" className="inline-flex items-center gap-2 font-medium text-ink">
                {flow.wait.state === "waiting" ? (
                  <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-warning text-warning" />
                ) : null}
                {stateLabels[flow.wait.state]}
              </p>
              {flow.wait.executed ? <p>后端已执行该动作，不会再次执行。</p> : null}
              {flow.wait.result ? <p>处置结果：{flow.wait.result.resolution ? actionLabels[flow.wait.result.resolution] ?? flow.wait.result.resolution : "未执行"}</p> : null}
              {flow.wait.expires_at ? <p>等待截止：{new Date(flow.wait.expires_at).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}</p> : null}
            </>
          ) : null}
          {flow.record.contract_version !== 2 ? (
            <>
              <p className="text-xs text-ink-subtle">取消等待不会撤销工单或已执行的治理；过期仅停止助手续接。</p>
              <div className="flex flex-wrap gap-2">
                {([[undefined, "核对结果"], ["resume", "恢复反馈"], ["cancel", "取消等待"]] as const).map(([action, text]) => (
                  <button
                    key={text}
                    type="button"
                    disabled={flow.busy || (action !== undefined && flow.wait != null && flow.wait.state !== "waiting")}
                    onClick={() => void flow.refresh(action)}
                    className="co-focusable co-card-kinetic cursor-pointer rounded-md border border-line bg-canvas px-3 py-2 text-ink hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {text}
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>
      ) : null}
      {flow.error ? <p role="alert" className="relative z-10 text-sm text-danger-ink">{flow.error}</p> : null}
      {flow.busy ? <p role="status" className="relative z-10 text-sm text-ink-subtle">正在核对…</p> : null}
    </SpotlightSurface>
  );
}
