"use client";

// 编辑问题面板（页面控件级设计说明 §2.8）：复用 QuestionForm 预填标题/正文/课程/标签；
// 后端 PATCH /questions/{id} 仅收 title/body 且仅作者可调用 → 课程/标签锁定只读，
// 删除走 ConfirmDialog 二次确认（作者或管理员）→ 成功回广场
import { useEffect, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { deleteQuestion, getQuestion, updateQuestion } from "@/api/questions";
import { ApiError } from "@/api/client";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
} from "@/shared/components";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { BookOpenIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { useSessionStore } from "@/shared/stores/session-store";
import { toErrorMessage } from "@/shared/hooks/useAsyncData";
import type { QuestionDetail, QuestionRecord } from "@/shared/types/question";

import { QuestionForm } from "./QuestionForm";

type EditFailure = "notfound" | "generic";

export function EditQuestionPanel({ questionId }: { questionId: number }) {
  const router = useRouter();
  const me = useSessionStore((state) => state.me);
  const sessionStatus = useSessionStore((state) => state.status);

  const [question, setQuestion] = useState<QuestionDetail | null>(null);
  const [failure, setFailure] = useState<EditFailure | null>(null);
  const [failureMessage, setFailureMessage] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getQuestion(questionId)
      .then((data) => {
        if (active) setQuestion(data);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.code === 404) {
          setFailure("notfound");
        } else {
          setFailure("generic");
          setFailureMessage(toErrorMessage(caught));
        }
      });
    return () => {
      active = false;
    };
  }, [questionId, reloadToken]);

  async function handleDelete(): Promise<void> {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteQuestion(questionId);
      setIsDeleteDialogOpen(false);
      router.push("/");
    } catch (caught) {
      // 删除失败（如 403）留在编辑页展示原因
      setDeleteError(toErrorMessage(caught));
      setIsDeleteDialogOpen(false);
    } finally {
      setIsDeleting(false);
    }
  }

  if (failure === "notfound") {
    return (
      <EmptyState
        title="内容不存在或已删除"
        description="该问题可能已被作者删除，或链接有误。"
        actionLabel="返回问题详情"
        onAction={() => router.push(`/questions/${questionId}`)}
      />
    );
  }
  if (failure === "generic") {
    return (
      <ErrorState
        message={failureMessage}
        onRetry={() => {
          setFailure(null);
          setReloadToken((token) => token + 1);
        }}
      />
    );
  }
  if (question === null) {
    return <LoadingSkeleton variant="detail" count={2} />;
  }

  // 后端 PATCH 仅作者可编辑（管理员也只有删除权），与详情页作者判定口径一致
  const isAuthor = me?.username === question.author;
  if (!isAuthor) {
    // session 尚在加载（middleware 已保证有 token）→ 等待，避免误判 403
    if (sessionStatus === "loading") {
      return <LoadingSkeleton variant="detail" count={2} />;
    }
    return (
      <div className="flex flex-col gap-3">
        <ErrorState message="只有作者可以编辑该问题" />
        <Link
          href={`/questions/${questionId}`}
          className="co-focusable self-start text-[13px] text-ink-muted underline-offset-2 transition-colors duration-150 ease-standard hover:text-ink hover:underline"
        >
          返回问题详情
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <nav aria-label="面包屑" className="text-[13px] text-ink-subtle">
        <Link
          href={`/questions/${questionId}`}
          className="co-focusable transition-colors duration-150 ease-standard hover:text-brand"
        >
          问题详情
        </Link>
        <span className="mx-1.5">/</span>
        <span className="font-medium text-ink-muted">编辑</span>
      </nav>

      <PageHeader
        kicker="编辑问题"
        title="编辑问题"
        description="仅可修改标题与正文；课程与标签在发布后锁定。"
      />

      <SpotlightSurface
        as="section"
        tone="paper"
        ornateCorners
        className="co-surface co-ornate-frame co-stagger-in group relative overflow-hidden p-5 sm:p-6"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="co-kicker inline-flex items-center gap-1.5 text-brand">
            <BookOpenIcon className="size-3.5" />
            修订工作台
          </span>
          <span className="rounded-full border border-line bg-panel px-2.5 py-0.5 text-[11px] font-medium text-ink-subtle">
            支持 Markdown
          </span>
        </div>
        <OrnateRuleDivider className="mb-5 mt-3" />

        <QuestionForm<QuestionRecord>
          draftKey={`co_draft_edit_question_${questionId}`}
          lockCourse
          lockTags
          initialValues={{
            title: question.title,
            content: question.body,
            course_id: question.course_id,
            tags: question.tags.map((tag) => ({ id: tag.id, name: tag.name })),
          }}
          submitLabel="保存修改"
          pendingLabel="保存中…"
          successToast="修改已保存"
          onSubmit={(values) =>
            updateQuestion(questionId, { title: values.title, body: values.body })
          }
          onSuccess={() => router.push(`/questions/${questionId}`)}
          onCancel={() => router.push(`/questions/${questionId}`)}
        />
      </SpotlightSurface>

      <div
        style={{ "--co-stagger": 1 } as CSSProperties}
        className="co-stagger-in flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-danger-line/80 bg-danger-soft/45 px-5 py-4"
      >
        <div className="min-w-0">
          <p className="text-[13px] font-semibold text-danger-ink">危险操作</p>
          <p className="mt-0.5 text-[12px] text-ink-muted">
            删除后问题与全部回答将不再可见，操作不可撤销。
          </p>
          {deleteError ? (
            <p className="mt-2 text-[12px] font-medium text-danger-ink" role="alert">
              {deleteError}
            </p>
          ) : null}
        </div>
        <Button variant="danger" onClick={() => setIsDeleteDialogOpen(true)}>
          删除问题
        </Button>
      </div>

      <ConfirmDialog
        open={isDeleteDialogOpen}
        busy={isDeleting}
        danger
        title="确认删除该问题？"
        description="删除后问题与全部回答将不再可见，此操作无法撤销。"
        confirmLabel={isDeleting ? "删除中…" : "确认删除"}
        onConfirm={handleDelete}
        onCancel={() => setIsDeleteDialogOpen(false)}
      />
    </div>
  );
}
