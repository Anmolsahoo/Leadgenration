import { env } from '../../config/env.js';
import type { BusinessDataProvider } from './business-data-provider.js';
import { GooglePlacesBusinessProvider } from './google/google-places-business.provider.js';
import { OpenStreetMapBusinessProvider } from './osm/openstreetmap-business.provider.js';

export function createBusinessDataProvider(): BusinessDataProvider {
  return env.BUSINESS_DATA_PROVIDER === 'google'
    ? new GooglePlacesBusinessProvider()
    : new OpenStreetMapBusinessProvider();
}
