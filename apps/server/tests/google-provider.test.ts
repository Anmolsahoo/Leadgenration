import { describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import {
  generateSearchCells,
  GooglePlacesBusinessProvider,
} from '../src/modules/providers/google/google-places-business.provider.js';

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dPhi = ((lat2 - lat1) * Math.PI) / 180;
  const dLambda = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) * Math.sin(dLambda / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

describe('GooglePlacesBusinessProvider radial discovery', () => {
  it('generates concentric search cells scaled to 30km and 40km radii within maxCells', () => {
    const centerLat = 20.3555;
    const centerLng = 85.8189;

    const smallCells = generateSearchCells(centerLat, centerLng, 1_000, 30);
    expect(smallCells).toHaveLength(1);
    expect(smallCells[0]?.maxPages).toBe(3);

    const cells30km = generateSearchCells(centerLat, centerLng, 30_000, 30);
    const cells40km = generateSearchCells(centerLat, centerLng, 40_000, 30);

    expect(cells30km.length).toBeGreaterThan(15);
    expect(cells40km.length).toBe(29);
    expect(cells40km.length).toBeLessThanOrEqual(30);

    for (const cell of cells40km) {
      const distanceFromCenter = haversineMeters(centerLat, centerLng, cell.latitude, cell.longitude);
      expect(distanceFromCenter).toBeLessThan(40_000);
      expect(cell.radiusMeters).toBeGreaterThanOrEqual(8_000);
    }
  });

  it('fans out across cells, paginates center cell, deduplicates, filters by radius, and sorts by distance', async () => {
    const originalKey = env.GOOGLE_MAPS_SERVER_API_KEY;
    env.GOOGLE_MAPS_SERVER_API_KEY = 'test-google-key';

    try {
      const centerLat = 20.3555;
      const centerLng = 85.8189;

      const fetcher = vi.fn<typeof fetch>(async (_input, init) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          locationBias: { circle: { center: { latitude: number; longitude: number } } };
          pageToken?: string;
        };
        const { latitude, longitude } = body.locationBias.circle.center;
        const distFromCenter = haversineMeters(centerLat, centerLng, latitude, longitude);

        // Center cell page 1 -> returns nextPageToken + a place near center
        if (distFromCenter < 10 && !body.pageToken) {
          return new Response(
            JSON.stringify({
              places: [
                {
                  id: 'place-center-1',
                  displayName: { text: 'Center Restaurant 1' },
                  location: { latitude: centerLat + 0.002, longitude: centerLng },
                },
              ],
              nextPageToken: 'page-2-token',
            }),
            { status: 200 },
          );
        }

        // Center cell page 2 -> returns another place + duplicate of outer ring
        if (distFromCenter < 10 && body.pageToken === 'page-2-token') {
          return new Response(
            JSON.stringify({
              places: [
                {
                  id: 'place-center-2',
                  displayName: { text: 'Center Restaurant 2' },
                  location: { latitude: centerLat + 0.005, longitude: centerLng },
                },
              ],
            }),
            { status: 200 },
          );
        }

        // Outer cells (~33.6km out): return one valid lead at ~34km and one outside 40km
        if (distFromCenter > 28_000) {
          return new Response(
            JSON.stringify({
              places: [
                {
                  id: 'place-outer-valid',
                  displayName: { text: 'Outer Ring Restaurant' },
                  location: { latitude: centerLat + 0.305, longitude: centerLng }, // ~33.9km
                },
                {
                  id: 'place-too-far',
                  displayName: { text: 'Out of Bounds Restaurant' },
                  location: { latitude: centerLat + 0.42, longitude: centerLng }, // ~46.7km
                },
              ],
            }),
            { status: 200 },
          );
        }

        return new Response(
          JSON.stringify({
            places: [
              {
                id: 'place-mid-1',
                displayName: { text: 'Mid Ring Restaurant' },
                location: { latitude: centerLat + 0.14, longitude: centerLng }, // ~15.5km
              },
            ],
          }),
          { status: 200 },
        );
      });

      const provider = new GooglePlacesBusinessProvider(fetcher);
      const results = await provider.searchNearby({
        latitude: centerLat,
        longitude: centerLng,
        radiusMeters: 40_000,
        category: 'Food & Hospitality',
        businessType: 'restaurant',
        scale: 'Any Scale',
      });

      // 29 cells + 1 paginated page on center = 30 calls
      expect(fetcher).toHaveBeenCalledTimes(30);
      expect(results.map((r) => r.providerId)).toEqual([
        'place-center-1',
        'place-center-2',
        'place-mid-1',
        'place-outer-valid',
      ]);
      expect(results.every((r) => r.distanceMeters <= 40_000)).toBe(true);
      expect(results[3]?.distanceMeters).toBeGreaterThan(30_000);
    } finally {
      env.GOOGLE_MAPS_SERVER_API_KEY = originalKey;
    }
  });
});
