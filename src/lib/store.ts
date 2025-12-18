// src/lib/store.ts
// Lightweight persistence layer (localStorage) + simple hook-like helpers

export type TestResultRow = {
  serial: string;
  result: "PASS" | "FAIL";
  ts: number;
};

const LS_KEYS = {
  results: "mes.results.v1",          // آخر النتائج
  recentSerials: "mes.recentSerials", // آخر سيريالات تم إدخالها
  prefs: "mes.prefs",                 // تفضيلات الواجهة: dark/presentation
} as const;

// --- helpers ---
function readJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed as T;
  } catch {
    return fallback;
  }
}
function writeJSON<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

// --- Results store (keeps last N results) ---
const MAX_RESULTS = 50;

export function getResults(): TestResultRow[] {
  const list = readJSON<TestResultRow[]>(LS_KEYS.results, []);
  // ensure basic shape
  return Array.isArray(list) ? list.slice(0, MAX_RESULTS) : [];
}

export function saveResult(row: TestResultRow) {
  const list = getResults();
  // de-dup consecutive same ts/serial if any
  const next = [row, ...list].slice(0, MAX_RESULTS);
  writeJSON(LS_KEYS.results, next);
}

export function mergeResults(rows: TestResultRow[]) {
  if (!rows?.length) return;
  const map = new Map<string, TestResultRow>();
  // server rows first (trust server), then local to keep latest
  [...rows, ...getResults()].forEach((r) => {
    const key = `${r.serial}-${r.ts}`;
    map.set(key, r);
  });
  // newest first
  const merged = [...map.values()].sort((a, b) => b.ts - a.ts).slice(0, MAX_RESULTS);
  writeJSON(LS_KEYS.results, merged);
}

export function clearResults() {
  writeJSON(LS_KEYS.results, []);
}

// --- Recent Serials ---
export function getRecentSerials(limit = 10): string[] {
  const list = readJSON<string[]>(LS_KEYS.recentSerials, []);
  return Array.isArray(list) ? list.slice(0, limit) : [];
}

export function pushRecentSerial(serial: string, limit = 10) {
  const s = serial.trim().toUpperCase();
  if (!s) return;
  const list = getRecentSerials(limit).filter((x) => x !== s);
  list.unshift(s);
  writeJSON(LS_KEYS.recentSerials, list.slice(0, limit));
}

// --- UI Prefs (presentation/dark) ---
export type UIPrefs = {
  presentation?: boolean;
  theme?: "light" | "dark" | "system";
};

export function getPrefs(): UIPrefs {
  return readJSON<UIPrefs>(LS_KEYS.prefs, { presentation: false, theme: "system" });
}

export function savePrefs(p: Partial<UIPrefs>) {
  const cur = getPrefs();
  writeJSON(LS_KEYS.prefs, { ...cur, ...p });
}