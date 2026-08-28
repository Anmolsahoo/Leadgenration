import type { BusinessResult, BusinessScale } from '@leadsphere/contracts';

export interface BusinessSearchParameters {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  category: string;
  businessType?: string;
  scale?: BusinessScale;
  keyword?: string;
}

export interface BusinessDataProvider {
  readonly name: 'OPENSTREETMAP' | 'GOOGLE';
  searchNearby(parameters: BusinessSearchParameters): Promise<BusinessResult[]>;
  getBusinessDetails(providerId: string): Promise<BusinessResult | null>;
}
