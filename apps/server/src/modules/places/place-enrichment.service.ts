import {
  businessResultSchema,
  type BusinessResult,
  type EnrichmentResponse,
} from '@leadsphere/contracts';
import mongoose, { Types } from 'mongoose';
import { env } from '../../config/env.js';
import { AppError } from '../../shared/errors/app-error.js';
import { ApiUsageModel } from '../usage/api-usage.model.js';
import type { BusinessDataProvider } from '../providers/business-data-provider.js';
import { createBusinessDataProvider } from '../providers/provider.factory.js';
import { SearchModel } from '../searches/search.model.js';
import { SearchPlaceModel } from '../searches/search-place.model.js';
import { calculateLeadScore } from '../leads/lead-scoring.service.js';
import { calculateDataQuality } from '../providers/osm/overpass-normalizer.js';

export interface EnrichmentCandidate {
  providerPlaceId: string;
  distanceMeters: number;
  leadScore: number;
  providerSnapshot: unknown;
  providerExpiresAt: Date;
  detailsFetchedAt?: Date | null;
}

export function partitionEnrichmentCandidates(
  candidates: EnrichmentCandidate[],
  now: number,
): { cached: EnrichmentCandidate[]; expired: EnrichmentCandidate[] } {
  return {
    cached: candidates.filter(
      (candidate) => candidate.detailsFetchedAt && candidate.providerExpiresAt.getTime() > now,
    ),
    expired: candidates.filter(
      (candidate) => !candidate.detailsFetchedAt || candidate.providerExpiresAt.getTime() <= now,
    ),
  };
}

async function mapWithConcurrency<T, R>(
  values: T[],
  concurrency: number,
  mapper: (value: T) => Promise<R>,
): Promise<R[]> {
  const output = new Array<R>(values.length);
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, values.length) }, async () => {
      while (cursor < values.length) {
        const index = cursor;
        cursor += 1;
        const value = values[index];
        if (value !== undefined) output[index] = await mapper(value);
      }
    }),
  );
  return output;
}

export class PlaceEnrichmentService {
  public constructor(
    private readonly provider: BusinessDataProvider = createBusinessDataProvider(),
  ) {}

  public async enrich(
    userId: string,
    searchId: string,
    providerIds: string[],
  ): Promise<EnrichmentResponse> {
    if (!Types.ObjectId.isValid(searchId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Search not found.');
    const ownsSearch = await SearchModel.exists({ _id: searchId, userId });
    if (!ownsSearch) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Search not found.');
    const uniqueProviderIds = [...new Set(providerIds)];
    if (uniqueProviderIds.length > env.MAX_ENRICHMENT_PER_SEARCH) {
      throw new AppError(
        400,
        'ENRICHMENT_LIMIT_EXCEEDED',
        `You can enrich at most ${env.MAX_ENRICHMENT_PER_SEARCH} businesses per request.`,
      );
    }
    const documents = await SearchPlaceModel.find({
      searchId,
      provider: this.provider.name,
      providerPlaceId: mongoose.trusted({ $in: uniqueProviderIds }),
    })
      .lean()
      .exec();
    const byId = new Map(documents.map((document) => [document.providerPlaceId, document]));
    const candidates = uniqueProviderIds.flatMap((providerId): EnrichmentCandidate[] => {
      const candidate = byId.get(providerId);
      return candidate ? [candidate] : [];
    });
    const alreadyEnrichedCount = await SearchPlaceModel.countDocuments({
      searchId,
      provider: this.provider.name,
      detailsFetchedAt: mongoose.trusted({ $exists: true, $ne: null }),
    }).exec();
    const newCandidateCount = candidates.filter((candidate) => !candidate.detailsFetchedAt).length;
    if (alreadyEnrichedCount + newCandidateCount > env.MAX_ENRICHMENT_PER_SEARCH) {
      throw new AppError(
        400,
        'SEARCH_ENRICHMENT_LIMIT_EXCEEDED',
        `This search can contain at most ${env.MAX_ENRICHMENT_PER_SEARCH} enriched businesses.`,
      );
    }
    const now = Date.now();
    const { cached, expired } = partitionEnrichmentCandidates(candidates, now);
    const refreshedResults = await mapWithConcurrency(expired, 3, async (candidate) => {
      try {
        const details = await this.provider.getBusinessDetails(candidate.providerPlaceId);
        await ApiUsageModel.create({
          userId,
          searchId,
          provider: this.provider.name,
          endpoint: 'PLACE_DETAILS',
          requestCount: 1,
          estimatedUnits: 1,
          responseStatus: details ? 200 : 404,
        });
        if (!details) return null;
        const original = businessResultSchema.parse(candidate.providerSnapshot);
        const enrichedWithoutScore = {
          ...original,
          name: details.name,
          phone: details.phone,
          mobile: details.mobile,
          email: details.email,
          website: details.website,
          address: details.address,
          openingHours: details.openingHours,
          id: original.id,
          provider: original.provider,
          providerId: original.providerId,
          distanceMeters: original.distanceMeters,
        };
        const enriched = businessResultSchema.parse({
          ...enrichedWithoutScore,
          dataQuality: calculateDataQuality(enrichedWithoutScore),
          leadScore: calculateLeadScore(enrichedWithoutScore),
        });
        const refreshedAt = new Date();
        await SearchPlaceModel.updateOne(
          { searchId, provider: this.provider.name, providerPlaceId: candidate.providerPlaceId },
          {
            $set: {
              providerSnapshot: enriched,
              leadScore: enriched.leadScore,
              providerFetchedAt: refreshedAt,
              detailsFetchedAt: refreshedAt,
              providerExpiresAt: new Date(
                refreshedAt.getTime() + env.PROVIDER_DATA_TTL_HOURS * 60 * 60 * 1000,
              ),
            },
          },
        ).exec();
        return enriched;
      } catch {
        await ApiUsageModel.create({
          userId,
          searchId,
          provider: this.provider.name,
          endpoint: 'PLACE_DETAILS',
          requestCount: 1,
          estimatedUnits: 1,
          responseStatus: 503,
        });
        return null;
      }
    });
    const cachedBusinesses = cached.map((candidate) =>
      businessResultSchema.parse(candidate.providerSnapshot),
    );
    const refreshedBusinesses = refreshedResults.filter(
      (business): business is BusinessResult => business !== null,
    );
    return {
      businesses: [...cachedBusinesses, ...refreshedBusinesses],
      refreshed: refreshedBusinesses.length,
      cached: cachedBusinesses.length,
      missing: uniqueProviderIds.length - cachedBusinesses.length - refreshedBusinesses.length,
    };
  }

  public async details(
    userId: string,
    searchId: string,
    providerId: string,
  ): Promise<BusinessResult> {
    const result = await this.enrich(userId, searchId, [providerId]);
    const business = result.businesses[0];
    if (!business) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Business details not found.');
    return business;
  }
}
