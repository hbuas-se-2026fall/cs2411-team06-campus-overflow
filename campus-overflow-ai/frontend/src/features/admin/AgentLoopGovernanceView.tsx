"use client";

// Agent Loop 治理：只讲治理闭环与 dry-run 语义。
// 沙箱（治理助手 / 连接池的运行环境）与 Agent 运行记录都在右侧治理助手抽屉里，
// 这里不再重复做成说明表单或状态列表。
import { Card } from "@/shared/components";

import { OPEN_DRAWER_EVENT } from "./drawerEvent";

const LOOP_STAGES = [
  ["观察与发现", "读取内容与当前版本"],
  ["规划动作", "模型提出受控动作建议"],
  ["人工审批", "逐项确认动作、参数与目标"],
  ["受控执行", "后端复核后原子执行"],
  ["重新观察", "读取执行后的真实状态"],
  ["效果评估", "判断是否达到治理目标"],
  ["终结或转人工", "完成、进入下一轮或交人工"],
] as const;

export function AgentLoopGovernanceView() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-semibold text-ink">Agent Loop 治理</h2>
          <p className="mt-2 max-w-[72ch] text-[13px] leading-relaxed text-ink-muted">
            模型只负责观察、规划和提出建议；高风险动作必须经过人工审批，并由业务后端复核后执行。
            运行记录与沙箱环境在右侧「治理助手」抽屉的「运行」「环境」页签。
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent(OPEN_DRAWER_EVENT, { detail: { tab: "runs" } }))}
          className="co-focusable rounded-md border border-line bg-canvas px-3 py-2 text-[13px] font-medium text-ink transition-colors duration-150 ease-standard hover:bg-panel"
        >
          查看运行记录
        </button>
      </div>

      <Card className="p-5">
        <h3 className="text-[16px] font-semibold text-ink">治理闭环</h3>
        <ol className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {LOOP_STAGES.map(([title, description], index) => (
            <li key={title} className="rounded-md border border-line bg-panel p-4">
              <span className="text-[12px] font-medium text-brand">步骤 {index + 1}</span>
              <p className="mt-1 text-[14px] font-semibold text-ink">{title}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-subtle">{description}</p>
            </li>
          ))}
        </ol>
      </Card>

      <Card className="flex flex-col gap-2 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[16px] font-semibold text-ink">治理预演 dry-run</h3>
          <span className="rounded-sm bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand-strong">
            只读预演
          </span>
        </div>
        <p className="text-[13px] leading-relaxed text-ink-muted">
          复用人工审批前的目标状态与版本校验，只统计预计影响的问答与评论；不会创建工单、写审计或修改目标状态。
        </p>
        <p className="rounded-md bg-panel px-3 py-2 text-[12px] text-ink-subtle">
          版本不一致时拒绝继续；真正执行仍须人工审批，并由业务后端复核后完成。
        </p>
      </Card>
    </div>
  );
}
