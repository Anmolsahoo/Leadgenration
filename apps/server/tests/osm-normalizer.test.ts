import { describe, expect, it } from 'vitest';
import { haversineDistanceMeters } from '../src/modules/providers/osm/distance.js';
import {
  buildOsmAddress,
  normalizeOverpassElement,
} from '../src/modules/providers/osm/overpass-normalizer.js';

const category = { key: 'amenity', value: 'restaurant', label: 'Restaurant' };
const origin = { latitude: 20.2961, longitude: 85.8245 };

describe('OSM normalization', () => {
  it('extracts node coordinates and contact tag fallbacks', () => {
    const result = normalizeOverpassElement(
      {
        type: 'node',
        id: 123,
        lat: 20.3,
        lon: 85.82,
        tags: {
          name: 'Real Restaurant',
          'contact:phone': '+91 123',
          'contact:website': 'https://example.test',
          'contact:email': 'hello@example.test',
          'addr:street': 'Janpath',
          'addr:city': 'Bhubaneswar',
        },
      },
      origin,
      'restaurant',
      category,
    );
    expect(result).toMatchObject({
      providerId: 'node/123',
      phone: '+91 123',
      website: 'https://example.test',
      email: 'hello@example.test',
      address: { fullAddress: 'Janpath, Bhubaneswar', city: 'Bhubaneswar' },
    });
  });

  it.each(['way', 'relation'] as const)('extracts %s center coordinates', (type) => {
    expect(
      normalizeOverpassElement(
        { type, id: 5, center: { lat: 20.3, lon: 85.82 }, tags: { name: 'Mapped place' } },
        origin,
        'restaurant',
        category,
      ),
    ).toMatchObject({ latitude: 20.3, longitude: 85.82 });
  });

  it('builds only available address parts and calculates known distance', () => {
    expect(
      buildOsmAddress({
        'addr:housenumber': '10',
        'addr:street': 'Main Road',
        'addr:state': 'Odisha',
      }),
    ).toMatchObject({ fullAddress: '10 Main Road, Odisha', state: 'Odisha' });
    expect(
      haversineDistanceMeters({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 1 }),
    ).toBeCloseTo(111195, -2);
  });

  it('normalizes mobile, locality and city fallbacks without inventing a name', () => {
    const result = normalizeOverpassElement(
      {
        type: 'node',
        id: 456,
        lat: 20.3,
        lon: 85.82,
        tags: {
          'contact:mobile': '+91 98765 43210',
          'addr:neighbourhood': 'Saheed Nagar',
          'addr:town': 'Bhubaneswar',
          'addr:district': 'Khordha',
          'addr:state': 'Odisha',
          'addr:postcode': '751007',
          'addr:country': 'India',
        },
      },
      origin,
      'restaurant',
      category,
      'Small',
    );
    expect(result).toMatchObject({
      name: 'Unnamed Restaurant',
      category: 'Food & Hospitality',
      type: 'Restaurant',
      scale: 'Small',
      phone: '+91 98765 43210',
      mobile: '+91 98765 43210',
      address: {
        locality: 'Saheed Nagar',
        city: 'Bhubaneswar',
        district: 'Khordha',
        state: 'Odisha',
        pincode: '751007',
      },
    });
    expect(result?.dataQuality).toBeGreaterThan(0);
    expect(result?.dataQuality).toBeLessThanOrEqual(100);
  });
});
