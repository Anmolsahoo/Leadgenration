import { describe, expect, it } from 'vitest';
import { searchDraftSchema } from './index.js';

const location = {
  placeId: 'ChIJpQvMZ4GJGToRQ6c9OCqHPYc',
  name: 'Bhubaneswar',
  formattedAddress: 'Bhubaneswar, Odisha, India',
  latitude: 20.2961,
  longitude: 85.8245,
};

describe('searchDraftSchema', () => {
  it('accepts a provider-selected location and supported radius up to 40 km', () => {
    expect(
      searchDraftSchema.parse({ location, radiusMeters: 5000, businessType: 'restaurant' }),
    ).toMatchObject({ location, radiusMeters: 5000, businessType: 'restaurant' });
    expect(
      searchDraftSchema.parse({ location, radiusMeters: 30_000, businessType: 'restaurant' }),
    ).toMatchObject({ location, radiusMeters: 30_000, businessType: 'restaurant' });
    expect(
      searchDraftSchema.parse({ location, radiusMeters: 40_000, businessType: 'restaurant' }),
    ).toMatchObject({ location, radiusMeters: 40_000, businessType: 'restaurant' });
  });

  it('requires a category or keyword and rejects excessive radius', () => {
    expect(
      searchDraftSchema.safeParse({ location, radiusMeters: 5000, businessType: '', keyword: '' })
        .success,
    ).toBe(false);
    expect(
      searchDraftSchema.safeParse({ location, radiusMeters: 40_001, keyword: 'dentist' }).success,
    ).toBe(false);
  });
});

describe('businessResultSchema & savedLeadSchema', () => {
  it('gracefully handles non-ISO date formats, float scores, and missing optional fields', async () => {
    const { businessResultSchema, savedLeadSchema } = await import('./index.js');
    const rawBusiness = {
      id: 'biz-123',
      provider: 'openstreetmap',
      providerId: 'node:123',
      name: 'Test Business',
      category: 'Healthcare',
      type: 'Clinic',
      scale: 'small',
      latitude: 20.2961,
      longitude: 85.8245,
      distanceMeters: 150.7,
      leadScore: 88.6,
      dataQuality: 92.4,
      crmStatus: 'contacted',
      searchDate: '2026-09-07 11:15:00',
    };

    const parsedBusiness = businessResultSchema.parse(rawBusiness);
    expect(parsedBusiness.provider).toBe('OPENSTREETMAP');
    expect(parsedBusiness.scale).toBe('Small');
    expect(parsedBusiness.leadScore).toBe(89);
    expect(parsedBusiness.dataQuality).toBe(92);
    expect(parsedBusiness.crmStatus).toBe('CONTACTED');
    expect(typeof parsedBusiness.searchDate).toBe('string');

    const parsedLead = savedLeadSchema.parse({
      id: 'lead-123',
      business: parsedBusiness,
      status: 'new',
      stage: 'qualified',
      priority: 'high',
      source: 'GOOGLE_MAPS',
      locationSource: 'MANUAL_PIN',
      notes: null,
      tags: null,
    });

    expect(parsedLead.status).toBe('NEW');
    expect(parsedLead.stage).toBe('QUALIFIED');
    expect(parsedLead.priority).toBe('HIGH');
    expect(parsedLead.source).toBe('google_maps');
    expect(parsedLead.locationSource).toBe('manual_pin');
    expect(parsedLead.notes).toEqual([]);
    expect(parsedLead.tags).toEqual([]);
  });
});
