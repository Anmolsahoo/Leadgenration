import type { LocationSearchResult } from '@leadsphere/contracts';
import type { Redis } from 'ioredis';
import { env } from '../../config/env.js';
import { redis } from '../../infrastructure/redis/redis.js';
import { AppError } from '../../shared/errors/app-error.js';

type Fetcher = typeof fetch;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function normalizeQuery(query: string): string {
  return query.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-IN');
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export class LocationService {
  public constructor(
    private readonly cache: Pick<Redis, 'get' | 'set'> = redis,
    private readonly fetcher: Fetcher = fetch,
  ) {}

  public async search(query: string): Promise<LocationSearchResult[]> {
    const normalizedQuery = normalizeQuery(query);
    const key = `nominatim:${normalizedQuery}`;
    const cached = await this.cache.get(key);
    if (cached) return JSON.parse(cached) as LocationSearchResult[];
    await this.acquirePublicServiceSlot();
    const url = new URL('/search', env.NOMINATIM_BASE_URL);
    url.searchParams.set('q', query.trim());
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('limit', '5');
    url.searchParams.set('countrycodes', 'in');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20_000);
    try {
      const response = await this.fetcher(url, {
        headers: { 'user-agent': env.OSM_USER_AGENT, accept: 'application/json' },
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`Nominatim response ${response.status}`);
      const payload: unknown = await response.json();
      if (!Array.isArray(payload)) throw new Error('Invalid Nominatim response');
      const results = payload.flatMap((item): LocationSearchResult[] => {
        if (
          !isRecord(item) ||
          typeof item.place_id !== 'number' ||
          typeof item.display_name !== 'string'
        )
          return [];
        const latitude = Number(item.lat);
        const longitude = Number(item.lon);
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return [];
        const address = isRecord(item.address)
          ? Object.fromEntries(
              Object.entries(item.address).filter(
                (entry): entry is [string, string] => typeof entry[1] === 'string',
              ),
            )
          : {};
        return [
          {
            id: String(item.place_id),
            displayName: item.display_name,
            latitude,
            longitude,
            type: typeof item.type === 'string' ? item.type : '',
            address,
          },
        ];
      });
      await this.cache.set(key, JSON.stringify(results), 'EX', env.OSM_SEARCH_CACHE_TTL_SECONDS);
      return results;
    } catch (error: unknown) {
      throw new AppError(
        503,
        'LOCATION_SERVICE_UNAVAILABLE',
        'Location search is temporarily unavailable. Please try again shortly.',
        { cause: error instanceof Error ? error.message : 'unknown' },
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  private async acquirePublicServiceSlot(): Promise<void> {
    const lockKey = 'nominatim:public-request-slot';
    const deadline = Date.now() + env.NOMINATIM_MIN_REQUEST_INTERVAL_MS * 3;
    while (Date.now() < deadline) {
      const acquired = await this.cache.set(
        lockKey,
        '1',
        'PX',
        env.NOMINATIM_MIN_REQUEST_INTERVAL_MS,
        'NX',
      );
      if (acquired === 'OK') return;
      await delay(100);
    }
    throw new AppError(
      429,
      'LOCATION_SEARCH_BUSY',
      'Location search is busy. Please wait a moment and try again.',
    );
  }
}
