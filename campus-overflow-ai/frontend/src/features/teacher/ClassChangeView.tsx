"use client";
import { useState, type CSSProperties } from "react";
import { confirmClassChange, fetchClassChange, type ClassChange } from "@/api/class-changes";
import { Button, LoadingSkeleton, ErrorState } from "@/shared/components";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { useAsyncData, toErrorMessage } from "@/shared/hooks/useAsyncData";

export function ClassChangeView({ courseId, requestId }: { courseId: number; requestId: string }) {
  const listing = useAsyncData(() => fetchClassChange(requestId), [requestId]);
  const [result, setResult] = useState<ClassChange | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const data = result ?? listing.data;
  const decide = async (operation: "confirm" | "cancel") => {
    setBusy(true); setError("");
    try { setResult(await confirmClassChange(requestId, operation)); }
    catch (caught) { setError(toErrorMessage(caught)); }
    finally { setBusy(false); }
  };
  if (listing.isLoading) return <LoadingSkeleton />;
  if (listing.error || !data) return <ErrorState message={listing.error ?? "未找到变更申请"} onRetry={listing.reload} />;
  if (data.course_id !== courseId) return <p role="alert">变更清单与当前课程不一致</p>;
  const stateText = { pending: "待负责教师确认", executed: "已执行", cancelled: "已取消", expired: "已过期" };
  return (
    <SpotlightSurface
      as="section"
      tone={data.status === "pending" ? "gilded" : "paper"}
      filigree
      className="co-surface co-filigree-card group space-y-4 p-5 sm:p-6"
    >
      <header className="relative z-10 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="co-kicker text-brand">名单变更</p>
          <h1 className="co-display mt-1 break-words text-[28px] text-ink">班级名单变更确认</h1>
          <p className="mt-2 inline-flex items-center gap-2 font-mono text-[12px] font-semibold text-ink-muted">
            {data.status === "pending" ? (
              <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-warning text-warning" />
            ) : null}
            <span>{data.course_name} · {stateText[data.status]}</span>
          </p>
        </div>
      </header>
      <OrnateRuleDivider className="relative z-10 -my-1" />
      <p className="relative z-10 text-[14px] leading-relaxed text-ink-muted">
        以下清单由教学助手提出，确认前不会修改成员。仅本课程负责教师或管理员可以确认。
      </p>
      <ul className="relative z-10 space-y-2.5 pl-6">
        <span
          aria-hidden="true"
          className="co-timeline-track pointer-events-none absolute bottom-3 left-[7px] top-3 w-0.5 rounded-full bg-line"
        />
        {data.students.map((student, index) => (
          <li
            key={student.user_id}
            style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
            className="co-stagger-in co-card-kinetic relative flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-canvas/90 px-3.5 py-2.5 text-[13px] shadow-card"
          >
            <span
              aria-hidden="true"
              className="absolute -left-[21px] top-3.5 size-2 rounded-full bg-brand ring-4 ring-brand-soft"
            />
            <span className="font-semibold text-ink">{student.username}</span>
            <span className="font-mono text-[11px] text-ink-subtle">
              用户编号 {student.user_id} · {student.joined ? "已在班级" : "尚未加入"} → {data.action === "add" ? "加入班级" : "移出班级"}
            </span>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="relative z-10 rounded-md border border-danger-line bg-danger-soft px-3 py-2 text-[13px] font-semibold text-danger-ink">
          {error}
        </p>
      )}
      {data.status === "pending" && (
        <div className="relative z-10 flex flex-wrap gap-3 border-t border-line pt-4">
          <Button className="co-btn-sheen" disabled={busy} onClick={() => void decide("confirm")}>{data.action === "add" ? "确认加入班级" : "确认移出班级"}</Button>
          <Button disabled={busy} variant="ghost" onClick={() => void decide("cancel")}>取消变更</Button>
        </div>
      )}
    </SpotlightSurface>
  );
}
