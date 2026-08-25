import { describe, expect, it } from 'vitest';
import {
  calculateDistanceMeters,
  normalizeBusinessName,
  normalizeCityName,
  normalizePhoneNumber,
} from '../src/modules/leads/duplicate-detection.service.js';

describe('DuplicateDetectionService Normalization & Math', () => {
  it('normalizes business names correctly', () => {
    expect(normalizeBusinessName('  Oditech Technologies Pvt. Ltd.! ')).toBe(
      'oditech technologies pvt ltd',
    );
    expect(normalizeBusinessName('ABC   Store & Co.')).toBe('abc store co');
  });

  it('normalizes phone numbers correctly', () => {
    expect(normalizePhoneNumber('+91 98765-43210')).toBe('+919876543210');
    expect(normalizePhoneNumber('(0674) 250-1234')).toBe('06742501234');
    expect(normalizePhoneNumber(null)).toBe('');
  });

  it('normalizes city names correctly', () => {
    expect(normalizeCityName('  Bhubaneswar  ')).toBe('bhubaneswar');
    expect(normalizeCityName(null)).toBe('');
  });

  it('calculates geographic distance with accurate metric scale', () => {
    // Distance between 2 coordinates in Bhubaneswar approx 1.1km
    const dist = calculateDistanceMeters(20.2961, 85.8245, 20.3061, 85.8245);
    expect(dist).toBeGreaterThan(1000);
    expect(dist).toBeLessThan(1200);

    // Identical coordinates
    const zeroDist = calculateDistanceMeters(20.2961, 85.8245, 20.2961, 85.8245);
    expect(zeroDist).toBe(0);
  });
});
