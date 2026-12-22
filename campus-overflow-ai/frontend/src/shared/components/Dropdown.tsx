"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export interface DropdownItem {
  id: string;
  label: string;
  onSelect: () => void;
  /** 危险操作（删除 / 封禁）用语义红 */
  danger?: boolean;
  disabled?: boolean;
  /** 在此项之前插入分隔线 */
  separated?: boolean;
}

/**
 * 下拉菜单：按钮触发，点击外部 / Escape 关闭，方向键上下移动焦点。
 * 结构对齐 shadcn DropdownMenu（Trigger + Content + Item），零新增依赖。
 *
 * 键盘：ArrowDown / ArrowUp 在可用项间循环，Escape 关闭并把焦点还给触发按钮。
 */
export function Dropdown({
  trigger,
  items,
  align = "end",
  label,
}: {
  trigger: ReactNode;
  items: DropdownItem[];
  /** 菜单相对触发按钮的对齐方向 */
  align?: "start" | "end";
  /** 触发按钮的无障碍名称 */
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // 点击外部关闭
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  const enabledIndexes = items
    .map((item, index) => (item.disabled ? -1 : index))
    .filter((index) => index >= 0);

  function focusItem(index: number) {
    itemRefs.current[index]?.focus();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (!open || enabledIndexes.length === 0) return;

    const active = itemRefs.current.findIndex((el) => el === document.activeElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const pos = enabledIndexes.indexOf(active);
      const next = enabledIndexes[(pos + 1) % enabledIndexes.length];
      focusItem(next);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const pos = enabledIndexes.indexOf(active);
      const prev = enabledIndexes[(pos - 1 + enabledIndexes.length) % enabledIndexes.length];
      focusItem(prev);
    }
  }

  return (
    <div ref={containerRef} className="relative inline-flex" onKeyDown={handleKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((prev) => !prev)}
        className={`co-focusable inline-flex cursor-pointer items-center gap-1 rounded-[6px] border-2 border-ink px-3 py-1.5 text-[13px] font-bold shadow-[3px_3px_0_var(--color-ink)] transition-[transform,background-color,box-shadow] duration-150 ease-standard active:translate-x-0.5 active:translate-y-0.5 active:shadow-none ${
          open ? "bg-highlight text-ink" : "bg-canvas text-ink hover:-translate-y-0.5 hover:bg-highlight"
        }`}
      >
        {trigger}
      </button>

      {open ? (
        <div
          role="menu"
          className={`co-dropdown-in absolute top-full z-50 mt-1.5 flex min-w-[168px] flex-col rounded-[8px] border-2 border-ink bg-canvas p-1 shadow-[5px_5px_0_var(--color-ink)] ${
            align === "end" ? "right-0" : "left-0"
          }`}
        >
          {items.map((item, index) => (
            <div key={item.id} className="flex flex-col">
              {item.separated ? (
                <div className="my-1 h-0.5 bg-ink/15" role="separator" />
              ) : null}
              <button
                ref={(el) => {
                  itemRefs.current[index] = el;
                }}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  triggerRef.current?.focus();
                  item.onSelect();
                }}
                className={`co-focusable flex cursor-pointer items-center rounded-[4px] px-2.5 py-1.5 text-left text-[13px] font-medium transition-colors duration-150 ease-standard disabled:cursor-not-allowed disabled:opacity-50 ${
                  item.danger
                    ? "text-danger-ink hover:bg-danger-soft"
                    : "text-ink hover:bg-highlight"
                }`}
              >
                {item.label}
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
