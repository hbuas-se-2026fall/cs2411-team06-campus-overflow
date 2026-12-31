// 教师工单、治理队列和助手共用展示名称，接口及冻结调用仍使用原始值。
export const TARGET_LABELS: Record<string, string> = {
  question: "问题", answer: "回答", comment: "评论", user: "用户", mcp_tool: "外部 MCP 工具",
};

export const RISK_LABELS: Record<string, string> = {
  low: "低", medium: "中", high: "高",
};

export const SOURCE_LABELS: Record<string, string> = {
  agent: "智能助手", teacher: "教师", admin: "管理员", manager: "管理员", system: "系统", user: "用户",
};

export const CASE_STATUS_LABELS: Record<string, string> = {
  pending: "待处理", agent_proposed: "助手已提议", manager_directed: "管理员通道",
  executed: "已执行", rejected: "已拒绝",
};
