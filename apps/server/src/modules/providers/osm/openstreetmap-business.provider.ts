import type { BusinessResult } from '@leadsphere/contracts';
import type { Redis } from 'ioredis';
import { env } from '../../../config/env.js';
import { redis } from '../../../infrastructure/redis/redis.js';
import { AppError } from '../../../shared/errors/app-error.js';
import type { BusinessDataProvider, BusinessSearchParameters } from '../business-data-provider.js';
import { getOsmCategory } from './osm-category-mapping.js';
import { normalizeOverpassElement, type OverpassElement } from './overpass-normalizer.js';
import { buildOverpassQuery } from './overpass-query.js';

type Fetcher = typeof fetch;

interface ProviderConfiguration {
  endpoints: string[];
  timeoutMs: number;
  maxRetries: number;
  cacheTtlSeconds: number;
  userAgent: string;
}

const temporaryStatuses = new Set([429, 502, 503, 504]);
const pendingRequests = new Map<string, Promise<BusinessResult[]>>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseElement(value: unknown): OverpassElement | null {
  if (!isRecord(value) || !['node', 'way', 'relation'].includes(String(value.type))) return null;
  if (typeof value.id !== 'number') return null;
  const type = value.type as OverpassElement['type'];
  const tags = isRecord(value.tags)
    ? Object.fromEntries(
        Object.entries(value.tags).filter(
          (entry): entry is [string, string] => typeof entry[1] === 'string',
        ),
      )
    : undefined;
  const center = isRecord(value.center)
    ? {
        ...(typeof value.center.lat === 'number' ? { lat: value.center.lat } : {}),
        ...(typeof value.center.lon === 'number' ? { lon: value.center.lon } : {}),
      }
    : undefined;
  return {
    type,
    id: value.id,
    ...(typeof value.lat === 'number' ? { lat: value.lat } : {}),
    ...(typeof value.lon === 'number' ? { lon: value.lon } : {}),
    ...(center === undefined ? {} : { center }),
    ...(tags === undefined ? {} : { tags }),
  };
}

function parseElements(payload: unknown): OverpassElement[] {
  if (!isRecord(payload) || !Array.isArray(payload.elements)) {
    throw new AppError(
      502,
      'INVALID_OVERPASS_RESPONSE',
      'OpenStreetMap returned an invalid response.',
    );
  }
  return payload.elements
    .map(parseElement)
    .filter((value): value is OverpassElement => value !== null);
}

function cacheKey(input: BusinessSearchParameters): string {
  return [
    'osm:business',
    input.latitude.toFixed(4),
    input.longitude.toFixed(4),
    input.radiusMeters,
    input.category,
    input.keyword?.trim().toLocaleLowerCase('en-IN') ?? '',
  ].join(':');
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export class OpenStreetMapBusinessProvider implements BusinessDataProvider {
  public readonly name = 'OPENSTREETMAP' as const;

  public constructor(
    private readonly cache: Pick<Redis, 'get' | 'set'> = redis,
    private readonly fetcher: Fetcher = fetch,
    private readonly configuration: ProviderConfiguration = {
      endpoints: env.overpassApiUrls.length > 0 ? env.overpassApiUrls : [env.OVERPASS_API_URL],
      timeoutMs: env.OVERPASS_TIMEOUT_MS,
      maxRetries: env.OVERPASS_MAX_RETRIES,
      cacheTtlSeconds: env.OSM_SEARCH_CACHE_TTL_SECONDS,
      userAgent: env.OSM_USER_AGENT,
    },
  ) {}

  public async searchNearby(parameters: BusinessSearchParameters): Promise<BusinessResult[]> {
    const key = cacheKey(parameters);
    const cached = await this.cache.get(key);
    if (cached) return JSON.parse(cached) as BusinessResult[];
    const pending = pendingRequests.get(key);
    if (pending) return pending;
    const request = this.fetchAndNormalize(parameters).finally(() => pendingRequests.delete(key));
    pendingRequests.set(key, request);
    return request;
  }

  public async getBusinessDetails(providerId: string): Promise<BusinessResult | null> {
    const match = /^(node|way|relation)\/(\d+)$/.exec(providerId);
    if (!match)
      throw new AppError(400, 'INVALID_PROVIDER_ID', 'The OpenStreetMap identifier is invalid.');
    const type = match[1] as OverpassElement['type'];
    const id = Number(match[2]);
    const elements = await this.executeQuery(
      `[out:json][timeout:15];${type}(${id});out center tags;`,
    );
    const element = elements[0];
    if (!element) return null;
    const tags = element.tags ?? {};
    const tagEntry = Object.keys(tags)
      .map((key) => ({ key, value: tags[key] }))
      .find(
        ({ key, value }) =>
          Object.values(['amenity', 'shop', 'office', 'tourism', 'leisure']).includes(key) &&
          Boolean(value),
      );
    const mapping = tagEntry
      ? { key: tagEntry.key, value: tagEntry.value ?? '', label: tagEntry.value ?? 'Business' }
      : { key: 'office', value: 'company', label: 'Business' };
    return normalizeOverpassElement(
      element,
      {
        latitude: element.lat ?? element.center?.lat ?? 0,
        longitude: element.lon ?? element.center?.lon ?? 0,
      },
      tagEntry?.value ?? 'company',
      mapping,
    );
  }

  private async fetchAndNormalize(parameters: BusinessSearchParameters): Promise<BusinessResult[]> {
    const mapping = getOsmCategory(parameters.category);
    if (!mapping)
      throw new AppError(
        400,
        'UNSUPPORTED_BUSINESS_CATEGORY',
        'Choose a supported business category.',
      );
    const query = buildOverpassQuery({
      ...parameters,
      timeoutSeconds: Math.max(5, Math.floor(this.configuration.timeoutMs / 1000) - 2),
    });
    const elements = await this.executeQuery(query);
    const unique = new Map<string, BusinessResult>();
    for (const element of elements) {
      const business = normalizeOverpassElement(
        element,
        parameters,
        parameters.category,
        mapping,
        parameters.scale ?? 'Unknown',
      );
      if (business && business.distanceMeters <= parameters.radiusMeters)
        unique.set(business.id, business);
    }
    const keyword = parameters.keyword?.trim().toLocaleLowerCase();
    const results = [...unique.values()]
      .filter((business) => !keyword || business.name.toLocaleLowerCase().includes(keyword))
      .sort((left, right) => left.distanceMeters - right.distanceMeters);
    await this.cache.set(
      cacheKey(parameters),
      JSON.stringify(results),
      'EX',
      this.configuration.cacheTtlSeconds,
    );
    return results;
  }

  private async executeQuery(query: string): Promise<OverpassElement[]> {
    let lastError: unknown;
    const attempts = Math.max(
      this.configuration.maxRetries + 1,
      this.configuration.endpoints.length,
    );
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const endpoint =
        this.configuration.endpoints[attempt % this.configuration.endpoints.length] ??
        env.OVERPASS_API_URL;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.configuration.timeoutMs);
      try {
        const response = await this.fetcher(endpoint, {
          method: 'POST',
          headers: {
            'content-type': 'application/x-www-form-urlencoded;charset=UTF-8',
            'user-agent': this.configuration.userAgent,
          },
          body: new URLSearchParams({ data: query }),
          signal: controller.signal,
        });
        if (!response.ok) {
          if (!temporaryStatuses.has(response.status)) {
            throw new AppError(
              502,
              'OVERPASS_REQUEST_REJECTED',
              'OpenStreetMap rejected the business search request.',
            );
          }
          throw new Error(`Temporary Overpass response ${response.status}`);
        }
        return parseElements(await response.json());
      } catch (error: unknown) {
        lastError = error;
        if (error instanceof AppError) throw error;
        if (attempt === attempts - 1) break;
        await delay(attempt === 0 ? 100 : Math.min(1000, 200 * attempt));
      } finally {
        clearTimeout(timeout);
      }
    }
    throw new AppError(
      503,
      'OVERPASS_TEMPORARILY_BUSY',
      'The OpenStreetMap business service is temporarily busy. Please try again shortly.',
      { cause: lastError instanceof Error ? lastError.message : 'unknown' },
    );
  }
}
