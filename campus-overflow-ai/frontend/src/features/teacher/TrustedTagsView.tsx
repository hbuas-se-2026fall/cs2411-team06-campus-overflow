"use client";
import { useState, type CSSProperties } from "react";
import { apiFetch } from "@/api/client";
import { Button, ErrorState, LoadingSkeleton, PageHeader } from "@/shared/components";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { TagIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { toErrorMessage, useAsyncData } from "@/shared/hooks/useAsyncData";
import { TagSelect } from "@/features/tags/TagSelect";

interface Source { tag_id: number; name: string; source: "teacher" | "textbook"; active: boolean; source_ref: string | null }

const fieldClass =
  "co-field h-10 sm:w-auto";

export function TrustedTagsView({ courseId }: { courseId: number }) {
  const base = `/learning/courses/${courseId}/trusted-tags`;
  const listing = useAsyncData(async () => {
    const managed = await apiFetch<{ items: Source[] }>(base);
    return managed.items;
  }, [courseId]);
  const [tagId, setTagId] = useState<number | undefined>();
  const [source, setSource] = useState<"teacher" | "textbook">("teacher");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async (id: number, kind: "teacher" | "textbook", active: boolean, sourceRef: string | null) => {
    setBusy(true); setError("");
    try {
      await apiFetch(`${base}/${id}`, { method: "PUT", body: JSON.stringify({ source: kind, active, source_ref: sourceRef }) });
      listing.reload();
    } catch (caught) { setError(toErrorMessage(caught)); }
    finally { setBusy(false); }
  };
  if (listing.isLoading) return <LoadingSkeleton />;
  if (listing.error) return <ErrorState message={listing.error} onRetry={listing.reload} />;
  return (
    <section className="space-y-4">
      <PageHeader
        kicker="可信来源"
        title="课程可信标签"
        description="仅选择已有标签，并明确教师维护或教材来源。普通自定义标签不会自动进入知识目录与匿名学习反馈。"
      />
      <OrnateRuleDivider className="-my-1" />
      {error && (
        <p role="alert" className="rounded-md border border-danger-line bg-danger-soft px-3 py-2 text-[13px] font-semibold text-danger-ink">
          {error}
        </p>
      )}
      <SpotlightSurface ornateCorners className="co-surface co-ornate-frame flex flex-wrap items-end gap-3 p-4">
        <div className="relative z-10 flex flex-1 flex-wrap items-end gap-3">
          <TagSelect label="已有标签" value={tagId} onChange={setTagId} placeholder="选择已有标签" />
          <select aria-label="可信来源" value={source} onChange={(event) => setSource(event.target.value as "teacher" | "textbook")} className={fieldClass}>
            <option value="teacher">教师维护</option><option value="textbook">教材来源</option>
          </select>
          <input aria-label="教材或书签依据" value={reference} onChange={(event) => setReference(event.target.value.slice(0, 500))}
            placeholder="教材名称／书签依据" className={`${fieldClass} sm:flex-1`} />
          <Button
            className="co-btn-sheen"
            disabled={busy || tagId === undefined || (source === "textbook" && !reference.trim())}
            onClick={() => tagId !== undefined && void save(tagId, source, true, reference.trim() || null)}
          >
            确认纳入词表
          </Button>
        </div>
      </SpotlightSurface>
      <ul className="space-y-3">
        {listing.data?.map((item, index) => (
          <li
            key={item.tag_id}
            style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
            className="co-stagger-in"
          >
            <SpotlightSurface
              ornateCorners
              className="co-surface co-ornate-frame co-card-kinetic flex flex-wrap items-center gap-3 p-3.5"
            >
              <span className="relative z-10 inline-flex items-center gap-2 font-semibold text-ink">
                <TagIcon className="size-4 text-brand" />
                <span>{item.name}</span>
              </span>
              <span
                className={`relative z-10 inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                  item.active
                    ? "border-success/30 bg-success-soft text-success-ink"
                    : "border-line bg-panel text-ink-muted"
                }`}
              >
                {item.active ? <span aria-hidden="true" className="size-1.5 rounded-full bg-success" /> : null}
                {item.source === "teacher" ? "教师维护" : "教材来源"} · {item.active ? "有效" : "已停用"}
              </span>
              {item.source_ref && <span className="relative z-10 break-words text-[12px] text-ink-subtle">{item.source_ref}</span>}
              <Button variant="ghost" className="relative z-10 ml-auto" disabled={busy} onClick={() => void save(item.tag_id, item.source, !item.active, item.source_ref)}>
                {item.active ? "停用标签" : "恢复有效"}
              </Button>
            </SpotlightSurface>
          </li>
        ))}
      </ul>
    </section>
  );
}
