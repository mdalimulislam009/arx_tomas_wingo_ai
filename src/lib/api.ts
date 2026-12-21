import type { DrawRecord, Mode } from './types';

export interface FetchPathDef {
  name: 'Direct' | 'AllOrigins' | 'CodeTabs';
  timeout: number;
  wrap: (url: string) => string;
}

export const API_PATHS: FetchPathDef[] = [
  { name: 'Direct', timeout: 12000, wrap: (u) => u },
  { name: 'AllOrigins', timeout: 9000, wrap: (u) => `https://api.allorigins.win/raw?url=${encodeURIComponent(u)}` },
  { name: 'CodeTabs', timeout: 9000, wrap: (u) => `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(u)}` },
];

export function pathByName(name: string): FetchPathDef {
  return API_PATHS.find((p) => p.name === name) ?? API_PATHS[0];
}

export const WINGO_API_ENDPOINTS: Record<Mode, string> = {
  '30S': 'https://draw.ar-lottery01.com/WinGo/WinGo_30S/GetHistoryIssuePage.json',
  '1M': 'https://draw.ar-lottery01.com/WinGo/WinGo_1M/GetHistoryIssuePage.json',
  '3M': 'https://draw.ar-lottery01.com/WinGo/WinGo_3M/GetHistoryIssuePage.json',
  '5M': 'https://draw.ar-lottery01.com/WinGo/WinGo_5M/GetHistoryIssuePage.json',
};

export function apiUrl(dur: Mode, pageNo: number, pageSize: number, withTs = true): string {
  const base = WINGO_API_ENDPOINTS[dur];
  if (pageNo === 0) return base;
  return `${base}?pageNo=${pageNo}&pageSize=${pageSize}${withTs ? `&ts=${Date.now()}` : ''}`;
}

function fetchWithTimeout(url: string, ms: number): Promise<Response> {
  return new Promise((resolve, reject) => {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      ctl?.abort();
      reject(new Error(`timeout ${Math.round(ms / 1000)}s`));
    }, ms);

    fetch(url, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      signal: ctl?.signal,
    })
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((e) => {
        clearTimeout(timer);
        if (timedOut) return;
        reject(e);
      });
  });
}

function extractList(json: unknown): Array<Record<string, unknown>> | null {
  if (!json) return null;
  if (typeof json === 'string') {
    try {
      return extractList(JSON.parse(json));
    } catch {
      return null;
    }
  }
  if (Array.isArray(json)) return json as Array<Record<string, unknown>>;
  if (typeof json === 'object') {
    const obj = json as Record<string, unknown>;
    if (obj.data && typeof obj.data === 'object') {
      const d = obj.data as Record<string, unknown>;
      if (Array.isArray(d.list)) return d.list as Array<Record<string, unknown>>;
    }
    if (Array.isArray(obj.data)) return obj.data as Array<Record<string, unknown>>;
    if (Array.isArray(obj.list)) return obj.list as Array<Record<string, unknown>>;
    if (typeof obj.contents === 'string') return extractList(obj.contents);
  }
  return null;
}

export function normalizeDraws(list: Array<Record<string, unknown>>): DrawRecord[] {
  const out: DrawRecord[] = [];
  for (const item of list) {
    if (!item) continue;
    const rawIssue = item.issueNumber !== undefined ? item.issueNumber : item.issue;
    const rawNum = item.number !== undefined ? item.number : item.num;
    const issue = rawIssue !== undefined ? String(rawIssue) : '';
    const num = parseInt(String(rawNum), 10);
    if (issue.length > 0 && !Number.isNaN(num) && num >= 0 && num <= 9) {
      out.push({ issue, num });
    }
  }
  return out;
}

export function sortDrawsDesc(list: DrawRecord[]): DrawRecord[] {
  return list.sort((a, b) => {
    try {
      const x = BigInt(a.issue);
      const y = BigInt(b.issue);
      return x < y ? 1 : x > y ? -1 : 0;
    } catch {
      return b.issue.localeCompare(a.issue);
    }
  });
}

export function mergeDrawHistory(existing: DrawRecord[], incoming: DrawRecord[]): { list: DrawRecord[]; added: number } {
  const seen = new Set(existing.map((r) => r.issue));
  const next = existing.slice();
  let added = 0;
  for (const item of incoming) {
    if (!seen.has(item.issue)) {
      seen.add(item.issue);
      next.push(item);
      added++;
    }
  }
  if (added > 0) {
    sortDrawsDesc(next);
    return { list: next.slice(0, 700), added };
  }
  return { list: existing, added: 0 };
}

export interface FetchPageCallbacks {
  onPathStatus?: (pathName: string, status: 'ok' | 'bad' | 'try', detail: string) => void;
}

export async function fetchWinGoPage(
  dur: Mode,
  pageNo: number,
  pageSize: number,
  mode: 'full' | 'quick' | 'deep',
  preferredPath: string,
  callbacks?: FetchPageCallbacks
): Promise<{ draws: DrawRecord[]; pathName: string; size60Accepted: boolean } | { error: string }> {
  const steps: Array<{ path: FetchPathDef; url: string; label: string; size60?: boolean; customWrap?: (u: string) => string }> = [];
  if (mode === 'full') {
    const direct = API_PATHS[0];
    if (pageNo === 1) {
      // Request 60 draws first so predictions start immediately on the very first response
      steps.push({ path: direct, url: apiUrl(dur, 1, 60, true), label: 'p1 size=60', size60: true });
      steps.push({ path: direct, url: apiUrl(dur, 1, 20, true), label: 'p1 size=20' });
      steps.push({ path: direct, url: apiUrl(dur, 1, 10, true), label: 'p1 size=10' });
      steps.push({ path: direct, url: apiUrl(dur, 0, 10, false), label: 'plain .json' });
    } else {
      steps.push({ path: direct, url: apiUrl(dur, pageNo, pageSize, true), label: `p${pageNo} size=${pageSize}` });
      steps.push({ path: direct, url: apiUrl(dur, pageNo, pageSize, false), label: `p${pageNo} size=${pageSize} no-ts` });
    }
    const base = apiUrl(dur, pageNo, pageNo === 1 ? 20 : pageSize, true);
    steps.push({ path: API_PATHS[1], url: base, label: `raw p${pageNo}` });
    steps.push({
      path: API_PATHS[1],
      url: base,
      label: `get p${pageNo}`,
      customWrap: (u) => `https://api.allorigins.win/get?url=${encodeURIComponent(u)}`,
    });
    steps.push({ path: API_PATHS[2], url: base, label: `p${pageNo}` });
  } else {
    const p = pathByName(preferredPath);
    steps.push({ path: p, url: apiUrl(dur, pageNo, pageSize, true), label: `p${pageNo} size=${pageSize}` });
  }

  const errors: string[] = [];
  for (const step of steps) {
    if (mode !== 'deep') {
      callbacks?.onPathStatus?.(step.path.name, 'try', `Trying (${step.label})...`);
    }
    try {
      const targetUrl = step.customWrap ? step.customWrap(step.url) : step.path.wrap(step.url);
      const res = await fetchWithTimeout(targetUrl, step.path.timeout);
      const text = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        throw new Error(`Invalid JSON (${text.slice(0, 48)})`);
      }
      const rawList = extractList(json);
      if (!rawList || !rawList.length) throw new Error('Empty draw list');
      const draws = normalizeDraws(rawList);
      if (!draws.length) throw new Error('No valid draws found');
      if (mode !== 'deep') {
        callbacks?.onPathStatus?.(step.path.name, 'ok', `HTTP 200 · ${draws.length} draws (${step.label})`);
      }
      return {
        draws,
        pathName: step.path.name,
        size60Accepted: Boolean(step.size60 || draws.length > 10),
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      const cleanMsg = /abort/i.test(msg) ? 'timeout' : msg;
      if (mode !== 'deep') {
        callbacks?.onPathStatus?.(step.path.name, 'bad', `${cleanMsg} (${step.label})`);
      }
      errors.push(`${step.path.name}(${step.label}): ${cleanMsg}`);
    }
  }
  return { error: errors.join(' · ') };
}
