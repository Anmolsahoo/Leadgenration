import { env } from '../../config/env.js';
import {
  businessResultSchema,
  type CreateSearchRequest,
  searchProgressEventSchema,
  type SearchProgressEvent,
  type SearchResponse,
} from '@leadsphere/contracts';
import mongoose, { Types } from 'mongoose';
import { searchQueue } from '../../infrastructure/queues/queues.js';
import { AppError } from '../../shared/errors/app-error.js';
import { SearchPlaceModel } from './search-place.model.js';
import { SearchModel } from './search.model.js';
import { buildSearchPlaceQuery, type SearchResultQuery } from './search-result-query.js';
import { SavedLeadModel } from '../leads/saved-lead.model.js';
import { LeadNoteModel } from '../leads/lead-note.model.js';
import { LeadTagModel } from '../leads/lead-tag.model.js';
import { UserModel } from '../users/user.model.js';
import { calculateDataQuality } from '../providers/osm/overpass-normalizer.js';
import { getLeadSphereCategory } from '../providers/osm/osm-category-mapping.js';

function humanizeType(value: string): string {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function resolveSearchCategory(
  category: string | null | undefined,
  businessType: string | null | undefined,
) {
  const inferred = getLeadSphereCategory(businessType ?? '');
  return !category || (category === 'Other' && inferred !== 'Other') ? inferred : category;
}

export class SearchService {
  public async create(
    userId: string,
    input: CreateSearchRequest,
  ): Promise<{ id: string; status: 'QUEUED' }> {
    const search = await SearchModel.create({
      userId,
      locationName: input.location.formattedAddress,
      locationPlaceId: input.location.placeId,
      locationProvider: env.BUSINESS_DATA_PROVIDER === 'google' ? 'GOOGLE' : 'OPENSTREETMAP',
      center: { type: 'Point', coordinates: [input.location.longitude, input.location.latitude] },
      radiusMeters: input.radiusMeters,
      businessType: input.businessType,
      category: input.category,
      scale: input.scale,
      keyword: input.keyword,
      status: 'QUEUED',
      progressMessage: 'Waiting for a search worker',
    });
    const searchId = search._id.toString();
    try {
      await searchQueue.add('search-nearby', { searchId }, { jobId: searchId });
    } catch (error: unknown) {
      await SearchModel.findByIdAndUpdate(searchId, {
        status: 'FAILED',
        errorCode: 'QUEUE_UNAVAILABLE',
      }).exec();
      throw new AppError(503, 'QUEUE_UNAVAILABLE', 'The search queue is temporarily unavailable.', {
        cause: error instanceof Error ? error.message : 'unknown',
      });
    }
    return { id: searchId, status: 'QUEUED' };
  }

  public async get(userId: string, id: string, query: SearchResultQuery): Promise<SearchResponse> {
    if (!Types.ObjectId.isValid(id))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Search not found.');
    const user = await UserModel.findById(userId).lean().exec();
    const search =
      user?.role === 'ADMIN'
        ? await SearchModel.findById(id).lean().exec()
        : await SearchModel.findOne({ _id: id, userId }).lean().exec();
    if (!search) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Search not found.');
    const { filter, sort } = buildSearchPlaceQuery(id, query);
    const resolvedCategory = resolveSearchCategory(search.category, search.businessType);
    const resolvedType = humanizeType(search.businessType ?? 'Business');
    const resolvedScale = search.scale ?? 'Unknown';
    // Category, type, and scale describe this search as a whole. Avoid excluding
    // provider snapshots created before those normalized fields were introduced.
    if (query.category === resolvedCategory) delete filter['providerSnapshot.category'];
    if (query.type === resolvedType) delete filter['providerSnapshot.type'];
    const targetScale = query.scale || resolvedScale;
    if (targetScale && targetScale !== 'Any Scale' && targetScale !== 'Unknown') {
      filter['providerSnapshot.scale'] = targetScale;
    } else {
      delete filter['providerSnapshot.scale'];
    }
    if (query.crmStatus && query.crmStatus !== 'all') {
      const matchingLeads = await SavedLeadModel.find({
        ...(user?.role === 'ADMIN' ? {} : { userId }),
        sourceSearchId: id,
        status: query.crmStatus,
      })
        .select('provider providerPlaceId')
        .lean()
        .exec();
      filter.providerPlaceId = mongoose.trusted({
        $in: matchingLeads.map((lead) => lead.providerPlaceId),
      });
    }
    const fullAddressCondition = {
      'providerSnapshot.address.city': mongoose.trusted({ $nin: [null, ''] }),
      'providerSnapshot.address.state': mongoose.trusted({ $nin: [null, ''] }),
      'providerSnapshot.address.pincode': mongoose.trusted({ $nin: [null, ''] }),
    };

    let documents: Array<{
      provider: 'GOOGLE' | 'OPENSTREETMAP';
      providerPlaceId: string;
      distanceMeters: number;
      leadScore: number;
      providerSnapshot: unknown;
    }> = [];
    let total = 0;
    let withPhone = 0;
    let withWebsite = 0;
    let withEmail = 0;
    let withFullAddress = 0;
    let savedLeads = 0;

    [documents, total, withPhone, withWebsite, withEmail, withFullAddress, savedLeads] =
      await Promise.all([
        SearchPlaceModel.find(filter)
          .sort(sort)
          .skip((query.page - 1) * query.limit)
          .limit(query.limit)
          .lean()
          .exec(),
        SearchPlaceModel.countDocuments(filter).exec(),
<<<<<<< HEAD
        SavedLeadModel.countDocuments({
          ...(user?.role === 'ADMIN' ? {} : { userId }),
          sourceSearchId: id,
        }).exec(),
      ]);
      withPhone = summaryStats.withPhone ?? 0;
      withWebsite = summaryStats.withWebsite ?? 0;
      withEmail = summaryStats.withEmail ?? 0;
      withFullAddress = summaryStats.withFullAddress ?? 0;
    } else {
      [documents, total, withPhone, withWebsite, withEmail, withFullAddress, savedLeads] =
        await Promise.all([
          SearchPlaceModel.find(filter)
            .sort(sort)
            .skip((query.page - 1) * query.limit)
            .limit(query.limit)
            .lean()
            .exec(),
          SearchPlaceModel.countDocuments(filter).exec(),
          SearchPlaceModel.countDocuments({
            $and: [filter, { 'providerSnapshot.phone': mongoose.trusted({ $nin: [null, ''] }) }],
          }).exec(),
          SearchPlaceModel.countDocuments({
            $and: [filter, { 'providerSnapshot.website': mongoose.trusted({ $nin: [null, ''] }) }],
          }).exec(),
          SearchPlaceModel.countDocuments({
            $and: [filter, { 'providerSnapshot.email': mongoose.trusted({ $nin: [null, ''] }) }],
          }).exec(),
          SearchPlaceModel.countDocuments({
            $and: [filter, fullAddressCondition],
          }).exec(),
          SavedLeadModel.countDocuments({
            ...(user?.role === 'ADMIN' ? {} : { userId }),
            sourceSearchId: id,
          }).exec(),
        ]);
    }
=======
        SearchPlaceModel.countDocuments({
          $and: [filter, { 'providerSnapshot.phone': mongoose.trusted({ $nin: [null, ''] }) }],
        }).exec(),
        SearchPlaceModel.countDocuments({
          $and: [filter, { 'providerSnapshot.website': mongoose.trusted({ $nin: [null, ''] }) }],
        }).exec(),
        SearchPlaceModel.countDocuments({
          $and: [filter, { 'providerSnapshot.email': mongoose.trusted({ $nin: [null, ''] }) }],
        }).exec(),
        SearchPlaceModel.countDocuments({
          $and: [filter, fullAddressCondition],
        }).exec(),
        SavedLeadModel.countDocuments({ userId, sourceSearchId: id }).exec(),
      ]);
>>>>>>> e2e0d97 (change in find lead toast msg)

    const identities = documents.map((document) => ({
      provider: document.provider,
      providerPlaceId: document.providerPlaceId,
    }));
    const leads = identities.length
      ? await SavedLeadModel.find({
          ...(user?.role === 'ADMIN' ? {} : { userId }),
          $or: identities,
        })
          .lean()
          .exec()
      : [];
    const leadIds = leads.map((lead) => lead._id);
    const [notes, tags] = leadIds.length
      ? await Promise.all([
          LeadNoteModel.find({
            savedLeadId: mongoose.trusted({ $in: leadIds }),
          })
            .sort({ createdAt: -1 })
            .lean()
            .exec(),
          LeadTagModel.find({
            savedLeadId: mongoose.trusted({ $in: leadIds }),
          })
            .lean()
            .exec(),
        ])
      : [[], []];
    const leadsByIdentity = new Map(
      leads.map((lead) => [`${lead.provider}:${lead.providerPlaceId}`, lead]),
    );
    const places = documents.map((document) => {
      const parsed = businessResultSchema.parse({
        ...(document.providerSnapshot as Record<string, unknown>),
        distanceMeters: document.distanceMeters,
        leadScore: document.leadScore,
      });
      const lead = leadsByIdentity.get(`${document.provider}:${document.providerPlaceId}`);
      return businessResultSchema.parse({
        ...parsed,
        category: resolvedCategory ?? parsed.category,
        type:
          parsed.type === 'Business'
            ? humanizeType(search.businessType ?? 'Business')
            : parsed.type,
        scale:
          parsed.scale && parsed.scale !== 'Unknown' && parsed.scale !== 'Any Scale'
            ? parsed.scale
            : resolvedScale !== 'Any Scale'
            ? resolvedScale
            : 'Unknown',
        dataQuality: calculateDataQuality(parsed),
        crmStatus: lead?.status ?? 'NEW',
        notes: lead
          ? notes
              .filter((note) => note.savedLeadId.toString() === lead._id.toString())
              .map((note) => note.body)
              .join('\n')
          : '',
        tags: lead
          ? tags
              .filter((tag) => tag.savedLeadId.toString() === lead._id.toString())
              .map((tag) => tag.name)
          : [],
        searchLocation: search.locationName,
        searchRadiusMeters: search.radiusMeters,
        searchDate: search.createdAt.toISOString(),
      });
    });
    return {
      id: search._id.toString(),
      status: search.status,
      locationName: search.locationName,
      latitude: search.center.coordinates[1] ?? 0,
      longitude: search.center.coordinates[0] ?? 0,
      radiusMeters: search.radiusMeters,
      businessType: search.businessType ?? '',
      category: resolvedCategory,
      scale: resolvedScale,
      keyword: search.keyword ?? '',
      progressPercent: search.progressPercent,
      progressMessage: search.progressMessage ?? '',
      summary: {
        discovered: search.placesDiscovered,
        duplicatesRemoved: search.duplicatesRemoved,
        withinRadius: total,
        withPhone,
        withWebsite,
        withoutWebsite: Math.max(0, total - withWebsite),
        withEmail,
        withFullAddress,
        savedLeads,
      },
      places,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        pages: Math.ceil(total / query.limit),
      },
      ...(search.errorCode ? { errorCode: search.errorCode } : {}),
    };
  }

  public async list(userId: string): Promise<
    Array<{
      id: string;
      locationName: string;
      businessType: string;
      category: string;
      scale: SearchResponse['scale'];
      status: string;
      createdAt: Date;
    }>
  > {
    const user = await UserModel.findById(userId).lean().exec();
    const searches = await (
      user?.role === 'ADMIN' ? SearchModel.find({}) : SearchModel.find({ userId })
    )
      .sort({ createdAt: -1 })
      .limit(50)
      .lean()
      .exec();
    return searches.map((search) => ({
      id: search._id.toString(),
      locationName: search.locationName,
      businessType: search.businessType ?? '',
      category: resolveSearchCategory(search.category, search.businessType),
      scale: search.scale ?? 'Unknown',
      status: search.status,
      createdAt: search.createdAt,
    }));
  }

  public async getProgress(userId: string, id: string): Promise<SearchProgressEvent> {
    if (!Types.ObjectId.isValid(id))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Search not found.');
    const user = await UserModel.findById(userId).lean().exec();
    const search = await (
      user?.role === 'ADMIN' ? SearchModel.findById(id) : SearchModel.findOne({ _id: id, userId })
    )
      .select(
        'status progressPercent progressMessage placesDiscovered duplicatesRemoved withinRadius requestCount errorCode',
      )
      .lean()
      .exec();
    if (!search) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Search not found.');
    return searchProgressEventSchema.parse({
      searchId: id,
      status: search.status,
      progressPercent: search.progressPercent,
      progressMessage: search.progressMessage ?? '',
      discovered: search.placesDiscovered,
      duplicatesRemoved: search.duplicatesRemoved,
      withinRadius: search.withinRadius,
      requestCount: search.requestCount,
      ...(search.errorCode ? { errorCode: search.errorCode } : {}),
    });
  }

  public async cancel(userId: string, id: string): Promise<void> {
    const search = await SearchModel.findOneAndUpdate(
      {
        _id: id,
        userId,
        status: mongoose.trusted({ $nin: ['COMPLETED', 'PARTIAL', 'FAILED', 'CANCELLED'] }),
      },
      { $set: { cancelRequestedAt: new Date(), progressMessage: 'Cancellation requested' } },
    ).exec();
    if (!search) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Active search not found.');
    const job = await searchQueue.getJob(id);
    if (!job) return;
    const state = await job.getState();
    if (state === 'waiting' || state === 'delayed') {
      try {
        await job.remove();
        await SearchModel.findOneAndUpdate(
          { _id: id, userId, status: 'QUEUED' },
          {
            $set: {
              status: 'CANCELLED',
              progressPercent: 100,
              progressMessage: 'Search cancelled before processing started',
              completedAt: new Date(),
            },
          },
        ).exec();
      } catch {
        // The worker claimed the job between the state check and removal. It will observe
        // cancelRequestedAt at its next cancellation checkpoint.
      }
    }
  }
}
