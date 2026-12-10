// AI 回答卡片数据（需求语义：提问即自动 RAG 生成，独立卡片仅供参考）
// 不计入回答数、不可采纳/不可投票；评论区即「追问」线程
import { apiFetch } from "./client";

export interface AiAnswerSource {
  kind: "question" | "knowledge";
  id?: number;
  chunkId?: string;
  title: string;
  url?: string;
}

export interface AiAnswerView {
  answer_id: number;
  question_id: number;
  /** generating / ready / failed */
  status: string;
  body: string;
  sources: AiAnswerSource[];
  note: string;
  created_at: string;
}

export function fetchAiAnswer(questionId: number) {
  return apiFetch<AiAnswerView>(`/questions/${questionId}/ai-answer`);
}

export function retryAiAnswer(questionId: number) {
  return apiFetch<{ answer_id: number; status: string }>(
    `/questions/${questionId}/ai-answer/retry`,
    { method: "POST" },
  );
}
