"use client";

// 发布问题表单接线（页面控件级设计说明 §2.6）：createQuestion 成功 → 表单 Toast"发布成功"
// → 跳转问题详情；未登录访问已由 src/proxy.ts 拦截
// 标签两段式提交（E-09 两个写入点）：发布接口 tag_ids 仅收已有标签 id（int），
// 新自定义标签名（str）在发布成功后走绑定接口内联创建（后端 QuestionTagBindRequest 二态）
import { useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";

import { JUST_CREATED_QUESTION_KEY } from "@/api/agent-assist";
import { bindQuestionTags, createQuestion } from "@/api/questions";
import { useSessionStore } from "@/shared/stores/session-store";
import { Button } from "@/shared/components";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { BookOpenIcon, SparklesIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { SimilarQuestionsCard } from "@/features/agent-assist/SimilarQuestionsCard";
import { QuestionForm } from "@/features/questions/QuestionForm";
import {
  NEW_QUESTION_DRAFT_KEY,
  saveDraft,
  type QuestionDraftValues,
} from "@/features/questions/draft";
import type { QuestionCreated } from "@/shared/types/question";

const TIPS = [
  "用描述性的问题作标题，一句话说清困惑",
  "补充课程与运行环境，方便对齐上下文",
  "写清复现步骤或粘贴报错信息",
  "添加相关标签，让擅长的人看到",
];

export function NewQuestionPanel({ initialCourseId }: { initialCourseId: number | null }) {
  const router = useRouter();
  const userId = useSessionStore((state) => state.me?.id);
  const draftKey = userId ? `${NEW_QUESTION_DRAFT_KEY}:${userId}` : undefined;
  const [draft, setDraft] = useState<{
    title: string;
    body: string;
    courseId: number | null;
    tagIds: Array<number | string>;
    tagNames: string[];
  }>({
    title: "",
    body: "",
    courseId: initialCourseId,
    tagIds: [],
    tagNames: [],
  });
  const [publishedId, setPublishedId] = useState<number | null>(null);
  const [tagBindFailed, setTagBindFailed] = useState(false);
  return (
    <div className="flex flex-col gap-5">
      {tagBindFailed && publishedId !== null ? (
        <div
          role="alert"
          className="co-stagger-in flex flex-col gap-3 rounded-[14px] border border-warning bg-warning-soft p-4 text-[13px] text-warning-ink shadow-card"
        >
          <p>问题已发布，但部分新标签未能保存。请稍后在问题详情中检查标签，无需重新发布。</p>
          <div>
            <Button onClick={() => router.push(`/questions/${publishedId}`)} className="co-btn-sheen">
              查看问题详情
            </Button>
          </div>
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <SpotlightSurface
            as="section"
            tone="paper"
            ornateCorners
            className="co-surface co-ornate-frame co-stagger-in group relative overflow-hidden p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="co-kicker inline-flex items-center gap-1.5 text-brand">
                <BookOpenIcon className="size-3.5" />
                学术撰稿台
              </span>
              <span className="rounded-full border border-line bg-panel px-2.5 py-0.5 text-[11px] font-medium text-ink-subtle">
                支持 Markdown
              </span>
            </div>
            <OrnateRuleDivider className="mb-5 mt-3" />

            <QuestionForm<QuestionCreated & { tagBindFailed?: boolean }>
              key={draftKey}
              draftKey={draftKey}
              initialValues={{ course_id: initialCourseId }}
              onSubmit={async (values) => {
                const intTagIds = values.tag_ids?.filter((t): t is number => typeof t === "number");
                const newTagNames = values.tag_ids?.filter((t): t is string => typeof t === "string");
                const created = await createQuestion({
                  title: values.title,
                  body: values.body,
                  course_id: values.course_id,
                  tag_ids: intTagIds,
                });
                // 只有当前浏览器会话知道“刚创建”的是哪个问题；实际写标签仍由服务端鉴权。
                try {
                  window.sessionStorage.setItem(JUST_CREATED_QUESTION_KEY, String(created.id));
                } catch {
                  // 浏览器禁用存储不能反过来把已成功的发布显示为失败。
                }
                if (newTagNames && newTagNames.length > 0) {
                  try {
                    await bindQuestionTags(created.id, newTagNames);
                  } catch {
                    // 发布已成功，将绑定失败的提示带到详情页，避免重复发帖。
                    return { ...created, tagBindFailed: true };
                  }
                }
                return created;
              }}
              onSuccess={(created) => {
                if (created.tagBindFailed) {
                  setPublishedId(created.id);
                  setTagBindFailed(true);
                  return;
                }
                router.push(`/questions/${created.id}`);
              }}
              onDraftChange={setDraft}
            />
          </SpotlightSurface>
        </div>

        <aside
          aria-label="发布辅助信息"
          className="min-w-0 lg:col-span-4"
        >
          <div className="flex flex-col gap-4">
            <SimilarQuestionsCard
              questionTitle={draft.title}
              questionBody={draft.body}
              courseId={draft.courseId}
              onNavigate={() => {
                if (draftKey) saveDraft(draftKey, {
                  title: draft.title,
                  content: draft.body,
                  course_id: draft.courseId,
                  tag_ids: draft.tagIds,
                  tag_names: draft.tagNames,
                } satisfies QuestionDraftValues);
              }}
            />
            <SpotlightSurface
              as="section"
              tone="paper"
              ornateCorners
              style={{ "--co-stagger": 1 } as CSSProperties}
              className="co-surface co-ornate-frame co-stagger-in group flex flex-col gap-3 p-5"
            >
              <div className="flex items-center gap-2">
                <span className="inline-flex size-7 items-center justify-center rounded-[8px] border border-brand-line/60 bg-brand-soft text-brand">
                  <SparklesIcon className="size-3.5" />
                </span>
                <h2 className="co-heading text-[16px] text-ink">好问题更容易被解答</h2>
              </div>
              <OrnateRuleDivider />
              <ul className="flex flex-col gap-2.5">
                {TIPS.map((tip, index) => (
                  <li
                    key={tip}
                    style={{ "--co-stagger": index + 1 } as CSSProperties}
                    className="co-stagger-in flex items-start gap-2.5 text-[13px] leading-relaxed text-ink-muted"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-[7px] size-2 shrink-0 rotate-45 border border-brand-line bg-brand-soft"
                    />
                    {tip}
                  </li>
                ))}
              </ul>
            </SpotlightSurface>
          </div>
        </aside>
      </div>
    </div>
  );
}
