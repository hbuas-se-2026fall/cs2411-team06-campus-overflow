import { afterEach, describe, expect, it, vi } from "vitest";

import { mountFullscreenShader } from "./engine";

function mountScene(reduce: boolean) {
  const canvas = document.createElement("canvas");
  const draw = vi.fn();
  const gl = new Proxy({ drawArrays: draw }, {
    get: (target, key) => Reflect.get(target, key) ?? (() => true),
  });
  vi.stubGlobal("navigator", { userAgent: "测试浏览器" });
  Object.defineProperty(canvas, "getContext", { value: () => gl });

  const media = Object.assign(new EventTarget(), { matches: reduce });
  vi.stubGlobal("matchMedia", () => media);
  const frames = new Map<number, FrameRequestCallback>();
  let next = 0;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    frames.set(++next, cb);
    return next;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  let resize: () => void;
  let intersect: (entries: { isIntersecting: boolean }[]) => void;
  vi.stubGlobal("ResizeObserver", class {
    constructor(cb: typeof resize) { resize = cb; }
    observe() {}
    disconnect() {}
  });
  vi.stubGlobal("IntersectionObserver", class {
    constructor(cb: typeof intersect) { intersect = cb; }
    observe() {}
    disconnect() {}
  });

  let width = 400;
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, width, 240);
  const dispose = mountFullscreenShader(canvas, "", {
    baseColor: [1, 1, 1], accentColor: [1, 0, 0], warmColor: [1, 1, 0],
  });
  return {
    draw, frames, dispose,
    resize(value: number) { width = value; resize(); },
    visible(value: boolean) { intersect([{ isIntersecting: value }]); },
    reduce(value: boolean) { media.matches = value; media.dispatchEvent(new Event("change")); },
    tick(now = 100) {
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach((cb) => cb(now));
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("画布按需绘制", () => {
  it("减少动态效果时合并尺寸变化，补绘一帧后保持静止", () => {
    const scene = mountScene(true);
    try {
      scene.tick();
      expect(scene.draw).toHaveBeenCalledTimes(1);
      scene.resize(400);
      expect(scene.frames.size).toBe(0);
      scene.resize(500);
      scene.resize(600);
      scene.tick();
      expect(scene.draw).toHaveBeenCalledTimes(2);
      expect(scene.frames.size).toBe(0);
    } finally {
      scene.dispose();
    }
  });

  it("初始离屏的静态画布进入视口后补绘，离屏调整尺寸不启动帧循环", () => {
    const scene = mountScene(true);
    try {
      scene.visible(false);
      scene.tick();
      expect(scene.draw).not.toHaveBeenCalled();
      scene.visible(true);
      scene.tick();
      expect(scene.draw).toHaveBeenCalledTimes(1);
      scene.visible(false);
      scene.resize(510);
      expect(scene.frames.size).toBe(0);
      scene.visible(true);
      scene.tick();
      expect(scene.draw).toHaveBeenCalledTimes(2);
      expect(scene.frames.size).toBe(0);
    } finally {
      scene.dispose();
    }
  });

  it("切到后台即取消帧，回到前台仍需画布可见", () => {
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    const scene = mountScene(false);
    try {
      expect(scene.frames.size).toBe(1);
      hidden.mockReturnValue(true);
      document.dispatchEvent(new Event("visibilitychange"));
      expect(scene.frames.size).toBe(0);
      scene.visible(false);
      hidden.mockReturnValue(false);
      document.dispatchEvent(new Event("visibilitychange"));
      expect(scene.frames.size).toBe(0);
      scene.visible(true);
      expect(scene.frames.size).toBe(1);
    } finally {
      scene.dispose();
      hidden.mockRestore();
    }
  });

  it("动画限帧，切换系统偏好立即生效，卸载后不再调度", () => {
    const scene = mountScene(false);
    try {
      scene.tick();
      scene.tick(110);
      expect(scene.draw).toHaveBeenCalledTimes(1);
      scene.reduce(true);
      scene.tick(120);
      expect(scene.frames.size).toBe(0);
      scene.reduce(false);
      scene.tick(125);
      expect(scene.frames.size).toBe(1);
      scene.visible(false);
      expect(scene.frames.size).toBe(0);
      scene.visible(true);
      expect(scene.frames.size).toBe(1);
    } finally {
      scene.dispose();
    }
    scene.reduce(true);
    expect(scene.frames.size).toBe(0);
  });
});
