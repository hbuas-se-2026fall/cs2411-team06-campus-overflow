import { describe, expect, it, vi } from "vitest";
import { REVEAL_MIN_CHARS, revealStep, revealText } from "./typewriter";

describe("逐字呈现", () => {
  it("步长随正文长度增长，整体帧数稳定", () => {
    expect(revealStep(0)).toBe(1);
    expect(revealStep(45)).toBe(1);
    expect(revealStep(180)).toBe(2);
    expect(revealStep(900)).toBe(10);
  });

  it("短正文不逐字，直接给完整内容", async () => {
    const frames: string[] = [];
    const text = "短".repeat(REVEAL_MIN_CHARS - 1);
    await revealText(text, shown => frames.push(shown));
    expect(frames).toEqual([text]);
  });

  it("长正文逐帧增长，最后一帧是完整正文", async () => {
    vi.useFakeTimers();
    const full = "甲".repeat(200);
    const frames: string[] = [];
    const done = revealText(full, shown => frames.push(shown));
    await vi.runAllTimersAsync();
    await done;
    vi.useRealTimers();
    expect(frames.length).toBeGreaterThan(1);
    expect(frames[0]).toBe(full.slice(0, revealStep(full.length)));
    expect(frames.at(-1)).toBe(full);
  });

  it("中途失效后不再刷新", async () => {
    vi.useFakeTimers();
    const frames: string[] = [];
    const done = revealText("乙".repeat(200), shown => frames.push(shown), () => frames.length < 2);
    await vi.runAllTimersAsync();
    await done;
    vi.useRealTimers();
    expect(frames).toHaveLength(2);
    expect(frames.at(-1)).not.toBe("乙".repeat(200));
  });
});
