/**
 * 生成 UUID v4 的唯一标识。
 *
 * 为什么不能直接用 `crypto.randomUUID`：它是**安全上下文专属 API**，
 * 只有在 HTTPS 或 localhost 下才存在。项目私有化部署常见「HTTP + 公网/内网 IP」形态，
 * 此时 `crypto.randomUUID` 为 undefined，浏览器端一调就抛 TypeError，
 * 表现为页面直接落到 "This page couldn't load"（服务端渲染却是 200，很容易误判成网络问题）。
 *
 * 因此统一走本函数：可用时用原生实现，不可用时用同样安全的 getRandomValues
 * （`crypto.getRandomValues` 不受安全上下文限制）自行拼 v4。
 */
export function uid(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();

  const bytes = new Uint8Array(16);
  if (c && typeof c.getRandomValues === "function") c.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);

  // 版本位固定为 4，变体位固定为 10xx（RFC 4122）
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
