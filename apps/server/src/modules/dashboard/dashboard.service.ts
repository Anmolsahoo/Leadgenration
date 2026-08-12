import type { DashboardSummary } from '@leadsphere/contracts';
import mongoose, { Types } from 'mongoose';
import { SavedLeadModel } from '../leads/saved-lead.model.js';
import { SearchModel } from '../searches/search.model.js';

export class DashboardService {
  public async summary(userId: string): Promise<DashboardSummary> {
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);
    const [searchesThisMonth, discovery, savedLeads, hotLeads] = await Promise.all([
      SearchModel.countDocuments({
        userId,
        createdAt: mongoose.trusted({ $gte: monthStart }),
      }).exec(),
      SearchModel.aggregate<{ total: number }>([
        { $match: { userId: new Types.ObjectId(userId) } },
        { $group: { _id: null, total: { $sum: '$uniquePlaces' } } },
      ]).exec(),
      SavedLeadModel.countDocuments({ userId }).exec(),
      SavedLeadModel.countDocuments({
        userId,
        'businessSnapshot.leadScore': mongoose.trusted({ $gte: 80 }),
      }).exec(),
    ]);
    return {
      searchesThisMonth,
      businessesDiscovered: discovery[0]?.total ?? 0,
      savedLeads,
      hotLeads,
    };
  }
}
