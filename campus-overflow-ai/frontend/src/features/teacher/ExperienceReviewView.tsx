"use client";

import { useState } from "react";

import { fetchExperienceProposals, reviewExperience } from "@/api/experiences";
import { Button, ErrorState, LoadingSkeleton, PageHeader } from "@/shared/components";
import { toErrorMessage, useAsyncData } from "@/shared/hooks/useAsyncData";

const STATUS_TEXT = { pending: "待教师确认", published: "已发布", rejected: "已拒绝", withdrawn: "已撤回" };
const STATUS_TONE: Record<string, string> = {
  pending: "bg-warning-soft text-warning-ink",
  published: "bg-success-soft text-success-ink",
  rejected: "bg-danger-soft text-danger-ink",
  withdrawn: "bg-panel text-ink-muted",
};

export function ExperienceReviewView({ courseId }: { courseId: number }) {
  const listing = useAsyncData(() => fetchExperienceProposals(courseId), [courseId]);
  const [busy, setBusy] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const decide = async (id: number, action: "publish" | "reject" | "withdraw") => {
    setBusy(id); setMessage(""); setError("");
    try {
      await reviewExperience(id, action);
      setMessage("经验状态已更新");
      listing.reload();
    } catch (caught) { setError(toErrorMessage(caught)); }
    finally { setBusy(null); }
  };
  return (
    <section className="space-y-5">
      <PageHeader
        kicker="课程管理"
        title="回答流程经验"
        description="教学助手提交建议，由本课程负责教师或管理员确认后发布。已发布经验供本课程回答参考，可随时撤回。"
      />
      {message && (
        <p role="status" className="rounded-md border border-success/25 bg-success-soft px-4 py-2.5 text-[13px] font-semibold text-success-ink">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-md border border-danger-line bg-danger-soft px-4 py-2.5 text-[13px] font-semibold text-danger-ink">
          {error}
        </p>
      )}
      {listing.isLoading ? <LoadingSkeleton /> : listing.error ? (
        <ErrorState message={listing.error} onRetry={listing.reload} />
      ) : listing.data?.items.length ? (
        <ul className="space-y-4">
          {listing.data.items.map(item => (
            <li key={item.id} className="space-y-3 co-surface p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="co-heading text-[18px] text-ink">{item.title}</h2>
                <span
                  className={`rounded-full border border-line px-2 py-0.5 text-[11px] font-semibold ${
                    STATUS_TONE[item.status] ?? "bg-panel text-ink-muted"
                  }`}
                >
                  {STATUS_TEXT[item.status]}
                </span>
              </div>
              <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-ink-muted">{item.summary}</p>
              <ol className="list-inside list-decimal space-y-1 text-[14px] text-ink">
                {item.steps.map((step, index) => <li key={index}>{step}</li>)}
              </ol>
              <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                {item.status === "pending" && <>
                  <Button disabled={busy !== null} onClick={() => void decide(item.id, "publish")}>确认发布</Button>
                  <Button variant="ghost" disabled={busy !== null} onClick={() => void decide(item.id, "reject")}>拒绝建议</Button>
                </>}
                {item.status === "published" && <Button variant="ghost" disabled={busy !== null} onClick={() => void decide(item.id, "withdraw")}>撤回发布</Button>}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed border-line bg-white shadow-card p-6 text-[13px] font-medium text-ink-muted">
          暂无回答经验建议
        </p>
      )}
    </section>
  );
}
