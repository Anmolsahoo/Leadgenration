import { AppError } from '../../../shared/errors/app-error.js';
import { getOsmCategory } from './osm-category-mapping.js';

export function buildOverpassQuery(input: {
  category: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  timeoutSeconds: number;
}): string {
  const mapping = getOsmCategory(input.category);
  if (!mapping) {
    throw new AppError(
      400,
      'UNSUPPORTED_BUSINESS_CATEGORY',
      'Choose a supported business category.',
    );
  }
  if (
    !Number.isFinite(input.latitude) ||
    input.latitude < -90 ||
    input.latitude > 90 ||
    !Number.isFinite(input.longitude) ||
    input.longitude < -180 ||
    input.longitude > 180 ||
    !Number.isInteger(input.radiusMeters) ||
    input.radiusMeters < 100 ||
    input.radiusMeters > 10_000
  ) {
    throw new AppError(400, 'INVALID_SEARCH_AREA', 'The search coordinates or radius are invalid.');
  }
  const selector = `["${mapping.key}"="${mapping.value}"](around:${input.radiusMeters},${input.latitude},${input.longitude})`;
  return `[out:json][timeout:${input.timeoutSeconds}];\n(\n  node${selector};\n  way${selector};\n  relation${selector};\n);\nout center tags;`;
}
