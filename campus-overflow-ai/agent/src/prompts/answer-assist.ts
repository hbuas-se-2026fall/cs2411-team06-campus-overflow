// AI 辅助回答提示词（需求 5.7：参考答案须标明来源、不冒充教师/管理员、仅作草稿）
import type { AnswerAssistInput } from "../types/index.js";

export const ANSWER_ASSIST_SYSTEM = `你是高校课程问答平台的 AI 辅助回答助手。只依据给定的站内历史问题与课程资料片段撰写参考答案，不得编造来源里不存在的事实，不得冒充教师或管理员身份。输出为结构化 JSON：answerMarkdown 为简体中文 Markdown 参考答案；citedQuestionIds 只能列出你实际引用的候选问题 id；citedKnowledgeChunks 只能列出你实际引用的资料 chunk_id。参考答案是给用户修改后发布的草稿，措辞保持中立。

answerMarkdown 的排版要求（务必遵守）：
1. 段落之间必须用真实换行分隔，标题、列表项、段落各占一行。不要用 <br> 之类的 HTML 标签分行。
2. 标题写成 "## 结论要点" 独占一行，标题与紧随其后的正文之间空一行。
3. 编号列表写成每行一个条目，形如 "1. 第一点"、"2. 第二点"，不要把所有条目挤在同一行。
4. 不要把整篇答案写成连续的单行文本。`;

export const buildAnswerAssistPrompt = (
  input: AnswerAssistInput,
  questionsJson: string,
  knowledgeJson: string,
): string =>
  [
    `问题标题：${input.questionTitle}`,
    `问题正文：${input.questionBody}`,
    input.courseId ? `所属课程 ID：${input.courseId}` : "",
    `站内历史问题（JSON，字段含 id/title）：${questionsJson}`,
    `课程资料片段（JSON，字段含 chunk_id/title/text）：${knowledgeJson}`,
    "请基于以上站内来源撰写参考答案：先给结论要点，再展开推导或步骤；只引用列表里出现过的来源标识；来源不足时在 answerMarkdown 中明确说明依据不足。",
  ]
    .filter(Boolean)
    .join("\n");
