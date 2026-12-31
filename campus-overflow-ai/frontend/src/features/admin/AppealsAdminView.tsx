"use client";

// 申诉处理（T-15-D 接真实数据）：状态筛选 + 申诉表 + 弹窗复核。
// 数据源 GET /api/governance/appeals；复核 POST resolve（accepted 撤销处置 /
// rejected 维持），仅显式选择复核结果时提交；结果通知当事人（后端同事务）。
import { useState, type CSSProperties } from "react";

import { fetchAppeals, resolveAppeal } from "@/api/governance";
import {
  Button,
  Modal,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Pagination,
  StatusBadge,
  Select,
  Toast,
  type ToastTone,
} from "@/shared/components";
import { ScaleIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";

const PAGE_SIZE = 20;
import { toErrorMessage, useAsyncData } from "@/shared/hooks/useAsyncData";
import type { AppealItem } from "@/shared/types/governance";

const STATUS_OPTIONS = [
  { value: "all", label: "全部" },
  { value: "pending", label: "待处理" },
  { value: "accepted", label: "已撤销处置" },
  { value: "rejected", label: "已维持处置" },
];

const STATUS_LABELS: Record<string, string> = {
  pending: "待处理", accepted: "已撤销处置", rejected: "已维持处置",
};

export function AppealsAdminView() {
  const [status, setStatus] = useState("pending");
  const [toast, setToast] = useState<{ tone: ToastTone; message: string } | null>(null);
  const [confirming, setConfirming] = useState<AppealItem | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);

  const state = useAsyncData(
    () => fetchAppeals({
      status: status === "all" ? undefined : status,
      page,
      page_size: PAGE_SIZE,
    }),
    [status, page],
  );
  const appeals = state.data?.items ?? [];
  const total = state.data?.total ?? 0;

  async function handleResolve(resolution: "accepted" | "rejected") {
    if (!confirming || busy) return;
    setBusy(true);
    try {
      await resolveAppeal(confirming.id, {
        resolution,
        resolution_note: note.trim() || (resolution === "accepted" ? "复核属实，撤销处置" : "经复核维持原处置"),
      });
      setToast({
        tone: "success",
        message: resolution === "accepted" ? "已撤销处置并通知当事人" : "已维持处置并通知当事人",
      });
      setConfirming(null);
      setNote("");
      state.reload();
    } catch (caught) {
      setToast({ tone: "error", message: toErrorMessage(caught) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <SpotlightSurface
        ornateCorners
        className="co-surface co-ornate-frame flex flex-wrap items-end justify-between gap-3 p-4 sm:p-5"
      >
        <div className="relative z-10">
          <p className="co-kicker inline-flex items-center gap-1.5 text-brand">
            <ScaleIcon className="size-3.5" />
            <span>申诉复核</span>
          </p>
          <h2 className="co-heading mt-1 text-[24px] text-ink">申诉材料</h2>
          <p className="mt-1 text-[13px] text-ink-muted">
            复核被处置用户的申诉，撤销或维持原处置都会通知当事人。
          </p>
        </div>
        <div className="relative z-10 w-full sm:w-[168px]">
          <Select
            label="状态"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            options={STATUS_OPTIONS}
          />
        </div>
      </SpotlightSurface>

      {state.isLoading ? <LoadingSkeleton variant="detail" count={3} /> : null}
      {state.error !== null ? (
        <ErrorState message={state.error} onRetry={state.reload} />
      ) : null}

      {!state.isLoading && state.error === null ? (
        <>
          <SpotlightSurface ornateCorners className="co-surface co-ornate-frame min-w-0 overflow-x-auto">
            <table className="relative z-10 w-full tabular-nums border-collapse text-left max-md:block md:min-w-[760px]">
              <thead className="max-md:sr-only">
                <tr className="border-b border-line bg-panel/85 text-[12px] font-semibold text-ink-muted">
                  <th scope="col" className="py-3 pl-5 pr-4 font-semibold">申诉人</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">关联工单</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">申诉理由</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">提交时间</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">状态</th>
                  <th scope="col" className="py-3 pr-4 font-semibold">操作</th>
                </tr>
              </thead>
              <tbody className="max-md:block">
                {appeals.map((item, index) => (
                  <tr
                    key={item.id}
                    style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
                    className="co-stagger-in max-md:grid max-md:grid-cols-2 max-md:items-center max-md:gap-2 max-md:p-4 max-md:[&>td]:p-0 border-b border-line text-[13px] transition-colors duration-150 ease-standard hover:bg-brand-soft/65"
                  >
                    <td className="py-3 pl-5 pr-4 font-medium text-ink">用户 #{item.user_id}</td>
                    <td className="py-3 pr-4 font-mono text-ink-muted">工单 #{item.case_id}</td>
                    <td className="max-md:col-span-2 max-md:break-words md:max-w-[280px] md:truncate py-3 pr-4" title={item.reason}>
                      {item.reason}
                    </td>
                    <td className="max-md:col-span-2 max-md:text-ink-muted py-3 pr-4">
                      {new Date(item.created_at).toLocaleString("zh-CN")}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4">
                      <span className="inline-flex items-center gap-1.5">
                        {item.status === "pending" ? (
                          <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-warning text-warning" />
                        ) : null}
                        <StatusBadge
                          tone={item.status === "pending" ? "open" : "closed"}
                          label={STATUS_LABELS[item.status] ?? item.status}
                        />
                      </span>
                    </td>
                    <td className="max-md:break-words max-md:text-right py-3 pr-4">
                      {item.status === "pending" ? (
                        <Button
                          variant="ghost"
                          className="min-h-11"
                          onClick={() => {
                            setConfirming(item);
                            setNote("");
                          }}
                        >
                          复核
                        </Button>
                      ) : (
                        <span className="text-ink-subtle">
                          {item.resolution_note ?? "—"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </SpotlightSurface>
          {appeals.length === 0 ? (
            <EmptyState
              title="暂无申诉"
              description="当前筛选条件下没有申诉。被处置用户提交申诉后会出现在此处。"
            />
          ) : (
            <>
              <p className="text-[12px] text-ink-subtle">共 {total} 条</p>
              {total > PAGE_SIZE ? (
                <Pagination page={page} pageSize={PAGE_SIZE} total={total} onChange={setPage} />
              ) : null}
            </>
          )}
        </>
      ) : null}

      {confirming && (
        <Modal
          open
          title={`复核申诉 #${confirming.id}`}
          dismissible={!busy}
          className="max-h-[90dvh] overflow-y-auto"
          onClose={() => setConfirming(null)}
        >
          <p className="mb-3 whitespace-pre-wrap break-words text-ink">{confirming.reason}</p>
          <p className="mb-4 text-ink-muted">撤销处置可能恢复内容或解除封禁。复核结果将通知当事人。</p>
          <label className="text-[13px] font-medium text-ink" htmlFor="appeal-note">
            复核说明（将通知当事人）
          </label>
          <textarea
            id="appeal-note"
            value={note}
            onChange={(event) => setNote(event.target.value.slice(0, 500))}
            placeholder="可选；留空时使用默认文案"
            rows={2}
            className="mt-2 co-field py-2"
            disabled={busy}
          />
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <Button variant="ghost" disabled={busy} onClick={() => setConfirming(null)}>取消</Button>
            <Button disabled={busy} onClick={() => void handleResolve("rejected")}>维持处置</Button>
            <Button variant="danger" disabled={busy} onClick={() => void handleResolve("accepted")}>撤销处置</Button>
          </div>
        </Modal>
      )}
      {toast !== null && (
        <Toast tone={toast.tone} message={toast.message} onClose={() => setToast(null)} />
      )}
    </div>
  );
}
