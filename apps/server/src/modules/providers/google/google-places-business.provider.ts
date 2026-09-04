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

export class GooglePlacesBusinessProvider implements BusinessDataProvider {
  public readonly name = 'GOOGLE' as const;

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
   * Uses Google Places Text Search API to find businesses matching the exact
   * category and business type the user selected in the Find Leads form.
   *
   * e.g. category="Healthcare", businessType="dentist" → textQuery="dentist"
   *      keyword="laser"           + businessType="dentist" → textQuery="laser dentist"
   */
  public async searchNearby(parameters: BusinessSearchParameters): Promise<BusinessResult[]> {
    // Use the specific business type the user chose (e.g. "dentist", "restaurant")
    const businessType = parameters.businessType || parameters.category;
    const humanType = businessType.replaceAll('_', ' ');

    // If user also added a keyword, prepend it for more precision
    const textQuery = parameters.keyword ? `${parameters.keyword} ${humanType}` : humanType;

    const url = 'https://places.googleapis.com/v1/places:searchText';

    const payload = {
      textQuery,
      maxResultCount: 20,
      locationBias: {
        circle: {
          center: {
            latitude: parameters.latitude,
            longitude: parameters.longitude,
          },
          radius: parameters.radiusMeters,
        },
      },
    };

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': this.apiKey,
      'X-Goog-FieldMask':
        'places.id,places.displayName,places.primaryTypeDisplayName,places.primaryType,' +
        'places.formattedAddress,places.shortFormattedAddress,places.addressComponents,' +
        'places.location,places.nationalPhoneNumber,places.internationalPhoneNumber,' +
        'places.websiteUri,places.regularOpeningHours,places.rating,places.userRatingCount',
    };

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new AppError(
          502,
          'GOOGLE_PLACES_ERROR',
          `Google Places API request failed with status ${response.status}: ${errorText}`,
        );
      }

      const data = (await response.json()) as { places?: GooglePlaceItem[] };
      const places = data.places || [];

      // Normalize and filter to only businesses within the requested radius
      return places
        .map((place) =>
          this.normalizeGooglePlace(
            place,
            parameters.latitude,
            parameters.longitude,
            parameters.category,
          ),
        )
        .filter((result) => result.distanceMeters <= parameters.radiusMeters);
    } catch (err: unknown) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        502,
        'GOOGLE_PLACES_FETCH_FAILED',
        `Failed to reach Google Places API: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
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
      const response = await fetch(url, { method: 'GET', headers });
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
