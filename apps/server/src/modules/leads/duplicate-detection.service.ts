import type {
  CheckLeadDuplicateRequest,
  CheckLeadDuplicateResponse,
  DuplicateLeadMatch,
} from '@leadsphere/contracts';
import { SavedLeadModel } from './saved-lead.model.js';

export function normalizeBusinessName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizePhoneNumber(phone?: string | null): string {
  if (!phone) return '';
  const digits = phone.replace(/[^\d+]/g, '').trim();
  return digits;
}

export function normalizeCityName(city?: string | null): string {
  if (!city) return '';
  return city.toLowerCase().trim();
}

export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371e3; // Earth radius in meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

export class DuplicateDetectionService {
  public async checkDuplicates(
    input: CheckLeadDuplicateRequest,
  ): Promise<CheckLeadDuplicateResponse> {
    const rawName = input.businessName.trim();
    const normalizedName = normalizeBusinessName(rawName);
    const normalizedPhone = normalizePhoneNumber(input.phoneNumber);
    const normalizedCity = normalizeCityName(input.city);
    const hasCoords = typeof input.latitude === 'number' && typeof input.longitude === 'number';

    if (!normalizedName) {
      return { hasDuplicate: false, matches: [] };
    }

    // Build MongoDB OR query to find candidates
    const orConditions: Array<Record<string, unknown>> = [
      { 'businessSnapshot.name': { $regex: new RegExp(`^${escapeRegex(rawName)}$`, 'i') } },
    ];

    if (normalizedPhone && normalizedPhone.length >= 7) {
      const phoneDigits = normalizedPhone.slice(-10);
      orConditions.push({
        $or: [
          { 'businessSnapshot.phone': { $regex: new RegExp(escapeRegex(phoneDigits)) } },
          { 'businessSnapshot.mobile': { $regex: new RegExp(escapeRegex(phoneDigits)) } },
        ],
      });
    }

    if (hasCoords) {
      // Roughly 100-200m bounding box (0.002 degrees)
      const lat = input.latitude!;
      const lon = input.longitude!;
      orConditions.push({
        'businessSnapshot.latitude': { $gte: lat - 0.002, $lte: lat + 0.002 },
        'businessSnapshot.longitude': { $gte: lon - 0.002, $lte: lon + 0.002 },
      });
    }

    const candidateDocs = await SavedLeadModel.find({ $or: orConditions }).limit(20).lean().exec();

    const matches: DuplicateLeadMatch[] = [];

    for (const doc of candidateDocs) {
      const snap = (doc.businessSnapshot ?? {}) as Record<string, unknown>;
      const existingName = typeof snap.name === 'string' ? snap.name : '';
      const existingNormName = normalizeBusinessName(existingName);
      const rawPhone =
        typeof snap.phone === 'string'
          ? snap.phone
          : typeof snap.mobile === 'string'
            ? snap.mobile
            : '';
      const existingPhone = rawPhone;
      const existingNormPhone = normalizePhoneNumber(existingPhone);
      const existingAddressObj = (
        typeof snap.address === 'object' && snap.address !== null ? snap.address : {}
      ) as Record<string, unknown>;
      const existingAddress =
        typeof existingAddressObj.fullAddress === 'string'
          ? existingAddressObj.fullAddress
          : typeof snap.address === 'string'
            ? snap.address
            : '';
      const existingCity =
        typeof existingAddressObj.city === 'string' ? existingAddressObj.city : '';
      const existingNormCity = normalizeCityName(existingCity);
      const existingLat = typeof snap.latitude === 'number' ? snap.latitude : null;
      const existingLon = typeof snap.longitude === 'number' ? snap.longitude : null;

      let matchReason = '';
      let similarityScore = 0;
      let distanceMeters: number | null = null;

      if (hasCoords && existingLat !== null && existingLon !== null) {
        distanceMeters = calculateDistanceMeters(
          input.latitude!,
          input.longitude!,
          existingLat,
          existingLon,
        );
      }

      // Check Signals
      const isExactName = normalizedName === existingNormName;
      const isPhoneMatch = Boolean(
        normalizedPhone &&
        existingNormPhone &&
        normalizedPhone.length >= 7 &&
        (normalizedPhone.includes(existingNormPhone) ||
          existingNormPhone.includes(normalizedPhone)),
      );

      const isCityMatch = Boolean(
        normalizedCity && existingNormCity && normalizedCity === existingNormCity,
      );
      const isCloseDistance = distanceMeters !== null && distanceMeters <= 100;

      if (isExactName && isPhoneMatch) {
        matchReason = 'Exact business name and matching phone number';
        similarityScore = 98;
      } else if (isPhoneMatch && isCityMatch) {
        matchReason = 'Matching phone number in the same city';
        similarityScore = 90;
      } else if (isExactName && isCityMatch) {
        matchReason = 'Identical business name in the same city';
        similarityScore = 85;
      } else if (isExactName && isCloseDistance) {
        matchReason = `Identical business name within ${distanceMeters}m`;
        similarityScore = 92;
      } else if (isExactName) {
        matchReason = 'Identical business name';
        similarityScore = 75;
      } else if (isCloseDistance) {
        matchReason = `Nearby business located within ${distanceMeters}m`;
        similarityScore = 70;
      }

      if (similarityScore >= 70) {
        matches.push({
          id: doc._id.toString(),
          businessName: existingName || rawName,
          phone: existingPhone || null,
          address: existingAddress || null,
          city: existingCity || null,
          distanceMeters,
          matchReason,
          similarityScore,
          status: doc.status,
          assignedToName: typeof doc.assignedPerson === 'string' ? doc.assignedPerson : null,
          createdAt:
            doc.createdAt instanceof Date ? doc.createdAt.toISOString() : new Date().toISOString(),
        });
      }
    }

    // Sort by highest similarity score
    matches.sort((a, b) => b.similarityScore - a.similarityScore);

    return {
      hasDuplicate: matches.length > 0,
      matches,
    };
  }
}

function escapeRegex(text: string): string {
  return text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
}
