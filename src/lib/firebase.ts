import { FB_ROOT, type FbQueueItem } from './types';

export async function fbRestFetch(
  method: 'GET' | 'PUT' | 'DELETE' | 'PATCH',
  path: string,
  body?: unknown
): Promise<unknown> {
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctl?.abort();
  }, 15000);

  try {
    const opts: RequestInit = {
      method,
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      signal: ctl?.signal,
    };
    if (body !== undefined) {
      opts.headers = { 'Content-Type': 'application/json' };
      opts.body = JSON.stringify(body);
    }
    const res = await fetch(`${FB_ROOT}/${path}.json`, opts);
    const text = await res.text();
    let json: unknown = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        // leave null
      }
    }
    if (!res.ok) {
      const errField =
        json && typeof json === 'object' && 'error' in json
          ? String((json as { error: unknown }).error)
          : text.slice(0, 120);
      const hint =
        res.status === 401 || res.status === 403
          ? ' — Permission denied, check Firebase rules'
          : '';
      throw new Error(`HTTP ${res.status}${errField ? `: ${errField}` : ''}${hint}`);
    }
    return json;
  } catch (e) {
    if (timedOut) throw new Error('Firebase timeout 15s');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export async function fbSettle<T>(p: Promise<T>): Promise<{ ok: true; value: T } | { ok: false; error: Error }> {
  try {
    const value = await p;
    return { ok: true, value };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e : new Error(String(e)) };
  }
}

export function dedupePushQueue(queue: FbQueueItem[], item: FbQueueItem): FbQueueItem[] {
  let next = queue.slice();
  if (item.method === 'DELETE') {
    const prefix = `${item.path}/`;
    next = next.filter((x) => x.path !== item.path && !x.path.startsWith(prefix));
    next.push(item);
  } else {
    next = next.filter((x) => !(x.method === 'DELETE' && x.path === item.path));
    const idx = next.findIndex((x) => x.method === item.method && x.path === item.path);
    if (idx >= 0) {
      next[idx] = { ...next[idx], body: item.body, ts: item.ts };
    } else {
      next.push(item);
    }
  }
  return next.length > 300 ? next.slice(-300) : next;
}

export function issueCmp(a: string, b: string): number {
  const sa = String(a);
  const sb = String(b);
  if (sa.length !== sb.length) return sa.length - sb.length;
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}
