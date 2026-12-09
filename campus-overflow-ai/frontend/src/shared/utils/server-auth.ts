import { cookies, headers } from "next/headers";

import type { UserMe } from "@/shared/types/auth";

import { readServerMeCache, writeServerMeCache } from "./server-me-cache";
import { tokenCookieName } from "./token-cookie";

const BACKEND_ORIGIN = process.env.BACKEND_ORIGIN ?? "http://localhost:8000";
const FETCH_TIMEOUT_MS = Number(process.env.BACKEND_FETCH_TIMEOUT_MS ?? 5_000);
const COOKIE_PREFIX = "co_token_";
const ME_PATH = "/api/users/me";

interface CookieItem {
  name: string;
  value: string;
}

// 同一个 Token 并发未命中时复用同一次后端请求，避免布局与页面同时渲染造成重复往返
const inflight = new Map<string, Promise<UserMe | null>>();

/** 请求 URL 是否自带显式端口；只有反代把端口吃掉（URL 无端口）时才允许单候选兜底。 */
function hasExplicitPort(rawUrl: string): boolean {
  try {
    return new URL(rawUrl).port !== "";
  } catch {
    return true;
  }
}

/**
 * 按当前请求端口选 Cookie，端口必须严格对应。
 * 单候选兜底只留给「URL 里没有端口」的反代场景：显式 :3000/:3010/:3020 时绝不跨端口取，
 * 否则 3000 的登录态会被 3010/3020 认成自己——那两端明明没有 Cookie 却判定为已登录，
 * 登录页（已登录即按角色送回首页）因此进不去，表现就是「一端登录成功，另外两端登录不了」。
 */
function pickToken(items: CookieItem[], rawUrl: string): string | null {
  const candidates = items.filter(
    (item) => item.name.startsWith(COOKIE_PREFIX) && item.value,
  );
  const preferred = candidates.find((item) => item.name === tokenCookieName(rawUrl));
  if (preferred) return preferred.value;
  if (candidates.length === 1 && !hasExplicitPort(rawUrl)) return candidates[0].value;
  return null;
}

async function requestUrl(): Promise<string> {
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host") ?? "localhost";
  const proto = headerStore.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

async function fetchMe(token: string): Promise<UserMe | null> {
  try {
    const response = await fetch(`${BACKEND_ORIGIN}${ME_PATH}`, {
      headers: { authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { data?: UserMe } | null;
    const me = body?.data ?? null;
    // 只缓存成功身份；401/超时等失败不写入，避免坏凭证或后端抖动被放大成 10s 的误判
    if (me) writeServerMeCache(token, me, Date.now());
    return me;
  } catch {
    // 超时或网络错误：按未登录处理，由页面展示登录入口；记录交给 BFF/后端日志
    return null;
  }
}

/**
 * 读取当前请求的登录 Cookie，调用后端 `/api/users/me` 验签并返回可信身份。
 * 无 Cookie、凭证失效、后端不可达一律返回 null（按未登录处理），不把异常抛到页面。
 * 成功身份按 Token 缓存 10s，并合并同一 Token 的并发请求。
 */
export async function getServerMe(): Promise<UserMe | null> {
  const jar = await cookies();
  const token = pickToken(jar.getAll(), await requestUrl());
  if (!token) return null;

  const cached = readServerMeCache(token, Date.now());
  if (cached !== undefined) return cached;

  const pending = inflight.get(token);
  if (pending) return pending;

  const request = fetchMe(token).finally(() => {
    inflight.delete(token);
  });
  inflight.set(token, request);
  return request;
}
