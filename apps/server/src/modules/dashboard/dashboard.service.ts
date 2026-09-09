import type { DashboardSummary } from '@leadsphere/contracts';
import { Types } from 'mongoose';
import { SavedLeadModel } from '../leads/saved-lead.model.js';
import { SearchModel } from '../searches/search.model.js';
import { SearchPlaceModel } from '../searches/search-place.model.js';
import { FieldVisitModel } from '../field-ops/field-visit.model.js';
import { UserModel } from '../users/user.model.js';

export class DashboardService {
  public async summary(userId: string, role = 'USER'): Promise<DashboardSummary> {
    try {
      const monthStart = new Date();
      monthStart.setUTCDate(1);
      monthStart.setUTCHours(0, 0, 0, 0);

      const validUserId =
        userId && Types.ObjectId.isValid(userId) ? new Types.ObjectId(userId) : null;

      let searchScope: Record<string, unknown> = {};
      let leadScope: Record<string, unknown> = {};
      let visitScope: Record<string, unknown> = {};

      if (role === 'ADMIN') {
        searchScope = {};
        leadScope = {};
        visitScope = { status: { $nin: ['COMPLETED', 'CANCELLED'] } };
      } else if (role === 'LEAD_EXECUTIVE_MANAGER') {
        const subExecutives = validUserId
          ? await UserModel.find({ managerId: validUserId }).select('_id').lean().exec()
          : [];
        const teamUserIds = validUserId
          ? [validUserId, ...subExecutives.map((e) => e._id)]
          : subExecutives.map((e) => e._id);
        searchScope = teamUserIds.length > 0 ? { userId: { $in: teamUserIds } } : {};
        leadScope = {
          $or: [
            ...(teamUserIds.length > 0 ? [{ userId: { $in: teamUserIds } }] : []),
            ...(validUserId ? [{ userId: validUserId }] : []),
            ...(teamUserIds.length > 0 ? [{ assignedToUserId: { $in: teamUserIds } }] : []),
            ...(validUserId ? [{ assignedManagerId: validUserId }] : []),
            { assignedToUserId: null },
          ],
        };
        visitScope = {
          $or: [
            ...(validUserId ? [{ managerId: validUserId }, { createdBy: validUserId }] : []),
            ...(teamUserIds.length > 0 ? [{ executiveId: { $in: teamUserIds } }] : []),
          ],
          status: { $nin: ['COMPLETED', 'CANCELLED'] },
        };
      } else if (role === 'FIELD_EXECUTIVE' || role === 'EXECUTIVE') {
        searchScope = validUserId ? { userId: validUserId } : {};
        leadScope = validUserId
          ? {
              $or: [{ assignedToUserId: validUserId }, { userId: validUserId }],
            }
          : {};
        visitScope = validUserId
          ? {
              $or: [{ executiveId: validUserId }, { createdBy: validUserId }],
              status: { $nin: ['COMPLETED', 'CANCELLED'] },
            }
          : { status: { $nin: ['COMPLETED', 'CANCELLED'] } };
      } else {
        searchScope = validUserId ? { userId: validUserId } : {};
        leadScope = validUserId
          ? {
              $or: [{ userId: validUserId }, { assignedToUserId: validUserId }],
            }
          : {};
        visitScope = validUserId
          ? {
              $or: [{ executiveId: validUserId }, { createdBy: validUserId }],
              status: { $nin: ['COMPLETED', 'CANCELLED'] },
            }
          : { status: { $nin: ['COMPLETED', 'CANCELLED'] } };
      }

      const userSearches = await SearchModel.find(searchScope)
        .select('_id uniquePlaces placesDiscovered withinRadius')
        .lean()
        .exec();
      const searchIds = userSearches.map((s) => s._id);

      let computedDiscovered = 0;
      for (const search of userSearches) {
        computedDiscovered += Math.max(
          search.uniquePlaces ?? 0,
          search.placesDiscovered ?? 0,
          search.withinRadius ?? 0,
        );
      }

      const hotLeadScope =
        Object.keys(leadScope).length > 0
          ? { $and: [leadScope, { 'businessSnapshot.leadScore': { $gte: 80 } }] }
          : { 'businessSnapshot.leadScore': { $gte: 80 } };

      const leadMeetingsScope =
        Object.keys(leadScope).length > 0
          ? {
              $and: [
                leadScope,
                {
                  $or: [
                    { stage: 'MEETING_SCHEDULED' },
                    { followUpAt: { $exists: true, $ne: null } },
                    { nextFollowUpAt: { $exists: true, $ne: null } },
                  ],
                },
              ],
            }
          : {
              $or: [
                { stage: 'MEETING_SCHEDULED' },
                { followUpAt: { $exists: true, $ne: null } },
                { nextFollowUpAt: { $exists: true, $ne: null } },
              ],
            };

      const [
        searchesThisMonth,
        totalSearches,
        placesInDbCount,
        savedLeads,
        hotLeads,
        fieldVisitsCount,
        leadMeetingsCount,
        scaleAggregation,
        savedLeadScaleAggregation,
      ] = await Promise.all([
        SearchModel.countDocuments({
          ...searchScope,
          createdAt: { $gte: monthStart },
        }).exec(),
        SearchModel.countDocuments(searchScope).exec(),
        searchIds.length > 0
          ? SearchPlaceModel.countDocuments({ searchId: { $in: searchIds } }).exec()
          : 0,
        SavedLeadModel.countDocuments(leadScope).exec(),
        SavedLeadModel.countDocuments(hotLeadScope).exec(),
        FieldVisitModel.countDocuments(visitScope).exec().catch(() => 0),
        SavedLeadModel.countDocuments(leadMeetingsScope).exec().catch(() => 0),
        searchIds.length > 0
          ? SearchPlaceModel.aggregate<{ _id: string; count: number }>([
              { $match: { searchId: { $in: searchIds } } },
              { $group: { _id: '$providerSnapshot.scale', count: { $sum: 1 } } },
            ])
              .exec()
              .catch(() => [])
          : [],
        SavedLeadModel.aggregate<{ _id: string; count: number }>([
          { $match: leadScope },
          { $group: { _id: '$businessSnapshot.scale', count: { $sum: 1 } } },
        ])
          .exec()
          .catch(() => []),
      ]);

      const scaleBreakdown = { micro: 0, small: 0, medium: 0, large: 0 };
      for (const item of scaleAggregation) {
        const scaleKey = String(item._id || '').toLowerCase() as keyof typeof scaleBreakdown;
        if (scaleKey in scaleBreakdown) {
          scaleBreakdown[scaleKey] = item.count;
        }
      }
      for (const item of savedLeadScaleAggregation) {
        const scaleKey = String(item._id || '').toLowerCase() as keyof typeof scaleBreakdown;
        if (scaleKey in scaleBreakdown) {
          scaleBreakdown[scaleKey] = Math.max(scaleBreakdown[scaleKey], item.count);
        }
      }

      const totalDiscovered = Math.max(computedDiscovered, placesInDbCount, savedLeads);
      const scheduledMeetings = Math.max(
        fieldVisitsCount + leadMeetingsCount,
        fieldVisitsCount,
        leadMeetingsCount,
      );

      return {
        searchesThisMonth: Math.max(searchesThisMonth, totalSearches, userSearches.length),
        businessesDiscovered: totalDiscovered,
        savedLeads,
        hotLeads,
        scheduledMeetings,
        scaleBreakdown,
      };
    } catch {
      return {
        searchesThisMonth: 0,
        businessesDiscovered: 0,
        savedLeads: 0,
        hotLeads: 0,
        scheduledMeetings: 0,
        scaleBreakdown: { micro: 0, small: 0, medium: 0, large: 0 },
      };
    }
  }
}
