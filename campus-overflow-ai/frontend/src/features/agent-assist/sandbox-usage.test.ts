// 沙箱使用状态推导：编排步骤占 ROUTER 卡、工具步骤占 MUL 卡，只点亮运行中的那张。
import { describe, expect, it } from "vitest";

import type { RunStep } from "@/features/agent-chat/run-steps";
import { busySandboxKeys, sandboxKeyForSteps } from "./sandbox-usage";

const step = (id: string, status: RunStep["status"] = "running"): RunStep => ({ id, status });

describe("sandboxKeyForSteps", () => {
  it("编排步骤按出现顺序轮转 ROUTER 卡，工具步骤轮转 MUL 卡", () => {
    const assignment = sandboxKeyForSteps([
      step("plan", "done"),
      step("a1-s1", "done"),
      step("a1-s2", "done"),
      step("draft", "done"),
      step("check", "done"),
    ]);
    expect(assignment.get("plan")).toBe("router-agent-1");
    expect(assignment.get("a1-s1")).toBe("mul-agent-1");
    expect(assignment.get("a1-s2")).toBe("mul-agent-2");
    expect(assignment.get("draft")).toBe("router-agent-2");
    expect(assignment.get("check")).toBe("router-agent-3");
  });

  it("同一 id 始终映射同一张卡；重试轮次的工具步骤继续轮转", () => {
    const steps = [
      step("plan", "done"),
      step("a1-s1", "failed"),
      step("a2-rework", "done"),
      step("a2-s1", "done"),
      step("a2-s2", "done"),
      step("draft", "done"),
    ];
    const first = sandboxKeyForSteps(steps);
    const again = sandboxKeyForSteps(steps);
    expect(first).toEqual(again);
    expect(first.get("a2-rework")).toBe("router-agent-2");
    expect(first.get("a2-s1")).toBe("mul-agent-2");
    expect(first.get("a2-s2")).toBe("mul-agent-3");
    expect(first.get("draft")).toBe("router-agent-3");
  });
});

describe("busySandboxKeys", () => {
  it("只把运行中步骤占用的卡计入使用中", () => {
    const busy = busySandboxKeys([
      step("plan", "done"),
      step("a1-s1", "running"),
      step("a1-s2", "failed"),
      step("draft", "pending"),
    ]);
    expect([...busy]).toEqual(["mul-agent-1"]);
  });

  it("多个步骤并行运行时点亮多张卡；全部完成则清空", () => {
    const parallel = busySandboxKeys([
      step("a1-s1", "running"),
      step("a1-s2", "running"),
      step("draft", "running"),
    ]);
    expect([...parallel].sort()).toEqual(["mul-agent-1", "mul-agent-2", "router-agent-1"]);

    const finished = busySandboxKeys([
      step("a1-s1", "done"),
      step("a1-s2", "done"),
      step("draft", "done"),
    ]);
    expect(finished.size).toBe(0);
  });
});
