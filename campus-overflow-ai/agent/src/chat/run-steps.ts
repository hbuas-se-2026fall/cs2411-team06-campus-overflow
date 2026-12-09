// 运行步骤（SSE step 事件）：只带工具名、条数、状态这类元数据，绝不带模型正文，
// 前端据此渲染像待办清单一样、随任务逐步展开的运行视图。
export type RunStepStatus = "pending" | "running" | "done" | "failed";

export interface RunStep {
  /** 同一次运行内稳定：更新同一 id 即覆盖该行，客户端按首次出现顺序排列。 */
  id: string;
  /** 面向用户的动作描述；缺省时客户端保留上一版文案。 */
  label?: string;
  /** 元数据补充，例如工具名或结果条数。 */
  detail?: string;
  status: RunStepStatus;
}

/** 工具名到动作描述：与前端 agentLabels 口径一致，便于和运行记录对照。 */
const TOOL_LABELS: Record<string, string> = {
  searchKnowledge: "检索课程教材",
  searchQuestions: "检索站内问题",
  fetchCertifiedAnswer: "读取认证答案",
  fetchQuestionDetail: "读取问题详情",
  fetchTags: "读取标签表",
  listCourses: "读取课程列表",
  searchWeb: "联网检索公开资料",
  readWebPage: "读取公开网页",
  fetchKnowledgeTree: "读取知识树",
  fetchModerationTarget: "读取待审内容",
};

export const toolLabel = (name: string): string => TOOL_LABELS[name] ?? name;
