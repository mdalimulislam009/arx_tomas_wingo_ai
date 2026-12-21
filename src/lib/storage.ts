export const LS = {
  get<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(`arxai_${key}`);
      if (!raw) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown): void {
    try {
      localStorage.setItem(`arxai_${key}`, JSON.stringify(value));
    } catch {
      // ignore storage quota errors
    }
  },
};

export function getOrCreateDeviceId(): string {
  const existing = LS.get<string | null>('deviceId', null);
  if (existing && typeof existing === 'string') return existing;
  const fresh = `dev_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  LS.set('deviceId', fresh);
  return fresh;
}
