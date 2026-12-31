"use client";

import { Button } from "./Button";
import { OrnateRuleDivider, ScholarSealMark } from "./EditorialArt";
import { RefreshIcon } from "./Icons";
import { SpotlightSurface } from "./SpotlightSurface";
import { WebGLArmillaryCanvas } from "./WebGLScenes";

/**
 * 错误状态（深炭墨 × 鎏金琥珀 WebGL 浑天仪展卡）：
 * 彻底告别粗糙粉红报错框；保持简体中文说明、role="alert"、重试按钮与无堆栈约束。
 */
export function ErrorState({
  message = "服务暂时不可用，请稍后重试",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <SpotlightSurface
      as="section"
      role="alert"
      tone="night"
      filigree
      className="co-night-surface co-filigree-card co-curved-bevel co-stagger-in group relative overflow-hidden rounded-[22px] p-6 text-night-ink sm:p-8"
    >
      {/* 3D WebGL 实体裂环金属浑天仪与鎏金波浪曲面背景 */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 opacity-100">
        <WebGLArmillaryCanvas mode="fractured" offsetX={0.56} />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-r from-night via-night/72 to-transparent"
      />

      <div className="relative z-10 flex flex-col gap-4 sm:max-w-[74%]">
        <div className="flex items-center gap-3.5">
          <ScholarSealMark tone="warning" label="!" className="size-12 text-highlight" />
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-pop-orange/35 bg-night-soft/80 px-2.5 py-0.5 text-[11px] font-medium text-highlight">
              <span className="co-pulse-ring size-1.5 rounded-full bg-pop-orange" aria-hidden="true" />
              连接状态提醒
            </p>
            <p className="co-heading mt-1.5 text-lg text-night-ink sm:text-xl">
              加载失败
            </p>
          </div>
        </div>

        <OrnateRuleDivider className="opacity-55" />

        <p className="text-[14px] leading-relaxed text-night-muted">{message}</p>

        {onRetry ? (
          <div className="pt-1">
            <Button onClick={onRetry}>
              <RefreshIcon className="size-4" />
              重新加载
            </Button>
          </div>
        ) : null}
      </div>
    </SpotlightSurface>
  );
}
