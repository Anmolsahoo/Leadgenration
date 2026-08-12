import { describe, expect, it } from 'vitest';
import {
  partitionEnrichmentCandidates,
  type EnrichmentCandidate,
} from '../src/modules/places/place-enrichment.service.js';

function candidate(overrides: Partial<EnrichmentCandidate> = {}): EnrichmentCandidate {
  return {
    providerPlaceId: 'node/1',
    distanceMeters: 100,
    leadScore: 50,
    providerSnapshot: {},
    providerExpiresAt: new Date('2026-08-13T00:00:00.000Z'),
    ...overrides,
  };
}

describe('place enrichment TTL', () => {
  it('refreshes discovery-only and expired details while reusing fresh detail snapshots', () => {
    const now = new Date('2026-08-12T12:00:00.000Z').getTime();
    const discoveryOnly = candidate({ providerPlaceId: 'node/1' });
    const freshDetails = candidate({
      providerPlaceId: 'node/2',
      detailsFetchedAt: new Date('2026-08-12T10:00:00.000Z'),
    });
    const expiredDetails = candidate({
      providerPlaceId: 'node/3',
      detailsFetchedAt: new Date('2026-08-11T10:00:00.000Z'),
      providerExpiresAt: new Date('2026-08-12T11:00:00.000Z'),
    });

    const result = partitionEnrichmentCandidates(
      [discoveryOnly, freshDetails, expiredDetails],
      now,
    );

    expect(result.cached.map((item) => item.providerPlaceId)).toEqual(['node/2']);
    expect(result.expired.map((item) => item.providerPlaceId)).toEqual(['node/1', 'node/3']);
  });
});
