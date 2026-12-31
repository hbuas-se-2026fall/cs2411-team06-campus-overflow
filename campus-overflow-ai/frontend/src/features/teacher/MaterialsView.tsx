"use client";
// 教师端教材知识库工作台（KB）：上传教材 → 自动解析切分 → 生成知识卡片
// 学生端教学助手选择课程后即可检索这里导入的教材；删除教材会同步下架卡片。
import { useRef, useState, type CSSProperties } from "react";

import {
  deleteMaterial,
  fetchMaterialChunks,
  fetchMaterials,
  rebuildMaterial,
  uploadMaterial,
} from "@/api/materials";
import {
  Button,
  ConfirmDialog,
  ErrorState,
  LoadingSkeleton,
  Toast,
  type ToastTone,
} from "@/shared/components";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { BookOpenIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { toErrorMessage, useAsyncData } from "@/shared/hooks/useAsyncData";
import type {
  CourseMaterialChunk,
  CourseMaterialItem,
} from "@/shared/types/materials";

const ACCEPT = ".md,.markdown,.txt,.pdf";
const MAX_MB = 8;

const STATUS_TEXT: Record<string, { label: string; tone: string }> = {
  indexed: {
    label: "已建卡",
    tone: "border border-line bg-success-soft text-success-ink",
  },
  ready: {
    label: "已切分",
    tone: "border border-line bg-warning-soft text-warning-ink",
  },
  failed: {
    label: "处理失败",
    tone: "border border-line bg-danger-soft text-danger-ink",
  },
};

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function MaterialsView({ courseId }: { courseId: number }) {
  const listing = useAsyncData(() => fetchMaterials(courseId), [courseId]);
  const [toast, setToast] = useState<{ tone: ToastTone; message: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [preview, setPreview] = useState<{ material: CourseMaterialItem; chunks: CourseMaterialChunk[] } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CourseMaterialItem | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const stats = listing.data?.stats;
  const items = listing.data?.items ?? [];

  const notify = (tone: ToastTone, message: string) => setToast({ tone, message });

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`单个文件不超过 ${MAX_MB} MB，请按章节拆分后再上传`);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { data, message } = await uploadMaterial(courseId, file, title);
      setTitle("");
      listing.reload();
      if (data.warnings.length > 0) notify("info", data.warnings[0]!);
      else notify("success", message);
    } catch (caught) {
      setError(toErrorMessage(caught));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handlePreview(material: CourseMaterialItem) {
    if (preview?.material.id === material.id) {
      setPreview(null);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const page = await fetchMaterialChunks(courseId, material.id, { limit: 20 });
      setPreview({ material, chunks: page.items });
    } catch (caught) {
      setError(toErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function handleRebuild(material: CourseMaterialItem) {
    setBusy(true);
    setError("");
    try {
      const { data, message } = await rebuildMaterial(courseId, material.id);
      listing.reload();
      if (preview?.material.id === material.id) setPreview(null);
      notify(data.warnings.length > 0 ? "info" : "success", data.warnings[0] ?? message);
    } catch (caught) {
      setError(toErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (pendingDelete === null) return;
    setBusy(true);
    setError("");
    try {
      const { message } = await deleteMaterial(courseId, pendingDelete.id);
      if (preview?.material.id === pendingDelete.id) setPreview(null);
      listing.reload();
      notify("success", message);
    } catch (caught) {
      setError(toErrorMessage(caught));
    } finally {
      setBusy(false);
      setPendingDelete(null);
    }
  }

  if (listing.isLoading) return <LoadingSkeleton variant="detail" count={2} />;
  if (listing.error) return <ErrorState message={listing.error} onRetry={listing.reload} />;

  return (
    <SpotlightSurface as="section" ornateCorners className="co-surface co-ornate-frame space-y-4 p-4 sm:p-5">
      {toast !== null && (
        <Toast tone={toast.tone} message={toast.message} onClose={() => setToast(null)} />
      )}
      <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="co-kicker inline-flex items-center gap-1.5 text-brand">
            <BookOpenIcon className="size-3.5" />
            <span>课程资料</span>
          </p>
          <h2 className="co-heading mt-1 text-[22px] text-ink">教材与知识库</h2>
          <p className="mt-2 max-w-[72ch] text-[13px] leading-relaxed text-ink-muted">
            上传教材后自动按章节切分（每段约 600–1000 字）并生成知识卡片；学生在教学助手里选择本课程即可检索。
            支持 Markdown、纯文本与 PDF（扫描件需 OCR，暂不支持）。
          </p>
        </div>
        <div className="rounded-lg border border-brand-line/60 bg-brand-soft/45 px-3.5 py-2.5 text-right text-xs font-medium tabular-nums text-ink shadow-card">
          <p className="co-number-rise">教材 {stats?.material_count ?? 0} 篇 · 切片 {stats?.chunk_count ?? 0} 段</p>
          <p className="mt-0.5 text-ink-subtle">已建卡 {stats?.indexed_count ?? 0} 篇</p>
        </div>
      </div>

      <OrnateRuleDivider className="relative z-10 -my-1" />

      <div className="relative z-10 flex flex-wrap items-end gap-3 rounded-lg border border-line/80 bg-panel/80 p-4">
        <label className="flex w-full min-w-0 flex-col gap-1 text-xs text-ink-muted sm:w-auto">
          教材名称（可选）
          <input
            aria-label="教材名称"
            value={title}
            disabled={busy}
            onChange={(event) => setTitle(event.target.value.slice(0, 200))}
            placeholder="留空则用文件名"
            className="co-field h-10 sm:w-56"
          />
        </label>
        <label className="flex w-full min-w-0 flex-col gap-1 text-xs text-ink-muted sm:w-auto">
          选择文件（≤{MAX_MB} MB）
          <input
            ref={fileRef}
            aria-label="选择教材文件"
            type="file"
            accept={ACCEPT}
            disabled={busy}
            onChange={(event) => void handleUpload(event.target.files?.[0])}
            className="co-field h-10 max-w-full cursor-pointer py-2 file:mr-2 file:text-brand sm:w-72"
          />
        </label>
        {busy && (
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-subtle">
            <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-brand text-brand" />
            正在处理，请稍候…
          </span>
        )}
      </div>

      {error !== "" && (
        <p role="alert" className="relative z-10 rounded-md border border-danger-line bg-danger-soft px-3 py-2 text-[13px] font-semibold text-danger-ink">
          {error}
        </p>
      )}

      {items.length === 0 ? (
        <p className="relative z-10 rounded-lg border border-dashed border-line bg-canvas/85 px-3 py-8 text-center text-[13px] font-medium text-ink-subtle">
          还没有教材。上传第一份教材后，本课程的知识库才会对教学助手生效。
        </p>
      ) : (
        <ul className="relative z-10 space-y-3">
          {items.map((item, index) => {
            const status = STATUS_TEXT[item.status] ?? {
              label: item.status,
              tone: "border border-line bg-panel text-ink-muted",
            };
            return (
              <li
                key={item.id}
                style={{ "--co-stagger": Math.min(index, 12) } as CSSProperties}
                className="co-stagger-in co-card-kinetic rounded-lg border border-line bg-canvas/90 p-4 tabular-nums shadow-card"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="break-words text-[14px] font-semibold text-ink">{item.title}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${status.tone}`}>{status.label}</span>
                  <span className="break-all font-mono text-xs text-ink-subtle">{item.filename}</span>
                  <span className="text-xs text-ink-subtle">
                    {formatSize(item.size_bytes)} · {item.chunk_count} 段 · {item.char_count} 字
                  </span>
                  <span className="ml-auto flex w-full flex-wrap justify-end gap-2 sm:w-auto">
                    <Button variant="ghost" disabled={busy} onClick={() => void handlePreview(item)}>
                      {preview?.material.id === item.id ? "收起切片" : "查看切片"}
                    </Button>
                    <Button variant="ghost" disabled={busy} onClick={() => void handleRebuild(item)}>
                      重建
                    </Button>
                    <Button variant="ghost" disabled={busy} onClick={() => setPendingDelete(item)}>
                      删除
                    </Button>
                  </span>
                </div>
                {item.error_message && (
                  <p className="mt-1 break-words text-xs text-danger-ink">{item.error_message}</p>
                )}
                {preview?.material.id === item.id && (
                  <ol className="relative mt-3 space-y-2 border-t border-line pt-3 pl-5">
                    <span
                      aria-hidden="true"
                      className="co-timeline-track pointer-events-none absolute bottom-2 left-1.5 top-4 w-0.5 rounded-full bg-brand-line"
                    />
                    {preview.chunks.map((chunk, chunkIndex) => (
                      <li
                        key={chunk.id}
                        style={{ "--co-stagger": Math.min(chunkIndex, 10) } as CSSProperties}
                        className="co-stagger-in rounded-md border border-line bg-panel/80 p-2.5 text-xs text-ink-muted"
                      >
                        <p className="mb-1 font-mono text-ink-subtle">
                          #{chunk.seq} {chunk.heading_path || "（无标题）"} · {chunk.char_count} 字
                        </p>
                        <p className="whitespace-pre-wrap break-words">{chunk.content.slice(0, 260)}
                          {chunk.content.length > 260 ? "…" : ""}
                        </p>
                      </li>
                    ))}
                    {preview.chunks.length === 0 && (
                      <li className="text-xs text-ink-subtle">该教材暂无切片</li>
                    )}
                  </ol>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="删除这份教材？"
        description={`《${pendingDelete?.title ?? ""}》的 ${pendingDelete?.chunk_count ?? 0} 个切片与对应知识卡片会一并下架，教学助手将不再检索到它。`}
        confirmLabel="删除"
        danger
        busy={busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </SpotlightSurface>
  );
}
