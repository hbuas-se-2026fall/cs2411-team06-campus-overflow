"use client";

// 学生端课程知识树侧栏区块（KN-R01，Q-09④：师生可见）：只读展示，无管理入口。
import { useState, type CSSProperties } from "react";

import { fetchKnowledgeTree } from "@/api/knowledge";
import { OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { LayersIcon } from "@/shared/components/Icons";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { useAsyncData } from "@/shared/hooks/useAsyncData";
import type { KnowledgeTreeNode } from "@/shared/types/knowledge";

function TreeNode({
  node,
  depth,
  index,
  selectedId,
  onSelect,
}: {
  node: KnowledgeTreeNode;
  depth: number;
  index: number;
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  const active = selectedId === node.id;
  return (
    <li
      style={{ "--co-stagger": Math.min(index + depth, 8) } as CSSProperties}
      className={`co-stagger-in ${depth > 0 ? "ml-2.5" : ""}`}
    >
      <button
        type="button"
        onClick={() => onSelect(node.id)}
        aria-pressed={active}
        className={`co-focusable flex w-full cursor-pointer items-center gap-2 rounded-[8px] border-l-2 px-2.5 py-1.5 text-left text-[13px] transition-[background-color,border-color,color,transform] duration-200 ease-pop ${
          active
            ? "border-l-brand bg-brand-soft/80 font-semibold text-brand-strong"
            : "border-l-transparent text-ink hover:translate-x-0.5 hover:border-l-brand-line hover:bg-highlight-soft/80 hover:text-brand"
        }`}
      >
        <span
          aria-hidden="true"
          className={`size-1.5 shrink-0 rotate-45 transition-colors ${
            active ? "bg-brand" : depth === 0 ? "bg-pop-orange/80" : "bg-brand-line"
          }`}
        />
        <span className="min-w-0 flex-1 break-words leading-snug">{node.name}</span>
      </button>
      {node.children.length > 0 && (
        <ul className="mt-1 flex flex-col gap-1 border-l border-brand-line/45 pl-2.5">
          {node.children.map((child, childIndex) => (
            <TreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              index={childIndex}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export function KnowledgeTreeAside({ courseId }: { courseId: number }) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const state = useAsyncData(() => fetchKnowledgeTree(courseId), [courseId]);
  // 知识树加载失败不影响课程详情主流程（X-02 精神）；无树静默隐藏区块
  if (state.isLoading || state.error !== null) return null;
  const tree = state.data?.tree ?? [];
  if (tree.length === 0) return null;
  return (
    <SpotlightSurface
      as="section"
      tone="paper"
      ornateCorners
      style={{ "--co-stagger": 5 } as CSSProperties}
      className="co-surface co-ornate-frame co-stagger-in group relative overflow-hidden p-4 sm:p-5"
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-[8px] border border-brand-line/60 bg-brand-soft/70 text-brand">
          <LayersIcon className="size-3.5" />
        </span>
        <div>
          <p className="co-kicker text-brand">课程知识</p>
          <h2 className="co-heading text-[15px] text-ink">课程知识树</h2>
        </div>
      </div>
      <OrnateRuleDivider className="my-2.5" />
      <ul className="flex flex-col gap-1">
        {tree.map((root, index) => (
          <TreeNode
            key={root.id}
            node={root}
            depth={0}
            index={index}
            selectedId={selectedId}
            onSelect={(id) => setSelectedId((current) => (current === id ? null : id))}
          />
        ))}
      </ul>
    </SpotlightSurface>
  );
}
