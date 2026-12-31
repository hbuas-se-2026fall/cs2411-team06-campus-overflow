"use client";

import { useState, type CSSProperties } from "react";

import { listAssistantApplications, reviewCourseAssistant } from "@/api/courses";
import type { AssistantInboxItem } from "@/shared/types/course";
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  Pagination,
  TabNav,
  Textarea,
  Toast,
  UserLine,
  type ToastTone,
} from "@/shared/components";
import { OrnateRuleDivider, ScholarSealMark } from "@/shared/components/EditorialArt";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import {
  ASSISTANT_CERT_COMMENT_MAX_LEN,
  CERT_STATUS,
  type CertStatus,
} from "@/shared/constants/domain";
import { toErrorMessage, useAsyncData } from "@/shared/hooks/useAsyncData";
import { formatRelativeTime } from "@/shared/utils/format";

/**
 * 助教认证审核：研究生助教认证申请的列表与审核。
 * 权限以后端为准：list / review 使用 require_roles("teacher")，管理员按角色继承放行。
 * 教师工作台与 /admin/assistant-certifications 都会渲染本组件；认证助教不显示入口。
 */
const TABS = [
  { key: CERT_STATUS.pending, label: "待审核" },
  { key: CERT_STATUS.approved, label: "已通过" },
  { key: CERT_STATUS.rejected, label: "已驳回" },
];

const EMPTY_TEXT: Record<string, { title: string; description: string }> = {
  [CERT_STATUS.pending]: {
    title: "暂无待审核申请",
    description: "研究生提交助教认证申请后会出现在这里。",
  },
  [CERT_STATUS.approved]: {
    title: "暂无已通过的助教",
    description: "审核通过的申请会保留在这里备查。",
  },
  [CERT_STATUS.rejected]: {
    title: "暂无已驳回的申请",
    description: "被驳回的申请可以重新提交。",
  },
};

const PAGE_SIZE = 20;

export function AssistantCertReviewBoard() {
  const [tab, setTab] = useState<CertStatus>(CERT_STATUS.pending);
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState<{ tone: ToastTone; message: string } | null>(null);
  const [confirm, setConfirm] = useState<{
    item: AssistantInboxItem;
    action: "approve" | "reject";
  } | null>(null);
  const [comment, setComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const state = useAsyncData(
    () => listAssistantApplications({ status: tab, page, page_size: PAGE_SIZE }),
    [tab, page],
  );

  // 关弹窗时一并清空意见：取消/失败后再次打开不应带着上一次输入
  function closeDialog() {
    setConfirm(null);
    setComment("");
  }

  async function handleConfirm(): Promise<void> {
    // 提交中重复点击（或快速双击）直接忽略：保证一次弹窗只发一个审核请求
    if (!confirm || isSubmitting) return;
    setIsSubmitting(true);
    try {
      // 审核意见可选：空串按"未填写"提交（后端 comment 仅入审计日志）
      await reviewCourseAssistant(
        confirm.item.course_id,
        confirm.item.user_id,
        confirm.action,
        comment.trim() || null,
      );
      setToast({
        tone: "success",
        message: confirm.action === "approve" ? "已通过助教认证" : "已驳回该申请",
      });
      closeDialog();
      state.reload();
    } catch (caught) {
      setToast({ tone: "error", message: toErrorMessage(caught) });
      closeDialog();
    } finally {
      setIsSubmitting(false);
    }
  }

  const emptyText = EMPTY_TEXT[tab];
  const pendingCount = tab === CERT_STATUS.pending ? (state.data?.total ?? 0) : 0;

  return (
    <SpotlightSurface
      as="section"
      tone={tab === CERT_STATUS.pending ? "gilded" : "paper"}
      filigree
      className="co-surface co-filigree-card group mt-2 flex flex-col gap-4 p-4 sm:p-5"
    >
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <ScholarSealMark
            tone={tab === CERT_STATUS.approved ? "success" : "brand"}
            label={tab === CERT_STATUS.approved ? "授" : "审"}
            className="size-12"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="co-heading text-[17px] text-ink">助教板块 · 认证审核</h2>
              {pendingCount > 0 ? (
                <span className="co-ribbon-shine inline-flex items-center gap-1.5 rounded-full border border-warning/35 bg-warning-soft px-2.5 py-0.5 text-[11px] font-semibold text-warning-ink">
                  <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-warning text-warning" />
                  {pendingCount} 份待审
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
              研究生提交助教认证申请后在此审核；
              <span className="text-ink">通过后仅授予该课程的助教能力</span>
              （学生端按课程出现入口），驳回后该用户可重新申请。
            </p>
          </div>
        </div>
      </div>

      <OrnateRuleDivider className="relative z-10 -my-1" />

      {toast ? <Toast tone={toast.tone} message={toast.message} onClose={() => setToast(null)} /> : null}

      <div className="relative z-10">
        <TabNav
          tabs={TABS}
          active={tab}
          onChange={(key) => {
            setTab(key as CertStatus);
            setPage(1);
          }}
        />
      </div>

      {state.isLoading ? <LoadingSkeleton variant="list" count={3} /> : null}

      {!state.isLoading && state.error !== null ? (
        <ErrorState message={state.error} onRetry={state.reload} />
      ) : null}

      {!state.isLoading && state.error === null && state.data !== null ? (
        state.data.items.length === 0 ? (
          <EmptyState embedded title={emptyText.title} description={emptyText.description} />
        ) : (
          <>
            <ul className="relative z-10 flex flex-col gap-2.5">
              {state.data.items.map((item, index) => (
                <li
                  key={`${item.course_id}-${item.user_id}`}
                  style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
                  className="co-stagger-in co-card-kinetic flex min-h-[64px] flex-wrap items-center justify-between gap-3 rounded-lg border border-line/90 bg-canvas/90 px-4 py-3 shadow-card"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {tab === CERT_STATUS.approved ? (
                      <ScholarSealMark tone="success" label="✓" className="hidden size-9 sm:inline-grid" />
                    ) : tab === CERT_STATUS.pending ? (
                      <span aria-hidden="true" className="co-pulse-ring size-2 shrink-0 rounded-full bg-warning text-warning" />
                    ) : null}
                    <div className="flex min-w-0 flex-col gap-1">
                      {/* 申请列表接口不含角色字段；能进入本表的人必为学生（后端限学生申请） */}
                      <UserLine userId={item.user_id} nickname={item.username} role="student" />
                      <span className="text-[12px] text-ink-muted">
                        申请课程：{item.course_name}
                      </span>
                      <span className="text-[12px] text-ink-subtle">
                        {item.applied_at ? `申请于 ${formatRelativeTime(item.applied_at)}` : "申请时间未知"}
                      </span>
                    </div>
                  </div>
                  {tab === CERT_STATUS.pending ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <Button variant="ghost" onClick={() => setConfirm({ item, action: "reject" })}>
                        驳回
                      </Button>
                      <Button className="co-btn-sheen" onClick={() => setConfirm({ item, action: "approve" })}>通过</Button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
            <Pagination
              page={state.data.page}
              pageSize={state.data.page_size}
              total={state.data.total}
              onChange={setPage}
              className="relative z-10 mt-1"
            />
          </>
        )
      ) : null}

      <Modal
        open={confirm !== null}
        title={confirm?.action === "reject" ? "驳回该助教认证申请？" : "通过该助教认证申请？"}
        onClose={closeDialog}
        // 提交进行中锁死关闭路径：审核请求无法取消，中途关掉就能再开另一条申请并发提交（并行改状态 + 列表刷新竞态）
        dismissible={!isSubmitting}
        footer={
          <>
            <Button variant="ghost" onClick={closeDialog} disabled={isSubmitting}>
              取消
            </Button>
            <Button
              variant={confirm?.action === "reject" ? "danger" : "primary"}
              isLoading={isSubmitting}
              onClick={() => void handleConfirm()}
            >
              {confirm?.action === "reject" ? "确认驳回" : "确认通过"}
            </Button>
          </>
        }
      >
        <p>
          {confirm?.action === "reject"
            ? `驳回后「${confirm?.item.username ?? ""}」不能获得「${confirm?.item.course_name ?? ""}」的助教能力，可重新提交申请。`
            : `通过后「${confirm?.item.username ?? ""}」立即获得「${confirm?.item.course_name ?? ""}」的助教能力，可在该课程标记推荐回答。`}
        </p>
        <div className="mt-4">
          <Textarea
            label="审核意见（可选）"
            rows={3}
            maxLength={ASSISTANT_CERT_COMMENT_MAX_LEN}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="填写驳回或通过的理由，便于事后追溯"
            hint={`${comment.length}/${ASSISTANT_CERT_COMMENT_MAX_LEN} 字，仅记录在审计日志，不会展示给申请人`}
          />
        </div>
      </Modal>

      {isSubmitting ? (
        <span className="sr-only" role="status">
          正在提交审核结果
        </span>
      ) : null}
    </SpotlightSurface>
  );
}
