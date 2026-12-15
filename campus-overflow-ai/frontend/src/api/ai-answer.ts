// AI 回答卡片数据（需求语义：提问即自动 RAG 生成，独立卡片仅供参考）
// 不计入回答数、不可采纳/不可投票；评论区即「追问」线程
import { apiFetch, apiFetchRaw } from "./client";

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

export interface AiAnswerProgress {
  status: string;
  stage: string;
  elapsed_s: number;
}

/**
 * 订阅 AI 回答进度流（SSE）。
 *
 * 用 fetch + ReadableStream 而不是 EventSource：登录态在 HttpOnly Cookie 之外还依赖
 * 后端地址前缀，且需要 AbortSignal 取消；EventSource 两者都不好控制。
 * 流断开或解析失败只结束本次订阅，卡片仍会走原有轮询兜底。
 */
export async function streamAiAnswerProgress(
  questionId: number,
  options: { signal?: AbortSignal; onEvent: (event: AiAnswerProgress) => void },
): Promise<void> {
  const response = await apiFetchRaw(`/questions/${questionId}/ai-answer/stream`, {
    signal: options.signal,
  });
  const reader = response.body?.getReader();
  if (!reader) return;
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true });
      // SSE 以空行分帧；保留最后一段不完整帧留待下次拼接
      const frames = buffer.split("\n\n");
      buffer = frames.pop() ?? "";
      for (const frame of frames) {
        const data = frame
          .split("\n")
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trim())
          .join("");
        if (!data) continue;
        try {
          options.onEvent(JSON.parse(data) as AiAnswerProgress);
        } catch {
          // 忽略半帧/非 JSON 心跳，下一个事件继续
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
