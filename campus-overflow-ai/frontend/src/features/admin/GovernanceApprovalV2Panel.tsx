"use client";
import { useState } from "react";
import { Button, ConfirmDialog } from "@/shared/components";
import { ShieldCheckIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import type { GovernanceApprovalV2 } from "@/api/governance-v2";
import { useGovernanceApprovalV2 } from "./useGovernanceApprovalV2";

const actions: Record<string, string> = { hide: "隐藏", delete: "删除", warn: "警告", ban: "永久封禁", ban_temp: "限期封禁" };
const targets: Record<string, string> = { question: "问题", answer: "回答", comment: "评论", user: "用户" };
export function approvalStateText(item: GovernanceApprovalV2): string {
  if (item.executed) return "后端已执行，回执已保存";
  if (item.execution_state === "result_unknown" || item.continuation?.outcome === "result_unknown") return "结果待核对，请勿重复处置";
  if (item.status === "approved") return item.execution_state === "claimed" ? "后台已领取，正在核对或执行" : "已批准，等待后台执行";
  const labels: Record<string, string> = { pending: "等待管理员批准", rejected: "已拒绝", cancelled: "已取消", expired: "已过期", invalidated: "目标或批准已失效，请重新预览", blocked: "权限或来源校验未通过，已阻断" };
  return labels[item.status] ?? "请核对状态";
}
export function GovernanceApprovalV2Panel({ requestId }: { requestId: string }) {
  const flow = useGovernanceApprovalV2(requestId);
  const [note, setNote] = useState("");
  const [confirmation, setConfirmation] = useState<{ owner: number; item: GovernanceApprovalV2; operation: "approve" | "reject" | "cancel" } | null>(null);
  const item = flow.item;
  if (flow.owner === undefined) return <p>请使用管理员账号登录后审核。</p>;
  const call = item?.frozen_call;
  const review = confirmation?.item.frozen_call;
  const unknown = item?.execution_state === "result_unknown" || item?.continuation?.outcome === "result_unknown";
  const awaitingAction = item !== null && (item.status === "pending" || (item.status === "approved" && !item.executed));
  return (
    <SpotlightSurface
      as="section"
      aria-label="版本化治理审批"
      tone="gilded"
      filigree
      className="co-ai-surface co-filigree-card group space-y-3 p-4 text-sm leading-relaxed tabular-nums [overflow-wrap:anywhere] sm:p-5"
    >
      <div className="relative z-10 flex items-center justify-between gap-2 border-b border-brand-line/60 pb-2.5">
        <h3 className="co-heading flex items-center gap-2 text-ink">
          <ShieldCheckIcon className="size-4 text-brand" />
          <span>单次治理调用审核</span>
        </h3>
        {awaitingAction ? (
          <span className="co-ribbon-shine inline-flex items-center gap-1.5 rounded-full border border-warning/35 bg-warning-soft px-2.5 py-0.5 text-[11px] font-medium text-warning-ink">
            <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-warning text-warning" />
            冻结审批单
          </span>
        ) : null}
      </div>
      {item && call ? (
        <div className="relative z-10 space-y-2.5">
          <p role="status" className="inline-flex items-center gap-2 rounded-md border border-brand-line/60 bg-canvas/90 px-3 py-1.5 font-medium text-ink">
            {awaitingAction ? (
              <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-brand text-brand" />
            ) : null}
            <span>{approvalStateText(item)}</span>
          </p>
          <p className="font-medium text-ink">
            目标：{targets[call.target_type] ?? call.target_type} #{call.target_id}；动作：{actions[call.action] ?? call.action}{call.duration_days ? `，${call.duration_days} 天` : ""}
          </p>
          <p className="text-ink-muted">原因：{call.reason}</p>
          <p className="text-sm text-ink-muted">
            影响：{call.action === "warn" ? "向该用户发送治理警告。" : call.target_type === "user" ? "限制该用户的账号使用。" : "改变该内容的可见性或删除状态。"}本次批准只适用于这一冻结动作。
          </p>
          <p className="text-sm text-ink-subtle">
            批准人：{item.approved_by ? `管理员 #${item.approved_by}` : "尚未批准"}；有效期：{new Date(item.expires_at).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" })}
          </p>
          {item.execution_id ? <p className="break-all font-mono text-xs text-ink-subtle">执行标识：{item.execution_id}</p> : null}
          <details className="break-all rounded-md border border-line/80 bg-canvas/80 px-3 py-2 text-xs text-ink-muted">
            <summary className="co-focusable cursor-pointer font-medium text-ink">冻结参数校验信息</summary>
            <div className="mt-1.5 space-y-1 font-mono">
              <p>工具：{call.tool_name}</p>
              <p>参数哈希：{item.args_hash}</p>
              <p>目标版本：{call.expected_version}</p>
            </div>
          </details>
          {item.status === "pending" ? (
            <label className="block text-sm text-ink">
              审核说明
              <textarea aria-label="审核说明" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="co-field mt-1 block py-2" />
            </label>
          ) : null}
          {item.status === "pending" || (item.status === "approved" && !unknown) ? (
            <div className="flex flex-wrap gap-2">
              {item.status === "pending" ? (
                <>
                  <Button className="co-btn-sheen" disabled={flow.busy} onClick={() => setConfirmation({ owner: flow.owner!, item, operation: "approve" })}>
                    批准此动作
                  </Button>
                  <Button variant="ghost" disabled={flow.busy} onClick={() => setConfirmation({ owner: flow.owner!, item, operation: "reject" })}>
                    拒绝此动作
                  </Button>
                </>
              ) : null}
              {(item.status === "pending" || item.status === "approved") && !unknown ? (
                <Button variant="ghost" disabled={flow.busy} onClick={() => setConfirmation({ owner: flow.owner!, item, operation: "cancel" })}>
                  取消待执行动作
                </Button>
              ) : null}
            </div>
          ) : null}
          <p className="text-xs text-ink-subtle">批准成功只代表后台获得本次授权；是否完成以后端执行状态为准。已进入执行事务的动作可能无法取消。</p>
        </div>
      ) : (
        <p className="relative z-10 text-ink-subtle">正在读取后端冻结清单…</p>
      )}
      <div className="relative z-10">
        <Button variant="ghost" disabled={flow.busy} onClick={() => void flow.refresh()}>核对执行状态</Button>
      </div>
      {flow.error ? <p role="alert" className="relative z-10 text-sm font-semibold text-danger-ink">{flow.error}</p> : null}
      {confirmation && review && confirmation.owner === flow.owner && confirmation.item.request_id === requestId ? (
        <ConfirmDialog
          open
          busy={flow.busy}
          danger
          title={confirmation.operation === "approve" ? "批准冻结治理动作" : confirmation.operation === "reject" ? "拒绝治理动作" : "取消待执行动作"}
          description={`${targets[review.target_type] ?? review.target_type} #${review.target_id}：${actions[review.action] ?? review.action}${review.duration_days ? ` ${review.duration_days} 天` : ""}。${confirmation.operation === "approve" ? "确认后仅放行这一次调用，后台复核后执行。" : "该操作不撤销已经执行的治理。"}`}
          confirmLabel={confirmation.operation === "approve" ? "确认批准" : "确认"}
          onCancel={() => setConfirmation(null)}
          onConfirm={() => {
            const selected = confirmation;
            if (!selected) return;
            // 请求结束再关弹窗：busy 期间 ConfirmDialog 禁用按钮并锁 ESC，避免并发处置
            void flow
              .decide(selected.item, selected.operation, note.trim() || "管理员已核对冻结清单")
              .finally(() => setConfirmation(null));
          }}
        />
      ) : null}
    </SpotlightSurface>
  );
}
