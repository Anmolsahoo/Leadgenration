import { describe, expect, it, vi } from 'vitest';
import { OpenStreetMapBusinessProvider } from '../src/modules/providers/osm/openstreetmap-business.provider.js';

function createCache() {
  const values = new Map<string, string>();
  return {
    values,
    get: vi.fn((key: string) => Promise.resolve(values.get(key) ?? null)),
    set: vi.fn((key: string, value: string) => {
      values.set(key, value);
      return Promise.resolve('OK' as const);
    }),
  };
}

const parameters = {
  latitude: 20.2961,
  longitude: 85.8245,
  radiusMeters: 5000,
  category: 'restaurant',
};

const configuration = {
  endpoints: ['https://primary.test/interpreter', 'https://fallback.test/interpreter'],
  timeoutMs: 5000,
  maxRetries: 1,
  cacheTtlSeconds: 1800,
  userAgent: 'LeadSphere test suite',
};

describe('OpenStreetMap business provider', () => {
  it('deduplicates provider identities and excludes results outside the requested radius', async () => {
    const cache = createCache();
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            elements: [
              {
                type: 'node',
                id: 1,
                lat: 20.3,
                lon: 85.82,
                tags: { name: 'Inside Restaurant', amenity: 'restaurant' },
              },
              {
                type: 'node',
                id: 1,
                lat: 20.3,
                lon: 85.82,
                tags: { name: 'Duplicate Restaurant', amenity: 'restaurant' },
              },
              {
                type: 'way',
                id: 2,
                center: { lat: 21, lon: 86 },
                tags: { name: 'Outside Restaurant', amenity: 'restaurant' },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      ),
    );
    const provider = new OpenStreetMapBusinessProvider(cache, fetcher, configuration);

    const results = await provider.searchNearby(parameters);

    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ providerId: 'node/1', name: 'Duplicate Restaurant' });
    expect(results[0]?.distanceMeters).toBeLessThanOrEqual(parameters.radiusMeters);
  });

  it('keeps keyword-specific searches in separate cache entries', async () => {
    const cache = createCache();
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            elements: [
              {
                type: 'node',
                id: 3,
                lat: 20.3,
                lon: 85.82,
                tags: { name: 'Blue Cafe Restaurant', amenity: 'restaurant' },
              },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      ),
    );
    const provider = new OpenStreetMapBusinessProvider(cache, fetcher, configuration);

    expect(await provider.searchNearby({ ...parameters, keyword: 'Blue' })).toHaveLength(1);
    expect(await provider.searchNearby({ ...parameters, keyword: 'Green' })).toHaveLength(0);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(cache.values.size).toBe(2);
  });

  it('retries temporary failures once using the configured fallback endpoint', async () => {
    const cache = createCache();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ elements: [] }), { status: 200 }));
    const provider = new OpenStreetMapBusinessProvider(cache, fetcher, configuration);

    await expect(provider.searchNearby({ ...parameters, latitude: 20.297 })).resolves.toEqual([]);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[0]?.[0]).toBe(configuration.endpoints[0]);
    expect(fetcher.mock.calls[1]?.[0]).toBe(configuration.endpoints[1]);
  });

  it('does not retry permanent request rejections', async () => {
    const cache = createCache();
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response('', { status: 403 }));
    const provider = new OpenStreetMapBusinessProvider(cache, fetcher, configuration);

    await expect(provider.searchNearby({ ...parameters, latitude: 20.298 })).rejects.toMatchObject({
      code: 'OVERPASS_REQUEST_REJECTED',
      statusCode: 502,
    });
    expect(fetcher).toHaveBeenCalledOnce();
  });
});
