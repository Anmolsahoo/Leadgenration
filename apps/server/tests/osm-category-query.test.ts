import { describe, expect, it } from 'vitest';
import {
  getLeadSphereCategory,
  getOsmCategory,
} from '../src/modules/providers/osm/osm-category-mapping.js';
import { buildOverpassQuery } from '../src/modules/providers/osm/overpass-query.js';

describe('OSM category mapping and query builder', () => {
  it('maps public category identifiers to server-controlled tags', () => {
    expect(getOsmCategory('restaurant')).toMatchObject({ key: 'amenity', value: 'restaurant' });
    expect(getOsmCategory('real_estate')).toMatchObject({ key: 'office', value: 'estate_agent' });
    expect(getOsmCategory('solar_energy_company')).toMatchObject({
      key: 'office',
      value: 'energy_supplier',
    });
    expect(getLeadSphereCategory('solar_panel_installer')).toBe('Solar & Energy');
    expect(getLeadSphereCategory('cold_storage')).toBe('Industrial & Commercial');
    expect(getOsmCategory('clothing_store')).toMatchObject({ key: 'shop', value: 'clothes' });
    expect(getOsmCategory('footwear_store')).toMatchObject({ key: 'shop', value: 'shoes' });
    expect(getOsmCategory('electrical_store')).toMatchObject({ key: 'shop', value: 'electrical' });
    expect(getOsmCategory('hardware_store')).toMatchObject({ key: 'shop', value: 'hardware' });
    expect(getLeadSphereCategory('clothing_store')).toBe('Retail & Shopping');
    expect(getLeadSphereCategory('footwear_store')).toBe('Retail & Shopping');
    expect(getLeadSphereCategory('electrical_store')).toBe('Retail & Shopping');
    expect(getLeadSphereCategory('hardware_store')).toBe('Retail & Shopping');
  });

  it('builds node, way, and relation clauses without interpolating arbitrary tags', () => {
    const query = buildOverpassQuery({
      category: 'restaurant',
      latitude: 20.2961,
      longitude: 85.8245,
      radiusMeters: 5000,
      timeoutSeconds: 25,
    });
    expect(query).toContain('node["amenity"="restaurant"]');
    expect(query).toContain('way["amenity"="restaurant"]');
    expect(query).toContain('relation["amenity"="restaurant"]');
    expect(() =>
      buildOverpassQuery({
        category: 'restaurant"];out;/*',
        latitude: 20,
        longitude: 85,
        radiusMeters: 5000,
        timeoutSeconds: 25,
      }),
    ).toThrowError(/supported business category/i);
  });
});
