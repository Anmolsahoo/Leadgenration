export interface CacheClient {
  get: (key: string) => Promise<string | null>;
  set: (
    key: string,
    value: string,
    mode?: 'EX' | 'PX',
    duration?: number,
    flag?: 'NX',
  ) => Promise<'OK' | null>;
}

interface CacheEntry {
  value: string;
  expiresAt: number | null;
}

export class MemoryCache implements CacheClient {
  private readonly store = new Map<string, CacheEntry>();

  public constructor(private readonly maxEntries = 5_000) {}

  public async get(key: string): Promise<string | null> {
    const entry = this.store.get(key);
    if (!entry) return null;

    if (entry.expiresAt !== null && Date.now() >= entry.expiresAt) {
      this.store.delete(key);
      return null;
    }

    return entry.value;
  }

  public async set(
    key: string,
    value: string,
    mode?: 'EX' | 'PX',
    duration?: number,
    flag?: 'NX',
  ): Promise<'OK' | null> {
    const now = Date.now();
    const existing = this.store.get(key);

    if (existing && existing.expiresAt !== null && now >= existing.expiresAt) {
      this.store.delete(key);
    }

    if (flag === 'NX' && this.store.has(key)) {
      return null;
    }

    let expiresAt: number | null = null;
    if (typeof duration === 'number' && Number.isFinite(duration)) {
      const ttlMs = mode === 'EX' ? duration * 1000 : mode === 'PX' ? duration : 0;
      if (ttlMs <= 0) {
        this.store.delete(key);
        return 'OK';
      }
      expiresAt = now + ttlMs;
    }

    if (!this.store.has(key) && this.store.size >= this.maxEntries) {
      this.evictExpiredOrOldest(now);
    }

    this.store.set(key, { value, expiresAt });
    return 'OK';
  }

  private evictExpiredOrOldest(now: number): void {
    for (const [entryKey, entry] of this.store) {
      if (entry.expiresAt !== null && now >= entry.expiresAt) {
        this.store.delete(entryKey);
      }
    }

    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
  }
}

export const memoryCache = new MemoryCache();
