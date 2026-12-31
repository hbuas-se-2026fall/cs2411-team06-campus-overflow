"use client";
// 教学助手课程条（T-14 / KB）：课程选择常驻可见，并直接显示该课程的教材与切片量，
// 让“选了课程但没有教材”与“教材已就绪”在界面上可分辨——RAG 是否生效取决于此。
import { useEffect, useRef, useState } from "react";

import { fetchMaterialStats } from "@/api/materials";
import { CourseSelect } from "@/features/courses/CourseSelect";
import type { CourseMaterialStats } from "@/shared/types/materials";

export interface LearningContext { course_id?: number; trusted_tag_ids?: number[] }
interface Tag { id: number; name: string }

export function LearningContextPicker({ value, onChange, disabled, canReport }: {
  value: LearningContext; onChange: (value: LearningContext) => void; disabled: boolean; canReport: boolean;
}) {
  const [tags, setTags] = useState<Tag[]>([]);
  const [error, setError] = useState("");
  // 知识库概况按课程 id 落一份：切课即失效，不必在 effect 里同步清空状态
  const [remote, setRemote] = useState<
    { courseId: number; stats: CourseMaterialStats | null; failed: boolean } | null
  >(null);
  const generation = useRef(0);
  useEffect(() => () => { generation.current++; }, []);

  // 课程变化后读取知识库概况：只用于展示，失败不阻塞提问
  useEffect(() => {
    const courseId = value.course_id;
    if (courseId === undefined) return;
    let alive = true;
    fetchMaterialStats(courseId)
      .then((result) => { if (alive) setRemote({ courseId, stats: result, failed: false }); })
      .catch(() => { if (alive) setRemote({ courseId, stats: null, failed: true }); });
    return () => { alive = false; };
  }, [value.course_id]);

  const fresh = remote !== null && remote.courseId === value.course_id ? remote : null;
  const stats = fresh?.stats ?? null;
  const statsError = fresh?.failed ?? false;

  const choose = async (courseId: number | undefined) => {
    onChange(courseId ? { course_id: courseId, trusted_tag_ids: [] } : {});
    setTags([]); setError("");
    const key = ++generation.current;
    if (!courseId || !canReport) return;
    try {
      const response = await fetch(`/api/agent/agent/courses/${courseId}/trusted-tags`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !Array.isArray(result.data)) throw new Error(result.message ?? "可信标签暂不可用");
      if (key === generation.current) setTags(result.data);
    } catch { if (key === generation.current) setError("可信标签暂不可用，请稍后重试"); }
  };

  const chosen = value.course_id !== undefined;
  return (
    <section className="co-surface space-y-3 p-4 tabular-nums">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <CourseSelect
          label="当前学习课程"
          value={value.course_id}
          onChange={(courseId) => void choose(courseId)}
          placeholder="选择课程后 AI 会检索该课程教材"
          disabled={disabled}
        />
        {chosen && stats !== null && (
          <span className="text-xs text-ink-muted">
            教材 {stats.material_count} 篇 · 切片 {stats.chunk_count} 段
          </span>
        )}
        {chosen && stats === null && !statsError && (
          <span className="text-xs text-ink-subtle">正在读取课程知识库…</span>
        )}
        {chosen && statsError && (
          <span className="text-xs text-danger-ink">知识库概况读取失败，不影响提问</span>
        )}
        {chosen && stats !== null && stats.chunk_count === 0 && (
          <span className="text-xs text-warning-ink">
            该课程还没有教材：教师上传后会立即用于检索
          </span>
        )}
      </div>

      {canReport && chosen && (
        <div className="space-y-1 border-t border-line pt-2">
          <p className="text-xs text-ink-subtle">
            可勾选本次提问涉及的教材／教师标签：只向教师汇总次数，不提交聊天原文或个人记忆。
          </p>
          <div className="flex flex-wrap gap-3">
            {tags.map((tag) => (
              <label key={tag.id} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md border border-line bg-canvas px-3 text-sm hover:bg-panel has-checked:border-brand-line has-checked:bg-brand-soft has-checked:text-brand-strong">
                <input
                  type="checkbox"
                  className="size-4 accent-brand"
                  checked={value.trusted_tag_ids?.includes(tag.id) ?? false}
                  onChange={(event) => {
                    const ids = value.trusted_tag_ids ?? [];
                    onChange({
                      ...value,
                      trusted_tag_ids: event.target.checked
                        ? [...ids, tag.id].slice(0, 10)
                        : ids.filter((id) => id !== tag.id),
                    });
                  }}
                />{" "}
                {tag.name}
              </label>
            ))}
            {tags.length === 0 && !error && (
              <span className="text-xs text-ink-subtle">该课程暂无可选标签</span>
            )}
          </div>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-danger-ink">{error}</p>}
    </section>
  );
}
