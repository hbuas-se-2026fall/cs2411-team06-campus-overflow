// 逐字呈现：Agent 的正文必须通过来源检查与结果自检后才下发（不能让未审文本先到浏览器），
// 因此服务端一次性给整段回答；这里的打字机负责把整段切成帧逐字显示，观感等同流式输出。

/** 整体呈现约 1.5 秒；帧数固定，总长越大每帧步长越大。 */
export const REVEAL_FRAMES = 90;
export const REVEAL_FRAME_MS = 16;
/** 短句逐字反而更慢，直接显示。 */
export const REVEAL_MIN_CHARS = 40;

/** 每帧前进的字符数。 */
export const revealStep = (total: number): number => Math.max(1, Math.ceil(total / REVEAL_FRAMES));

/**
 * 逐帧回调正文前缀，最后一帧一定是完整正文；alive 返回 false 时立即停止。
 * 调用方需在 await 之后再落库，避免把半截文本存成回答。
 */
export const revealText = async (
  full: string,
  onFrame: (shown: string) => void,
  alive: () => boolean = () => true,
): Promise<void> => {
  if (full.length < REVEAL_MIN_CHARS) {
    if (alive()) onFrame(full);
    return;
  }
  const step = revealStep(full.length);
  for (let shown = step; shown < full.length; shown += step) {
    if (!alive()) return;
    onFrame(full.slice(0, shown));
    await new Promise((resolve) => setTimeout(resolve, REVEAL_FRAME_MS));
  }
  if (alive()) onFrame(full);
};
