import {
  businessResultSchema,
  type AssignLeadRequest,
  type CreateLeadActivityRequest,
  type CreateLeadFollowUpRequest,
  type LeadActivity,
  type LeadAssignment,
  type LeadFollowUp,
  type LeadOverviewStats,
  type LeadPerformanceStats,
  type LeadVisit,
  type RecordLeadVisitRequest,
  type SaveLeadRequest,
  type SavedLead,
  type UpdateLeadFollowUpRequest,
  type UpdateLeadRequest,
} from '@leadsphere/contracts';
import mongoose, { Types } from 'mongoose';
import { AppError } from '../../shared/errors/app-error.js';
import { SearchModel } from '../searches/search.model.js';
import { UserModel } from '../users/user.model.js';
import { LeadActivityModel } from './lead-activity.model.js';
import { LeadAssignmentModel } from './lead-assignment.model.js';
import { LeadFollowUpModel } from './lead-follow-up.model.js';
import { LeadNoteModel } from './lead-note.model.js';
import { LeadTagModel } from './lead-tag.model.js';
import { LeadVisitModel } from './lead-visit.model.js';
import { SavedLeadModel } from './saved-lead.model.js';

export class LeadService {
  public async create(userId: string, input: SaveLeadRequest): Promise<SavedLead> {
    if (!Types.ObjectId.isValid(input.searchId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Search not found.');
    const user = await UserModel.findById(userId).lean().exec();
    const ownsSearch =
      user?.role === 'ADMIN'
        ? await SearchModel.exists({ _id: input.searchId })
        : await SearchModel.exists({ _id: input.searchId, userId });
    if (!ownsSearch) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Search not found.');
    const document = await SavedLeadModel.findOneAndUpdate(
      { userId, provider: input.business.provider, providerPlaceId: input.business.providerId },
      {
        $set: {
          sourceSearchId: input.searchId,
          businessSnapshot: input.business,
          lastActivityAt: new Date(),
        },
        $setOnInsert: { status: 'NEW', stage: 'NEW', priority: 'MEDIUM' },
      },
      { upsert: true, new: true },
    )
      .lean()
      .exec();
    return this.serialize(document, [], []);
  }

  public async list(
    userId: string,
    role: string,
    filters?: {
      executiveId?: string;
      status?: string;
      stage?: string;
      priority?: string;
      search?: string;
      scope?: 'all' | 'assigned' | 'unassigned' | 'mine';
    },
  ): Promise<SavedLead[]> {
    const query: Record<string, unknown> = {};

    if (role === 'ADMIN') {
      if (filters?.scope === 'unassigned') {
        query.assignedToUserId = null;
      } else if (filters?.scope === 'assigned') {
        query.assignedToUserId = mongoose.trusted({ $ne: null });
      } else if (filters?.scope === 'mine') {
        query.assignedToUserId = new Types.ObjectId(userId);
      }
      if (filters?.executiveId && Types.ObjectId.isValid(filters.executiveId)) {
        query.assignedToUserId = new Types.ObjectId(filters.executiveId);
      }
    } else if (role === 'EXECUTIVE') {
      if (filters?.scope === 'unassigned') {
        query.assignedToUserId = null;
      } else {
        query.$or = [
          { assignedToUserId: new Types.ObjectId(userId) },
          { userId: new Types.ObjectId(userId) },
        ];
      }
    } else {
      query.userId = new Types.ObjectId(userId);
    }

    if (filters?.status && filters.status !== 'all') {
      query.status = filters.status;
    }
    if (filters?.stage && filters.stage !== 'all') {
      query.stage = filters.stage;
    }
    if (filters?.priority && filters.priority !== 'all') {
      query.priority = filters.priority;
    }
    if (filters?.search?.trim()) {
      const searchRegex = new RegExp(filters.search.trim(), 'i');
      query.$or = [
        ...(Array.isArray(query.$or) ? query.$or : []),
        { 'businessSnapshot.name': searchRegex },
        { 'businessSnapshot.type': searchRegex },
        { 'businessSnapshot.category': searchRegex },
        { 'businessSnapshot.address.city': searchRegex },
      ];
    }

    const leads = await SavedLeadModel.find(query).sort({ lastActivityAt: -1, createdAt: -1 }).lean().exec();
    if (leads.length === 0) return [];

    const ids = leads.map((lead) => lead._id);
    const userIds = [
      ...new Set(
        leads
          .flatMap((l) => [l.assignedToUserId?.toString(), l.assignedByUserId?.toString()])
          .filter((id): id is string => Boolean(id) && Types.ObjectId.isValid(id!)),
      ),
    ];

    const [notes, tags, users] = await Promise.all([
      LeadNoteModel.find({ savedLeadId: mongoose.trusted({ $in: ids }) })
        .sort({ createdAt: -1 })
        .lean()
        .exec(),
      LeadTagModel.find({ savedLeadId: mongoose.trusted({ $in: ids }) })
        .lean()
        .exec(),
      userIds.length
        ? UserModel.find({ _id: mongoose.trusted({ $in: userIds.map((id) => new Types.ObjectId(id)) }) })
            .lean()
            .exec()
        : [],
    ]);

    const userMap = new Map(users.map((u) => [u._id.toString(), u]));

    return leads.map((lead) => {
      const assignedUser = lead.assignedToUserId ? userMap.get(lead.assignedToUserId.toString()) : null;
      const assignerUser = lead.assignedByUserId ? userMap.get(lead.assignedByUserId.toString()) : null;

      return this.serialize(
        {
          ...lead,
          assignedToName: assignedUser?.displayName ?? lead.assignedPerson ?? null,
          assignedToEmail: assignedUser?.email ?? null,
          assignedByName: assignerUser?.displayName ?? null,
        },
        notes.filter((note) => note.savedLeadId.toString() === lead._id.toString()),
        tags.filter((tag) => tag.savedLeadId.toString() === lead._id.toString()),
      );
    });
  }

  public async get(userId: string, role: string, id: string): Promise<SavedLead> {
    this.assertValidId(id);
    const lead = await this.findLeadWithAuth(userId, role, id);

    const userIds = [lead.assignedToUserId?.toString(), lead.assignedByUserId?.toString()].filter(
      (id): id is string => Boolean(id) && Types.ObjectId.isValid(id!),
    );

    const [notes, tags, users] = await Promise.all([
      LeadNoteModel.find({ savedLeadId: id }).sort({ createdAt: -1 }).lean().exec(),
      LeadTagModel.find({ savedLeadId: id }).lean().exec(),
      userIds.length
        ? UserModel.find({ _id: mongoose.trusted({ $in: userIds.map((u) => new Types.ObjectId(u)) }) })
            .lean()
            .exec()
        : [],
    ]);

    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    const assignedUser = lead.assignedToUserId ? userMap.get(lead.assignedToUserId.toString()) : null;
    const assignerUser = lead.assignedByUserId ? userMap.get(lead.assignedByUserId.toString()) : null;

    return this.serialize(
      {
        ...lead,
        assignedToName: assignedUser?.displayName ?? lead.assignedPerson ?? null,
        assignedToEmail: assignedUser?.email ?? null,
        assignedByName: assignerUser?.displayName ?? null,
      },
      notes,
      tags,
    );
  }

  public async update(
    userId: string,
    role: string,
    id: string,
    input: UpdateLeadRequest,
  ): Promise<SavedLead> {
    this.assertValidId(id);
    const lead = await this.findLeadWithAuth(userId, role, id);

    const values: Record<string, unknown> = { ...input, lastActivityAt: new Date() };
    if (input.followUpAt !== undefined)
      values.followUpAt = input.followUpAt === null ? null : new Date(input.followUpAt);
    if (input.assignedToUserId !== undefined)
      values.assignedToUserId =
        input.assignedToUserId && Types.ObjectId.isValid(input.assignedToUserId)
          ? new Types.ObjectId(input.assignedToUserId)
          : null;

    const updated = await SavedLeadModel.findOneAndUpdate(
      { _id: id },
      { $set: values },
      { new: true },
    )
      .lean()
      .exec();

    if (!updated) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');

    if (input.stage && input.stage !== lead.stage) {
      await LeadActivityModel.create({
        leadId: id,
        userId,
        activityType: 'STAGE_CHANGED',
        title: `Stage updated to ${input.stage}`,
        oldValue: lead.stage,
        newValue: input.stage,
        occurredAt: new Date(),
      });
    }

    if (input.status && input.status !== lead.status) {
      await LeadActivityModel.create({
        leadId: id,
        userId,
        activityType: 'STATUS_CHANGED',
        title: `Status changed to ${input.status}`,
        oldValue: lead.status,
        newValue: input.status,
        occurredAt: new Date(),
      });
    }

    return this.get(userId, role, id);
  }

  public async assign(
    adminUserId: string,
    leadId: string,
    input: AssignLeadRequest,
  ): Promise<SavedLead> {
    this.assertValidId(leadId);
    this.assertValidId(input.executiveUserId);

    const lead = await SavedLeadModel.findById(leadId).lean().exec();
    if (!lead) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');

    const targetUser = await UserModel.findById(input.executiveUserId).lean().exec();
    if (!targetUser) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Executive user not found.');

    const isReassignment = Boolean(
      lead.assignedToUserId && lead.assignedToUserId.toString() !== input.executiveUserId,
    );

    // End previous active assignment
    await LeadAssignmentModel.updateMany(
      { leadId, status: 'ACTIVE' },
      { $set: { endedAt: new Date(), status: 'REASSIGNED' } },
    ).exec();

    // Create assignment history
    await LeadAssignmentModel.create({
      leadId,
      assignedToUserId: input.executiveUserId,
      assignedByUserId: adminUserId,
      assignmentType: isReassignment ? 'REASSIGNMENT' : 'DIRECT',
      reason: input.reason ?? null,
      note: input.note ?? null,
      assignedAt: new Date(),
      status: 'ACTIVE',
    });

    const updateSet: Record<string, unknown> = {
      assignedToUserId: new Types.ObjectId(input.executiveUserId),
      assignedPerson: targetUser.displayName,
      assignedByUserId: new Types.ObjectId(adminUserId),
      assignedAt: new Date(),
      lastActivityAt: new Date(),
    };

    if (input.priority) updateSet.priority = input.priority;
    if (input.nextFollowUpAt) {
      updateSet.nextFollowUpAt = new Date(input.nextFollowUpAt);
      updateSet.followUpAt = new Date(input.nextFollowUpAt);
    }

    await SavedLeadModel.findByIdAndUpdate(leadId, { $set: updateSet }).exec();

    // Create activity record
    const activity = await LeadActivityModel.create({
      leadId,
      userId: adminUserId,
      activityType: isReassignment ? 'REASSIGNED' : 'ASSIGNED',
      title: isReassignment
        ? `Lead reassigned to ${targetUser.displayName}`
        : `Lead assigned to ${targetUser.displayName}`,
      description: input.note || input.reason || '',
      newValue: targetUser.displayName,
      occurredAt: new Date(),
    });

    // Schedule follow-up if provided
    if (input.nextFollowUpAt) {
      await LeadFollowUpModel.create({
        leadId,
        assignedToUserId: input.executiveUserId,
        dueAt: new Date(input.nextFollowUpAt),
        priority: input.priority || lead.priority || 'MEDIUM',
        reason: input.reason || 'Initial follow-up',
        sourceActivityId: activity._id,
        status: 'PENDING',
      });
    }

    return this.get(adminUserId, 'ADMIN', leadId);
  }

  public async recordActivity(
    userId: string,
    role: string,
    leadId: string,
    input: CreateLeadActivityRequest,
  ): Promise<LeadActivity> {
    this.assertValidId(leadId);
    const lead = await this.findLeadWithAuth(userId, role, leadId);

    const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();

    const activity = await LeadActivityModel.create({
      leadId,
      userId,
      activityType: input.activityType,
      title: input.title,
      description: input.description,
      outcome: input.outcome ?? null,
      occurredAt,
      location: input.location ?? null,
    });

    const updateFields: Record<string, unknown> = {
      lastActivityAt: occurredAt,
    };

    if (['CALL', 'MEETING', 'VISIT', 'WHATSAPP', 'EMAIL'].includes(input.activityType)) {
      updateFields.lastContactedAt = occurredAt;
    }
    if (input.stageChange) {
      updateFields.stage = input.stageChange;
    }
    if (input.statusChange) {
      updateFields.status = input.statusChange;
    }
    if (input.nextFollowUpAt) {
      updateFields.nextFollowUpAt = new Date(input.nextFollowUpAt);
      updateFields.followUpAt = new Date(input.nextFollowUpAt);
    }

    await SavedLeadModel.findByIdAndUpdate(leadId, { $set: updateFields }).exec();

    if (input.nextFollowUpAt) {
      await LeadFollowUpModel.create({
        leadId,
        assignedToUserId: lead.assignedToUserId ?? userId,
        dueAt: new Date(input.nextFollowUpAt),
        priority: lead.priority ?? 'MEDIUM',
        reason: input.nextFollowUpReason || `${input.activityType} follow-up`,
        sourceActivityId: activity._id,
        status: 'PENDING',
      });
    }

    const user = await UserModel.findById(userId).lean().exec();

    return {
      id: activity._id.toString(),
      leadId,
      userId,
      userName: user?.displayName ?? 'User',
      userEmail: user?.email ?? '',
      activityType: activity.activityType as LeadActivity['activityType'],
      title: activity.title,
      description: activity.description,
      outcome: activity.outcome ?? null,
      oldValue: activity.oldValue ?? null,
      newValue: activity.newValue ?? null,
      occurredAt: activity.occurredAt.toISOString(),
      location: activity.location ?? null,
      createdAt: activity.createdAt.toISOString(),
    };
  }

  public async recordVisit(
    userId: string,
    role: string,
    leadId: string,
    input: RecordLeadVisitRequest,
  ): Promise<LeadVisit> {
    this.assertValidId(leadId);
    const lead = await this.findLeadWithAuth(userId, role, leadId);

    const visit = await LeadVisitModel.create({
      leadId,
      executiveUserId: userId,
      visitDate: input.visitDate,
      checkInAt: input.checkInAt ? new Date(input.checkInAt) : null,
      checkOutAt: input.checkOutAt ? new Date(input.checkOutAt) : null,
      visitType: input.visitType,
      address: input.address ?? null,
      contactPerson: input.contactPerson ?? null,
      purpose: input.purpose,
      outcome: input.outcome,
      notes: input.notes,
      nextAction: input.nextAction ?? null,
      nextFollowUpAt: input.nextFollowUpAt ? new Date(input.nextFollowUpAt) : null,
    });

    // Record corresponding LeadActivity
    const activity = await LeadActivityModel.create({
      leadId,
      userId,
      activityType: 'VISIT',
      title: `Visit: ${input.purpose}`,
      description: input.notes || `Visited ${input.contactPerson || 'client'} - Outcome: ${input.outcome}`,
      outcome: input.outcome,
      location: input.address ?? null,
      occurredAt: input.checkInAt ? new Date(input.checkInAt) : new Date(),
    });

    const updateFields: Record<string, unknown> = {
      lastActivityAt: new Date(),
      lastContactedAt: new Date(),
    };

    if (input.outcome === 'CLOSED_WON') {
      updateFields.stage = 'WON';
      updateFields.status = 'WON';
    } else if (input.outcome === 'CLOSED_LOST') {
      updateFields.stage = 'LOST';
      updateFields.status = 'LOST';
    } else if (input.outcome === 'PROPOSAL_REQUESTED') {
      updateFields.stage = 'PROPOSAL';
    }

    if (input.nextFollowUpAt) {
      updateFields.nextFollowUpAt = new Date(input.nextFollowUpAt);
      updateFields.followUpAt = new Date(input.nextFollowUpAt);
      await LeadFollowUpModel.create({
        leadId,
        assignedToUserId: lead.assignedToUserId ?? userId,
        dueAt: new Date(input.nextFollowUpAt),
        priority: 'HIGH',
        reason: input.nextAction || 'Visit follow-up',
        sourceActivityId: activity._id,
        status: 'PENDING',
      });
    }

    await SavedLeadModel.findByIdAndUpdate(leadId, { $set: updateFields }).exec();

    const executive = await UserModel.findById(userId).lean().exec();

    return {
      id: visit._id.toString(),
      leadId,
      executiveUserId: userId,
      executiveName: executive?.displayName ?? 'Executive',
      visitDate: visit.visitDate,
      checkInAt: visit.checkInAt?.toISOString() ?? null,
      checkOutAt: visit.checkOutAt?.toISOString() ?? null,
      visitType: visit.visitType,
      address: visit.address ?? null,
      latitude: visit.latitude ?? null,
      longitude: visit.longitude ?? null,
      contactPerson: visit.contactPerson ?? null,
      purpose: visit.purpose,
      outcome: visit.outcome as LeadVisit['outcome'],
      notes: visit.notes,
      nextAction: visit.nextAction ?? null,
      nextFollowUpAt: visit.nextFollowUpAt?.toISOString() ?? null,
      createdAt: visit.createdAt.toISOString(),
    };
  }

  public async getActivities(
    userId: string,
    role: string,
    leadId?: string,
    filters?: { executiveId?: string; type?: string; limit?: number },
  ): Promise<LeadActivity[]> {
    const query: Record<string, unknown> = {};

    if (leadId) {
      this.assertValidId(leadId);
      await this.findLeadWithAuth(userId, role, leadId);
      query.leadId = new Types.ObjectId(leadId);
    } else if (role === 'EXECUTIVE') {
      query.userId = new Types.ObjectId(userId);
    } else if (role !== 'ADMIN') {
      query.userId = new Types.ObjectId(userId);
    }

    if (filters?.executiveId && Types.ObjectId.isValid(filters.executiveId)) {
      query.userId = new Types.ObjectId(filters.executiveId);
    }
    if (filters?.type && filters.type !== 'all') {
      query.activityType = filters.type;
    }

    const activities = await LeadActivityModel.find(query)
      .sort({ occurredAt: -1, createdAt: -1 })
      .limit(filters?.limit ?? 100)
      .lean()
      .exec();

    if (activities.length === 0) return [];

    const userIds = [...new Set(activities.map((a) => a.userId.toString()))].filter(
      (id): id is string => Boolean(id) && Types.ObjectId.isValid(id),
    );
    const leadIds = [...new Set(activities.map((a) => a.leadId.toString()))].filter(
      (id): id is string => Boolean(id) && Types.ObjectId.isValid(id),
    );

    const [users, leads] = await Promise.all([
      userIds.length
        ? UserModel.find({ _id: mongoose.trusted({ $in: userIds.map((id) => new Types.ObjectId(id)) }) })
            .lean()
            .exec()
        : [],
      leadIds.length
        ? SavedLeadModel.find({ _id: mongoose.trusted({ $in: leadIds.map((id) => new Types.ObjectId(id)) }) })
            .lean()
            .exec()
        : [],
    ]);
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    const leadMap = new Map(leads.map((l) => [l._id.toString(), l]));

    return activities.map((act) => {
      const user = userMap.get(act.userId.toString());
      const lead = leadMap.get(act.leadId.toString());
      const snapshot = lead?.businessSnapshot as Record<string, unknown> | undefined;
      const addr = snapshot?.address as Record<string, unknown> | undefined;
      return {
        id: act._id.toString(),
        leadId: act.leadId.toString(),
        leadName: (snapshot?.name as string) ?? undefined,
        leadCity: (addr?.city as string) ?? undefined,
        userId: act.userId.toString(),
        userName: user?.displayName ?? 'User',
        userEmail: user?.email ?? '',
        activityType: act.activityType as LeadActivity['activityType'],
        title: act.title,
        description: act.description ?? '',
        outcome: act.outcome ?? null,
        oldValue: act.oldValue ?? null,
        newValue: act.newValue ?? null,
        occurredAt: act.occurredAt.toISOString(),
        location: act.location ?? null,
        createdAt: act.createdAt.toISOString(),
      };
    });
  }

  public async getVisits(
    userId: string,
    role: string,
    leadId?: string,
    filters?: { executiveId?: string; outcome?: string },
  ): Promise<LeadVisit[]> {
    const query: Record<string, unknown> = {};

    if (leadId) {
      this.assertValidId(leadId);
      await this.findLeadWithAuth(userId, role, leadId);
      query.leadId = new Types.ObjectId(leadId);
    } else if (role === 'EXECUTIVE') {
      query.executiveUserId = new Types.ObjectId(userId);
    } else if (role !== 'ADMIN') {
      query.executiveUserId = new Types.ObjectId(userId);
    }

    if (filters?.executiveId && Types.ObjectId.isValid(filters.executiveId)) {
      query.executiveUserId = new Types.ObjectId(filters.executiveId);
    }
    if (filters?.outcome && filters.outcome !== 'all') {
      query.outcome = filters.outcome;
    }

    const visits = await LeadVisitModel.find(query).sort({ visitDate: -1, createdAt: -1 }).lean().exec();
    if (visits.length === 0) return [];

    const userIds = [...new Set(visits.map((v) => v.executiveUserId.toString()))].filter(
      (id): id is string => Boolean(id) && Types.ObjectId.isValid(id),
    );
    const leadIds = [...new Set(visits.map((v) => v.leadId.toString()))].filter(
      (id): id is string => Boolean(id) && Types.ObjectId.isValid(id),
    );

    const [users, leads] = await Promise.all([
      userIds.length
        ? UserModel.find({ _id: mongoose.trusted({ $in: userIds.map((id) => new Types.ObjectId(id)) }) })
            .lean()
            .exec()
        : [],
      leadIds.length
        ? SavedLeadModel.find({ _id: mongoose.trusted({ $in: leadIds.map((id) => new Types.ObjectId(id)) }) })
            .lean()
            .exec()
        : [],
    ]);
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    const leadMap = new Map(leads.map((l) => [l._id.toString(), l]));

    return visits.map((v) => {
      const exec = userMap.get(v.executiveUserId.toString());
      const lead = leadMap.get(v.leadId.toString());
      const snapshot = lead?.businessSnapshot as Record<string, unknown> | undefined;
      const addr = snapshot?.address as Record<string, unknown> | undefined;
      return {
        id: v._id.toString(),
        leadId: v.leadId.toString(),
        leadName: (snapshot?.name as string) ?? undefined,
        leadCity: (addr?.city as string) ?? undefined,
        executiveUserId: v.executiveUserId.toString(),
        executiveName: exec?.displayName ?? 'Executive',
        executiveEmail: exec?.email ?? '',
        visitDate: v.visitDate,
        checkInAt: v.checkInAt?.toISOString() ?? null,
        checkOutAt: v.checkOutAt?.toISOString() ?? null,
        visitType: v.visitType,
        address: v.address ?? (addr?.full as string) ?? null,
        latitude: v.latitude ?? null,
        longitude: v.longitude ?? null,
        contactPerson: v.contactPerson ?? null,
        purpose: v.purpose,
        outcome: v.outcome as LeadVisit['outcome'],
        notes: v.notes ?? '',
        nextAction: v.nextAction ?? null,
        nextFollowUpAt: v.nextFollowUpAt?.toISOString() ?? null,
        createdAt: v.createdAt.toISOString(),
      };
    });
  }

  public async getAssignments(userId: string, role: string, leadId: string): Promise<LeadAssignment[]> {
    this.assertValidId(leadId);
    await this.findLeadWithAuth(userId, role, leadId);

    const assignments = await LeadAssignmentModel.find({ leadId: new Types.ObjectId(leadId) })
      .sort({ assignedAt: -1 })
      .lean()
      .exec();

    if (assignments.length === 0) return [];

    const userIds = [
      ...new Set(
        assignments.flatMap((a) => [a.assignedToUserId.toString(), a.assignedByUserId.toString()]),
      ),
    ].filter((id): id is string => Boolean(id) && Types.ObjectId.isValid(id));
    const users = userIds.length
      ? await UserModel.find({ _id: mongoose.trusted({ $in: userIds.map((id) => new Types.ObjectId(id)) }) })
          .lean()
          .exec()
      : [];
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));

    return assignments.map((a) => {
      const assignedTo = userMap.get(a.assignedToUserId.toString());
      const assignedBy = userMap.get(a.assignedByUserId.toString());
      return {
        id: a._id.toString(),
        leadId: a.leadId.toString(),
        assignedToUserId: a.assignedToUserId.toString(),
        assignedToName: assignedTo?.displayName ?? 'Executive',
        assignedToEmail: assignedTo?.email ?? '',
        assignedByUserId: a.assignedByUserId.toString(),
        assignedByName: assignedBy?.displayName ?? 'Admin',
        assignmentType: a.assignmentType as LeadAssignment['assignmentType'],
        reason: a.reason ?? null,
        note: a.note ?? null,
        assignedAt: a.assignedAt.toISOString(),
        endedAt: a.endedAt?.toISOString() ?? null,
        status: a.status as LeadAssignment['status'],
      };
    });
  }

  public async getFollowUps(
    userId: string,
    role: string,
    filter?: 'today' | 'upcoming' | 'overdue' | 'completed' | 'all',
    leadId?: string,
    executiveId?: string,
  ): Promise<LeadFollowUp[]> {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const query: Record<string, unknown> = {};

    if (leadId && Types.ObjectId.isValid(leadId)) {
      query.leadId = new Types.ObjectId(leadId);
    }

    if (role === 'EXECUTIVE') {
      query.assignedToUserId = new Types.ObjectId(userId);
    } else if (role !== 'ADMIN') {
      query.assignedToUserId = new Types.ObjectId(userId);
    }

    if (executiveId && Types.ObjectId.isValid(executiveId)) {
      query.assignedToUserId = new Types.ObjectId(executiveId);
    }

    if (filter === 'today') {
      query.dueAt = mongoose.trusted({ $gte: startOfToday, $lte: endOfToday });
      query.status = 'PENDING';
    } else if (filter === 'upcoming') {
      query.dueAt = mongoose.trusted({ $gt: endOfToday });
      query.status = 'PENDING';
    } else if (filter === 'overdue') {
      query.dueAt = mongoose.trusted({ $lt: startOfToday });
      query.status = 'PENDING';
    } else if (filter === 'completed') {
      query.status = 'COMPLETED';
    }

    const followUps = await LeadFollowUpModel.find(query).sort({ dueAt: 1, createdAt: -1 }).lean().exec();
    if (followUps.length === 0) return [];

    const leadIds = followUps
      .map((f) => f.leadId)
      .filter((id): id is Types.ObjectId => Boolean(id) && Types.ObjectId.isValid(id.toString()));
    const userIds = followUps
      .map((f) => f.assignedToUserId)
      .filter((id): id is Types.ObjectId => Boolean(id) && Types.ObjectId.isValid(id.toString()));

    const [leads, users] = await Promise.all([
      leadIds.length ? SavedLeadModel.find({ _id: mongoose.trusted({ $in: leadIds }) }).lean().exec() : [],
      userIds.length ? UserModel.find({ _id: mongoose.trusted({ $in: userIds }) }).lean().exec() : [],
    ]);

    const leadMap = new Map(leads.map((l) => [l._id.toString(), l]));
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));

    return followUps.map((f) => {
      const lead = leadMap.get(f.leadId.toString());
      const user = userMap.get(f.assignedToUserId.toString());
      const snapshot = lead?.businessSnapshot as Record<string, unknown> | undefined;

      const isOverdue = f.status === 'PENDING' && f.dueAt < startOfToday;

      return {
        id: f._id.toString(),
        leadId: f.leadId.toString(),
        leadName: (snapshot?.name as string) ?? 'Lead',
        companyName: (snapshot?.name as string) ?? 'Company',
        assignedToUserId: f.assignedToUserId.toString(),
        assignedToName: user?.displayName ?? 'Executive',
        dueAt: f.dueAt.toISOString(),
        priority: f.priority as LeadFollowUp['priority'],
        status: (isOverdue ? 'OVERDUE' : f.status) as LeadFollowUp['status'],
        reason: f.reason ?? '',
        sourceActivityId: f.sourceActivityId?.toString() ?? null,
        completedAt: f.completedAt?.toISOString() ?? null,
        createdAt: f.createdAt.toISOString(),
      };
    });
  }

  public async createFollowUp(
    userId: string,
    role: string,
    input: CreateLeadFollowUpRequest,
  ): Promise<LeadFollowUp> {
    this.assertValidId(input.leadId);
    const lead = await this.findLeadWithAuth(userId, role, input.leadId);

    const assignedToUserId =
      input.assignedToUserId && Types.ObjectId.isValid(input.assignedToUserId)
        ? input.assignedToUserId
        : lead.assignedToUserId?.toString() ?? userId;

    const dueAt = new Date(input.dueAt);

    const followUp = await LeadFollowUpModel.create({
      leadId: input.leadId,
      assignedToUserId,
      dueAt,
      priority: input.priority || lead.priority || 'MEDIUM',
      reason: input.reason,
      status: 'PENDING',
    });

    await LeadActivityModel.create({
      leadId: input.leadId,
      userId,
      activityType: 'FOLLOW_UP',
      title: `Follow-up scheduled: ${input.reason}`,
      description: `Scheduled for ${dueAt.toLocaleDateString()} (${input.priority || 'MEDIUM'} priority)`,
      occurredAt: new Date(),
    });

    await SavedLeadModel.findByIdAndUpdate(input.leadId, {
      $set: {
        nextFollowUpAt: dueAt,
        followUpAt: dueAt,
        lastActivityAt: new Date(),
      },
    }).exec();

    const assignedUser = await UserModel.findById(assignedToUserId).lean().exec();
    const snapshot = lead.businessSnapshot as Record<string, unknown> | undefined;

    return {
      id: followUp._id.toString(),
      leadId: input.leadId,
      leadName: (snapshot?.name as string) ?? 'Lead',
      companyName: (snapshot?.name as string) ?? 'Company',
      assignedToUserId,
      assignedToName: assignedUser?.displayName ?? 'Executive',
      dueAt: followUp.dueAt.toISOString(),
      priority: followUp.priority as LeadFollowUp['priority'],
      status: 'PENDING',
      reason: followUp.reason ?? '',
      sourceActivityId: null,
      completedAt: null,
      createdAt: followUp.createdAt.toISOString(),
    };
  }

  public async updateFollowUp(
    userId: string,
    role: string,
    followUpId: string,
    input: UpdateLeadFollowUpRequest,
  ): Promise<LeadFollowUp> {
    this.assertValidId(followUpId);

    const query: Record<string, unknown> = { _id: followUpId };
    if (role === 'EXECUTIVE') query.assignedToUserId = new Types.ObjectId(userId);

    const updateSet: Record<string, unknown> = {};
    if (input.dueAt) updateSet.dueAt = new Date(input.dueAt);
    if (input.priority) updateSet.priority = input.priority;
    if (input.reason) updateSet.reason = input.reason;
    if (input.status) {
      updateSet.status = input.status;
      if (input.status === 'COMPLETED') updateSet.completedAt = new Date();
    }
    if (input.assignedToUserId && Types.ObjectId.isValid(input.assignedToUserId)) {
      updateSet.assignedToUserId = new Types.ObjectId(input.assignedToUserId);
    }

    const followUp = await LeadFollowUpModel.findOneAndUpdate(
      query,
      { $set: updateSet },
      { new: true },
    ).exec();

    if (!followUp) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Follow-up not found.');

    if (input.dueAt) {
      await SavedLeadModel.findByIdAndUpdate(followUp.leadId, {
        $set: { nextFollowUpAt: new Date(input.dueAt), lastActivityAt: new Date() },
      }).exec();
    }

    await LeadActivityModel.create({
      leadId: followUp.leadId,
      userId,
      activityType: 'FOLLOW_UP',
      title: `Follow-up updated: ${followUp.reason}`,
      description: input.status === 'COMPLETED' ? 'Marked as completed' : 'Details updated',
      occurredAt: new Date(),
    });

    const [lead, user] = await Promise.all([
      SavedLeadModel.findById(followUp.leadId).lean().exec(),
      UserModel.findById(followUp.assignedToUserId).lean().exec(),
    ]);

    const snapshot = lead?.businessSnapshot as Record<string, unknown> | undefined;

    return {
      id: followUp._id.toString(),
      leadId: followUp.leadId.toString(),
      leadName: (snapshot?.name as string) ?? 'Lead',
      companyName: (snapshot?.name as string) ?? 'Company',
      assignedToUserId: followUp.assignedToUserId.toString(),
      assignedToName: user?.displayName ?? 'Executive',
      dueAt: followUp.dueAt.toISOString(),
      priority: followUp.priority as LeadFollowUp['priority'],
      status: followUp.status as LeadFollowUp['status'],
      reason: followUp.reason ?? '',
      sourceActivityId: followUp.sourceActivityId?.toString() ?? null,
      completedAt: followUp.completedAt?.toISOString() ?? null,
      createdAt: followUp.createdAt.toISOString(),
    };
  }

  public async completeFollowUp(userId: string, role: string, followUpId: string): Promise<void> {
    this.assertValidId(followUpId);
    const query: Record<string, unknown> = { _id: followUpId };
    if (role === 'EXECUTIVE') query.assignedToUserId = new Types.ObjectId(userId);

    const followUp = await LeadFollowUpModel.findOneAndUpdate(
      query,
      { $set: { status: 'COMPLETED', completedAt: new Date() } },
      { new: true },
    ).exec();

    if (!followUp) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Follow-up not found.');

    await LeadActivityModel.create({
      leadId: followUp.leadId,
      userId,
      activityType: 'FOLLOW_UP',
      title: `Follow-up completed: ${followUp.reason}`,
      occurredAt: new Date(),
    });
  }

  public async cancelFollowUp(userId: string, role: string, followUpId: string): Promise<void> {
    this.assertValidId(followUpId);
    const query: Record<string, unknown> = { _id: followUpId };
    if (role === 'EXECUTIVE') query.assignedToUserId = new Types.ObjectId(userId);

    const followUp = await LeadFollowUpModel.findOneAndUpdate(
      query,
      { $set: { status: 'CANCELLED' } },
      { new: true },
    ).exec();

    if (!followUp) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Follow-up not found.');

    await LeadActivityModel.create({
      leadId: followUp.leadId,
      userId,
      activityType: 'FOLLOW_UP',
      title: `Follow-up cancelled: ${followUp.reason}`,
      occurredAt: new Date(),
    });
  }

  public async getOverviewStats(userId: string, role: string): Promise<LeadOverviewStats> {
    const scopeQuery: Record<string, unknown> = {};
    if (role === 'EXECUTIVE') {
      scopeQuery.$or = [
        { assignedToUserId: new Types.ObjectId(userId) },
        { userId: new Types.ObjectId(userId) },
      ];
    } else if (role !== 'ADMIN') {
      scopeQuery.userId = new Types.ObjectId(userId);
    }

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const [
      totalLeads,
      unassignedLeads,
      assignedLeads,
      activeLeads,
      wonLeads,
      lostLeads,
      followUpsDueToday,
      overdueFollowUps,
      stageCounts,
      priorityCounts,
    ] = await Promise.all([
      SavedLeadModel.countDocuments(scopeQuery).exec(),
      SavedLeadModel.countDocuments({ ...scopeQuery, assignedToUserId: null }).exec(),
      SavedLeadModel.countDocuments({
        ...scopeQuery,
        assignedToUserId: mongoose.trusted({ $ne: null }),
      }).exec(),
      SavedLeadModel.countDocuments({
        ...scopeQuery,
        status: mongoose.trusted({ $in: ['NEW', 'CONTACTED', 'INTERESTED', 'FOLLOW_UP', 'PROPOSAL', 'OPEN', 'ACTIVE'] }),
      }).exec(),
      SavedLeadModel.countDocuments({ ...scopeQuery, status: 'WON' }).exec(),
      SavedLeadModel.countDocuments({ ...scopeQuery, status: 'LOST' }).exec(),
      LeadFollowUpModel.countDocuments({
        ...(role === 'EXECUTIVE' ? { assignedToUserId: new Types.ObjectId(userId) } : {}),
        status: 'PENDING',
        dueAt: { $gte: startOfToday, $lte: endOfToday },
      }).exec(),
      LeadFollowUpModel.countDocuments({
        ...(role === 'EXECUTIVE' ? { assignedToUserId: new Types.ObjectId(userId) } : {}),
        status: 'PENDING',
        dueAt: { $lt: startOfToday },
      }).exec(),
      SavedLeadModel.aggregate([
        { $match: scopeQuery },
        { $group: { _id: '$stage', count: { $sum: 1 } } },
      ]).exec(),
      SavedLeadModel.aggregate([
        { $match: scopeQuery },
        { $group: { _id: '$priority', count: { $sum: 1 } } },
      ]).exec(),
    ]);

    const leadsByStage: Record<string, number> = {};
    for (const item of stageCounts) {
      if (item._id) leadsByStage[item._id] = item.count;
    }

    const leadsByPriority: Record<string, number> = {};
    for (const item of priorityCounts) {
      if (item._id) leadsByPriority[item._id] = item.count;
    }

    return {
      totalLeads,
      unassignedLeads,
      assignedLeads,
      activeLeads,
      followUpsDueToday,
      overdueFollowUps,
      wonLeads,
      lostLeads,
      leadsByStage,
      leadsByPriority,
    };
  }

  public async getPerformance(_userId?: string, _role?: string): Promise<LeadPerformanceStats[]> {
    const executives = await UserModel.find({ role: mongoose.trusted({ $in: ['EXECUTIVE', 'ADMIN'] }) })
      .sort({ displayName: 1 })
      .lean()
      .exec();

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    return Promise.all(
      executives.map(async (exec) => {
        const execId = exec._id;
        const [
          assignedLeads,
          activeLeads,
          contactedLeads,
          visitsCount,
          followUpsCompleted,
          overdueFollowUps,
          proposalsCount,
          wonLeads,
          lostLeads,
          wonDocs,
        ] = await Promise.all([
          SavedLeadModel.countDocuments({ assignedToUserId: execId }).exec(),
          SavedLeadModel.countDocuments({
            assignedToUserId: execId,
            status: mongoose.trusted({ $in: ['NEW', 'CONTACTED', 'INTERESTED', 'FOLLOW_UP', 'PROPOSAL', 'OPEN', 'ACTIVE'] }),
          }).exec(),
          SavedLeadModel.countDocuments({
            assignedToUserId: execId,
            lastContactedAt: mongoose.trusted({ $ne: null }),
          }).exec(),
          LeadVisitModel.countDocuments({ executiveUserId: execId }).exec(),
          LeadFollowUpModel.countDocuments({
            assignedToUserId: execId,
            status: 'COMPLETED',
          }).exec(),
          LeadFollowUpModel.countDocuments({
            assignedToUserId: execId,
            status: 'PENDING',
            dueAt: { $lt: startOfToday },
          }).exec(),
          SavedLeadModel.countDocuments({
            assignedToUserId: execId,
            stage: mongoose.trusted({ $in: ['PROPOSAL', 'NEGOTIATION'] }),
          }).exec(),
          SavedLeadModel.countDocuments({ assignedToUserId: execId, stage: 'WON' }).exec(),
          SavedLeadModel.countDocuments({ assignedToUserId: execId, stage: 'LOST' }).exec(),
          SavedLeadModel.find({ assignedToUserId: execId, stage: 'WON' })
            .select('estimatedValue')
            .lean()
            .exec(),
        ]);

        const finishedDeals = wonLeads + lostLeads;
        const winRate = finishedDeals > 0 ? Math.round((wonLeads / finishedDeals) * 100) : 0;
        const estimatedWonValue = wonDocs.reduce(
          (acc, doc) => acc + (doc.estimatedValue ?? 0),
          0,
        );

        return {
          executiveId: execId.toString(),
          executiveName: exec.displayName,
          executiveEmail: exec.email,
          assignedLeads,
          activeLeads,
          contactedLeads,
          visitsCount,
          followUpsCompleted,
          overdueFollowUps,
          proposalsCount,
          wonLeads,
          lostLeads,
          winRate,
          estimatedWonValue,
        };
      }),
    );
  }

  public async getExecutives(): Promise<
    Array<{ id: string; displayName: string; email: string; role: string; activeLeads: number }>
  > {
    const users = await UserModel.find({ role: mongoose.trusted({ $in: ['EXECUTIVE', 'ADMIN'] }) })
      .sort({ displayName: 1 })
      .lean()
      .exec();

    const counts = users.length
      ? await SavedLeadModel.aggregate([
          {
            $match: {
              assignedToUserId: mongoose.trusted({ $in: users.map((u) => u._id) }),
              status: mongoose.trusted({ $nin: ['WON', 'LOST', 'CLOSED', 'ARCHIVED'] }),
            },
          },
          { $group: { _id: '$assignedToUserId', count: { $sum: 1 } } },
        ]).exec()
      : [];

    const countMap = new Map(counts.map((c) => [c._id.toString(), c.count]));

    return users.map((u) => ({
      id: u._id.toString(),
      displayName: u.displayName,
      email: u.email,
      role: u.role,
      activeLeads: countMap.get(u._id.toString()) ?? 0,
    }));
  }

  public async addNote(userId: string, id: string, body: string): Promise<void> {
    await this.assertLead(userId, id);
    await LeadNoteModel.create({ savedLeadId: id, userId, body });
    await LeadActivityModel.create({
      leadId: id,
      userId,
      activityType: 'NOTE',
      title: 'Note added',
      description: body,
      occurredAt: new Date(),
    });
    await SavedLeadModel.findByIdAndUpdate(id, { $set: { lastActivityAt: new Date() } }).exec();
  }

  public async addTag(userId: string, id: string, name: string): Promise<void> {
    await this.assertLead(userId, id);
    await LeadTagModel.findOneAndUpdate(
      { savedLeadId: id, userId, normalizedName: name.toLowerCase() },
      { $setOnInsert: { name } },
      { upsert: true },
    ).exec();
  }

  public async delete(userId: string, id: string): Promise<void> {
    this.assertValidId(id);
    const lead = await SavedLeadModel.findOneAndDelete({ _id: id, userId }).lean().exec();
    if (!lead) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');
    await Promise.all([
      LeadNoteModel.deleteMany({ savedLeadId: id }).exec(),
      LeadTagModel.deleteMany({ savedLeadId: id }).exec(),
      LeadActivityModel.deleteMany({ leadId: id }).exec(),
      LeadVisitModel.deleteMany({ leadId: id }).exec(),
      LeadAssignmentModel.deleteMany({ leadId: id }).exec(),
      LeadFollowUpModel.deleteMany({ leadId: id }).exec(),
    ]);
  }

  private async findLeadWithAuth(userId: string, role: string, id: string) {
    const lead = await SavedLeadModel.findById(id).lean().exec();
    if (!lead) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');

    if (role === 'ADMIN') return lead;
    if (role === 'EXECUTIVE') {
      if (
        lead.assignedToUserId?.toString() === userId ||
        lead.userId.toString() === userId ||
        !lead.assignedToUserId
      ) {
        return lead;
      }
      throw new AppError(403, 'FORBIDDEN', 'Access denied to this lead.');
    }

    if (lead.userId.toString() !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'Access denied to this lead.');
    }
    return lead;
  }

  private async assertLead(_userId: string, id: string) {
    this.assertValidId(id);
    if (!(await SavedLeadModel.exists({ _id: id })))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');
  }

  private assertValidId(id: string): void {
    if (!Types.ObjectId.isValid(id))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Invalid resource identifier.');
  }

  private serialize(
    lead: {
      _id: Types.ObjectId;
      businessSnapshot: unknown;
      status: string;
      stage?: string;
      priority: string;
      assignedPerson?: string | null;
      assignedToUserId?: Types.ObjectId | null;
      assignedToName?: string | null;
      assignedToEmail?: string | null;
      assignedByUserId?: Types.ObjectId | null;
      assignedByName?: string | null;
      assignedAt?: Date | null;
      followUpAt?: Date | null;
      nextFollowUpAt?: Date | null;
      lastActivityAt?: Date | null;
      lastContactedAt?: Date | null;
      estimatedValue?: number | null;
    },
    notes: Array<{ _id: Types.ObjectId; body: string; createdAt: Date }>,
    tags: Array<{ _id: Types.ObjectId; name: string }>,
  ): SavedLead {
    return {
      id: lead._id.toString(),
      business: businessResultSchema.parse(lead.businessSnapshot),
      status: (lead.status ?? 'NEW') as SavedLead['status'],
      stage: (lead.stage ?? 'NEW') as SavedLead['stage'],
      priority: (lead.priority ?? 'MEDIUM') as SavedLead['priority'],
      assignedPerson: lead.assignedPerson ?? lead.assignedToName ?? null,
      assignedToUserId: lead.assignedToUserId?.toString() ?? null,
      assignedToName: lead.assignedToName ?? null,
      assignedToEmail: lead.assignedToEmail ?? null,
      assignedByUserId: lead.assignedByUserId?.toString() ?? null,
      assignedByName: lead.assignedByName ?? null,
      assignedAt: lead.assignedAt?.toISOString() ?? null,
      followUpAt: lead.followUpAt?.toISOString() ?? null,
      nextFollowUpAt: lead.nextFollowUpAt?.toISOString() ?? null,
      lastActivityAt: lead.lastActivityAt?.toISOString() ?? null,
      lastContactedAt: lead.lastContactedAt?.toISOString() ?? null,
      estimatedValue: lead.estimatedValue ?? null,
      notes: notes.map((note) => ({
        id: note._id.toString(),
        body: note.body,
        createdAt: note.createdAt.toISOString(),
      })),
      tags: tags.map((tag) => ({ id: tag._id.toString(), name: tag.name })),
    };
  }
}
