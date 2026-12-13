import type { BusinessAddress, BusinessResult } from '@leadsphere/contracts';
import { env } from '../../../config/env.js';
import { calculateLeadScore, calculateBusinessScale } from '../../leads/lead-scoring.service.js';
import { AppError } from '../../../shared/errors/app-error.js';
import type { BusinessDataProvider, BusinessSearchParameters } from '../business-data-provider.js';

interface GooglePlaceItem {
  id?: string;
  name?: string;
  displayName?: { text?: string };
  primaryTypeDisplayName?: { text?: string };
  primaryType?: string;
  formattedAddress?: string;
  shortFormattedAddress?: string;
  addressComponents?: Array<{
    longText?: string;
    shortText?: string;
    types?: string[];
  }>;
  location?: {
    latitude?: number;
    longitude?: number;
  };
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  regularOpeningHours?: {
    weekdayDescriptions?: string[];
  };
  rating?: number;
  userRatingCount?: number;
}

const MAX_GOOGLE_CIRCLE_RADIUS_METERS = 50_000;
const METERS_PER_DEGREE_LAT = 111_320;
const FIELD_MASK =
  'places.id,places.displayName,places.primaryTypeDisplayName,places.primaryType,' +
  'places.formattedAddress,places.shortFormattedAddress,places.addressComponents,' +
  'places.location,places.nationalPhoneNumber,places.internationalPhoneNumber,' +
  'places.websiteUri,places.regularOpeningHours,places.rating,places.userRatingCount,' +
  'nextPageToken';

export interface SearchCell {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  maxPages: number;
}

function offsetCoordinates(
  latitude: number,
  longitude: number,
  dxMeters: number,
  dyMeters: number,
): { latitude: number; longitude: number } {
  const cosLat = Math.max(0.1, Math.cos((latitude * Math.PI) / 180));
  const nextLat = Math.max(-90, Math.min(90, latitude + dyMeters / METERS_PER_DEGREE_LAT));
  const nextLng = longitude + dxMeters / (METERS_PER_DEGREE_LAT * cosLat);
  const wrappedLng = ((((nextLng + 180) % 360) + 360) % 360) - 180;
  return { latitude: nextLat, longitude: wrappedLng };
}

/**
 * Generates concentric search cells so Google Places Text Search (capped at 20 items/page)
 * discovers leads distributed across the full requested radius rather than clustering only
 * around the center point.
 */
export function generateSearchCells(
  latitude: number,
  longitude: number,
  radiusMeters: number,
  maxCells = env.MAX_SEARCH_CELLS_PER_SEARCH,
): SearchCell[] {
  const cappedMax = Math.max(1, maxCells);
  if (radiusMeters <= 1_500 || cappedMax === 1) {
    return [
      {
        latitude,
        longitude,
        radiusMeters: Math.min(radiusMeters, MAX_GOOGLE_CIRCLE_RADIUS_METERS),
        maxPages: 3,
      },
    ];
  }

  const ringConfigs: Array<{ distanceRatio: number; count: number }> =
    radiusMeters <= 5_000
      ? [{ distanceRatio: 0.58, count: 6 }]
      : radiusMeters <= 15_000
        ? [
            { distanceRatio: 0.38, count: 6 },
            { distanceRatio: 0.76, count: 10 },
          ]
        : [
            { distanceRatio: 0.3, count: 6 },
            { distanceRatio: 0.58, count: 10 },
            { distanceRatio: 0.84, count: 12 },
          ];

  const cellRadiusRatio =
    radiusMeters <= 5_000 ? 0.45 : radiusMeters <= 15_000 ? 0.3 : 0.22;
  const cellRadiusMeters = Math.min(
    MAX_GOOGLE_CIRCLE_RADIUS_METERS,
    Math.max(800, Math.round(radiusMeters * cellRadiusRatio)),
  );

  const cells: SearchCell[] = [
    {
      latitude,
      longitude,
      radiusMeters: cellRadiusMeters,
      maxPages: 2,
    },
  ];

  for (let ringIndex = 0; ringIndex < ringConfigs.length; ringIndex += 1) {
    const ring = ringConfigs[ringIndex]!;
    const ringDistance = radiusMeters * ring.distanceRatio;
    const angleOffset = (ringIndex * Math.PI) / ring.count;

    for (let i = 0; i < ring.count; i += 1) {
      if (cells.length >= cappedMax) return cells;
      const angle = angleOffset + (2 * Math.PI * i) / ring.count;
      const dxMeters = Math.cos(angle) * ringDistance;
      const dyMeters = Math.sin(angle) * ringDistance;
      const point = offsetCoordinates(latitude, longitude, dxMeters, dyMeters);
      cells.push({
        latitude: point.latitude,
        longitude: point.longitude,
        radiusMeters: cellRadiusMeters,
        maxPages: 1,
      });
    }
  }

  return cells;
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const results = new Array<PromiseSettledResult<R>>(items.length);
  let nextIndex = 0;

  async function runWorker(): Promise<void> {
    while (nextIndex < items.length) {
      const current = nextIndex;
      nextIndex += 1;
      try {
        const value = await worker(items[current]!);
        results[current] = { status: 'fulfilled', value };
      } catch (reason) {
        results[current] = { status: 'rejected', reason };
      }
    }
  }

  const workerCount = Math.min(Math.max(1, concurrency), Math.max(1, items.length));
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

export class GooglePlacesBusinessProvider implements BusinessDataProvider {
  public readonly name = 'GOOGLE' as const;

  public constructor(private readonly fetcher: typeof fetch = fetch) {}

  private get apiKey(): string {
    const key = env.GOOGLE_MAPS_SERVER_API_KEY || process.env.VITE_GOOGLE_MAPS_BROWSER_KEY;
    if (!key) {
      throw new AppError(
        500,
        'GOOGLE_KEY_MISSING',
        'Google Maps API Key is missing. Set GOOGLE_MAPS_SERVER_API_KEY or VITE_GOOGLE_MAPS_BROWSER_KEY in your .env file.',
      );
    }
    return key;
  }

  /**
   * Uses Google Places Text Search API across radial search cells to find businesses
   * matching the exact category/business type throughout the requested radius.
   */
  public async searchNearby(parameters: BusinessSearchParameters): Promise<BusinessResult[]> {
    const businessType = parameters.businessType || parameters.category;
    const humanType = businessType.replaceAll('_', ' ');
    const textQuery = parameters.keyword ? `${parameters.keyword} ${humanType}` : humanType;

    const cells = generateSearchCells(
      parameters.latitude,
      parameters.longitude,
      parameters.radiusMeters,
    );

    const cellResults = await mapWithConcurrency(
      cells,
      env.GOOGLE_REQUEST_CONCURRENCY,
      (cell) => this.fetchCellPlaces(textQuery, cell),
    );

    const uniquePlaces = new Map<string, GooglePlaceItem>();
    let anySucceeded = false;
    let firstError: unknown;

    for (const outcome of cellResults) {
      if (outcome.status === 'fulfilled') {
        anySucceeded = true;
        for (const place of outcome.value) {
          const key = place.id || `${place.displayName?.text ?? ''}:${place.location?.latitude ?? ''}:${place.location?.longitude ?? ''}`;
          if (!uniquePlaces.has(key)) {
            uniquePlaces.set(key, place);
          }
        }
      } else if (firstError === undefined) {
        firstError = outcome.reason;
      }
    }

    if (!anySucceeded && firstError !== undefined) {
      if (firstError instanceof AppError) throw firstError;
      throw new AppError(
        502,
        'GOOGLE_PLACES_FETCH_FAILED',
        `Failed to reach Google Places API: ${firstError instanceof Error ? firstError.message : String(firstError)}`,
      );
    }

    return [...uniquePlaces.values()]
      .map((place) =>
        this.normalizeGooglePlace(
          place,
          parameters.latitude,
          parameters.longitude,
          parameters.category,
        ),
      )
      .filter((result) => result.distanceMeters <= parameters.radiusMeters)
      .sort((left, right) => left.distanceMeters - right.distanceMeters);
  }

  private async fetchCellPlaces(textQuery: string, cell: SearchCell): Promise<GooglePlaceItem[]> {
    const collected: GooglePlaceItem[] = [];
    let pageToken: string | undefined;

    for (let page = 0; page < cell.maxPages; page += 1) {
      const payload: Record<string, unknown> = {
        textQuery,
        pageSize: 20,
        locationBias: {
          circle: {
            center: {
              latitude: cell.latitude,
              longitude: cell.longitude,
            },
            radius: cell.radiusMeters,
          },
        },
        ...(pageToken ? { pageToken } : {}),
      };

      const data = await this.postSearchTextWithRetry(payload);
      const places = data.places ?? [];
      collected.push(...places);

      if (!data.nextPageToken || places.length === 0) break;
      pageToken = data.nextPageToken;
    }

    return collected;
  }

  private async postSearchTextWithRetry(
    payload: Record<string, unknown>,
  ): Promise<{ places?: GooglePlaceItem[]; nextPageToken?: string }> {
    const url = 'https://places.googleapis.com/v1/places:searchText';
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': this.apiKey,
      'X-Goog-FieldMask': FIELD_MASK,
    };
    const maxAttempts = Math.max(1, env.GOOGLE_MAX_RETRIES + 1);
    let lastError: unknown;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const response = await this.fetcher(url, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          const errorText = await response.text();
          const isTransient = response.status === 429 || response.status >= 500;
          if (isTransient && attempt < maxAttempts - 1) {
            await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
            continue;
          }
          throw new AppError(
            502,
            'GOOGLE_PLACES_ERROR',
            `Google Places API request failed with status ${response.status}: ${errorText}`,
          );
        }

        return (await response.json()) as { places?: GooglePlaceItem[]; nextPageToken?: string };
      } catch (err: unknown) {
        lastError = err;
        if (err instanceof AppError) throw err;
        if (attempt < maxAttempts - 1) {
          await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
          continue;
        }
      }
    }

    throw new AppError(
      502,
      'GOOGLE_PLACES_FETCH_FAILED',
      `Failed to reach Google Places API: ${lastError instanceof Error ? lastError.message : String(lastError)}`,
    );
  }

  public async getBusinessDetails(providerId: string): Promise<BusinessResult | null> {
    const url = `https://places.googleapis.com/v1/places/${providerId}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': this.apiKey,
      'X-Goog-FieldMask':
        'id,displayName,primaryTypeDisplayName,primaryType,formattedAddress,' +
        'shortFormattedAddress,addressComponents,location,nationalPhoneNumber,' +
        'internationalPhoneNumber,websiteUri,regularOpeningHours,rating,userRatingCount',
    };

    try {
      const response = await this.fetcher(url, { method: 'GET', headers });
      if (!response.ok) {
        if (response.status === 404) return null;
        const errorText = await response.text();
        throw new AppError(
          502,
          'GOOGLE_PLACES_ERROR',
          `Google Place Details request failed with status ${response.status}: ${errorText}`,
        );
      }

      const place = (await response.json()) as GooglePlaceItem;
      return this.normalizeGooglePlace(
        place,
        place.location?.latitude || 0,
        place.location?.longitude || 0,
        place.primaryTypeDisplayName?.text || 'Business',
      );
    } catch (err: unknown) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        502,
        'GOOGLE_PLACES_FETCH_FAILED',
        `Failed to fetch Google Place details: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private normalizeGooglePlace(
    place: GooglePlaceItem,
    centerLat: number,
    centerLng: number,
    categoryName: string,
  ): BusinessResult {
    const lat = place.location?.latitude ?? centerLat;
    const lng = place.location?.longitude ?? centerLng;
    const distanceMeters = this.haversineDistance(centerLat, centerLng, lat, lng);

    const phone = place.internationalPhoneNumber || place.nationalPhoneNumber || null;
    const website = place.websiteUri || null;
    const openingHours = place.regularOpeningHours?.weekdayDescriptions?.join('; ') || null;
    const address = this.buildGoogleAddress(place);

    const rawData = {
      name: place.displayName?.text || place.name || 'Unnamed Business',
      phone,
      email: null,
      website,
      address,
      latitude: lat,
      longitude: lng,
      category: categoryName,
      type: place.primaryTypeDisplayName?.text || place.primaryType || 'Business',
      openingHours,
    };

    const reviewCount = place.userRatingCount || 0;
    const rating = place.rating || 0;
    const scale = calculateBusinessScale({ reviewCount, branchCount: 1, employeeCount: 0 });

    const dataQuality = this.calculateQuality(rawData);
    const partialResult = {
      id: `google_${place.id || Math.random().toString(36).substring(2, 9)}`,
      provider: 'GOOGLE' as const,
      providerId: place.id || '',
      name: rawData.name,
      category: rawData.category,
      type: rawData.type,
      scale,
      reviewCount,
      rating,
      employeeCount: 0,
      branchCount: 1,
      phone,
      mobile: null,
      website,
      email: null,
      openingHours,
      address,
      latitude: lat,
      longitude: lng,
      distanceMeters: Math.round(distanceMeters),
      dataQuality,
      crmStatus: 'NEW' as const,
      notes: '',
      tags: [],
      source: 'google_maps',
      searchLocation: '',
      searchRadiusMeters: 0,
      searchDate: new Date().toISOString(),
    };

    const leadScore = calculateLeadScore(partialResult);
    return { ...partialResult, leadScore };
  }

  private buildGoogleAddress(place: GooglePlaceItem): BusinessAddress {
    let street = '';
    let locality: string | null = null;
    let city: string | null = null;
    let district: string | null = null;
    let state: string | null = null;
    let pincode: string | null = null;
    let country: string | null = null;

    if (place.addressComponents) {
      for (const comp of place.addressComponents) {
        const types = comp.types || [];
        if (types.includes('street_number')) street = (comp.longText ?? '') + ' ' + street;
        if (types.includes('route')) street += comp.longText ?? '';
        if (types.includes('sublocality') || types.includes('neighborhood'))
          locality = comp.longText || null;
        if (types.includes('locality')) city = comp.longText || null;
        if (types.includes('administrative_area_level_2')) district = comp.longText || null;
        if (types.includes('administrative_area_level_1')) state = comp.longText || null;
        if (types.includes('postal_code')) pincode = comp.longText || null;
        if (types.includes('country')) country = comp.longText || null;
      }
    }

    return {
      fullAddress: place.formattedAddress || place.shortFormattedAddress || null,
      locality,
      city,
      district,
      state,
      pincode,
      country,
    };
  }

  private calculateQuality(business: {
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
      business.name.length > 0 && !business.name.startsWith('Unnamed'),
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

  private haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3;
    const phi1 = (lat1 * Math.PI) / 180;
    const phi2 = (lat2 * Math.PI) / 180;
    const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
    const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
      Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }
}
