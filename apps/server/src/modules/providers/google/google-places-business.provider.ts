import { AppError } from '../../../shared/errors/app-error.js';
import type { BusinessDataProvider } from '../business-data-provider.js';

export class GooglePlacesBusinessProvider implements BusinessDataProvider {
  public readonly name = 'GOOGLE' as const;

  public searchNearby(): Promise<never> {
    throw new AppError(
      503,
      'GOOGLE_PROVIDER_NOT_ENABLED',
      'The optional Google business provider is not enabled in this development build.',
    );
  }

  public getBusinessDetails(): Promise<never> {
    throw new AppError(
      503,
      'GOOGLE_PROVIDER_NOT_ENABLED',
      'The optional Google business provider is not enabled in this development build.',
    );
  }
}
