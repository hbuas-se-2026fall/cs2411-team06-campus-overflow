"use client";

import { memo, useEffect, useRef } from "react";

import { mountArmillaryScene, type ArmillaryMode } from "@/shared/webgl/armillary3d";
import { mountCurvedSilkSurface } from "@/shared/webgl/curvedSurface";
import {
  mountFullscreenShader,
  parseCssColorToRgb,
  type RgbTuple,
} from "@/shared/webgl/engine";
import { PARCHMENT_AURA_FRAG } from "@/shared/webgl/shaders";

const FALLBACK_CANVAS: RgbTuple = [0.98, 0.976, 0.961];
const FALLBACK_HIGHLIGHT: RgbTuple = [0.937, 0.898, 0.835];
const FALLBACK_TERRACOTTA: RgbTuple = [0.788, 0.392, 0.259];
const FALLBACK_BRAND: RgbTuple = [0.706, 0.294, 0.157];
const FALLBACK_NIGHT: RgbTuple = [0.094, 0.09, 0.082];
const FALLBACK_SUCCESS: RgbTuple = [0.184, 0.435, 0.306];
const FALLBACK_SLATE: RgbTuple = [0.267, 0.384, 0.478];
const FALLBACK_WARNING: RgbTuple = [0.604, 0.357, 0.075];

/** 全视口交互式 3D 曲面绸带与雕版天光 WebGL 画布（三端共用） */
export const WebGLPageCanvas = memo(function WebGLPageCanvas({
  variant = "student",
  className = "",
}: {
  variant?: "student" | "teacher" | "admin";
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const baseColor = parseCssColorToRgb("--color-canvas", FALLBACK_CANVAS);
    const warmColor = parseCssColorToRgb("--color-highlight", FALLBACK_HIGHLIGHT);
    const accentColor =
      variant === "teacher"
        ? parseCssColorToRgb("--color-success", FALLBACK_SUCCESS)
        : variant === "admin"
          ? parseCssColorToRgb("--color-slate-accent", FALLBACK_SLATE)
          : parseCssColorToRgb("--color-pop-orange", FALLBACK_TERRACOTTA);

    return mountFullscreenShader(canvas, PARCHMENT_AURA_FRAG, {
      baseColor,
      accentColor,
      warmColor,
      intensity: variant === "student" ? 1.12 : 0.96,
      listenWindowPointer: true,
    });
  }, [variant]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none h-full w-full ${className}`}
    />
  );
});

/** 3D 实体斜切金属浑天仪 + 起伏鎏金丝绸曲面 + 切面晶核 + 280 颗景深星尘 */
export const WebGLArmillaryCanvas = memo(function WebGLArmillaryCanvas({
  mode = "hero",
  active = false,
  offsetX = 0,
  className = "",
}: {
  mode?: ArmillaryMode;
  active?: boolean;
  offsetX?: number;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const primaryColor =
      mode === "fractured"
        ? parseCssColorToRgb("--color-warning", FALLBACK_WARNING)
        : parseCssColorToRgb("--color-pop-orange", FALLBACK_TERRACOTTA);
    const highlightColor = parseCssColorToRgb("--color-highlight", FALLBACK_HIGHLIGHT);
    const nightColor = parseCssColorToRgb("--color-night", FALLBACK_NIGHT);

    return mountArmillaryScene(canvas, {
      mode,
      primaryColor,
      highlightColor,
      nightColor,
      active,
      offsetX,
    });
  }, [mode, active, offsetX]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none h-full w-full ${className}`}
    />
  );
});

/** 3D 实体起伏鎏金丝绸曲面（用于 AI 回答卡、游客展卡、三甲冠军卡与课程展幅） */
export const WebGLGildedBackdrop = memo(function WebGLGildedBackdrop({
  tone = "gilded",
  className = "",
}: {
  tone?: "gilded" | "warm";
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const baseColor = parseCssColorToRgb("--color-canvas", FALLBACK_CANVAS);
    const warmColor = parseCssColorToRgb("--color-highlight", FALLBACK_HIGHLIGHT);
    const accentColor =
      tone === "gilded"
        ? parseCssColorToRgb("--color-pop-orange", FALLBACK_TERRACOTTA)
        : parseCssColorToRgb("--color-brand", FALLBACK_BRAND);

    return mountCurvedSilkSurface(canvas, {
      baseColor,
      warmColor,
      accentColor,
    });
  }, [tone]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-0 h-full w-full ${className}`}
    />
  );
});
