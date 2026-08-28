import type { BusinessProvider, BusinessResult } from '@leadsphere/contracts';
import { AppError } from '../../shared/errors/app-error.js';

export const osmExportColumns = [
  'Category',
  'Type',
  'Scale',
  'Business Name',
  'Phone',
  'Mobile',
  'Email',
  'Website',
  'Full Address',
  'Locality',
  'City',
  'District',
  'State',
  'Pincode',
  'Country',
  'Opening Hours',
  'Latitude',
  'Longitude',
  'Distance KM',
  'Lead Score',
  'Data Quality',
  'CRM Status',
  'Notes',
  'Tags',
  'Source',
  'Provider ID',
  'Search Location',
  'Search Radius KM',
  'Search Date',
] as const;

export class ExportPolicyService {
  public allowedColumnsFor(businesses: BusinessResult[]): string[] {
    const providers = new Set(businesses.map((business) => business.provider));
    for (const provider of providers) this.assertProviderExportAllowed(provider);
    return [...osmExportColumns];
  }

  private assertProviderExportAllowed(provider: BusinessProvider): void {
    if (provider === 'OPENSTREETMAP' || provider === 'GOOGLE') return;
    throw new AppError(
      403,
      'EXPORT_PROVIDER_RESTRICTED',
      'Export of Google-derived business content is disabled pending provider-policy review.',
    );
  }
}
