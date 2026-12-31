/** 识别游客未登录 / 会话过期（接口 401 文案），与普通网络或服务端错误区分。 */
export function isGuestAuthError(message: string | null | undefined): boolean {
  if (!message) return false;
  return (
    message.includes("未登录") ||
    message.includes("登录已过期") ||
    message.includes("401")
  );
}
