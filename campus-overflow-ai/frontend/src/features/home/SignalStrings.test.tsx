import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SignalStrings } from "./SignalStrings";

function stubMotion(matches: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query.includes("prefers-reduced-motion") ? matches : false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

function stubAudio() {
  const createOscillator = vi.fn(() => ({
    type: "",
    frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  }));
  const close = vi.fn().mockResolvedValue(undefined);
  class FakeAudioContext {
    state = "running";
    currentTime = 0;
    destination = {};
    createOscillator = createOscillator;
    createGain = () => ({
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
    });
    resume = vi.fn().mockResolvedValue(undefined);
    close = close;
  }
  vi.stubGlobal("AudioContext", FakeAudioContext);
  return { createOscillator, close };
}

class TestPointerEvent extends MouseEvent {
  pointerId: number;
  pointerType: string;

  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 0;
    this.pointerType = init.pointerType ?? "";
  }
}

function stubPointerEvent() {
  vi.stubGlobal("PointerEvent", TestPointerEvent);
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("SignalStrings", () => {
  it("信号弦按钮支持键盘 Enter/空格触发声音，且不重复响应指针点击", () => {
    stubMotion(false);
    const { createOscillator } = stubAudio();
    render(<SignalStrings />);

    const first = screen.getAllByRole("button", { name: /拨动第/ })[0];
    expect(first.className).toContain("co-focusable-dark");

    // 指针点击由 pointerdown 处理，click 的 detail 非 0 时不重复发声
    fireEvent.click(first, { detail: 1 });
    expect(createOscillator).not.toHaveBeenCalled();

    fireEvent.click(first, { detail: 0 });
    expect(createOscillator).toHaveBeenCalledTimes(1);
  });

  it("信号弦不阻挡窄屏纵向滚动，触控横向滑动不弯曲弦线", () => {
    stubMotion(false);
    stubPointerEvent();
    stubAudio();
    render(<SignalStrings />);

    const first = screen.getAllByRole("button", { name: /拨动第/ })[0];
    const path = first.querySelector("path") as SVGPathElement;
    const svg = first.querySelector("svg") as SVGElement;
    const initialPath = path.getAttribute("d");
    expect(first.className).not.toContain("co-string-row");
    expect(svg.className.baseVal).toContain("co-string-row");
    expect(svg.className.baseVal).toContain("pointer-events-none");

    fireEvent.pointerMove(first, {
      pointerId: 1,
      pointerType: "touch",
      clientX: 20,
      clientY: 8,
    });
    expect(path.getAttribute("d")).toBe(initialPath);
  });

  it("减少动效时仍可发声，但不启动弹簧动画", () => {
    stubMotion(true);
    stubPointerEvent();
    const { createOscillator } = stubAudio();
    const raf = vi.fn(() => 1);
    vi.stubGlobal("requestAnimationFrame", raf);
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    render(<SignalStrings />);

    const first = screen.getAllByRole("button", { name: /拨动第/ })[0];
    const path = first.querySelector("path") as SVGPathElement;

    fireEvent.pointerDown(first, { pointerId: 1, pointerType: "mouse", clientX: 10 });
    fireEvent.pointerLeave(first);
    fireEvent.click(first, { detail: 0 });

    expect(createOscillator).toHaveBeenCalledTimes(2);
    expect(raf).not.toHaveBeenCalled();
    expect(path.getAttribute("d")).toBe("M 0 12 Q 400.0 12.0 800 12");
  });
});
