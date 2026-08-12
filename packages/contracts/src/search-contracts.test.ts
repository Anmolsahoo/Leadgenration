import { describe, expect, it } from 'vitest';
import { searchDraftSchema } from './index.js';

const location = {
  placeId: 'ChIJpQvMZ4GJGToRQ6c9OCqHPYc',
  name: 'Bhubaneswar',
  formattedAddress: 'Bhubaneswar, Odisha, India',
  latitude: 20.2961,
  longitude: 85.8245,
};

describe('searchDraftSchema', () => {
  it('accepts a provider-selected location and supported radius', () => {
    expect(
      searchDraftSchema.parse({ location, radiusMeters: 5000, businessType: 'restaurant' }),
    ).toMatchObject({ location, radiusMeters: 5000, businessType: 'restaurant' });
  });

  it('requires a category or keyword and rejects excessive radius', () => {
    expect(
      searchDraftSchema.safeParse({ location, radiusMeters: 5000, businessType: '', keyword: '' })
        .success,
    ).toBe(false);
    expect(
      searchDraftSchema.safeParse({ location, radiusMeters: 10_001, keyword: 'dentist' }).success,
    ).toBe(false);
  });
});
