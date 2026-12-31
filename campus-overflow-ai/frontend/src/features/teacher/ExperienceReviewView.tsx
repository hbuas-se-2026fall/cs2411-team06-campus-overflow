"use client";

import { useState, type CSSProperties } from "react";

import { fetchExperienceProposals, reviewExperience } from "@/api/experiences";
import { Button, ErrorState, LoadingSkeleton, PageHeader } from "@/shared/components";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { toErrorMessage, useAsyncData } from "@/shared/hooks/useAsyncData";

const STATUS_TEXT = { pending: "待教师确认", published: "已发布", rejected: "已拒绝", withdrawn: "已撤回" };
const STATUS_TONE: Record<string, string> = {
  pending: "bg-warning-soft text-warning-ink border-warning/30",
  published: "bg-success-soft text-success-ink border-success/30",
  rejected: "bg-danger-soft text-danger-ink border-danger-line",
  withdrawn: "bg-panel text-ink-muted border-line",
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
      <OrnateRuleDivider className="-my-2" />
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
          {listing.data.items.map((item, index) => (
            <li
              key={item.id}
              style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
              className="co-stagger-in"
            >
              <SpotlightSurface
                tone={item.status === "pending" ? "gilded" : "paper"}
                ornateCorners
                className="co-surface co-ornate-frame co-card-kinetic space-y-3 p-4 sm:p-5"
              >
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="co-heading text-[18px] text-ink">{item.title}</h2>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      STATUS_TONE[item.status] ?? "border-line bg-panel text-ink-muted"
                    }`}
                  >
                    {item.status === "pending" ? (
                      <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-warning text-warning" />
                    ) : null}
                    {STATUS_TEXT[item.status]}
                  </span>
                </div>
                <p className="relative z-10 whitespace-pre-wrap text-[14px] leading-relaxed text-ink-muted">{item.summary}</p>
                <ol className="relative z-10 list-inside list-decimal space-y-1.5 rounded-lg border border-line/80 bg-panel/65 py-2.5 pl-6 pr-3 text-[14px] text-ink">
                  <span
                    aria-hidden="true"
                    className="co-timeline-track pointer-events-none absolute bottom-3 left-2.5 top-3 w-0.5 rounded-full bg-brand-line"
                  />
                  {item.steps.map((step, stepIndex) => <li key={stepIndex}>{step}</li>)}
                </ol>
                <div className="relative z-10 flex flex-wrap gap-2 border-t border-line pt-3">
                  {item.status === "pending" && <>
                    <Button className="co-btn-sheen" disabled={busy !== null} onClick={() => void decide(item.id, "publish")}>确认发布</Button>
                    <Button variant="ghost" disabled={busy !== null} onClick={() => void decide(item.id, "reject")}>拒绝建议</Button>
                  </>}
                  {item.status === "published" && <Button variant="ghost" disabled={busy !== null} onClick={() => void decide(item.id, "withdraw")}>撤回发布</Button>}
                </div>
              </SpotlightSurface>
            </li>
          ))}
        </ul>
      ) : (
        <SpotlightSurface ornateCorners className="co-surface co-ornate-frame p-6 text-[13px] font-medium text-ink-muted">
          暂无回答经验建议
        </SpotlightSurface>
      )}
    </section>
  );
}
