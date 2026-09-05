import type { DashboardSummary } from '@leadsphere/contracts';
import { Types } from 'mongoose';
import { SavedLeadModel } from '../leads/saved-lead.model.js';
import { SearchModel } from '../searches/search.model.js';
import { SearchPlaceModel } from '../searches/search-place.model.js';

export class DashboardService {
  public async summary(userId: string): Promise<DashboardSummary> {
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);

    const userSearches = await SearchModel.find({ userId }).select('_id').lean().exec();
    const searchIds = userSearches.map((s) => s._id);

    const [searchesThisMonth, discovery, savedLeads, hotLeads, scaleAggregation] =
      await Promise.all([
        SearchModel.countDocuments({
          userId,
          createdAt: { $gte: monthStart },
        }).exec(),
        SearchModel.aggregate<{ total: number }>([
          { $match: { userId: new Types.ObjectId(userId) } },
          { $group: { _id: null, total: { $sum: '$uniquePlaces' } } },
        ]).exec(),
        SavedLeadModel.countDocuments({ userId }).exec(),
        SavedLeadModel.countDocuments({
          userId,
          'businessSnapshot.leadScore': { $gte: 80 },
        }).exec(),
        SearchPlaceModel.aggregate<{ _id: string; count: number }>([
          { $match: { searchId: { $in: searchIds } } },
          { $group: { _id: '$providerSnapshot.scale', count: { $sum: 1 } } },
        ]).exec(),
      ]);

    const scaleBreakdown = { micro: 0, small: 0, medium: 0, large: 0 };
    for (const item of scaleAggregation) {
      const scaleKey = String(item._id || '').toLowerCase() as keyof typeof scaleBreakdown;
      if (scaleKey in scaleBreakdown) {
        scaleBreakdown[scaleKey] = item.count;
      }
    }

    return {
      searchesThisMonth,
      businessesDiscovered: discovery[0]?.total ?? 0,
      savedLeads,
      hotLeads,
      scaleBreakdown,
    };
  }
}
