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
    const key = `location:${env.BUSINESS_DATA_PROVIDER}:${normalizedQuery}`;
    const cached = await this.cache.get(key);
    if (cached) return JSON.parse(cached) as LocationSearchResult[];

    const googleKey = env.GOOGLE_MAPS_SERVER_API_KEY || process.env.VITE_GOOGLE_MAPS_BROWSER_KEY;
    if (env.BUSINESS_DATA_PROVIDER === 'google' && googleKey) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);
      try {
        // Tier 1: Try Google Geocoding API (resolves standard addresses, areas, cities, and states)
        const geocodeUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(query.trim())}&key=${googleKey}`;
        const geocodeResponse = await this.fetcher(geocodeUrl, { signal: controller.signal });
        if (geocodeResponse.ok) {
          const geocodeData = (await geocodeResponse.json()) as {
            results?: Array<{
              place_id: string;
              formatted_address: string;
              geometry: { location: { lat: number; lng: number } };
            }>;
          };
          if (Array.isArray(geocodeData.results) && geocodeData.results.length > 0) {
            const results: LocationSearchResult[] = geocodeData.results.slice(0, 5).map((item) => ({
              id: item.place_id,
              displayName: item.formatted_address,
              latitude: item.geometry.location.lat,
              longitude: item.geometry.location.lng,
              type: 'google_geocode',
              address: {},
            }));
            await this.cache.set(
              key,
              JSON.stringify(results),
              'EX',
              env.OSM_SEARCH_CACHE_TTL_SECONDS,
            );
            return results;
          }
        }

        // Tier 2: Try Places Text Search (resolves informal landmarks, local place names like "Ravi talkis")
        const textSearchUrl = 'https://places.googleapis.com/v1/places:searchText';
        const textSearchResponse = await this.fetcher(textSearchUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': googleKey,
            'X-Goog-FieldMask':
              'places.id,places.displayName,places.formattedAddress,places.location',
          },
          body: JSON.stringify({ textQuery: query.trim(), maxResultCount: 5 }),
          signal: controller.signal,
        });

        if (textSearchResponse.ok) {
          const textData = (await textSearchResponse.json()) as {
            places?: Array<{
              id?: string;
              displayName?: { text?: string };
              formattedAddress?: string;
              location?: { latitude?: number; longitude?: number };
            }>;
          };
          const textPlaces = textData.places ?? [];
          if (textPlaces.length > 0) {
            const results: LocationSearchResult[] = textPlaces
              .filter((p) => p.location?.latitude && p.location?.longitude)
              .map((p) => ({
                id: p.id || Math.random().toString(36).substring(2, 9),
                displayName: p.displayName?.text
                  ? `${p.displayName.text}${p.formattedAddress ? ', ' + p.formattedAddress : ''}`
                  : (p.formattedAddress ?? query.trim()),
                latitude: p.location!.latitude!,
                longitude: p.location!.longitude!,
                type: 'google_geocode',
                address: {},
              }));
            if (results.length > 0) {
              await this.cache.set(
                key,
                JSON.stringify(results),
                'EX',
                env.OSM_SEARCH_CACHE_TTL_SECONDS,
              );
              return results;
            }
          }
        }
      } catch {
        // Fall back to Nominatim if Google APIs fail
      } finally {
        clearTimeout(timeout);
      }
    }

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
