"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

import { trapFocus } from "./dialogA11y";

// 居中弹窗：遮罩点击 / Escape 关闭；焦点进入面板并在面板内循环
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  className = "",
  dismissible = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /**
   * false：Escape 与遮罩点击都不关闭弹窗（用于"请求进行中"——请求无法取消，
   * 允许中途关闭会让用户再开另一个弹窗并发提交，造成并行改状态与列表刷新竞态）。
   * 注意：调用方仍需自行把取消/关闭按钮一并禁用。
   */
  dismissible?: boolean;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  // 焦点只在「打开」这一拍落入面板：若并入下面的 keydown effect，
  // 父组件任意重渲染（弹窗内受控输入框每敲一个字）都会因 onClose 身份变化
  // 重跑 effect 并把焦点抢回面板，输入框就再也打不进字了。
  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (dismissible) onClose();
        return;
      }
      if (event.key === "Tab") trapFocus(event, panelRef.current);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose, dismissible]);

  if (!open) return null;

  return (
    <div
      className="co-overlay-in fixed inset-0 z-50 flex items-center justify-center bg-night/45 backdrop-blur-[2px] px-4"
      onClick={(event) => {
        // 只响应遮罩自身的点击；面板内的点击不关闭
        if (dismissible && event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`co-dialog-in relative w-full max-w-[520px] co-surface-elevated max-h-[90dvh] overflow-y-auto p-5 sm:p-6 outline-none ${className}`}
      >
        <div className="co-editorial-rule pb-4">
          <h2 className="co-heading break-words text-[19px] text-ink">{title}</h2>
        </div>
        <div className="mt-4 text-[14px] leading-relaxed text-ink-muted">{children}</div>
        {footer ? (
          <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-line pt-4">{footer}</div>
        ) : null}
      </div>
    </div>
  );
}
