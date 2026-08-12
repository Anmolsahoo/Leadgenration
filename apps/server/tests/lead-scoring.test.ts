import type { BusinessResult } from '@leadsphere/contracts';
import { describe, expect, it } from 'vitest';
import {
  calculateLeadScore,
  classifyLeadScore,
  type LeadScoringRules,
} from '../src/modules/leads/lead-scoring.service.js';

const rules: LeadScoringRules = {
  hasPhone: 20,
  hasEmail: 10,
  noWebsite: 25,
  hasAddress: 10,
  withinTwoKilometers: 10,
  hasOpeningHours: 5,
  namedBusiness: 10,
  hasContact: 10,
};

function business(
  overrides: Partial<Omit<BusinessResult, 'leadScore'>> = {},
): Omit<BusinessResult, 'leadScore'> {
  const base: Omit<BusinessResult, 'leadScore'> = {
    id: 'openstreetmap:node:1',
    provider: 'OPENSTREETMAP',
    providerId: 'node/1',
    osmType: 'node',
    osmId: 1,
    name: 'Test Restaurant',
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
    distanceMeters: 1_000,
    dataQuality: 50,
    crmStatus: 'NEW',
    notes: '',
    tags: [],
    source: 'OpenStreetMap',
    searchLocation: '',
    searchRadiusMeters: 0,
    searchDate: '1970-01-01T00:00:00.000Z',
  };
  return { ...base, ...overrides };
}

describe('configurable lead scoring', () => {
  it('scores discovery data using the supplied rules', () => {
    expect(calculateLeadScore(business(), rules)).toBe(55);
    expect(classifyLeadScore(55)).toBe('MEDIUM');
  });

  it('recalculates when enrichment adds contact details', () => {
    const before = calculateLeadScore(business({ distanceMeters: 3_000 }), rules);
    const after = calculateLeadScore(
      business({
        distanceMeters: 3_000,
        phone: '+91 12345 67890',
        email: 'hello@example.com',
        website: 'https://example.com',
        openingHours: 'Mo-Su 09:00-22:00',
      }),
      rules,
    );
    expect(before).toBe(45);
    expect(after).toBe(65);
    expect(classifyLeadScore(after)).toBe('WARM');
  });

  it('caps custom scoring rules at 100', () => {
    const highRules = Object.fromEntries(
      Object.keys(rules).map((key) => [key, 100]),
    ) as unknown as LeadScoringRules;
    expect(
      calculateLeadScore(
        business({ phone: '1', email: 'a@b.com', openingHours: '24/7' }),
        highRules,
      ),
    ).toBe(100);
  });
});
