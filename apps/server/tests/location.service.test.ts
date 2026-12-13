import { describe, expect, it, vi } from 'vitest';
import type { CacheClient } from '../src/infrastructure/cache/memory-cache.js';
import { LocationService } from '../src/modules/locations/location.service.js';

describe('LocationService', () => {
  it('normalizes Nominatim results and identifies the application', async () => {
    const set = vi.fn<CacheClient['set']>().mockResolvedValue('OK');
    const cache: CacheClient = {
      get: vi.fn<CacheClient['get']>().mockResolvedValue(null),
      set,
    };

    const nominatimPayload = [
      {
        place_id: 42,
        display_name: 'Bhubaneswar, Odisha, India',
        lat: '20.2961',
        lon: '85.8245',
        type: 'city',
        address: { city: 'Bhubaneswar', state: 'Odisha' },
      },
    ];

    const fetcher = vi.fn<typeof fetch>().mockImplementation((urlInput) => {
      const urlStr =
        typeof urlInput === 'string'
          ? urlInput
          : urlInput instanceof URL
            ? urlInput.toString()
            : '';
      if (urlStr.includes('maps.googleapis.com')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              status: 'OK',
              places: [
                {
                  id: '42',
                  displayName: { text: 'Bhubaneswar, Odisha, India' },
                  location: { latitude: 20.2961, longitude: 85.8245 },
                  formattedAddress: 'Bhubaneswar, Odisha, India',
                },
              ],
            }),
            { status: 200 },
          ),
        );
      }
      return Promise.resolve(new Response(JSON.stringify(nominatimPayload), { status: 200 }));
    });

    const results = await new LocationService(cache, fetcher).search('Bhubaneswar');
    expect(results[0]).toMatchObject({ id: '42', latitude: 20.2961, longitude: 85.8245 });
    expect(set).toHaveBeenLastCalledWith(
      expect.stringMatching(/(bhubaneswar|nominatim)/),
      expect.any(String),
      'EX',
      expect.any(Number),
    );
  });
});
