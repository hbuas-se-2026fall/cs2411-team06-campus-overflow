"use client";

import { useState } from "react";

import {
  getPlanParallelSetting,
  updatePlanParallelSetting,
  type PlanParallelSetting,
} from "@/api/runtime-settings";
import {
  ErrorState,
  LoadingSkeleton,
  PageHeader,
} from "@/shared/components";
import { ObservatoryOrbArt, OrnateRuleDivider } from "@/shared/components/EditorialArt";
import { SpotlightSurface } from "@/shared/components/SpotlightSurface";
import { useAsyncData } from "@/shared/hooks/useAsyncData";

export function AdminRuntimeSettingsView() {
  const state = useAsyncData(() => getPlanParallelSetting(), []);
  const [updated, setUpdated] = useState<PlanParallelSetting | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setting = updated ?? state.data;

  async function toggle() {
    if (!setting || busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await updatePlanParallelSetting(!setting.plan_parallel_enabled);
      setUpdated(next);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "设置更新失败");
    } finally {
      setBusy(false);
    }
  }

  if (state.isLoading) return <LoadingSkeleton variant="detail" count={2} />;
  if (state.error !== null) {
    return <ErrorState message={state.error} onRetry={state.reload} />;
  }
  if (!setting) return null;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        kicker="智能助手"
        headingLevel="h2"
        title="运行设置"
        description="控制智能助手计划内无依赖只读步骤是否并行执行。默认关闭。"
      />

      <SpotlightSurface
        tone={setting.plan_parallel_enabled ? "gilded" : "paper"}
        filigree
        className="co-surface co-filigree-card co-stagger-in group flex flex-col gap-4 p-5 sm:p-6"
      >
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-[64ch] flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="co-heading text-[18px] text-ink">计划内并行</h3>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                  setting.plan_parallel_enabled
                    ? "border-brand-line bg-brand-soft text-brand-strong"
                    : "border-line bg-panel text-ink-subtle"
                }`}
              >
                {setting.plan_parallel_enabled ? (
                  <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-brand text-brand" />
                ) : null}
                {setting.plan_parallel_enabled ? "并行调度已激活" : "串行默认模式"}
              </span>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-muted">
              开启后，彼此独立的只读步骤可以同时运行。审批、写操作和失败处理规则保持不变。
              当前为{setting.plan_parallel_enabled ? "开启" : "关闭"}状态。
            </p>
            <p className="mt-2 text-[12px] text-ink-subtle">
              助手下次刷新配置后生效，最长约 30 秒。
              {setting.updated_at
                ? ` 最近更新：${new Date(setting.updated_at).toLocaleString("zh-CN")}`
                : " 从未修改，使用默认关闭。"}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <ObservatoryOrbArt active={setting.plan_parallel_enabled || busy} className="hidden size-16 sm:block" />
            <label className="co-card-kinetic flex cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-canvas/90 px-4 py-3 text-[14px] font-medium text-ink shadow-card has-checked:border-brand-line has-checked:bg-brand-soft has-checked:text-brand-strong">
              <input
                type="checkbox"
                role="checkbox"
                aria-label="启用计划内并行"
                checked={setting.plan_parallel_enabled}
                disabled={busy}
                onChange={() => { void toggle(); }}
                className="h-5 w-5 accent-brand"
              />
              {setting.plan_parallel_enabled ? "当前已开启" : "当前已关闭"}
            </label>
          </div>
        </div>

        <OrnateRuleDivider className="relative z-10 -my-1" />

        {busy ? (
          <p className="relative z-10 flex items-center gap-2 text-[13px] text-ink-subtle">
            <span aria-hidden="true" className="co-pulse-ring size-1.5 rounded-full bg-brand text-brand" />
            正在保存并等待后端确认…
          </p>
        ) : null}
        {error ? <p role="alert" className="relative z-10 text-[13px] text-danger-ink">{error}</p> : null}
      </SpotlightSurface>
    </div>
  );
}
