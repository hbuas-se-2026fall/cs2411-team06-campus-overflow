// 环境配置：模型接入与内部接口地址统一读取，避免散落 process.env
import { createOpenAI } from "@ai-sdk/openai";

export interface ModelConfig {
  apiKey: string;
  baseURL?: string;
  modelId: string;
}

export class ModelNotConfiguredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ModelNotConfiguredError";
  }
}

export const resolveModelConfig = (): ModelConfig => ({
  apiKey: process.env.OPENAI_API_KEY ?? "",
  baseURL: process.env.OPENAI_BASE_URL,
  modelId: process.env.AGENT_MODEL_ID ?? "gpt-4o-mini",
});

export const createLanguageModel = (config: ModelConfig = resolveModelConfig()) => {
  if (!config.apiKey) {
    throw new ModelNotConfiguredError("模型未配置：缺少 OPENAI_API_KEY");
  }
  const provider = createOpenAI({ apiKey: config.apiKey, baseURL: config.baseURL });
  // 强制走 chat/completions 传输：默认的 Responses API 在第三方网关上
  // 常不支持 json_schema（json_schema 被忽略、模型自造字段名甚至返回推理散文），
  // 导致规划/审查的结构化输出自检失败；chat/completions 的 response_format 是网关普遍实现的。
  return provider.chat(config.modelId);
};
