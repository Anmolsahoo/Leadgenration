import mongoose from 'mongoose';

export interface SearchResultQuery {
  page: number;
  limit: number;
  name?: string | undefined;
  category?: string | undefined;
  type?: string | undefined;
  scale?: string | undefined;
  city?: string | undefined;
  district?: string | undefined;
  state?: string | undefined;
  pincode?: string | undefined;
  maxDistanceMeters?: number | undefined;
  minLeadScore?: number | undefined;
  minDataQuality?: number | undefined;
  contact?: 'all' | 'phone' | 'noPhone' | 'email' | undefined;
  website?: 'all' | 'present' | 'missing' | undefined;
  addressQuality?: 'all' | 'full' | 'partial' | undefined;
  crmStatus?: string | undefined;
  sortBy?:
    | 'distance'
    | 'leadScore'
    | 'dataQuality'
    | 'businessName'
    | 'category'
    | 'type'
    | 'scale'
    | 'city'
    | undefined;
  sortOrder?: 'asc' | 'desc' | undefined;
}

function escapeRegularExpression(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildSearchPlaceQuery(
  searchId: string,
  query: SearchResultQuery,
): {
  filter: Record<string, unknown>;
  sort: Record<string, 1 | -1>;
} {
  const filter: Record<string, unknown> = { searchId };
  if (query.name?.trim()) {
    filter['providerSnapshot.name'] = mongoose.trusted({
      $regex: escapeRegularExpression(query.name.trim()),
      $options: 'i',
    });
  }
  for (const [field, value] of [
    ['category', query.category],
    ['type', query.type],
    ['scale', query.scale],
    ['address.city', query.city],
    ['address.district', query.district],
    ['address.state', query.state],
    ['address.pincode', query.pincode],
  ] as const) {
    if (value?.trim())
      filter[`providerSnapshot.${field}`] = mongoose.trusted({
        $regex: `^${escapeRegularExpression(value.trim())}$`,
        $options: 'i',
      });
  }
  if (query.maxDistanceMeters !== undefined)
    filter.distanceMeters = mongoose.trusted({ $lte: query.maxDistanceMeters });
  if (query.minLeadScore !== undefined)
    filter.leadScore = mongoose.trusted({ $gte: query.minLeadScore });
  if (query.minDataQuality !== undefined)
    filter['providerSnapshot.dataQuality'] = mongoose.trusted({ $gte: query.minDataQuality });
  if (query.contact === 'phone')
    filter['providerSnapshot.phone'] = mongoose.trusted({ $nin: [null, ''] });
  if (query.contact === 'noPhone')
    filter['providerSnapshot.phone'] = mongoose.trusted({ $in: [null, ''] });
  if (query.contact === 'email')
    filter['providerSnapshot.email'] = mongoose.trusted({ $nin: [null, ''] });
  if (query.website === 'present')
    filter['providerSnapshot.website'] = mongoose.trusted({ $nin: [null, ''] });
  if (query.website === 'missing')
    filter['providerSnapshot.website'] = mongoose.trusted({ $in: [null, ''] });
  if (query.addressQuality === 'full') {
    filter['providerSnapshot.address.city'] = mongoose.trusted({ $nin: [null, ''] });
    filter['providerSnapshot.address.state'] = mongoose.trusted({ $nin: [null, ''] });
    filter['providerSnapshot.address.pincode'] = mongoose.trusted({ $nin: [null, ''] });
  }
  if (query.addressQuality === 'partial') {
    filter.$or = [
      { 'providerSnapshot.address.city': mongoose.trusted({ $in: [null, ''] }) },
      { 'providerSnapshot.address.state': mongoose.trusted({ $in: [null, ''] }) },
      { 'providerSnapshot.address.pincode': mongoose.trusted({ $in: [null, ''] }) },
    ];
  }
  const sortField =
    query.sortBy === 'leadScore'
      ? 'leadScore'
      : query.sortBy === 'dataQuality'
        ? 'providerSnapshot.dataQuality'
        : query.sortBy === 'businessName'
          ? 'providerSnapshot.name'
          : query.sortBy === 'category'
            ? 'providerSnapshot.category'
            : query.sortBy === 'type'
              ? 'providerSnapshot.type'
              : query.sortBy === 'scale'
                ? 'providerSnapshot.scale'
                : query.sortBy === 'city'
                  ? 'providerSnapshot.address.city'
                  : 'distanceMeters';
  return { filter, sort: { [sortField]: query.sortOrder === 'desc' ? -1 : 1, _id: 1 } };
}
