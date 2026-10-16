import {
  businessResultSchema,
  normalizeUserRole,
  type AddSupportingExecutiveRequest,
  type AssignLeadRequest,
  type BusinessResult,
  type CheckLeadDuplicateRequest,
  type CheckLeadDuplicateResponse,
  type CreateLeadActivityRequest,
  type CreateLeadFollowUpRequest,
  type CreateManualLeadRequest,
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
  type CreateWorkAssignmentRequest,
  type UpdateWorkAssignmentRequest,
  type WorkAssignment,
} from '@leadsphere/contracts';
import { calculateBusinessScale } from './lead-scoring.service.js';
import mongoose, { Types } from 'mongoose';
import { AppError } from '../../shared/errors/app-error.js';
import { SearchModel } from '../searches/search.model.js';
import { SearchPlaceModel } from '../searches/search-place.model.js';
import { UserModel } from '../users/user.model.js';
import { FieldOpsTeamModel } from '../field-ops/team.model.js';
import { DuplicateDetectionService } from './duplicate-detection.service.js';
import { LeadActivityModel } from './lead-activity.model.js';
import { LeadAssignmentModel } from './lead-assignment.model.js';
import { LeadFollowUpModel } from './lead-follow-up.model.js';
import { LeadNoteModel } from './lead-note.model.js';
import { LeadTagModel } from './lead-tag.model.js';
import { LeadVisitModel } from './lead-visit.model.js';
import { SavedLeadModel } from './saved-lead.model.js';
import { WorkAssignmentModel } from './work-assignment.model.js';
import { FieldVisitModel } from '../field-ops/field-visit.model.js';
import { ActivityLogModel } from '../field-ops/activity-log.model.js';

export class LeadService {
  private duplicateService = new DuplicateDetectionService();

  constructor() {
    void this.syncMissingFieldVisits();
  }

  public async checkDuplicates(
    input: CheckLeadDuplicateRequest,
  ): Promise<CheckLeadDuplicateResponse> {
    return this.duplicateService.checkDuplicates(input);
  }

  public async createManual(
    userId: string,
    role: string,
    input: CreateManualLeadRequest,
  ): Promise<SavedLead> {
    const creator = await UserModel.findById(userId).lean().exec();
    if (!creator) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'User not found.');

    const placeObjectId = new Types.ObjectId();
    const providerPlaceId = `manual_${placeObjectId.toString()}`;

    const businessSnapshot: BusinessResult = {
      id: `place_${providerPlaceId}`,
      provider: 'MANUAL',
      providerId: providerPlaceId,
      name: input.businessName || (input as any).name || 'Client Lead',
      category: input.category || 'Other',
      type: input.type || 'Business',
      scale: calculateBusinessScale({ employeeCount: 0, branchCount: 1, reviewCount: 0 }),
      phone: input.phoneNumber || input.mobile || null,
      mobile: input.mobile || null,
      website: input.website || null,
      email: input.email || null,
      openingHours: null,
      address: {
        fullAddress: input.fullAddress || `${input.city}${input.state ? `, ${input.state}` : ''}`,
        locality: input.locality || null,
        city: input.city,
        district: input.district || null,
        state: input.state || null,
        pincode: input.pincode || null,
        country: input.country || 'India',
      },
      latitude: input.latitude,
      longitude: input.longitude,
      distanceMeters: 0,
      leadScore: 60,
      dataQuality: 85,
      crmStatus: input.status || 'NEW',
      notes: input.notes || '',
      tags: [],
      source: input.source || 'manual',
      searchLocation: input.city,
      searchRadiusMeters: 0,
      searchDate: new Date().toISOString(),
    };

    let assignedToUserId: Types.ObjectId | null = null;
    let assignedPerson: string | null = null;
    let assignedManagerId: Types.ObjectId | null = null;

    const normRole = normalizeUserRole(role);

    if (normRole === 'MEMBER') {
      assignedToUserId = new Types.ObjectId(userId);
      assignedPerson = creator.displayName;
      if (creator.managerId) {
        assignedManagerId = new Types.ObjectId(creator.managerId.toString());
      }
    } else if (normRole === 'MANAGER') {
      assignedManagerId = new Types.ObjectId(userId);
      if (input.assignedToUserId && Types.ObjectId.isValid(input.assignedToUserId)) {
        const subExec = await UserModel.findOne({
          _id: input.assignedToUserId,
          managerId: new Types.ObjectId(userId),
          status: 'ACTIVE',
        })
          .lean()
          .exec();
        if (subExec) {
          assignedToUserId = new Types.ObjectId(subExec._id.toString());
          assignedPerson = subExec.displayName;
        } else {
          assignedToUserId = new Types.ObjectId(userId);
          assignedPerson = creator.displayName;
        }
      } else {
        assignedToUserId = new Types.ObjectId(userId);
        assignedPerson = creator.displayName;
      }
    } else if (normRole === 'ADMIN') {
      if (input.assignedToUserId && Types.ObjectId.isValid(input.assignedToUserId)) {
        const target = await UserModel.findById(input.assignedToUserId).lean().exec();
        if (target) {
          assignedToUserId = new Types.ObjectId(target._id.toString());
          assignedPerson = target.displayName;
          const targetRole = normalizeUserRole(target.role);
          if (targetRole === 'MANAGER') {
            assignedManagerId = new Types.ObjectId(target._id.toString());
          } else if (target.managerId) {
            assignedManagerId = new Types.ObjectId(target.managerId.toString());
          }
        }
      }
      if (input.assignedManagerId && Types.ObjectId.isValid(input.assignedManagerId)) {
        assignedManagerId = new Types.ObjectId(input.assignedManagerId);
      }
    }

    const doc = await SavedLeadModel.create({
      userId: new Types.ObjectId(userId),
      provider: 'MANUAL',
      providerPlaceId,
      businessSnapshot,
      source: input.source || 'manual',
      locationSource: input.locationSource || 'manual_pin',
      status: input.status || 'NEW',
      stage: input.stage || 'NEW',
      priority: input.priority || 'MEDIUM',
      estimatedValue: input.estimatedValue ?? null,
      assignedPerson,
      assignedToUserId,
      assignedManagerId,
      assignedByUserId: new Types.ObjectId(userId),
      assignedAt: new Date(),
      lastActivityAt: new Date(),
    });

    if (input.notes?.trim()) {
      await LeadNoteModel.create({
        savedLeadId: doc._id.toString(),
        userId,
        body: input.notes.trim(),
      });
    }

    await LeadActivityModel.create({
      leadId: doc._id.toString(),
      userId,
      activityType: 'ASSIGNED',
      title: `Manual lead captured: ${input.businessName}`,
      description: `Captured via ${input.locationSource || 'manual pin'} by ${creator.displayName} (${role})`,
      occurredAt: new Date(),
    });

    return this.get(userId, role, doc._id.toString());
  }
  public async create(userId: string, input: SaveLeadRequest): Promise<SavedLead> {
    if (!Types.ObjectId.isValid(input.searchId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Search not found.');
    const user = await UserModel.findById(userId).lean().exec();
    const userRole = normalizeUserRole(user?.role || 'MEMBER');
    const ownsSearch =
      userRole === 'ADMIN' || userRole === 'MANAGER'
        ? await SearchModel.exists({ _id: input.searchId })
        : await SearchModel.exists({ _id: input.searchId, userId: new Types.ObjectId(userId) });
    if (!ownsSearch) {
      // Also allow if the search exists generally in the organization
      const searchExists = await SearchModel.exists({ _id: input.searchId });
      if (!searchExists) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Search not found.');
    }

    const rawProvider = (input.business.provider || 'OPENSTREETMAP').toUpperCase();
    const provider = rawProvider === 'GOOGLE' ? 'GOOGLE' : rawProvider === 'MANUAL' ? 'MANUAL' : 'OPENSTREETMAP';
    const providerPlaceId = input.business.providerId || input.business.id;

    // Keep the CRM relationship anchored to a real result from this search if found
    const searchPlace = await SearchPlaceModel.findOne({
      searchId: new Types.ObjectId(input.searchId),
      $or: [
        { provider, providerPlaceId },
        { providerPlaceId },
        { 'providerSnapshot.id': input.business.id },
      ],
    })
      .select('provider providerPlaceId')
      .lean()
      .exec();

    const finalProvider = searchPlace?.provider ?? provider;
    const finalProviderPlaceId = searchPlace?.providerPlaceId ?? providerPlaceId;

    const isManager = userRole === 'MANAGER';
    const isExecutive = userRole === 'MEMBER';

    const document = await SavedLeadModel.findOneAndUpdate(
      {
        userId: new Types.ObjectId(userId),
        provider: finalProvider,
        providerPlaceId: finalProviderPlaceId,
      },
      {
        $set: {
          sourceSearchId: new Types.ObjectId(input.searchId),
          businessSnapshot: input.business,
          lastActivityAt: new Date(),
          ...(isManager
            ? {
                assignedManagerId: new Types.ObjectId(userId),
                assignedToUserId: new Types.ObjectId(userId),
                assignedPerson: user?.displayName ?? 'Manager',
                assignedAt: new Date(),
              }
            : isExecutive
              ? {
                  assignedToUserId: new Types.ObjectId(userId),
                  assignedPerson: user?.displayName ?? 'Executive',
                  ...(user?.managerId ? { assignedManagerId: new Types.ObjectId(user.managerId) } : {}),
                  assignedAt: new Date(),
                }
              : {}),
        },
        $setOnInsert: {
          status: 'NEW',
          stage: 'NEW',
          priority: 'MEDIUM',
          source: input.business.provider === 'GOOGLE' ? 'google_maps' : 'other',
          createdAt: new Date(),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    )
      .lean()
      .exec();

    return this.get(userId, user?.role ?? 'USER', document._id.toString());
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
    const scopeQuery: Record<string, unknown> = {};

    const normRole = normalizeUserRole(role);

    if (normRole === 'ADMIN') {
      if (filters?.scope === 'unassigned') {
        scopeQuery.assignedToUserId = null;
      } else if (filters?.scope === 'assigned') {
        scopeQuery.assignedToUserId = mongoose.trusted({ $ne: null });
      } else if (filters?.scope === 'mine') {
        scopeQuery.assignedToUserId = new Types.ObjectId(userId);
      }
      if (filters?.executiveId && Types.ObjectId.isValid(filters.executiveId)) {
        scopeQuery.assignedToUserId = new Types.ObjectId(filters.executiveId);
      }
    } else if (normRole === 'MANAGER') {
      const [subExecutives, managerTeams] = await Promise.all([
        UserModel.find({ managerId: new Types.ObjectId(userId) }).select('_id').lean().exec(),
        FieldOpsTeamModel.find({ managerId: new Types.ObjectId(userId) }).select('_id').lean().exec(),
      ]);
      const subExecObjectIds = subExecutives.map((e) => e._id);
      const teamUserIds = [new Types.ObjectId(userId), ...subExecObjectIds];
      const teamIds = managerTeams.map((t) => t._id);

      if (filters?.scope === 'unassigned') {
        scopeQuery.$or = [
          { assignedToUserId: null },
          { assignedToUserId: new Types.ObjectId(userId) },
        ];
      } else if (filters?.scope === 'mine') {
        scopeQuery.$or = [
          { userId: new Types.ObjectId(userId) },
          { assignedToUserId: new Types.ObjectId(userId) },
        ];
      } else if (filters?.scope === 'assigned') {
        scopeQuery.$or = [
          { assignedToUserId: { $in: teamUserIds } },
          { assignedManagerId: new Types.ObjectId(userId) },
          { teamId: { $in: teamIds } },
        ];
      } else if (filters?.executiveId && Types.ObjectId.isValid(filters.executiveId)) {
        scopeQuery.assignedToUserId = new Types.ObjectId(filters.executiveId);
      } else {
        scopeQuery.$or = [
          { userId: { $in: teamUserIds } },
          { userId: new Types.ObjectId(userId) },
          { assignedToUserId: { $in: teamUserIds } },
          { assignedManagerId: new Types.ObjectId(userId) },
          { teamId: { $in: teamIds } },
          { 'supportingExecutives.userId': { $in: teamUserIds } },
          { assignedToUserId: null },
        ];
      }
    } else if (normRole === 'MEMBER') {
      if (filters?.scope === 'unassigned') {
        scopeQuery.assignedToUserId = null;
      } else {
        scopeQuery.$or = [
          { assignedToUserId: new Types.ObjectId(userId) },
          { 'supportingExecutives.userId': new Types.ObjectId(userId) },
          { userId: new Types.ObjectId(userId) },
        ];
      }
    } else {
      scopeQuery.userId = new Types.ObjectId(userId);
    }

    const conditions: Array<Record<string, unknown>> = [];
    if (Object.keys(scopeQuery).length > 0) {
      conditions.push(scopeQuery);
    }

    if (filters?.status && filters.status !== 'all') {
      conditions.push({ status: filters.status });
    }
    if (filters?.stage && filters.stage !== 'all') {
      conditions.push({ stage: filters.stage });
    }
    if (filters?.priority && filters.priority !== 'all') {
      conditions.push({ priority: filters.priority });
    }
    if (filters?.search?.trim()) {
      const searchRegex = new RegExp(filters.search.trim(), 'i');
      conditions.push({
        $or: [
          { 'businessSnapshot.name': searchRegex },
          { 'businessSnapshot.type': searchRegex },
          { 'businessSnapshot.category': searchRegex },
          { 'businessSnapshot.address.city': searchRegex },
        ],
      });
    }

    const query =
      conditions.length === 0
        ? {}
        : conditions.length === 1
          ? conditions[0]!
          : { $and: conditions };

    const leads = await SavedLeadModel.find(query)
      .sort({ lastActivityAt: -1, createdAt: -1 })
      .lean()
      .exec();
    if (leads.length === 0) return [];

    const ids = leads.map((lead) => lead._id);
    const userIds = [
      ...new Set(
        leads
          .flatMap((l) => [
            l.assignedToUserId?.toString(),
            l.assignedByUserId?.toString(),
            l.assignedManagerId?.toString(),
            l.approvedByUserId?.toString(),
          ])
          .filter((id): id is string => typeof id === 'string' && Types.ObjectId.isValid(id)),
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
        ? UserModel.find({
            _id: mongoose.trusted({ $in: userIds.map((id) => new Types.ObjectId(id)) }),
          })
            .lean()
            .exec()
        : [],
    ]);

    const userMap = new Map(users.map((u) => [u._id.toString(), u]));

    return leads.map((lead) => {
      const assignedUser = lead.assignedToUserId
        ? userMap.get(lead.assignedToUserId.toString())
        : null;
      const assignerUser = lead.assignedByUserId
        ? userMap.get(lead.assignedByUserId.toString())
        : null;
      const managerUser = lead.assignedManagerId
        ? userMap.get(lead.assignedManagerId.toString())
        : null;
      const approverUser = lead.approvedByUserId
        ? userMap.get(lead.approvedByUserId.toString())
        : null;

      return this.serialize(
        {
          ...lead,
          assignedToName: assignedUser?.displayName ?? lead.assignedPerson ?? null,
          assignedToEmail: assignedUser?.email ?? null,
          assignedByName: assignerUser?.displayName ?? null,
          assignedManagerName: managerUser?.displayName ?? null,
          approvedByName: approverUser?.displayName ?? null,
        },
        notes.filter((note) => note.savedLeadId.toString() === lead._id.toString()),
        tags.filter((tag) => tag.savedLeadId.toString() === lead._id.toString()),
      );
    });
  }

  public async get(userId: string, role: string, id: string): Promise<SavedLead> {
    this.assertValidId(id);
    const lead = await this.findLeadWithAuth(userId, role, id);

    const userIds = [
      lead.assignedToUserId?.toString(),
      lead.assignedByUserId?.toString(),
      lead.assignedManagerId?.toString(),
      lead.approvedByUserId?.toString(),
    ].filter((item): item is string => typeof item === 'string' && Types.ObjectId.isValid(item));

    const [notes, tags, users] = await Promise.all([
      LeadNoteModel.find({ savedLeadId: id }).sort({ createdAt: -1 }).lean().exec(),
      LeadTagModel.find({ savedLeadId: id }).lean().exec(),
      userIds.length
        ? UserModel.find({
            _id: mongoose.trusted({ $in: userIds.map((u) => new Types.ObjectId(u)) }),
          })
            .lean()
            .exec()
        : [],
    ]);

    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    const assignedUser = lead.assignedToUserId
      ? userMap.get(lead.assignedToUserId.toString())
      : null;
    const assignerUser = lead.assignedByUserId
      ? userMap.get(lead.assignedByUserId.toString())
      : null;
    const managerUser = lead.assignedManagerId
      ? userMap.get(lead.assignedManagerId.toString())
      : null;
    const approverUser = lead.approvedByUserId
      ? userMap.get(lead.approvedByUserId.toString())
      : null;

    return this.serialize(
      {
        ...lead,
        assignedToName: assignedUser?.displayName ?? lead.assignedPerson ?? null,
        assignedToEmail: assignedUser?.email ?? null,
        assignedByName: assignerUser?.displayName ?? null,
        assignedManagerName: managerUser?.displayName ?? null,
        approvedByName: approverUser?.displayName ?? null,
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
    if (input.assignedManagerId !== undefined)
      values.assignedManagerId =
        input.assignedManagerId && Types.ObjectId.isValid(input.assignedManagerId)
          ? new Types.ObjectId(input.assignedManagerId)
          : null;

    const normRole = normalizeUserRole(role);
    const isCompletionUpdate =
      input.stage === 'WON' || input.status === 'WON' || input.status === 'CLOSED';
    if (isCompletionUpdate && normRole === 'MEMBER') {
      if (lead.assignedManagerId) {
        values.approvalStatus = 'PENDING_APPROVAL';
      }
    }

    const updated = await SavedLeadModel.findOneAndUpdate(
      { _id: id },
      { $set: values },
      { new: true },
    )
      .lean()
      .exec();

    if (!updated) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');

    if (
      isCompletionUpdate &&
      normRole === 'MEMBER' &&
      lead.assignedManagerId
    ) {
      await LeadActivityModel.create({
        leadId: id,
        userId,
        activityType: 'SUBMITTED_FOR_REVIEW',
        title: `Work completed by ${lead.assignedPerson ?? 'Executive'} - submitted for Manager review`,
        description: 'Executive submitted deal/stage completion for manager approval.',
        occurredAt: new Date(),
      });
    }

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

    const [actorUser, targetUser] = await Promise.all([
      UserModel.findById(adminUserId).lean().exec(),
      UserModel.findById(input.executiveUserId).lean().exec(),
    ]);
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

    const normTargetRole = normalizeUserRole(targetUser.role);
    const normActorRole = normalizeUserRole(actorUser?.role ?? '');

    let assignedManagerId: Types.ObjectId | null = null;
    if (normTargetRole === 'MANAGER') {
      assignedManagerId = new Types.ObjectId(targetUser._id.toString());
    } else if (targetUser.managerId) {
      assignedManagerId = new Types.ObjectId(targetUser.managerId.toString());
    } else if (normActorRole === 'MANAGER') {
      assignedManagerId = new Types.ObjectId(actorUser!._id.toString());
    } else if (lead.assignedManagerId) {
      assignedManagerId = new Types.ObjectId(lead.assignedManagerId.toString());
    }

    let teamId: Types.ObjectId | null = null;
    if (input.teamId && Types.ObjectId.isValid(input.teamId)) {
      teamId = new Types.ObjectId(input.teamId);
    } else if (targetUser.teamId) {
      teamId = new Types.ObjectId(targetUser.teamId.toString());
    } else if (lead.teamId) {
      teamId = new Types.ObjectId(lead.teamId.toString());
    }

    const updateSet: Record<string, unknown> = {
      assignedToUserId: new Types.ObjectId(input.executiveUserId),
      assignedPerson: targetUser.displayName,
      assignedManagerId,
      approvalStatus: 'NONE',
      assignedByUserId: new Types.ObjectId(adminUserId),
      assignedAt: new Date(),
      lastActivityAt: new Date(),
    };

    if (teamId) updateSet.teamId = teamId;

    if (input.supportingExecutiveIds?.length) {
      const supportingUsers = await UserModel.find({
        _id: { $in: input.supportingExecutiveIds.map((id) => new Types.ObjectId(id)) },
      })
        .lean()
        .exec();
      updateSet.supportingExecutives = supportingUsers.map((su) => ({
        userId: su._id,
        teamId: su.teamId ?? null,
        role: 'MEMBER',
        addedAt: new Date(),
        addedBy: new Types.ObjectId(adminUserId),
      }));
    }

    if (input.priority) updateSet.priority = input.priority;
    if (input.nextFollowUpAt) {
      updateSet.nextFollowUpAt = new Date(input.nextFollowUpAt);
      updateSet.followUpAt = new Date(input.nextFollowUpAt);
    }

    await SavedLeadModel.findByIdAndUpdate(leadId, { $set: updateSet }).exec();

    const isDelegationByManager = normActorRole === 'MANAGER';
    const isAssignmentToManager = normTargetRole === 'MANAGER';

    let activityTitle = `Lead assigned to ${targetUser.displayName}`;
    if (isDelegationByManager) {
      activityTitle = `Work assigned to team member ${targetUser.displayName}`;
    } else if (isAssignmentToManager) {
      activityTitle = `Work assigned to Manager ${targetUser.displayName}`;
    } else if (isReassignment) {
      activityTitle = `Lead reassigned to ${targetUser.displayName}`;
    }

    // Create activity record
    const activity = await LeadActivityModel.create({
      leadId,
      userId: adminUserId,
      activityType: isReassignment ? 'REASSIGNED' : 'ASSIGNED',
      title: activityTitle,
      description: input.note || input.reason || '',
      newValue: targetUser.displayName,
      occurredAt: new Date(),
    });

    // Schedule follow-up if provided
    if (input.nextFollowUpAt) {
      const followUpDoc = await LeadFollowUpModel.create({
        leadId,
        assignedToUserId: input.executiveUserId,
        dueAt: new Date(input.nextFollowUpAt),
        priority: input.priority || lead.priority || 'MEDIUM',
        reason: input.reason || 'Initial follow-up',
        sourceActivityId: activity._id,
        status: 'PENDING',
      });
      try {
        await this.syncLeadFollowUpToFieldVisit(adminUserId, normActorRole, lead, followUpDoc, {
          leadId,
          assignedToUserId: input.executiveUserId,
          dueAt: input.nextFollowUpAt,
          priority: input.priority || lead.priority || 'MEDIUM',
          reason: input.reason || 'Initial follow-up',
        });
      } catch (syncErr) {
        console.warn('Failed to sync LeadFollowUp to FieldVisit in assignLead:', syncErr);
      }
    }

    return this.get(adminUserId, actorUser?.role ?? 'ADMIN', leadId);
  }

  public async addSupportingExecutive(
    adminOrManagerUserId: string,
    role: string,
    leadId: string,
    input: AddSupportingExecutiveRequest,
  ): Promise<SavedLead> {
    this.assertValidId(leadId);
    this.assertValidId(input.userId);

    const lead = await this.findLeadWithAuth(adminOrManagerUserId, role, leadId);
    const targetUser = await UserModel.findById(input.userId).lean().exec();
    if (!targetUser) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'User not found.');

    const alreadyAdded = lead.supportingExecutives?.some(
      (se: any) => se.userId.toString() === input.userId,
    );
    if (alreadyAdded) {
      return this.get(adminOrManagerUserId, role, leadId);
    }

    const teamId = input.teamId
      ? new Types.ObjectId(input.teamId)
      : targetUser.teamId ?? null;

    await SavedLeadModel.findByIdAndUpdate(leadId, {
      $push: {
        supportingExecutives: {
          userId: new Types.ObjectId(input.userId),
          teamId,
          role: 'MEMBER',
          addedAt: new Date(),
          addedBy: new Types.ObjectId(adminOrManagerUserId),
        },
      },
      $set: { lastActivityAt: new Date() },
    });

    await LeadActivityModel.create({
      leadId,
      userId: adminOrManagerUserId,
      activityType: 'UPDATED',
      title: `Added supporting member ${targetUser.displayName}`,
      description: `Cross-team or supporting executive added to lead.`,
      occurredAt: new Date(),
    });

    return this.get(adminOrManagerUserId, role, leadId);
  }

  public async approveWork(
    managerUserId: string,
    role: string,
    leadId: string,
    note?: string,
  ): Promise<SavedLead> {
    this.assertValidId(leadId);
    const lead = await SavedLeadModel.findById(leadId).lean().exec();
    if (!lead) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');

    const manager = await UserModel.findById(managerUserId).lean().exec();

    const normRole = normalizeUserRole(role);
    if (normRole !== 'ADMIN' && normRole !== 'MANAGER') {
      throw new AppError(403, 'FORBIDDEN', 'Only managers or admins can approve lead work.');
    }

    if (normRole === 'MANAGER') {
      const [teamUserIds, teamIds] = await Promise.all([
        this.getManagerTeamUserIds(managerUserId),
        this.getManagerTeamIds(managerUserId),
      ]);
      const subExecIds = new Set(teamUserIds.map((id) => id.toString()));
      const teamIdSet = new Set(teamIds.map((id) => id.toString()));
      const isLeadManager =
        lead.assignedManagerId?.toString() === managerUserId ||
        lead.assignedToUserId?.toString() === managerUserId ||
        (lead.assignedToUserId && subExecIds.has(lead.assignedToUserId.toString())) ||
        (lead.teamId && teamIdSet.has(lead.teamId.toString()));
      if (!isLeadManager) {
        throw new AppError(403, 'FORBIDDEN', 'You can only approve work for your team.');
      }
    }

    await SavedLeadModel.findByIdAndUpdate(leadId, {
      $set: {
        approvalStatus: 'APPROVED',
        status: 'WON',
        stage: 'WON',
        approvedAt: new Date(),
        approvedByUserId: new Types.ObjectId(managerUserId),
        managerReviewNotes: note ?? 'Approved by manager',
        lastActivityAt: new Date(),
      },
    }).exec();

    await LeadActivityModel.create({
      leadId,
      userId: managerUserId,
      activityType: 'APPROVED_BY_MANAGER',
      title: `Completed work approved by Manager ${manager?.displayName ?? ''}`,
      description: note ?? 'All requirements and milestones verified.',
      occurredAt: new Date(),
    });

    return this.get(managerUserId, role, leadId);
  }

  public async rejectWork(
    managerUserId: string,
    role: string,
    leadId: string,
    reason: string,
  ): Promise<SavedLead> {
    this.assertValidId(leadId);
    const lead = await SavedLeadModel.findById(leadId).lean().exec();
    if (!lead) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');

    const manager = await UserModel.findById(managerUserId).lean().exec();

    const normRole = normalizeUserRole(role);
    if (normRole !== 'ADMIN' && normRole !== 'MANAGER') {
      throw new AppError(
        403,
        'FORBIDDEN',
        'Only managers or admins can reject/request revision on work.',
      );
    }

    if (normRole === 'MANAGER') {
      const [teamUserIds, teamIds] = await Promise.all([
        this.getManagerTeamUserIds(managerUserId),
        this.getManagerTeamIds(managerUserId),
      ]);
      const subExecIds = new Set(teamUserIds.map((id) => id.toString()));
      const teamIdSet = new Set(teamIds.map((id) => id.toString()));
      const isLeadManager =
        lead.assignedManagerId?.toString() === managerUserId ||
        lead.assignedToUserId?.toString() === managerUserId ||
        (lead.assignedToUserId && subExecIds.has(lead.assignedToUserId.toString())) ||
        (lead.teamId && teamIdSet.has(lead.teamId.toString()));
      if (!isLeadManager) {
        throw new AppError(403, 'FORBIDDEN', 'You can only review work for your team.');
      }
    }

    await SavedLeadModel.findByIdAndUpdate(leadId, {
      $set: {
        approvalStatus: 'REJECTED',
        status: 'ACTIVE',
        stage: 'FOLLOW_UP',
        managerReviewNotes: reason,
        lastActivityAt: new Date(),
      },
    }).exec();

    await LeadActivityModel.create({
      leadId,
      userId: managerUserId,
      activityType: 'REJECTED_BY_MANAGER',
      title: `Revision requested by Manager ${manager?.displayName ?? ''}`,
      description: reason,
      occurredAt: new Date(),
    });

    return this.get(managerUserId, role, leadId);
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
      const followUpDoc = await LeadFollowUpModel.create({
        leadId,
        assignedToUserId: lead.assignedToUserId ?? userId,
        dueAt: new Date(input.nextFollowUpAt),
        priority: lead.priority ?? 'MEDIUM',
        reason: input.nextFollowUpReason || `${input.activityType} follow-up`,
        sourceActivityId: activity._id,
        status: 'PENDING',
      });
      try {
        await this.syncLeadFollowUpToFieldVisit(userId, role, lead, followUpDoc, {
          leadId,
          assignedToUserId: (lead.assignedToUserId ?? userId).toString(),
          dueAt: input.nextFollowUpAt,
          priority: lead.priority ?? 'MEDIUM',
          reason: input.nextFollowUpReason || `${input.activityType} follow-up`,
        });
      } catch (syncErr) {
        console.warn('Failed to sync LeadFollowUp to FieldVisit in recordActivity:', syncErr);
      }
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
      description:
        input.notes || `Visited ${input.contactPerson || 'client'} - Outcome: ${input.outcome}`,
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
      const followUpDoc = await LeadFollowUpModel.create({
        leadId,
        assignedToUserId: lead.assignedToUserId ?? userId,
        dueAt: new Date(input.nextFollowUpAt),
        priority: 'HIGH',
        reason: input.nextAction || 'Visit follow-up',
        sourceActivityId: activity._id,
        status: 'PENDING',
      });
      try {
        await this.syncLeadFollowUpToFieldVisit(userId, role, lead, followUpDoc, {
          leadId,
          assignedToUserId: (lead.assignedToUserId ?? userId).toString(),
          dueAt: input.nextFollowUpAt,
          priority: 'HIGH',
          reason: input.nextAction || 'Visit follow-up',
        });
      } catch (syncErr) {
        console.warn('Failed to sync LeadFollowUp to FieldVisit in recordVisit:', syncErr);
      }
    }

    await SavedLeadModel.findByIdAndUpdate(leadId, { $set: updateFields }).exec();

    // Automatically sync to Field Ops (Dashboard & Calendar)
    try {
      await this.syncLeadVisitToFieldVisit(userId, role, lead, visit, input);
    } catch (syncErr) {
      console.warn('Failed to sync LeadVisit to FieldVisit:', syncErr);
    }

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
      outcome: visit.outcome,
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
    const normRole = normalizeUserRole(role);
    const query: Record<string, unknown> = {};

    if (leadId) {
      this.assertValidId(leadId);
      await this.findLeadWithAuth(userId, role, leadId);
      query.leadId = new Types.ObjectId(leadId);
    } else if (normRole === 'MANAGER') {
      const teamUserIds = await this.getManagerTeamUserIds(userId);
      query.userId = { $in: teamUserIds };
    } else if (normRole === 'MEMBER') {
      query.userId = new Types.ObjectId(userId);
    } else if (normRole !== 'ADMIN') {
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
        ? UserModel.find({
            _id: mongoose.trusted({ $in: userIds.map((id) => new Types.ObjectId(id)) }),
          })
            .lean()
            .exec()
        : [],
      leadIds.length
        ? SavedLeadModel.find({
            _id: mongoose.trusted({ $in: leadIds.map((id) => new Types.ObjectId(id)) }),
          })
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
        activityType: act.activityType,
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
    const normRole = normalizeUserRole(role);
    const query: Record<string, unknown> = {};

    if (leadId) {
      this.assertValidId(leadId);
      await this.findLeadWithAuth(userId, role, leadId);
      query.leadId = new Types.ObjectId(leadId);
    } else if (normRole === 'MANAGER') {
      const teamUserIds = await this.getManagerTeamUserIds(userId);
      query.executiveUserId = { $in: teamUserIds };
    } else if (normRole === 'MEMBER') {
      query.executiveUserId = new Types.ObjectId(userId);
    } else if (normRole !== 'ADMIN') {
      query.executiveUserId = new Types.ObjectId(userId);
    }

    if (filters?.executiveId && Types.ObjectId.isValid(filters.executiveId)) {
      query.executiveUserId = new Types.ObjectId(filters.executiveId);
    }
    if (filters?.outcome && filters.outcome !== 'all') {
      query.outcome = filters.outcome;
    }

    const visits = await LeadVisitModel.find(query)
      .sort({ visitDate: -1, createdAt: -1 })
      .lean()
      .exec();
    if (visits.length === 0) return [];

    const userIds = [...new Set(visits.map((v) => v.executiveUserId.toString()))].filter(
      (id): id is string => Boolean(id) && Types.ObjectId.isValid(id),
    );
    const leadIds = [...new Set(visits.map((v) => v.leadId.toString()))].filter(
      (id): id is string => Boolean(id) && Types.ObjectId.isValid(id),
    );

    const [users, leads] = await Promise.all([
      userIds.length
        ? UserModel.find({
            _id: mongoose.trusted({ $in: userIds.map((id) => new Types.ObjectId(id)) }),
          })
            .lean()
            .exec()
        : [],
      leadIds.length
        ? SavedLeadModel.find({
            _id: mongoose.trusted({ $in: leadIds.map((id) => new Types.ObjectId(id)) }),
          })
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
        outcome: v.outcome,
        notes: v.notes ?? '',
        nextAction: v.nextAction ?? null,
        nextFollowUpAt: v.nextFollowUpAt?.toISOString() ?? null,
        createdAt: v.createdAt.toISOString(),
      };
    });
  }

  public async getAssignments(
    userId: string,
    role: string,
    leadId: string,
  ): Promise<LeadAssignment[]> {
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
      ? await UserModel.find({
          _id: mongoose.trusted({ $in: userIds.map((id) => new Types.ObjectId(id)) }),
        })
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
        assignmentType: a.assignmentType,
        reason: a.reason ?? null,
        note: a.note ?? null,
        assignedAt: a.assignedAt.toISOString(),
        endedAt: a.endedAt?.toISOString() ?? null,
        status: a.status,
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

    const normRole = normalizeUserRole(role);
    const query: Record<string, unknown> = {};

    if (leadId && Types.ObjectId.isValid(leadId)) {
      query.leadId = new Types.ObjectId(leadId);
    }

    if (normRole === 'MANAGER') {
      const teamUserIds = await this.getManagerTeamUserIds(userId);
      query.assignedToUserId = { $in: teamUserIds };
    } else if (normRole === 'MEMBER') {
      query.assignedToUserId = new Types.ObjectId(userId);
    } else if (normRole !== 'ADMIN') {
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

    const followUps = await LeadFollowUpModel.find(query)
      .sort({ dueAt: 1, createdAt: -1 })
      .lean()
      .exec();
    if (followUps.length === 0) return [];

    const leadIds = followUps
      .map((f) => f.leadId)
      .filter((id): id is Types.ObjectId => Boolean(id) && Types.ObjectId.isValid(id.toString()));
    const userIds = followUps
      .map((f) => f.assignedToUserId)
      .filter((id): id is Types.ObjectId => Boolean(id) && Types.ObjectId.isValid(id.toString()));

    const [leads, users] = await Promise.all([
      leadIds.length
        ? SavedLeadModel.find({ _id: mongoose.trusted({ $in: leadIds }) })
            .lean()
            .exec()
        : [],
      userIds.length
        ? UserModel.find({ _id: mongoose.trusted({ $in: userIds }) })
            .lean()
            .exec()
        : [],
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
        priority: f.priority,
        status: isOverdue ? 'OVERDUE' : f.status,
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
        : (lead.assignedToUserId?.toString() ?? userId);

    const dueAt = new Date(input.dueAt);

    const followUp = await LeadFollowUpModel.create({
      leadId: input.leadId,
      assignedToUserId,
      dueAt,
      priority: input.priority || lead.priority || 'MEDIUM',
      reason: input.reason,
      status: 'PENDING',
      reminder1hSent: false,
      reminder30mSent: false,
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

    // Automatically sync to Field Ops (Dashboard & Calendar)
    try {
      await this.syncLeadFollowUpToFieldVisit(userId, role, lead, followUp, input);
    } catch (syncErr) {
      console.warn('Failed to sync LeadFollowUp to FieldVisit:', syncErr);
    }

    try {
      const { NotificationService } = await import('../notifications/notification.service.js');
      const notifService = new NotificationService();
      void notifService.processReminders();
    } catch {
      // non-blocking
    }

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
      priority: followUp.priority,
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
    const normRole = normalizeUserRole(role);
    const query: Record<string, unknown> = { _id: followUpId };
    if (normRole === 'MEMBER') query.assignedToUserId = new Types.ObjectId(userId);

    const updateSet: Record<string, unknown> = {};
    if (input.dueAt) {
      updateSet.dueAt = new Date(input.dueAt);
      updateSet.reminder1hSent = false;
      updateSet.reminder30mSent = false;
    }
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

    try {
      await this.syncUpdateFollowUpToFieldVisit(followUp, input);
    } catch (syncErr) {
      console.warn('Failed to sync update to FieldVisit:', syncErr);
    }

    try {
      const { NotificationService } = await import('../notifications/notification.service.js');
      const notifService = new NotificationService();
      void notifService.processReminders();
    } catch {
      // non-blocking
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
      priority: followUp.priority,
      status: followUp.status,
      reason: followUp.reason ?? '',
      sourceActivityId: followUp.sourceActivityId?.toString() ?? null,
      completedAt: followUp.completedAt?.toISOString() ?? null,
      createdAt: followUp.createdAt.toISOString(),
    };
  }

  public async completeFollowUp(userId: string, role: string, followUpId: string): Promise<void> {
    this.assertValidId(followUpId);
    const normRole = normalizeUserRole(role);
    const query: Record<string, unknown> = { _id: followUpId };
    if (normRole === 'MEMBER') query.assignedToUserId = new Types.ObjectId(userId);

    const followUp = await LeadFollowUpModel.findOneAndUpdate(
      query,
      { $set: { status: 'COMPLETED', completedAt: new Date() } },
      { new: true },
    ).exec();

    if (!followUp) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Follow-up not found.');

    try {
      await FieldVisitModel.updateMany(
        { sourceLeadFollowUpId: followUp._id },
        { $set: { status: 'COMPLETED', completedAt: new Date(), nextActionStatus: 'COMPLETED' } },
      ).exec();
    } catch (syncErr) {
      console.warn('Failed to sync completeFollowUp to FieldVisit:', syncErr);
    }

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
    const normRole = normalizeUserRole(role);
    const query: Record<string, unknown> = { _id: followUpId };
    if (normRole === 'MEMBER') query.assignedToUserId = new Types.ObjectId(userId);

    const followUp = await LeadFollowUpModel.findOneAndUpdate(
      query,
      { $set: { status: 'CANCELLED' } },
      { new: true },
    ).exec();

    if (!followUp) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Follow-up not found.');

    try {
      await FieldVisitModel.updateMany(
        { sourceLeadFollowUpId: followUp._id },
        { $set: { status: 'CANCELLED', nextActionStatus: 'CANCELLED' } },
      ).exec();
    } catch (syncErr) {
      console.warn('Failed to sync cancelFollowUp to FieldVisit:', syncErr);
    }

    await LeadActivityModel.create({
      leadId: followUp.leadId,
      userId,
      activityType: 'FOLLOW_UP',
      title: `Follow-up cancelled: ${followUp.reason}`,
      occurredAt: new Date(),
    });
  }

  // ─── Field Ops Synchronization ─────────────────────────────────────────────

  private async getNextFieldVisitCode(): Promise<string> {
    const visits = await FieldVisitModel.find({}, { visitId: 1 }).lean().exec();
    let maxNum = 1000;
    for (const v of visits) {
      if (v.visitId && v.visitId.startsWith('VIS-')) {
        const num = parseInt(v.visitId.replace('VIS-', ''), 10);
        if (!isNaN(num) && num > maxNum) {
          maxNum = num;
        }
      }
    }
    let nextNum = maxNum + 1;
    let code = `VIS-${nextNum}`;
    while (await FieldVisitModel.exists({ visitId: code })) {
      nextNum += 1;
      code = `VIS-${nextNum}`;
    }
    return code;
  }

  private async syncLeadVisitToFieldVisit(
    userId: string,
    role: string,
    lead: any,
    visit: any,
    input: RecordLeadVisitRequest,
  ): Promise<void> {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const nowTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    let scheduledDate = todayStr;
    let scheduledTime: string | null = null;

    if (input.visitDate) {
      const parsedDate = new Date(input.visitDate);
      if (!isNaN(parsedDate.getTime())) {
        scheduledDate = `${parsedDate.getFullYear()}-${String(parsedDate.getMonth() + 1).padStart(2, '0')}-${String(parsedDate.getDate()).padStart(2, '0')}`;
        scheduledTime = `${String(parsedDate.getHours()).padStart(2, '0')}:${String(parsedDate.getMinutes()).padStart(2, '0')}`;
      } else if (input.visitDate.includes('T')) {
        const parts = input.visitDate.split('T');
        if (parts[0]) scheduledDate = parts[0];
        const t = parts[1] ? parts[1].slice(0, 5) : '';
        if (/^\d{2}:\d{2}$/.test(t)) scheduledTime = t;
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(input.visitDate)) {
        scheduledDate = input.visitDate;
      }
    }
    if (!scheduledTime && input.checkInAt) {
      const ci = new Date(input.checkInAt);
      if (!isNaN(ci.getTime())) {
        scheduledTime = `${String(ci.getHours()).padStart(2, '0')}:${String(ci.getMinutes()).padStart(2, '0')}`;
      }
    }

    const isFuture = scheduledDate > todayStr || (scheduledDate === todayStr && Boolean(scheduledTime && scheduledTime > nowTimeStr));
    const isCompleted = !isFuture && Boolean(input.outcome);
    const status = isFuture ? 'SCHEDULED' : isCompleted ? 'COMPLETED' : 'ACTIVE';

    const execUser = await UserModel.findById(userId).lean().exec();
    const teamId = execUser?.teamId ? new Types.ObjectId(execUser.teamId.toString()) : null;
    const managerId = execUser?.managerId ? new Types.ObjectId(execUser.managerId.toString()) : null;

    const snapshot = ((lead as any).businessSnapshot || (lead as any).business || {}) as Record<string, any>;
    const clientName = snapshot.name || 'Client';
    const clientCompany = snapshot.name || 'Company';
    const clientPhone = snapshot.phone || null;
    const clientAddress = input.address || snapshot.address?.fullAddress || null;

    const actionPlans = input.nextFollowUpAt
      ? [
          {
            id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            actionType: 'FOLLOW_UP_CALL',
            title: input.nextAction || `Follow-up for ${clientName}`,
            dueAt: new Date(input.nextFollowUpAt).toISOString(),
            priority: 'MEDIUM',
            status: 'PENDING',
            notes: input.notes || '',
            assignedToUserId: new Types.ObjectId(userId),
            assignedToUserName: execUser?.displayName ?? 'Executive',
          },
        ]
      : [];

    const effectiveCheckIn = input.checkInAt
      ? new Date(input.checkInAt)
      : input.visitDate
        ? new Date(input.visitDate)
        : new Date();
    const validCheckIn = !isNaN(effectiveCheckIn.getTime()) ? effectiveCheckIn : new Date();

    const existingFieldVisit = await FieldVisitModel.findOne({
      status: mongoose.trusted({ $nin: ['CANCELLED'] }),
      $or: [
        { sourceLeadVisitId: visit._id },
        {
          leadId: lead._id,
          scheduledDate,
          sourceLeadVisitId: null,
          sourceLeadFollowUpId: null,
          status: mongoose.trusted({ $in: ['SCHEDULED', 'PENDING'] }),
        },
      ],
    }).exec();

    let fieldVisit: any;
    if (existingFieldVisit) {
      existingFieldVisit.sourceLeadVisitId = visit._id;
      existingFieldVisit.status = status;
      existingFieldVisit.scheduledDate = scheduledDate;
      if (scheduledTime) existingFieldVisit.scheduledTime = scheduledTime;
      existingFieldVisit.checkInTime = validCheckIn;
      if (status === 'COMPLETED') {
        existingFieldVisit.checkOutTime = input.checkOutAt ? new Date(input.checkOutAt) : new Date();
        existingFieldVisit.completedAt = new Date();
      }
      if (input.notes) existingFieldVisit.notes = input.notes;
      if (input.outcome) existingFieldVisit.outcome = input.outcome;
      if (input.nextAction) existingFieldVisit.nextAction = input.nextAction;
      if (input.nextFollowUpAt) {
        existingFieldVisit.followUpDate = input.nextFollowUpAt.slice(0, 10);
        existingFieldVisit.nextActionDueAt = new Date(input.nextFollowUpAt);
        existingFieldVisit.nextActionType = 'FOLLOW_UP_CALL';
        existingFieldVisit.nextActionStatus = 'PENDING';
      }
      if (actionPlans.length > 0) {
        for (const ap of actionPlans) {
          (existingFieldVisit.actionPlans as any).push(ap);
        }
      }
      existingFieldVisit.reminder1hSent = false;
      existingFieldVisit.reminder30mSent = false;
      await existingFieldVisit.save();
      fieldVisit = existingFieldVisit;
    } else {
      let attempts = 0;
      while (attempts < 3) {
        try {
          const visitId = await this.getNextFieldVisitCode();
          fieldVisit = await FieldVisitModel.create({
            visitId,
            leadId: lead._id,
            sourceLeadVisitId: visit._id,
            clientName,
            clientCompany,
            clientPhone,
            clientAddress,
            executiveId: new Types.ObjectId(userId),
            teamId,
            managerId,
            scheduledDate,
            scheduledTime,
            status,
            purpose: input.purpose || 'Client Visit',
            notes: input.notes || '',
            outcome: input.outcome || '',
            nextAction: input.nextAction || '',
            followUpDate: input.nextFollowUpAt ? input.nextFollowUpAt.slice(0, 10) : null,
            nextActionType: input.nextFollowUpAt ? 'FOLLOW_UP_CALL' : null,
            nextActionDueAt: input.nextFollowUpAt ? new Date(input.nextFollowUpAt) : null,
            nextActionPriority: 'MEDIUM',
            nextActionStatus: input.nextFollowUpAt ? 'PENDING' : null,
            visitAddress: clientAddress,
            checkInTime: validCheckIn,
            checkOutTime: status === 'COMPLETED' ? (input.checkOutAt ? new Date(input.checkOutAt) : new Date()) : null,
            completedAt: status === 'COMPLETED' ? new Date() : null,
            createdBy: new Types.ObjectId(userId),
            reminder1hSent: false,
            reminder30mSent: false,
            actionPlans,
          });
          break;
        } catch (err: any) {
          if (err?.code === 11000 && attempts < 2) {
            attempts++;
            continue;
          }
          throw err;
        }
      }
    }

    try {
      const { NotificationService } = await import('../notifications/notification.service.js');
      const notifService = new NotificationService();
      void notifService.processReminders();
    } catch {
      // non-blocking
    }

    try {
      await ActivityLogModel.create({
        visitId: fieldVisit._id,
        action: status === 'COMPLETED' ? 'COMPLETED' : 'CREATED',
        performedBy: new Types.ObjectId(userId),
        performedByRole: role || 'MEMBER',
        targetUserId: new Types.ObjectId(userId),
        newValue: status,
        notes: input.notes || input.purpose || 'Visit recorded from Saved Leads',
        visitDate: scheduledDate,
      });
    } catch {
      // non-blocking
    }
  }

  private async syncLeadFollowUpToFieldVisit(
    userId: string,
    role: string,
    lead: any,
    followUp: any,
    input: CreateLeadFollowUpRequest,
  ): Promise<void> {
    const assignedToUserId =
      input.assignedToUserId && Types.ObjectId.isValid(input.assignedToUserId)
        ? input.assignedToUserId
        : (lead.assignedToUserId?.toString() ?? userId);

    const dueDate = new Date(input.dueAt);
    const scheduledDate = !isNaN(dueDate.getTime())
      ? dueDate.toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);
    const scheduledTime = !isNaN(dueDate.getTime())
      ? `${String(dueDate.getHours()).padStart(2, '0')}:${String(dueDate.getMinutes()).padStart(2, '0')}`
      : null;

    const execUser = await UserModel.findById(assignedToUserId).lean().exec();
    const teamId = execUser?.teamId ? new Types.ObjectId(execUser.teamId.toString()) : null;
    const managerId = execUser?.managerId ? new Types.ObjectId(execUser.managerId.toString()) : null;

    const snapshot = ((lead as any).businessSnapshot || (lead as any).business || {}) as Record<string, any>;
    const clientName = snapshot.name || 'Client';
    const clientCompany = snapshot.name || 'Company';
    const clientPhone = snapshot.phone || null;
    const clientAddress = snapshot.address?.fullAddress || null;

    const priority = input.priority || lead.priority || 'MEDIUM';

    const existingFieldVisit = await FieldVisitModel.findOne({
      status: mongoose.trusted({ $nin: ['CANCELLED'] }),
      $or: [
        { sourceLeadFollowUpId: followUp._id },
        {
          leadId: lead._id,
          scheduledDate,
          sourceLeadVisitId: null,
          sourceLeadFollowUpId: null,
          status: mongoose.trusted({ $in: ['SCHEDULED', 'PENDING'] }),
        },
      ],
    }).exec();

    let fieldVisit: any;
    if (existingFieldVisit) {
      existingFieldVisit.sourceLeadFollowUpId = followUp._id;
      existingFieldVisit.scheduledDate = scheduledDate;
      if (scheduledTime) existingFieldVisit.scheduledTime = scheduledTime;
      if (input.reason) {
        existingFieldVisit.nextAction = input.reason;
        existingFieldVisit.purpose = `Follow-up: ${input.reason}`;
      }
      existingFieldVisit.nextActionDueAt = dueDate;
      existingFieldVisit.nextActionPriority = priority;
      existingFieldVisit.nextActionStatus = 'PENDING';
      existingFieldVisit.nextActionType = 'FOLLOW_UP_CALL';
      (existingFieldVisit.actionPlans as any).push({
        id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        actionType: 'FOLLOW_UP_CALL',
        title: input.reason || 'Follow-up with client',
        dueAt: dueDate.toISOString(),
        priority,
        status: 'PENDING',
        notes: input.reason || '',
        assignedToUserId: new Types.ObjectId(assignedToUserId.toString()),
        assignedToUserName: execUser?.displayName ?? 'Executive',
      });
      existingFieldVisit.reminder1hSent = false;
      existingFieldVisit.reminder30mSent = false;
      await existingFieldVisit.save();
      fieldVisit = existingFieldVisit;
    } else {
      let attempts = 0;
      while (attempts < 3) {
        try {
          const visitId = await this.getNextFieldVisitCode();
          fieldVisit = await FieldVisitModel.create({
            visitId,
            leadId: lead._id,
            sourceLeadFollowUpId: followUp._id,
            clientName,
            clientCompany,
            clientPhone,
            clientAddress,
            executiveId: new Types.ObjectId(assignedToUserId.toString()),
            teamId,
            managerId,
            scheduledDate,
            scheduledTime,
            status: 'SCHEDULED',
            purpose: input.reason ? `Follow-up: ${input.reason}` : 'Client Follow-up Meeting',
            notes: input.reason || 'Follow-up scheduled from Saved Leads',
            nextAction: input.reason || 'Client Follow-up',
            nextActionDueAt: dueDate,
            nextActionPriority: priority,
            nextActionStatus: 'PENDING',
            nextActionType: 'FOLLOW_UP_CALL',
            visitAddress: clientAddress,
            createdBy: new Types.ObjectId(userId),
            reminder1hSent: false,
            reminder30mSent: false,
            actionPlans: [
              {
                id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                actionType: 'FOLLOW_UP_CALL',
                title: input.reason || 'Follow-up with client',
                dueAt: dueDate.toISOString(),
                priority,
                status: 'PENDING',
                notes: input.reason || '',
                assignedToUserId: new Types.ObjectId(assignedToUserId.toString()),
                assignedToUserName: execUser?.displayName ?? 'Executive',
              },
            ],
          });
          break;
        } catch (err: any) {
          if (err?.code === 11000 && attempts < 2) {
            attempts++;
            continue;
          }
          throw err;
        }
      }
    }

    try {
      await ActivityLogModel.create({
        visitId: fieldVisit._id,
        action: 'CREATED',
        performedBy: new Types.ObjectId(userId),
        performedByRole: role || 'MEMBER',
        targetUserId: new Types.ObjectId(assignedToUserId.toString()),
        newValue: 'SCHEDULED',
        notes: input.reason || 'Follow-up scheduled from Saved Leads',
        visitDate: scheduledDate,
      });
    } catch {
      // non-blocking
    }

    try {
      const { NotificationService } = await import('../notifications/notification.service.js');
      const notifService = new NotificationService();
      void notifService.processReminders();
    } catch {
      // non-blocking
    }
  }

  private async syncUpdateFollowUpToFieldVisit(
    followUp: any,
    input: UpdateLeadFollowUpRequest,
  ): Promise<void> {
    const updateSet: Record<string, unknown> = {};
    if (input.dueAt) {
      const dueDate = new Date(input.dueAt);
      if (!isNaN(dueDate.getTime())) {
        const year = dueDate.getFullYear();
        const month = String(dueDate.getMonth() + 1).padStart(2, '0');
        const day = String(dueDate.getDate()).padStart(2, '0');
        updateSet.scheduledDate = `${year}-${month}-${day}`;
        updateSet.scheduledTime = `${String(dueDate.getHours()).padStart(2, '0')}:${String(dueDate.getMinutes()).padStart(2, '0')}`;
        updateSet.nextActionDueAt = dueDate;
        updateSet.reminder1hSent = false;
        updateSet.reminder30mSent = false;
      }
    }
    if (input.reason) {
      updateSet.purpose = `Follow-up: ${input.reason}`;
      updateSet.notes = input.reason;
      updateSet.nextAction = input.reason;
    }
    if (input.priority) {
      updateSet.nextActionPriority = input.priority;
    }
    if (input.status === 'COMPLETED') {
      updateSet.status = 'COMPLETED';
      updateSet.completedAt = new Date();
      updateSet.nextActionStatus = 'COMPLETED';
    } else if (input.status === 'CANCELLED') {
      updateSet.status = 'CANCELLED';
      updateSet.nextActionStatus = 'CANCELLED';
    } else if (input.status === 'PENDING') {
      updateSet.status = 'SCHEDULED';
      updateSet.nextActionStatus = 'PENDING';
    }
    if (input.assignedToUserId && Types.ObjectId.isValid(input.assignedToUserId)) {
      updateSet.executiveId = new Types.ObjectId(input.assignedToUserId);
      const user = await UserModel.findById(input.assignedToUserId).lean().exec();
      if (user?.teamId) updateSet.teamId = new Types.ObjectId(user.teamId.toString());
      if (user?.managerId) updateSet.managerId = new Types.ObjectId(user.managerId.toString());
    }

    if (Object.keys(updateSet).length > 0) {
      await FieldVisitModel.updateMany(
        { sourceLeadFollowUpId: followUp._id },
        { $set: updateSet },
      ).exec();
    }
  }

  public async syncMissingFieldVisits(): Promise<void> {
    try {
      // 1. Sync LeadVisits without matching FieldVisit
      const leadVisits = await LeadVisitModel.find().lean().exec();
      for (const lv of leadVisits) {
        const exists = await FieldVisitModel.exists({ sourceLeadVisitId: lv._id });
        if (!exists) {
          const lead = await SavedLeadModel.findById(lv.leadId).lean().exec();
          if (lead) {
            const execUser = await UserModel.findById(lv.executiveUserId).lean().exec();
            let scheduledDate = new Date().toISOString().slice(0, 10);
            let scheduledTime: string | null = null;
            if (lv.visitDate) {
              if (lv.visitDate.includes('T')) {
                const p = lv.visitDate.split('T');
                if (p[0]) scheduledDate = p[0];
                const t = p[1] ? p[1].slice(0, 5) : '';
                if (/^\d{2}:\d{2}$/.test(t)) scheduledTime = t;
              } else if (/^\d{4}-\d{2}-\d{2}$/.test(lv.visitDate)) {
                scheduledDate = lv.visitDate;
              }
            }
            const snapshot = ((lead as any).businessSnapshot || {}) as Record<string, any>;
            const visitId = await this.getNextFieldVisitCode();
            const validCheckIn = lv.checkInAt
              ? new Date(lv.checkInAt)
              : lv.visitDate
                ? new Date(lv.visitDate)
                : lv.createdAt;
            await FieldVisitModel.create({
              visitId,
              leadId: lead._id,
              sourceLeadVisitId: lv._id,
              clientName: snapshot.name || 'Client',
              clientCompany: snapshot.name || 'Company',
              clientPhone: snapshot.phone || null,
              clientAddress: lv.address || snapshot.address?.fullAddress || null,
              executiveId: lv.executiveUserId,
              teamId: execUser?.teamId ?? null,
              managerId: execUser?.managerId ?? null,
              scheduledDate,
              scheduledTime,
              status: 'COMPLETED',
              purpose: lv.purpose || 'Client Visit',
              notes: lv.notes || '',
              outcome: lv.outcome || '',
              nextAction: lv.nextAction || '',
              followUpDate: lv.nextFollowUpAt ? lv.nextFollowUpAt.toISOString().slice(0, 10) : null,
              visitAddress: lv.address || snapshot.address?.fullAddress || null,
              checkInTime: validCheckIn,
              checkOutTime: lv.checkOutAt ?? lv.createdAt,
              completedAt: lv.checkOutAt ?? lv.createdAt,
              createdBy: lv.executiveUserId,
              reminder1hSent: false,
              reminder30mSent: false,
            });
          }
        }
      }

      // 2. Sync LeadFollowUps without matching FieldVisit
      const followUps = await LeadFollowUpModel.find().lean().exec();
      for (const fu of followUps) {
        const exists = await FieldVisitModel.exists({ sourceLeadFollowUpId: fu._id });
        if (!exists) {
          const lead = await SavedLeadModel.findById(fu.leadId).lean().exec();
          if (lead) {
            const execUser = await UserModel.findById(fu.assignedToUserId).lean().exec();
            const dueDate = fu.dueAt ? new Date(fu.dueAt) : new Date();
            const scheduledDate = !isNaN(dueDate.getTime()) ? dueDate.toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
            const scheduledTime = !isNaN(dueDate.getTime())
              ? `${String(dueDate.getHours()).padStart(2, '0')}:${String(dueDate.getMinutes()).padStart(2, '0')}`
              : null;
            const snapshot = ((lead as any).businessSnapshot || {}) as Record<string, any>;
            const visitId = await this.getNextFieldVisitCode();
            const isCompleted = fu.status === 'COMPLETED';
            const isCancelled = fu.status === 'CANCELLED';
            const status = isCompleted ? 'COMPLETED' : isCancelled ? 'CANCELLED' : 'SCHEDULED';
            await FieldVisitModel.create({
              visitId,
              leadId: lead._id,
              sourceLeadFollowUpId: fu._id,
              clientName: snapshot.name || 'Client',
              clientCompany: snapshot.name || 'Company',
              clientPhone: snapshot.phone || null,
              clientAddress: snapshot.address?.fullAddress || null,
              executiveId: fu.assignedToUserId,
              teamId: execUser?.teamId ?? null,
              managerId: execUser?.managerId ?? null,
              scheduledDate,
              scheduledTime,
              status,
              purpose: fu.reason ? `Follow-up: ${fu.reason}` : 'Client Follow-up Meeting',
              notes: fu.reason || '',
              nextAction: fu.reason || 'Client Follow-up',
              nextActionDueAt: dueDate,
              nextActionPriority: fu.priority || 'MEDIUM',
              nextActionStatus: fu.status,
              visitAddress: snapshot.address?.fullAddress || null,
              completedAt: isCompleted ? fu.completedAt || new Date() : null,
              createdBy: fu.assignedToUserId,
              reminder1hSent: false,
              reminder30mSent: false,
            });
          }
        }
      }
    } catch (syncErr) {
      console.warn('syncMissingFieldVisits non-blocking error:', syncErr);
    }
  }

  public async listWorkAssignments(
    userId: string,
    role: string,
    filters?: { leadId?: string; status?: string; assignedToUserId?: string },
  ): Promise<WorkAssignment[]> {
    const normRole = normalizeUserRole(role);
    const query: Record<string, unknown> = {};
    if (filters?.leadId) this.assertValidId(filters.leadId);
    if (normRole === 'MANAGER') query.managerId = new Types.ObjectId(userId);
    else if (normRole === 'MEMBER')
      query.assignedToUserId = new Types.ObjectId(userId);
    else if (normRole !== 'ADMIN') throw new AppError(403, 'FORBIDDEN', 'Access denied.');
    if (filters?.leadId) query.leadId = new Types.ObjectId(filters.leadId);
    if (filters?.status) query.status = filters.status;
    if (filters?.assignedToUserId && normRole !== 'MEMBER') {
      this.assertValidId(filters.assignedToUserId);
      query.assignedToUserId = new Types.ObjectId(filters.assignedToUserId);
    }
    const docs = await WorkAssignmentModel.find(query)
      .sort({ dueAt: 1, createdAt: -1 })
      .limit(500)
      .lean()
      .exec();
    const ids = [
      ...new Set(
        docs.flatMap((doc) =>
          [doc.leadId, doc.managerId, doc.assignedToUserId, doc.assignedByUserId].map(String),
        ),
      ),
    ];
    const [leads, users] = await Promise.all([
      docs.length
        ? SavedLeadModel.find({ _id: { $in: docs.map((doc) => doc.leadId) } })
            .select('businessSnapshot')
            .lean()
            .exec()
        : [],
      ids.length
        ? UserModel.find({ _id: { $in: ids } })
            .select('displayName email')
            .lean()
            .exec()
        : [],
    ]);
    const leadMap = new Map(leads.map((lead) => [lead._id.toString(), lead]));
    const userMap = new Map(users.map((user) => [user._id.toString(), user]));
    return docs.map((doc) => this.serializeWorkAssignment(doc, leadMap, userMap));
  }

  public async createWorkAssignment(
    userId: string,
    role: string,
    input: CreateWorkAssignmentRequest,
  ): Promise<WorkAssignment> {
    const normRole = normalizeUserRole(role);
    if (normRole !== 'MANAGER' && normRole !== 'ADMIN')
      throw new AppError(403, 'FORBIDDEN', 'Only a Manager can assign team work.');
    this.assertValidId(input.leadId);
    this.assertValidId(input.assignedToUserId);
    const lead = await this.findLeadWithAuth(userId, role, input.leadId);
    const target = await UserModel.findOne({
      _id: new Types.ObjectId(input.assignedToUserId),
      role: mongoose.trusted({ $in: ['FIELD_EXECUTIVE', 'EXECUTIVE', 'MEMBER', 'USER'] }),
      status: 'ACTIVE',
    })
      .lean()
      .exec();
    if (!target) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Active Sub-Executive not found.');
    const managerId =
      normRole === 'MANAGER' ? new Types.ObjectId(userId) : lead.assignedManagerId;
    if (!managerId)
      throw new AppError(409, 'INVALID_STATE', 'Lead must have a Manager before work is assigned.');
    if (target.managerId?.toString() !== managerId.toString())
      throw new AppError(403, 'FORBIDDEN', 'Sub-Executive is not in this Manager team.');
    const doc = await WorkAssignmentModel.create({
      leadId: new Types.ObjectId(input.leadId),
      managerId,
      assignedToUserId: target._id,
      assignedByUserId: new Types.ObjectId(userId),
      type: input.type,
      priority: input.priority,
      scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
      dueAt: input.dueAt ? new Date(input.dueAt) : null,
      instructions: input.instructions,
      status: 'ASSIGNED',
    });
    await SavedLeadModel.findByIdAndUpdate(input.leadId, {
      $set: {
        assignedToUserId: target._id,
        assignedPerson: target.displayName,
        assignedManagerId: managerId,
        assignedByUserId: new Types.ObjectId(userId),
        assignedAt: new Date(),
        lastActivityAt: new Date(),
      },
    }).exec();
    await LeadActivityModel.create({
      leadId: input.leadId,
      userId,
      activityType: 'ASSIGNED',
      title: `${input.type.replace('_', ' ')} assigned to ${target.displayName}`,
      description: input.instructions,
      newValue: target.displayName,
      occurredAt: new Date(),
      metadata: { workAssignmentId: doc._id.toString(), workType: input.type },
    });
    const [leadDoc, users] = await Promise.all([
      SavedLeadModel.findById(input.leadId).select('businessSnapshot').lean().exec(),
      UserModel.find({ _id: mongoose.trusted({ $in: [managerId, target._id, new Types.ObjectId(userId)] }) })
        .select('displayName email')
        .lean()
        .exec(),
    ]);
    return this.serializeWorkAssignment(
      doc.toObject(),
      new Map(leadDoc ? [[leadDoc._id.toString(), leadDoc]] : []),
      new Map(users.map((user) => [user._id.toString(), user])),
    );
  }

  public async updateWorkAssignment(
    userId: string,
    role: string,
    id: string,
    input: UpdateWorkAssignmentRequest,
  ): Promise<WorkAssignment> {
    this.assertValidId(id);
    const doc = await WorkAssignmentModel.findById(id).lean().exec();
    if (!doc) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Work assignment not found.');
    const normRole = normalizeUserRole(role);
    const isManager = (normRole === 'MANAGER' && doc.managerId.toString() === userId) || normRole === 'ADMIN';
    const isAssignee =
      normRole === 'MEMBER' &&
      doc.assignedToUserId.toString() === userId;
    if (normRole !== 'ADMIN' && !isManager && !isAssignee)
      throw new AppError(403, 'FORBIDDEN', 'You cannot update this work assignment.');
    const set: Record<string, unknown> = {};
    if (input.status) {
      if (!isManager && !['IN_PROGRESS', 'COMPLETED', 'PENDING_REVIEW'].includes(input.status))
        throw new AppError(403, 'FORBIDDEN', 'Only the Manager can review or reassign work.');
      set.status = input.status;
      if (input.status === 'COMPLETED' || input.status === 'APPROVED') set.completedAt = new Date();
    }
    if (input.completionNotes !== undefined) set.completionNotes = input.completionNotes;
    if (
      isManager &&
      input.assignedToUserId &&
      input.assignedToUserId !== doc.assignedToUserId.toString()
    ) {
      this.assertValidId(input.assignedToUserId);
      const target = await UserModel.findOne({
        _id: input.assignedToUserId,
        role: mongoose.trusted({ $in: ['FIELD_EXECUTIVE', 'EXECUTIVE', 'MEMBER', 'USER'] }),
        status: 'ACTIVE',
        managerId: doc.managerId,
      })
        .lean()
        .exec();
      if (!target)
        throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Sub-Executive is not in this Manager team.');
      set.assignedToUserId = target._id;
      set.previousAssigneeId = doc.assignedToUserId;
      set.status = 'ASSIGNED';
    }
    for (const key of ['scheduledAt', 'dueAt']) {
      const value = input[key as 'scheduledAt' | 'dueAt'];
      if (value !== undefined) set[key] = value ? new Date(value) : null;
    }
    if (input.instructions !== undefined) set.instructions = input.instructions;
    if (input.priority) set.priority = input.priority;
    const updated = await WorkAssignmentModel.findByIdAndUpdate(id, { $set: set }, { new: true })
      .lean()
      .exec();
    if (!updated) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Work assignment not found.');
    if (set.assignedToUserId) {
      const assignee = await UserModel.findById(set.assignedToUserId)
        .select('displayName')
        .lean()
        .exec();
      await SavedLeadModel.findByIdAndUpdate(doc.leadId, {
        $set: {
          assignedToUserId: set.assignedToUserId,
          assignedPerson: assignee?.displayName ?? 'Sub-Executive',
          assignedManagerId: doc.managerId,
          assignedByUserId: new Types.ObjectId(userId),
          assignedAt: new Date(),
          lastActivityAt: new Date(),
        },
      }).exec();
    }
    const activityType = set.assignedToUserId ? 'REASSIGNED' : 'STATUS_CHANGED';
    await LeadActivityModel.create({
      leadId: doc.leadId,
      userId,
      activityType,
      title: set.assignedToUserId
        ? 'Work reassigned to Sub-Executive'
        : `Work status changed to ${updated.status}`,
      description: input.completionNotes ?? '',
      oldValue: doc.status,
      newValue: updated.status,
      occurredAt: new Date(),
      metadata: { workAssignmentId: id },
    });
    return (
      (await this.listWorkAssignments(userId, role, { leadId: doc.leadId.toString() })).find(
        (item) => item.id === id,
      ) ??
      (await this.listWorkAssignments('' + userId, role, { leadId: doc.leadId.toString() })).find(
        (item) => item.id === id,
      )!
    );
  }

  private serializeWorkAssignment(
    doc: any,
    leads: Map<string, any>,
    users: Map<string, any>,
  ): WorkAssignment {
    const snapshot = leads.get(String(doc.leadId))?.businessSnapshot as
      Record<string, unknown> | undefined;
    const user = (id: unknown) => users.get(String(id));
    return {
      id: String(doc._id),
      leadId: String(doc.leadId),
      leadName: (snapshot?.name as string) ?? undefined,
      managerId: String(doc.managerId),
      managerName: user(doc.managerId)?.displayName,
      assignedToUserId: String(doc.assignedToUserId),
      assignedToName: user(doc.assignedToUserId)?.displayName,
      assignedByUserId: String(doc.assignedByUserId),
      assignedByName: user(doc.assignedByUserId)?.displayName,
      type: doc.type,
      status: doc.status,
      priority: doc.priority,
      scheduledAt: doc.scheduledAt?.toISOString?.() ?? null,
      dueAt: doc.dueAt?.toISOString?.() ?? null,
      instructions: doc.instructions ?? '',
      completionNotes: doc.completionNotes ?? null,
      previousAssigneeId: doc.previousAssigneeId ? String(doc.previousAssigneeId) : null,
      completedAt: doc.completedAt?.toISOString?.() ?? null,
      createdAt: doc.createdAt.toISOString(),
      updatedAt: doc.updatedAt.toISOString(),
    };
  }

  public async getOverviewStats(userId: string, role: string): Promise<LeadOverviewStats> {
    const scopeQuery: Record<string, unknown> = {};
    const validUserId = userId && Types.ObjectId.isValid(userId) ? new Types.ObjectId(userId) : null;
    let teamUserIds: Types.ObjectId[] = [];
    const normRole = normalizeUserRole(role);

    if (normRole === 'MANAGER') {
      const [subExecutives, managerTeams] = await Promise.all([
        validUserId
          ? UserModel.find({ managerId: validUserId }).select('_id').lean().exec()
          : [],
        validUserId
          ? FieldOpsTeamModel.find({ managerId: validUserId }).select('_id').lean().exec()
          : [],
      ]);
      const subExecIds = subExecutives.map((e) => e._id);
      teamUserIds = validUserId ? [validUserId, ...subExecIds] : subExecIds;
      const teamIds = managerTeams.map((t) => t._id);

      scopeQuery.$or = [
        { userId: { $in: teamUserIds } },
        { assignedToUserId: { $in: teamUserIds } },
        { assignedManagerId: validUserId },
        { teamId: { $in: teamIds } },
        { 'supportingExecutives.userId': { $in: teamUserIds } },
        { assignedToUserId: null },
      ];
    } else if (normRole === 'MEMBER') {
      if (validUserId) {
        scopeQuery.$or = [
          { assignedToUserId: validUserId },
          { 'supportingExecutives.userId': validUserId },
          { userId: validUserId },
        ];
      }
    } else if (normRole !== 'ADMIN') {
      if (validUserId) {
        scopeQuery.$or = [
          { userId: validUserId },
          { assignedToUserId: validUserId },
        ];
      }
    }

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    try {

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
          status: mongoose.trusted({
            $in: [
              'NEW',
              'CONTACTED',
              'INTERESTED',
              'FOLLOW_UP',
              'QUALIFIED',
              'CONVERTED',
              'PROPOSAL',
              'OPEN',
              'ACTIVE',
            ],
          }),
        }).exec(),
        SavedLeadModel.countDocuments({ ...scopeQuery, status: 'WON' }).exec(),
        SavedLeadModel.countDocuments({ ...scopeQuery, status: 'LOST' }).exec(),
        LeadFollowUpModel.countDocuments({
          ...(normRole === 'MEMBER'
            ? (validUserId ? { assignedToUserId: validUserId } : {})
            : normRole === 'MANAGER'
              ? (teamUserIds.length > 0 ? { assignedToUserId: { $in: teamUserIds } } : {})
              : {}),
          status: 'PENDING',
          dueAt: { $gte: startOfToday, $lte: endOfToday },
        }).exec(),
        LeadFollowUpModel.countDocuments({
          ...(normRole === 'MEMBER'
            ? (validUserId ? { assignedToUserId: validUserId } : {})
            : normRole === 'MANAGER'
              ? (teamUserIds.length > 0 ? { assignedToUserId: { $in: teamUserIds } } : {})
              : {}),
          status: 'PENDING',
          dueAt: { $lt: startOfToday },
        }).exec(),
        SavedLeadModel.aggregate<{ _id: string; count: number }>([
          ...(Object.keys(scopeQuery).length > 0 ? [{ $match: scopeQuery }] : []),
          { $group: { _id: '$stage', count: { $sum: 1 } } },
        ]).exec(),
        SavedLeadModel.aggregate<{ _id: string; count: number }>([
          ...(Object.keys(scopeQuery).length > 0 ? [{ $match: scopeQuery }] : []),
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
    } catch (err) {
      console.error('[LeadService.getOverviewStats] Error calculating stats:', err);
      return {
        totalLeads: 0,
        unassignedLeads: 0,
        assignedLeads: 0,
        activeLeads: 0,
        followUpsDueToday: 0,
        overdueFollowUps: 0,
        wonLeads: 0,
        lostLeads: 0,
        leadsByStage: {},
        leadsByPriority: {},
      };
    }
  }

  public async getPerformance(userId?: string, role?: string): Promise<LeadPerformanceStats[]> {
    const normRole = role ? normalizeUserRole(role) : undefined;
    let userQuery: Record<string, unknown> = {
      role: mongoose.trusted({
        $in: ['MEMBER', 'FIELD_EXECUTIVE', 'EXECUTIVE', 'MANAGER', 'LEAD_EXECUTIVE_MANAGER', 'ADMIN'],
      }),
      status: 'ACTIVE',
    };

    if (normRole === 'MANAGER' && userId && Types.ObjectId.isValid(userId)) {
      userQuery = {
        managerId: new Types.ObjectId(userId),
        role: mongoose.trusted({ $in: ['MEMBER', 'FIELD_EXECUTIVE', 'EXECUTIVE'] }),
        status: 'ACTIVE',
      };
    }

    const executives = await UserModel.find(userQuery).sort({ displayName: 1 }).lean().exec();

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
            status: mongoose.trusted({
              $in: [
                'NEW',
                'CONTACTED',
                'INTERESTED',
                'FOLLOW_UP',
                'QUALIFIED',
                'CONVERTED',
                'PROPOSAL',
                'OPEN',
                'ACTIVE',
              ],
            }),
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
        const estimatedWonValue = wonDocs.reduce((acc, doc) => acc + (doc.estimatedValue ?? 0), 0);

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

  public async getExecutives(
    actorId?: string,
    actorRole?: string,
  ): Promise<
    Array<{ id: string; displayName: string; email: string; role: string; activeLeads: number }>
  > {
    const userQuery: Record<string, unknown> = { status: 'ACTIVE' };
    const normRole = actorRole ? normalizeUserRole(actorRole) : undefined;

    if (normRole === 'MANAGER' && actorId && Types.ObjectId.isValid(actorId)) {
      userQuery.role = mongoose.trusted({ $in: ['MEMBER', 'FIELD_EXECUTIVE', 'EXECUTIVE'] });
      userQuery.managerId = new Types.ObjectId(actorId);
    } else {
      userQuery.role = mongoose.trusted({
        $in: [
          'MEMBER',
          'FIELD_EXECUTIVE',
          'EXECUTIVE',
          'MANAGER',
          'LEAD_EXECUTIVE_MANAGER',
          'ADMIN',
        ],
      });
    }

    const users = await UserModel.find(userQuery).sort({ displayName: 1 }).lean().exec();

    const counts = users.length
      ? await SavedLeadModel.aggregate<{ _id: Types.ObjectId; count: number }>([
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
      title: 'Added a note',
      description: body,
      occurredAt: new Date(),
    });
    await SavedLeadModel.updateOne({ _id: id }, { $set: { lastActivityAt: new Date() } });
  }

  public async addTag(userId: string, id: string, name: string): Promise<void> {
    await this.assertLead(userId, id);
    await LeadTagModel.findOneAndUpdate(
      { savedLeadId: id, name },
      { $setOnInsert: { savedLeadId: id, userId, name } },
      { upsert: true },
    );
    await SavedLeadModel.updateOne({ _id: id }, { $set: { lastActivityAt: new Date() } });
  }

  public async delete(userId: string, id: string): Promise<void> {
    const lead = await SavedLeadModel.findOne({ _id: id }).lean().exec();
    if (!lead) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');
    const user = await UserModel.findById(userId).lean().exec();
    const normRole = normalizeUserRole(user?.role || 'MEMBER');
    if (normRole !== 'ADMIN' && lead.userId.toString() !== userId)
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'Cannot delete this lead.');

    await Promise.all([
      SavedLeadModel.deleteOne({ _id: id }),
      LeadNoteModel.deleteMany({ savedLeadId: id }),
      LeadTagModel.deleteMany({ savedLeadId: id }),
      LeadActivityModel.deleteMany({ leadId: id }),
      LeadVisitModel.deleteMany({ leadId: id }),
      LeadAssignmentModel.deleteMany({ leadId: id }),
      LeadFollowUpModel.deleteMany({ leadId: id }),
    ]);
  }

  private async findLeadWithAuth(userId: string, role: string, id: string) {
    const lead = await SavedLeadModel.findById(id).lean().exec();
    if (!lead) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');

    const normRole = normalizeUserRole(role);
    if (normRole === 'ADMIN') return lead;

    if (normRole === 'MANAGER') {
      if (
        !lead.assignedToUserId ||
        lead.userId.toString() === userId ||
        lead.assignedToUserId.toString() === userId ||
        lead.assignedByUserId?.toString() === userId ||
        lead.assignedManagerId?.toString() === userId
      ) {
        return lead;
      }
      if (lead.teamId) {
        const team = await FieldOpsTeamModel.findOne({
          _id: lead.teamId,
          managerId: new Types.ObjectId(userId),
        })
          .lean()
          .exec();
        if (team) return lead;
      }
      const subExecutives = await UserModel.find({ managerId: new Types.ObjectId(userId) })
        .select('_id')
        .lean()
        .exec();
      const subExecIds = new Set(subExecutives.map((e) => e._id.toString()));
      if (lead.assignedToUserId && subExecIds.has(lead.assignedToUserId.toString())) return lead;
      if (subExecIds.has(lead.userId.toString())) return lead;
      if (lead.supportingExecutives?.some((se: any) => subExecIds.has(se.userId.toString()))) return lead;
      throw new AppError(403, 'FORBIDDEN', 'Access denied to this lead.');
    }

    if (normRole === 'MEMBER') {
      const isSupporting = lead.supportingExecutives?.some((se: any) => se.userId.toString() === userId);
      if (
        lead.assignedToUserId?.toString() === userId ||
        isSupporting ||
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

  private async assertLead(userId: string, id: string): Promise<void> {
    this.assertValidId(id);
    const user = await UserModel.findById(userId).lean().exec();
    await this.findLeadWithAuth(userId, user?.role || 'MEMBER', id);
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
      source?: string;
      locationSource?: string;
      assignedPerson?: string | null;
      teamId?: Types.ObjectId | null;
      teamName?: string | null;
      assignedToUserId?: Types.ObjectId | null;
      assignedToName?: string | null;
      assignedToEmail?: string | null;
      assignedManagerId?: Types.ObjectId | null;
      assignedManagerName?: string | null;
      supportingExecutives?: Array<{
        userId: Types.ObjectId;
        role?: string;
        addedAt?: Date;
        addedBy?: Types.ObjectId | null;
      }>;
      approvalStatus?: string | null;
      approvedAt?: Date | null;
      approvedByUserId?: Types.ObjectId | null;
      approvedByName?: string | null;
      managerReviewNotes?: string | null;
      assignedByUserId?: Types.ObjectId | null;
      assignedByName?: string | null;
      assignedAt?: Date | null;
      createdByUserId?: Types.ObjectId | null;
      createdByName?: string | null;
      followUpAt?: Date | null;
      nextFollowUpAt?: Date | null;
      lastActivityAt?: Date | null;
      lastContactedAt?: Date | null;
      estimatedValue?: number | null;
      createdAt?: Date | string | null;
      updatedAt?: Date | string | null;
    },
    notes: Array<{ _id: Types.ObjectId; body: string; createdAt: Date }>,
    tags: Array<{ _id: Types.ObjectId; name: string }>,
  ): SavedLead {
    const rawSnap =
      lead.businessSnapshot && typeof lead.businessSnapshot === 'object'
        ? (lead.businessSnapshot as Record<string, unknown>)
        : {};

    const fallbackProviderId = String(
      rawSnap.providerId ||
        rawSnap.id ||
        (lead as { providerPlaceId?: string }).providerPlaceId ||
        lead._id.toString(),
    );

    const safeParseResult = businessResultSchema.safeParse(rawSnap);
    const business: BusinessResult = safeParseResult.success
      ? safeParseResult.data
      : businessResultSchema.parse({
          id: String(rawSnap.id || fallbackProviderId),
          provider: rawSnap.provider || (lead as { provider?: string }).provider || 'MANUAL',
          providerId: fallbackProviderId,
          name: String(rawSnap.name || lead.assignedPerson || 'Client Lead'),
          category: String(rawSnap.category || 'Field Client'),
          type: String(rawSnap.type || 'Client Account'),
          scale: rawSnap.scale || 'Unknown',
          phone: rawSnap.phone || null,
          mobile: rawSnap.mobile || null,
          website: rawSnap.website || null,
          email: rawSnap.email || null,
          openingHours: null,
          address:
            rawSnap.address && typeof rawSnap.address === 'object'
              ? rawSnap.address
              : { fullAddress: 'Client Location', city: 'Local' },
          latitude: typeof rawSnap.latitude === 'number' ? rawSnap.latitude : 0,
          longitude: typeof rawSnap.longitude === 'number' ? rawSnap.longitude : 0,
          distanceMeters: typeof rawSnap.distanceMeters === 'number' ? rawSnap.distanceMeters : 0,
          leadScore: typeof rawSnap.leadScore === 'number' ? rawSnap.leadScore : 60,
          dataQuality: typeof rawSnap.dataQuality === 'number' ? rawSnap.dataQuality : 80,
          crmStatus: rawSnap.crmStatus || lead.status || 'NEW',
          notes: rawSnap.notes || '',
          tags: Array.isArray(rawSnap.tags) ? rawSnap.tags : [],
          source: rawSnap.source || lead.source || 'manual',
        });

    return {
      id: lead._id.toString(),
      business,
      status: (lead.status ?? 'NEW') as SavedLead['status'],
      stage: (lead.stage ?? 'NEW') as SavedLead['stage'],
      priority: (lead.priority ?? 'MEDIUM') as SavedLead['priority'],
      source: (lead.source ?? 'manual') as SavedLead['source'],
      locationSource: (lead.locationSource ?? 'manual_pin') as SavedLead['locationSource'],
      assignedPerson: lead.assignedPerson ?? lead.assignedToName ?? null,
      teamId: lead.teamId?.toString() ?? null,
      teamName: lead.teamName ?? null,
      assignedToUserId: lead.assignedToUserId?.toString() ?? null,
      assignedToName: lead.assignedToName ?? null,
      assignedToEmail: lead.assignedToEmail ?? null,
      assignedManagerId: lead.assignedManagerId?.toString() ?? null,
      assignedManagerName: lead.assignedManagerName ?? null,
      supportingExecutives:
        lead.supportingExecutives?.map((se) => ({
          userId: se.userId.toString(),
          role: se.role ?? 'MEMBER',
          addedAt: se.addedAt instanceof Date ? se.addedAt.toISOString() : undefined,
          addedBy: se.addedBy ? se.addedBy.toString() : null,
        })) ?? [],
      approvalStatus: (lead.approvalStatus ?? 'NONE') as SavedLead['approvalStatus'],
      approvedAt: lead.approvedAt?.toISOString() ?? null,
      approvedByUserId: lead.approvedByUserId?.toString() ?? null,
      approvedByName: lead.approvedByName ?? null,
      managerReviewNotes: lead.managerReviewNotes ?? null,
      assignedByUserId: lead.assignedByUserId?.toString() ?? null,
      assignedByName: lead.assignedByName ?? null,
      assignedAt: lead.assignedAt?.toISOString() ?? null,
      createdByUserId: lead.createdByUserId?.toString() ?? null,
      createdByName: lead.createdByName ?? null,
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
      createdAt:
        lead.createdAt instanceof Date
          ? lead.createdAt.toISOString()
          : typeof lead.createdAt === 'string' && lead.createdAt.trim()
            ? lead.createdAt
            : (lead as { updatedAt?: Date | string }).updatedAt instanceof Date
              ? ((lead as { updatedAt?: Date }).updatedAt as Date).toISOString()
              : new Date().toISOString(),
    };
  }

  private async getManagerTeamIds(managerUserId: string): Promise<Types.ObjectId[]> {
    const teams = await FieldOpsTeamModel.find({ managerId: new Types.ObjectId(managerUserId) })
      .select('_id')
      .lean()
      .exec();
    return teams.map((t) => t._id);
  }

  private async getManagerTeamUserIds(managerUserId: string): Promise<Types.ObjectId[]> {
    const managerId = new Types.ObjectId(managerUserId);
    const teamIds = await this.getManagerTeamIds(managerUserId);
    const users = await UserModel.find({
      $or: [
        { managerId },
        { teamId: { $in: teamIds } },
      ],
    })
      .select('_id')
      .lean()
      .exec();
    const idSet = new Set<string>([managerUserId]);
    users.forEach((u) => idSet.add(u._id.toString()));
    return Array.from(idSet).map((id) => new Types.ObjectId(id));
  }
}
