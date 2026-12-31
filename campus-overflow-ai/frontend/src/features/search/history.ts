// 搜索历史（localStorage，key=co_search_history）：纯函数，storage 由调用方注入便于测试
// 规格（§2.17）：最近 10 条，新搜索置顶去重，逐条可删、一键清空
export const SEARCH_HISTORY_KEY = "co_search_history";
export const SEARCH_HISTORY_LIMIT = 10;

type HistoryStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

// 读取并净化历史：坏 JSON / 非数组 / 非字符串项一律丢弃，去重后截断上限
export function loadSearchHistory(storage: HistoryStorage): string[] {
  let raw: string | null;
  try {
    raw = storage.getItem(SEARCH_HISTORY_KEY);
  } catch {
    return [];
  }
  if (raw === null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const keywords: string[] = [];
  for (const item of parsed) {
    if (typeof item !== "string") continue;
    const value = item.trim();
    if (!value || keywords.includes(value)) continue;
    keywords.push(value);
  }
  return keywords.slice(0, SEARCH_HISTORY_LIMIT);
}

function writeHistory(storage: HistoryStorage, keywords: string[]): void {
  try {
    // 空历史直接移除 key，避免 localStorage 里残留 "[]"
    if (keywords.length === 0) {
      storage.removeItem(SEARCH_HISTORY_KEY);
      return;
    }
    storage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(keywords));
  } catch {
    // 存储不可用时仍返回内存中的历史，搜索本身不受影响
  }
}

// 新搜索置顶去重；空白关键词不写入（返回当前历史不变）
export function saveSearchKeyword(storage: HistoryStorage, keyword: string): string[] {
  const value = keyword.trim();
  if (!value) return loadSearchHistory(storage);
  const next = [value, ...loadSearchHistory(storage).filter((item) => item !== value)];
  const capped = next.slice(0, SEARCH_HISTORY_LIMIT);
  writeHistory(storage, capped);
  return capped;
}

export function removeSearchKeyword(storage: HistoryStorage, keyword: string): string[] {
  const next = loadSearchHistory(storage).filter((item) => item !== keyword);
  writeHistory(storage, next);
  return next;
}

export function clearSearchHistory(storage: HistoryStorage): string[] {
  try {
    storage.removeItem(SEARCH_HISTORY_KEY);
  } catch {
    // 存储不可用时仍视为已清空当前界面历史
  }
  return [];
}

// 按账号隔离，匿名搜索也不复用旧版未区分归属的历史。存储不可用时仍可搜索。
export function historyFor(userId: number | null): HistoryStorage {
  const key = `${SEARCH_HISTORY_KEY}:${userId ?? "guest"}`;
  return {
    getItem() {
      try { return window.localStorage.getItem(key); } catch { return null; }
    },
    setItem(_, value) {
      try { window.localStorage.setItem(key, value); } catch { return; }
    },
    removeItem() {
      try { window.localStorage.removeItem(key); } catch { return; }
    },
  };
}
