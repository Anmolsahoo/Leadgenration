import { describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { buildSearchPlaceQuery } from '../src/modules/searches/search-result-query.js';

describe('search result query builder', () => {
  it('builds bounded contact, website, distance, score, and name filters', () => {
    expect(
      buildSearchPlaceQuery('search-id', {
        page: 1,
        limit: 25,
        name: 'A+B (Cafe)',
        maxDistanceMeters: 2000,
        minLeadScore: 60,
        contact: 'phone',
        website: 'missing',
        sortBy: 'leadScore',
        sortOrder: 'desc',
      }),
    ).toMatchObject({
      filter: {
        searchId: 'search-id',
        'providerSnapshot.name': { $regex: 'A\\+B \\(Cafe\\)', $options: 'i' },
        distanceMeters: { $lte: 2000 },
        leadScore: { $gte: 60 },
        'providerSnapshot.phone': { $nin: [null, ''] },
        'providerSnapshot.website': { $in: [null, ''] },
      },
      sort: { leadScore: -1, _id: 1 },
    });
  });

  it('marks application-built operators as trusted under global filter sanitization', () => {
    const query = buildSearchPlaceQuery('id', {
      page: 1,
      limit: 25,
      contact: 'phone',
      maxDistanceMeters: 2000,
    });
    mongoose.sanitizeFilter(query.filter);
    expect(query.filter['providerSnapshot.phone']).toMatchObject({ $nin: [null, ''] });
    expect(query.filter.distanceMeters).toMatchObject({ $lte: 2000 });
    expect(query.filter['providerSnapshot.phone']).not.toHaveProperty('$eq');
  });

  it('defaults to nearest-first and supports alphabetical sorting', () => {
    expect(buildSearchPlaceQuery('id', { page: 1, limit: 25 }).sort).toEqual({
      distanceMeters: 1,
      _id: 1,
    });
    expect(
      buildSearchPlaceQuery('id', {
        page: 1,
        limit: 25,
        sortBy: 'businessName',
        sortOrder: 'asc',
      }).sort,
    ).toEqual({ 'providerSnapshot.name': 1, _id: 1 });
  });

  it('supports taxonomy, address, data quality, and partial-address filters', () => {
    const query = buildSearchPlaceQuery('id', {
      page: 1,
      limit: 25,
      category: 'Food & Hospitality',
      type: 'Restaurant',
      scale: 'Small',
      city: 'Bhubaneswar',
      minDataQuality: 70,
      contact: 'noPhone',
      addressQuality: 'partial',
      sortBy: 'city',
      sortOrder: 'asc',
    });
    expect(query.filter).toMatchObject({
      'providerSnapshot.category': {
        $regex: '^Food & Hospitality$',
        $options: 'i',
      },
      'providerSnapshot.type': { $regex: '^Restaurant$', $options: 'i' },
      'providerSnapshot.scale': { $regex: '^Small$', $options: 'i' },
      'providerSnapshot.address.city': { $regex: '^Bhubaneswar$', $options: 'i' },
      'providerSnapshot.dataQuality': { $gte: 70 },
      'providerSnapshot.phone': { $in: [null, ''] },
    });
    expect(query.filter.$or).toHaveLength(3);
    expect(query.sort).toEqual({ 'providerSnapshot.address.city': 1, _id: 1 });
  });
});
