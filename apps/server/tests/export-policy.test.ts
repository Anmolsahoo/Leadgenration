import type { BusinessResult } from '@leadsphere/contracts';
import { describe, expect, it } from 'vitest';
import { ExportPolicyService } from '../src/modules/exports/export-policy.service.js';
import { AppError } from '../src/shared/errors/app-error.js';

function business(provider: BusinessResult['provider']): BusinessResult {
  return {
    id: `${provider}:place-1`,
    provider,
    providerId: 'place-1',
    name: 'Test business',
    category: 'Restaurant',
    type: 'Restaurant',
    scale: 'Unknown',
    phone: null,
    mobile: null,
    email: null,
    website: null,
    openingHours: null,
    address: {
      fullAddress: 'Bhubaneswar',
      locality: null,
      city: 'Bhubaneswar',
      district: null,
      state: null,
      pincode: null,
      country: null,
    },
    latitude: 20.2961,
    longitude: 85.8245,
    distanceMeters: 100,
    leadScore: 50,
    dataQuality: 50,
    crmStatus: 'NEW',
    notes: '',
    tags: [],
    source: provider === 'OPENSTREETMAP' ? 'OpenStreetMap' : 'Google Places',
    searchLocation: '',
    searchRadiusMeters: 0,
    searchDate: '1970-01-01T00:00:00.000Z',
  };
}

describe('ExportPolicyService', () => {
  it('allows attributed OSM business fields', () => {
    const columns = new ExportPolicyService().allowedColumnsFor([business('OPENSTREETMAP')]);
    expect(columns).toContain('Source');
    expect(columns).toContain('Business Name');
    expect(columns).toContain('Mobile');
    expect(columns.slice(0, 4)).toEqual(['Category', 'Type', 'Scale', 'Business Name']);
  });

  it('fails closed for unsupported business content', () => {
    try {
      new ExportPolicyService().allowedColumnsFor([business('UNSUPPORTED' as any)]);
      throw new Error('Expected export policy to reject unsupported provider.');
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(AppError);
      if (error instanceof AppError) expect(error.code).toBe('EXPORT_PROVIDER_RESTRICTED');
    }
  });
});
