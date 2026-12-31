// BFF AI 转发：仅从 HttpOnly Cookie 提取用户凭证，不信任浏览器自报身份。
import { gatewayError } from "@/shared/utils/bff-gateway";
import { tokenCookieName } from "@/shared/utils/token-cookie";

export const dynamic = "force-dynamic";

const AGENT_ORIGIN = process.env.AGENT_ORIGIN ?? "http://localhost:8787";

function isAllowedPath(path: string[]): boolean {
  if (path[0] !== "agent") return false;
  return path.every((segment) => {
    try {
      const decoded = decodeURIComponent(segment);
      return decoded !== "" && decoded !== "." && decoded !== ".." &&
        !/[/\\]|%(?:2f|5c|2e)/i.test(decoded);
    } catch {
      return false;
    }
  });
}

function timeoutMs(route: string): number {
  const stream = route.endsWith("/chat") || route.endsWith("/stream");
  const timeout = Number(stream ? process.env.AGENT_STREAM_TIMEOUT_MS : process.env.AGENT_FETCH_TIMEOUT_MS);
  return Number.isInteger(timeout) && timeout > 0 && timeout <= 2_147_483_647
    ? timeout
    : stream ? 330_000 : 60_000;
}

function readUserToken(request: Request): string | null {
  const cookie = request.headers.get("cookie") ?? "";
  const name = tokenCookieName(request.url);
  const entry = cookie.split(";").map((item) => item.trim()).find((item) => item.startsWith(`${name}=`));
  if (!entry) return null;
  try {
    const token = decodeURIComponent(entry.slice(name.length + 1));
    return token && /^[A-Za-z0-9._~+/-]+=*$/.test(token) ? token : null;
  } catch {
    return null;
  }
}

async function proxy(
  request: Request,
  ctx: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const { path } = await ctx.params;
  if (!isAllowedPath(path)) {
    return Response.json({ code: 400, data: null, message: "请求路径不合法" }, { status: 400 });
  }
  const route = path.map(encodeURIComponent).join("/");
  const incoming = new URL(request.url);
  // /api/agent/agent/runs/{id} → Agent 服务 /agent/runs/{id}
  const target = `${AGENT_ORIGIN}/${route}${incoming.search}`;
  const traceId = request.headers.get("x-trace-id")?.trim() || crypto.randomUUID();
  const requestHeaders = new Headers({
    "content-type": request.headers.get("content-type") ?? "application/json",
    "x-trace-id": traceId,
  });
  const token = readUserToken(request);
  if (token) requestHeaders.set("authorization", `Bearer ${token}`);

  const body = ["GET", "HEAD"].includes(request.method)
    ? undefined
    : await request.text();

  // 超时信号随正文流一起生效，同时保留客户端断连取消。
  const timeout = AbortSignal.timeout(timeoutMs(route));
  try {
    const resp = await fetch(target, {
      method: request.method,
      headers: requestHeaders,
      body,
      cache: "no-store",
      signal: AbortSignal.any([request.signal, timeout]),
    });
    const contentType = resp.headers.get("content-type") ?? "application/json";
    const responseTrace = resp.headers.get("x-trace-id")?.trim() || traceId;
    const retryAfter = resp.headers.get("retry-after");
    // 上游 5xx 不透传正文：堆栈或内部地址可能泄露主机、依赖与凭证线索
    if (resp.status >= 500) {
      await resp.body?.cancel();
      console.error(JSON.stringify({
        event: "bff_agent_upstream_error",
        trace_id: responseTrace,
        route,
        reason: "upstream_status",
        upstream_status: resp.status,
        upstream_type: contentType,
      }));
      const error = gatewayError(resp.status === 503 ? 503 : 502, responseTrace);
      if (retryAfter) error.headers.set("retry-after", retryAfter);
      return error;
    }
    const headers = new Headers({ "content-type": contentType, "x-trace-id": responseTrace });
    if (retryAfter) headers.set("retry-after", retryAfter);
    if (contentType.includes("text/event-stream")) {
      headers.set("cache-control", "no-cache, no-transform");
      headers.set("x-accel-buffering", "no");
    }
    return new Response(resp.body, {
      status: resp.status,
      headers,
    });
  } catch (error) {
    const name = typeof error === "object" && error !== null && "name" in error ? error.name : "";
    const timedOut = timeout.aborted || name === "TimeoutError" || (name === "AbortError" && !request.signal.aborted);
    return gatewayError(timedOut ? 504 : 502, traceId);
  }
}

export const GET = proxy;
export const POST = proxy;
