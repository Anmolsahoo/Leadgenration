import type { BusinessResult, SearchStatus } from '@leadsphere/contracts';
import { SEARCH_QUEUE_NAME } from '@leadsphere/config';
import { Worker, type Job } from 'bullmq';
import { env } from '../../config/env.js';
import { logger } from '../../infrastructure/logging/logger.js';
import { AppError } from '../../shared/errors/app-error.js';
import { createBusinessDataProvider } from '../providers/provider.factory.js';
import { ApiUsageModel } from '../usage/api-usage.model.js';
import { SearchPlaceModel } from './search-place.model.js';
import { SearchModel } from './search.model.js';
import { assertSearchTransition } from './search-state-machine.js';

interface SearchJobData {
  searchId: string;
}

async function transition(
  searchId: string,
  from: SearchStatus,
  to: SearchStatus,
  values: Record<string, unknown>,
): Promise<void> {
  assertSearchTransition(from, to);
  const updated = await SearchModel.findOneAndUpdate(
    { _id: searchId, status: from },
    { $set: { ...values, status: to } },
  ).exec();
  if (!updated) {
    throw new AppError(
      409,
      'SEARCH_STATE_CHANGED',
      'The search state changed while the worker was processing it.',
    );
  }
}

export function createSearchWorker() {
  const provider = createBusinessDataProvider();
  return new Worker<SearchJobData>(
    SEARCH_QUEUE_NAME,
    async (job: Job<SearchJobData>) => {
      const search = await SearchModel.findById(job.data.searchId).lean().exec();
      if (!search) return;
      const searchId = search._id.toString();
      let currentStatus = search.status;
      if (currentStatus !== 'QUEUED') return;
      if (search.cancelRequestedAt) {
        await transition(searchId, currentStatus, 'CANCELLED', {
          progressPercent: 100,
          progressMessage: 'Search cancelled',
          completedAt: new Date(),
        });
        return;
      }
      try {
        const providerName = provider.name === 'GOOGLE' ? 'Google Maps' : 'OpenStreetMap';
        await transition(searchId, currentStatus, 'SEARCHING', {
          progressPercent: 20,
          progressMessage: `Searching ${providerName}`,
          startedAt: new Date(),
          errorCode: null,
          requestCount: search.requestCount + 1,
        });
        currentStatus = 'SEARCHING';
        const businesses = await provider.searchNearby({
          latitude: search.center.coordinates[1] ?? 0,
          longitude: search.center.coordinates[0] ?? 0,
          radiusMeters: search.radiusMeters,
          category: search.category ?? search.businessType ?? '',
          businessType: search.businessType ?? '',
          scale: search.scale ?? 'Unknown',
          ...(search.keyword ? { keyword: search.keyword } : {}),
        });
        await ApiUsageModel.create({
          userId: search.userId,
          searchId,
          provider: provider.name,
          endpoint: 'NEARBY_SEARCH',
          requestCount: 1,
          estimatedUnits: 1,
          responseStatus: 200,
        });
        const refreshed = await SearchModel.findById(searchId)
          .select('cancelRequestedAt')
          .lean()
          .exec();
        if (refreshed?.cancelRequestedAt) {
          await transition(searchId, currentStatus, 'CANCELLED', {
            progressPercent: 100,
            progressMessage: 'Search cancelled',
            completedAt: new Date(),
          });
          return;
        }
        await transition(searchId, currentStatus, 'DEDUPLICATING', {
          progressPercent: 60,
          progressMessage: 'Deduplicating provider identities',
          placesDiscovered: businesses.length,
        });
        currentStatus = 'DEDUPLICATING';
        const unique = new Map<string, BusinessResult>();
        for (const business of businesses)
          unique.set(`${business.provider}:${business.providerId}`, business);
        await transition(searchId, currentStatus, 'SCORING', {
          progressPercent: 80,
          progressMessage: 'Scoring businesses',
          duplicatesRemoved: businesses.length - unique.size,
        });
        currentStatus = 'SCORING';
        const expiresAt = new Date(Date.now() + env.PROVIDER_DATA_TTL_HOURS * 60 * 60 * 1000);
        if (unique.size > 0) {
          await SearchPlaceModel.bulkWrite(
            [...unique.values()].map((business) => ({
              updateOne: {
                filter: {
                  searchId,
                  provider: business.provider,
                  providerPlaceId: business.providerId,
                },
                update: {
                  $set: {
                    distanceMeters: business.distanceMeters,
                    leadScore: business.leadScore,
                    providerSnapshot: business,
                    providerFetchedAt: new Date(),
                    providerExpiresAt: expiresAt,
                  },
                },
                upsert: true,
              },
            })),
            { ordered: false },
          );
        }
        let withPhone = 0;
        let withWebsite = 0;
        let withEmail = 0;
        let withFullAddress = 0;
        for (const business of unique.values()) {
          if (business.phone) withPhone += 1;
          if (business.website) withWebsite += 1;
          if (business.email) withEmail += 1;
          if (business.address?.city && business.address?.state && business.address?.pincode) {
            withFullAddress += 1;
          }
        }
        await transition(searchId, currentStatus, 'COMPLETED', {
          progressPercent: 100,
          progressMessage: `Found ${unique.size} businesses in ${providerName}`,
          uniquePlaces: unique.size,
          withinRadius: unique.size,
          summaryStats: {
            withPhone,
            withWebsite,
            withEmail,
            withFullAddress,
          },
          requestCount: 1,
          completedAt: new Date(),
        });
      } catch (error: unknown) {
        logger.error({ err: error, searchId, jobId: job.id }, 'Search job failed');
        const attempts = job.opts.attempts ?? 1;
        const retryPending = job.attemptsMade + 1 < attempts;
        if (retryPending) {
          await transition(searchId, currentStatus, 'QUEUED', {
            progressPercent: 10,
            progressMessage: 'Temporary failure; retry scheduled',
            errorCode: 'RETRY_SCHEDULED',
          });
          throw error;
        }
        const preserved = await SearchPlaceModel.countDocuments({ searchId }).exec();
        const terminalStatus: SearchStatus = preserved > 0 ? 'PARTIAL' : 'FAILED';
        await transition(searchId, currentStatus, terminalStatus, {
          progressPercent: 100,
          progressMessage:
            preserved > 0
              ? `Search stopped early; ${preserved} valid businesses were preserved`
              : error instanceof Error
                ? error.message
                : 'Search failed',
          errorCode: preserved > 0 ? 'PARTIAL_RESULTS_PRESERVED' : 'SEARCH_FAILED',
          withinRadius: preserved,
          uniquePlaces: preserved,
          completedAt: new Date(),
        });
        throw error;
      }
    },
    { connection: { url: env.REDIS_URL }, concurrency: 2 },
  );
}
