import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { KineticTitle } from "./KineticTitle";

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

describe("KineticTitle", () => {
  it("标题无障碍名称固定为问题广场，触控拖拽保持静态且不拦截滚动", () => {
    stubMotion(false);
    stubPointerEvent();
    render(<KineticTitle />);

    const heading = screen.getByRole("heading", { name: "问题广场" });
    const letter = heading.querySelector(".co-kinetic-letter") as HTMLElement;
    expect(letter).toBeTruthy();
    expect(letter.className).not.toContain("touch-none");

    fireEvent.pointerDown(letter, {
      button: 0,
      pointerId: 1,
      pointerType: "touch",
      clientX: 0,
      clientY: 0,
    });
    fireEvent.pointerMove(letter, {
      pointerId: 1,
      pointerType: "touch",
      clientX: 24,
      clientY: 18,
    });

    expect(letter.style.transform).toBe("");
  });

  it("桌面鼠标可拖拽字符，松手后复位", () => {
    stubMotion(false);
    stubPointerEvent();
    render(<KineticTitle />);

    const letter = screen.getByRole("heading", { name: "问题广场" }).querySelector(
      ".co-kinetic-letter",
    ) as HTMLElement;
    fireEvent.pointerDown(letter, {
      button: 0,
      pointerId: 2,
      pointerType: "mouse",
      clientX: 10,
      clientY: 10,
    });
    fireEvent.pointerMove(letter, {
      pointerId: 2,
      pointerType: "mouse",
      clientX: 40,
      clientY: 30,
    });
    expect(letter.style.transform).toContain("translate(30px, 20px)");

    fireEvent.pointerUp(letter, { pointerId: 2, pointerType: "mouse" });
    expect(letter.style.transform).toBe("");
  });

  it("减少动效时不响应指针拖拽", () => {
    stubMotion(true);
    stubPointerEvent();
    render(<KineticTitle />);

    const letter = screen.getByRole("heading", { name: "问题广场" }).querySelector(
      ".co-kinetic-letter",
    ) as HTMLElement;
    fireEvent.pointerDown(letter, {
      button: 0,
      pointerId: 3,
      pointerType: "mouse",
      clientX: 0,
      clientY: 0,
    });
    fireEvent.pointerMove(letter, {
      pointerId: 3,
      pointerType: "mouse",
      clientX: 50,
      clientY: 50,
    });

    expect(letter.style.transform).toBe("");
  });
});
