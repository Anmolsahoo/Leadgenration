import type { BusinessAddress, BusinessResult, BusinessScale } from '@leadsphere/contracts';
import { calculateLeadScore, calculateBusinessScale } from '../../leads/lead-scoring.service.js';
import { haversineDistanceMeters } from './distance.js';
import { getLeadSphereCategory, type OsmTagFilter } from './osm-category-mapping.js';

export interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
}

function firstTag(tags: Record<string, string>, keys: string[]): string | null {
  for (const key of keys) {
    const value = tags[key]?.trim();
    if (value) return value;
  }
  return null;
}

export function buildOsmAddress(tags: Record<string, string>): BusinessAddress {
  const street = [tags['addr:housenumber'], tags['addr:street']]
    .map((value) => value?.trim())
    .filter(Boolean)
    .join(' ');
  const locality = firstTag(tags, ['addr:neighbourhood', 'addr:suburb', 'addr:place']);
  const city = firstTag(tags, ['addr:city', 'addr:town', 'addr:village']);
  const district = firstTag(tags, ['addr:district']);
  const state = firstTag(tags, ['addr:state']);
  const pincode = firstTag(tags, ['addr:postcode']);
  const country = firstTag(tags, ['addr:country']);
  const parts = [street || null, locality, city, district, state, pincode, country]
    .filter((value): value is string => Boolean(value))
    .filter((value, index, values) => values.indexOf(value) === index);
  return {
    fullAddress: parts.length ? parts.join(', ') : null,
    locality,
    city,
    district,
    state,
    pincode,
    country,
  };
}

export function calculateDataQuality(business: {
  name: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  address: BusinessAddress;
  latitude: number;
  longitude: number;
  category: string;
  type: string;
  openingHours: string | null;
}): number {
  const fields = [
    business.name.length > 0 && !business.name.startsWith('Unnamed '),
    Boolean(business.phone),
    Boolean(business.email),
    Boolean(business.website),
    Boolean(business.address.fullAddress),
    Number.isFinite(business.latitude) && Number.isFinite(business.longitude),
    Boolean(business.category),
    Boolean(business.type),
    Boolean(business.openingHours),
  ];
  return Math.round((fields.filter(Boolean).length / fields.length) * 100);
}

export function hasFullBusinessAddress(address: BusinessAddress): boolean {
  return Boolean(address.fullAddress && address.city && address.state && address.pincode);
}

export function calculateOsmLeadScore(business: Omit<BusinessResult, 'leadScore'>): number {
  return calculateLeadScore(business);
}

export function normalizeOverpassElement(
  element: OverpassElement,
  center: { latitude: number; longitude: number },
  typeKey: string,
  typeMapping: OsmTagFilter,
  scale: BusinessScale = 'Unknown',
): BusinessResult | null {
  const latitude = element.type === 'node' ? element.lat : element.center?.lat;
  const longitude = element.type === 'node' ? element.lon : element.center?.lon;
  if (latitude === undefined || longitude === undefined) return null;
  const tags = element.tags ?? {};
  const providerId = `${element.type}/${element.id}`;
  const mobile = firstTag(tags, ['mobile', 'contact:mobile']);
  const directPhone = firstTag(tags, ['phone', 'contact:phone']);
  const address = buildOsmAddress(tags);
  const type = typeMapping.label;
  const emp = parseInt(tags['employees'] || tags['staff'] || '0', 10) || 0;
  const computedScale =
    scale !== 'Unknown' && scale !== 'Any Scale'
      ? scale
      : calculateBusinessScale({ employeeCount: emp, branchCount: 1, reviewCount: 0 });

  const normalized = {
    id: `openstreetmap:${element.type}:${element.id}`,
    provider: 'OPENSTREETMAP' as const,
    providerId,
    osmType: element.type,
    osmId: element.id,
    name: firstTag(tags, ['name', 'brand', 'operator']) ?? `Unnamed ${type}`,
    category: getLeadSphereCategory(typeKey),
    type,
    scale: computedScale,
    reviewCount: 0,
    rating: 0,
    employeeCount: emp,
    branchCount: 1,
    phone: directPhone ?? mobile,
    mobile,
    website: firstTag(tags, ['website', 'contact:website', 'url']),
    email: firstTag(tags, ['email', 'contact:email']),
    openingHours: firstTag(tags, ['opening_hours']),
    address,
    latitude,
    longitude,
    distanceMeters: haversineDistanceMeters(center, { latitude, longitude }),
    dataQuality: 0,
    crmStatus: 'NEW' as const,
    notes: '',
    tags: [] as string[],
    source: 'OpenStreetMap',
    searchLocation: '',
    searchRadiusMeters: 0,
    searchDate: '1970-01-01T00:00:00.000Z',
  };
  const withQuality = { ...normalized, dataQuality: calculateDataQuality(normalized) };
  return { ...withQuality, leadScore: calculateOsmLeadScore(withQuality) };
}
