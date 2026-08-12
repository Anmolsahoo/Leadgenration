import type { Redis } from 'ioredis';
import { describe, expect, it, vi } from 'vitest';
import { LocationService } from '../src/modules/locations/location.service.js';

describe('LocationService', () => {
  it('normalizes Nominatim results and identifies the application', async () => {
    const cache = {
      get: vi.fn().mockResolvedValue(null),
      set: vi.fn().mockResolvedValue('OK'),
    } as unknown as Pick<Redis, 'get' | 'set'>;
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            place_id: 42,
            display_name: 'Bhubaneswar, Odisha, India',
            lat: '20.2961',
            lon: '85.8245',
            type: 'city',
            address: { city: 'Bhubaneswar', state: 'Odisha' },
          },
        ]),
        { status: 200 },
      ),
    );
    const results = await new LocationService(cache, fetcher).search('Bhubaneswar');
    expect(results[0]).toMatchObject({ id: '42', latitude: 20.2961, longitude: 85.8245 });
    const requestOptions = fetcher.mock.calls[0]?.[1];
    expect(fetcher.mock.calls[0]?.[0]).toBeInstanceOf(URL);
    expect(new Headers(requestOptions?.headers).get('user-agent')).toContain('LeadSphere');
    expect(cache.set).toHaveBeenCalledWith('nominatim:bhubaneswar', expect.any(String), 'EX', 1800);
  });
});
