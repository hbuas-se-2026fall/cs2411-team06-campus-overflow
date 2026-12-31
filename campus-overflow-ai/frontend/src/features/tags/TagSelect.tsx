"use client";

import { useEffect, useState } from "react";

import { fetchTag, listTags } from "@/api/tags";
import { Select } from "@/shared/components";
import type { TagListItem } from "@/shared/types/tag";

type LoadStatus = "idle" | "loading" | "ready" | "error";

export function TagSelect({
  label,
  value,
  onChange,
  placeholder = "请选择标签",
  inline = false,
}: {
  label: string;
  value?: number;
  onChange: (id: number | undefined) => void;
  placeholder?: string;
  /** 筛选栏内水平并排搜索框与下拉，避免撑高整条工具栏。 */
  inline?: boolean;
}) {
  const [keyword, setKeyword] = useState("");
  const [items, setItems] = useState<TagListItem[]>([]);
  const [pinned, setPinned] = useState<TagListItem | null>(null);
  const [status, setStatus] = useState<LoadStatus>("idle");

  useEffect(() => {
    const normalized = keyword.trim();
    if (!normalized) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setStatus("loading");
      void listTags({ keyword: normalized })
        .then((result) => {
          if (cancelled) return;
          setItems(result.items);
          setStatus("ready");
        })
        .catch(() => {
          if (!cancelled) setStatus("error");
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [keyword]);

  useEffect(() => {
    if (!value || items.some((tag) => tag.id === value)) return;
    let cancelled = false;
    void fetchTag(value)
      .then((tag) => {
        if (!cancelled) setPinned(tag);
      })
      .catch(() => {
        if (!cancelled) setPinned(null);
      });
    return () => {
      cancelled = true;
    };
  }, [value, items]);

  const pinnedOption = value && !items.some((tag) => tag.id === value) && pinned?.id === value
    ? pinned
    : null;

  const hint =
    status === "loading"
      ? "正在搜索标签…"
      : status === "error"
        ? "标签搜索失败，请重试"
        : status === "ready" && items.length === 0
          ? "没有匹配的标签"
          : null;

  return (
    <div className={inline ? "relative flex min-w-0 items-center gap-2" : "flex flex-col gap-2"}>
      <input
        value={keyword}
        onChange={(event) => {
          const next = event.target.value;
          setKeyword(next);
          if (!next.trim()) {
            setItems([]);
            setStatus("idle");
          } else {
            setItems([]);
            setStatus("loading");
          }
        }}
        placeholder="输入关键词搜索标签"
        aria-label="搜索标签"
        className={`co-focusable h-10 rounded-[8px] border border-line bg-canvas px-3 text-[13px] font-medium text-ink placeholder:text-ink-subtle transition-[border-color] duration-150 ease-standard focus:border-brand focus:outline-none ${
          inline ? "w-[148px] shrink-0" : "w-full"
        }`}
      />
      <div className={inline ? "min-w-[132px] flex-1" : "w-full"}>
        <Select
          aria-label={label}
          value={value ? String(value) : ""}
          onChange={(event) => onChange(event.target.value ? Number(event.target.value) : undefined)}
          options={[
            { value: "", label: placeholder },
            ...(pinnedOption ? [{ value: String(pinnedOption.id), label: pinnedOption.name }] : []),
            ...items.map((tag) => ({ value: String(tag.id), label: tag.name })),
          ]}
          className="h-10"
        />
      </div>
      {hint ? (
        <p
          className={
            inline
              ? `absolute left-0 top-full z-10 mt-1 text-[12px] ${status === "error" ? "text-danger-ink" : "text-ink-subtle"}`
              : `text-[12px] ${status === "error" ? "text-danger-ink" : "text-ink-subtle"}`
          }
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}
