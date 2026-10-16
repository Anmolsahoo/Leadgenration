import { randomBytes } from 'node:crypto';
import {
  normalizeUserRole,
  type AccessCode,
  type AccessCodeCreated,
  type ActivityLog,
  type AttendanceRecord,
  type CheckoutVisitRequest,
  type DateFieldVisitStats,
  type CompleteFieldVisitRequest,
  type CreateAccessCodeRequest,
  type CreateFieldExecutiveRequest,
  type CreateFieldVisitRequest,
  type CreateManagerRequest,
  type CreateTeamRequest,
  type ActionPlanItem,
  type AddActionPlanRequest,
  type CompleteActionPlanRequest,
  type RescheduleActionPlanRequest,
  type FieldOpManager,
  type FieldVisit,
  type FieldVisitStats,
  type LoadRequirementItem,
  type MonthVisitSummary,
  type StartVisitRequest,
  type Team,
  type UpdateActiveVisitRequest,
  type UpdateManagerRequest,
  type UpdateTeamRequest,
  type UploadAttachmentRequest,
  type VisitAttachment,
  type VisitAttachmentCategory,
  type VisitAttachmentStorageProvider,
  type PresignAttachmentUploadRequest,
  type PresignAttachmentUploadResponse,
} from '@leadsphere/contracts';
import mongoose, { Types, isValidObjectId } from 'mongoose';
import { AppError } from '../../shared/errors/app-error.js';
import { env } from '../../config/env.js';
import { UserModel } from '../users/user.model.js';
import { AccessCodeModel } from './access-code.model.js';
import { FieldVisitModel } from './field-visit.model.js';
import { AttendanceModel } from './attendance.model.js';
import { FieldOpsTeamModel } from './team.model.js';
import { ActivityLogModel } from './activity-log.model.js';
import { VisitAttachmentModel } from './visit-attachment.model.js';
import { SavedLeadModel } from '../leads/saved-lead.model.js';
import { createStorageService, type AttachmentStorageService } from '../storage/index.js';


async function hashCode(code: string): Promise<string> {
  const { default: argon2 } = await import('argon2');
  return argon2.hash(code, {
    type: argon2.argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });
}

async function verifyCode(hash: string, code: string): Promise<boolean> {
  try {
    const { default: argon2 } = await import('argon2');
    return await argon2.verify(hash, code);
  } catch {
    return false;
  }
}

async function hashPassword(password: string): Promise<string> {
  const { default: argon2 } = await import('argon2');
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });
}

function generateRawCode(prefix = 'LS'): string {
  const rand = randomBytes(4).toString('hex').toUpperCase();
  return `${prefix}-${rand}`;
}

interface VisitDoc {
  _id: Types.ObjectId | string;
  visitId?: string | null;
  leadId?: Types.ObjectId | string | null;
  sourceLeadVisitId?: Types.ObjectId | string | null;
  sourceLeadFollowUpId?: Types.ObjectId | string | null;
  clientName?: string | null;
  clientCompany?: string | null;
  clientPhone?: string | null;
  clientAddress?: string | null;
  executiveId: Types.ObjectId | string;
  teamId?: Types.ObjectId | string | null;
  managerId?: Types.ObjectId | string | null;
  scheduledDate: string;
  scheduledTime?: string | null;
  checkInTime?: Date | string | null;
  checkOutTime?: Date | string | null;
  durationMinutes?: number | null;
  status: string;
  purpose?: string;
  notes?: string;
  clientRequirements?: string;
  loadRequirements?: LoadRequirementItem[];
  discussionNotes?: string;
  clientFeedback?: string;
  outcome?: string;
  nextAction?: string;
  followUpDate?: string | null;
  actionPlans?: Array<{
    id: string;
    actionType: string;
    title: string;
    dueAt: string;
    priority: string;
    status: string;
    notes?: string;
    assignedToUserId?: Types.ObjectId | string | null;
    assignedToUserName?: string;
    completedAt?: Date | string | null;
    completionNotes?: string;
    rescheduledFrom?: string | null;
    rescheduleReason?: string;
    createdAt?: Date | string;
  }>;
  nextActionType?: string | null;
  nextActionDueAt?: Date | string | null;
  nextActionPriority?: string | null;
  nextActionStatus?: string | null;
  summary?: string;
  visitAddress?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  completedAt?: Date | string | null;
  completionNotes?: string;
  approvedAt?: Date | string | null;
  approvedBy?: Types.ObjectId | string | null;
  hiddenFromVisitsList?: boolean;
  createdBy: Types.ObjectId | string;
  createdAt: Date | string;
}

interface VisitAttachmentDoc {
  _id: Types.ObjectId | string;
  visitId: Types.ObjectId | string;
  name: string;
  category: VisitAttachmentCategory;
  mimeType: string;
  size: number;
  storageProvider?: VisitAttachmentStorageProvider;
  storageKey?: string;
  url?: string;
  dataUrl?: string;
  uploadedBy: Types.ObjectId | string;
  uploadedByName?: string;
  createdAt: Date | string;
}

interface TeamDoc {
  _id: Types.ObjectId | string;
  name: string;
  code: string;
  managerId: Types.ObjectId | string;
  description?: string | null;
  status: string;
  createdAt: Date | string;
}

interface ManagerUserDoc {
  _id: Types.ObjectId | string;
  email: string;
  displayName: string;
  phone?: string | null;
  employeeId?: string | null;
  status: string;
  teamId?: Types.ObjectId | string | null;
  managerId?: Types.ObjectId | string | null;
  createdAt: Date | string;
}

interface AccessCodeDoc {
  _id: Types.ObjectId | string;
  displayIdentifier: string;
  assignedTo: Types.ObjectId | string;
  assignedType: string;
  status: string;
  expiresAt?: Date | string | null;
  lastUsedAt?: Date | string | null;
  createdAt: Date | string;
  hashedCode?: string;
  lockedUntil?: Date | string | null;
  failedAttempts?: number;
}

interface ActivityLogDoc {
  _id: Types.ObjectId | string;
  visitId: Types.ObjectId | string;
  action: string;
  performedBy: Types.ObjectId | string;
  performedByRole: string;
  targetUserId?: Types.ObjectId | string | null;
  previousValue?: string | null;
  newValue?: string | null;
  notes?: string;
  visitDate: string;
  createdAt: Date | string;
}

interface AttendanceDoc {
  _id: Types.ObjectId | string;
  userId: Types.ObjectId | string;
  userName: string;
  userRole: string;
  date: string;
  checkInTime: Date | string;
  checkInNotes?: string;
  checkOutTime?: Date | string | null;
  checkOutNotes?: string;
  durationMinutes?: number | null;
  status: 'CHECKED_IN' | 'CHECKED_OUT';
  createdAt?: Date | string;
}

function serializeAttendance(doc: AttendanceDoc): AttendanceRecord {
  return {
    id: doc._id.toString(),
    userId: doc.userId.toString(),
    userName: doc.userName,
    userRole: doc.userRole,
    date: doc.date,
    checkInTime: new Date(doc.checkInTime).toISOString(),
    checkInNotes: doc.checkInNotes || '',
    checkOutTime: doc.checkOutTime ? new Date(doc.checkOutTime).toISOString() : null,
    checkOutNotes: doc.checkOutNotes || '',
    durationMinutes: doc.durationMinutes ?? null,
    status: doc.status,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
  };
}

function serializeAttachment(doc: VisitAttachmentDoc, resolvedUrl?: string): VisitAttachment {
  return {
    id: doc._id.toString(),
    visitId: doc.visitId.toString(),
    name: doc.name,
    category: doc.category,
    mimeType: doc.mimeType,
    size: doc.size,
    url: resolvedUrl || doc.url || undefined,
    storageKey: doc.storageKey || undefined,
    storageProvider: doc.storageProvider || (doc.dataUrl ? 'DATA_URL' : 'CLOUDFLARE_R2'),
    dataUrl: doc.dataUrl,
    uploadedBy: doc.uploadedBy.toString(),
    uploadedByName: doc.uploadedByName ?? '',
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}

function serializeVisit(
  doc: VisitDoc,
  extra?: {
    leadName?: string | undefined;
    leadStage?: string | undefined;
    leadStatus?: string | undefined;
    leadPriority?: string | undefined;
    executiveName?: string | undefined;
    executiveEmail?: string | undefined;
    teamName?: string | undefined;
    managerName?: string | undefined;
    approvedByName?: string | undefined;
    attachmentCount?: number | undefined;
    attachments?: VisitAttachment[] | undefined;
  },
): FieldVisit {
  return {
    id: doc._id.toString(),
    visitId: doc.visitId ?? `VIS-${doc._id.toString().slice(-4).toUpperCase()}`,
    leadId: doc.leadId ? doc.leadId.toString() : null,
    sourceLeadVisitId: doc.sourceLeadVisitId ? doc.sourceLeadVisitId.toString() : null,
    sourceLeadFollowUpId: doc.sourceLeadFollowUpId ? doc.sourceLeadFollowUpId.toString() : null,
    leadName: extra?.leadName ?? doc.clientName ?? undefined,
    leadStage: extra?.leadStage,
    leadStatus: extra?.leadStatus,
    leadPriority: extra?.leadPriority,
    clientName: doc.clientName ?? undefined,
    clientCompany: doc.clientCompany ?? undefined,
    clientPhone: doc.clientPhone ?? undefined,
    clientAddress: doc.clientAddress ?? undefined,
    executiveId: doc.executiveId.toString(),
    executiveName: extra?.executiveName,
    executiveEmail: extra?.executiveEmail,
    teamId: doc.teamId ? doc.teamId.toString() : null,
    teamName: extra?.teamName,
    managerId: doc.managerId ? doc.managerId.toString() : null,
    managerName: extra?.managerName,
    scheduledDate: doc.scheduledDate,
    scheduledTime: doc.scheduledTime ?? null,
    checkInTime: doc.checkInTime ? new Date(doc.checkInTime).toISOString() : null,
    checkOutTime: doc.checkOutTime ? new Date(doc.checkOutTime).toISOString() : null,
    durationMinutes: doc.durationMinutes ?? null,
    status: doc.status as FieldVisit['status'],
    purpose: doc.purpose ?? '',
    notes: doc.notes ?? '',
    clientRequirements: doc.clientRequirements ?? '',
    loadRequirements: doc.loadRequirements ?? [],
    discussionNotes: doc.discussionNotes ?? '',
    clientFeedback: doc.clientFeedback ?? '',
    outcome: doc.outcome ?? '',
    nextAction: doc.nextAction ?? '',
    followUpDate: doc.followUpDate ?? null,
    summary: doc.summary ?? '',
    visitAddress: doc.visitAddress ?? null,
    latitude: doc.latitude ?? null,
    longitude: doc.longitude ?? null,
    completedAt: doc.completedAt ? new Date(doc.completedAt).toISOString() : null,
    completionNotes: doc.completionNotes ?? '',
    approvedAt: doc.approvedAt ? new Date(doc.approvedAt).toISOString() : null,
    approvedBy: doc.approvedBy ? doc.approvedBy.toString() : null,
    approvedByName: extra?.approvedByName,
    attachmentCount: extra?.attachmentCount ?? 0,
    attachments: extra?.attachments ?? [],
    actionPlans: (doc.actionPlans || []).map((ap) => ({
      id: ap.id,
      actionType: ap.actionType as ActionPlanItem['actionType'],
      title: ap.title || '',
      dueAt: ap.dueAt,
      priority: (ap.priority || 'MEDIUM') as ActionPlanItem['priority'],
      status: (ap.status || 'PENDING') as ActionPlanItem['status'],
      notes: ap.notes || undefined,
      assignedToUserId: ap.assignedToUserId ? ap.assignedToUserId.toString() : undefined,
      assignedToUserName: ap.assignedToUserName || undefined,
      completedAt: ap.completedAt ? new Date(ap.completedAt).toISOString() : null,
      completionNotes: ap.completionNotes || undefined,
      rescheduledFrom: ap.rescheduledFrom || null,
      rescheduleReason: ap.rescheduleReason || undefined,
      createdAt: ap.createdAt ? new Date(ap.createdAt).toISOString() : new Date().toISOString(),
    })),
    nextActionType: (doc.nextActionType as ActionPlanItem['actionType']) || undefined,
    nextActionDueAt: doc.nextActionDueAt ? new Date(doc.nextActionDueAt).toISOString() : null,
    nextActionPriority: (doc.nextActionPriority as ActionPlanItem['priority']) || undefined,
    nextActionStatus: (doc.nextActionStatus as ActionPlanItem['status']) || undefined,
    hiddenFromVisitsList: doc.hiddenFromVisitsList ?? false,
    createdBy: doc.createdBy.toString(),
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}

function serializeTeam(
  doc: TeamDoc,
  managerUser?: ManagerUserDoc | null,
  executiveCount = 0,
): Team {
  return {
    id: doc._id.toString(),
    name: doc.name,
    code: doc.code,
    managerId: doc.managerId.toString(),
    managerName: managerUser?.displayName,
    managerEmail: managerUser?.email,
    description: doc.description ?? null,
    status: doc.status as Team['status'],
    executiveCount,
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}

function serializeManager(doc: ManagerUserDoc, teamCount = 0, executiveCount = 0): FieldOpManager {
  return {
    id: doc._id.toString(),
    email: doc.email,
    displayName: doc.displayName,
    phone: doc.phone ?? null,
    employeeId: doc.employeeId ?? null,
    status: doc.status as 'ACTIVE' | 'SUSPENDED' | 'DELETED',
    teamCount,
    executiveCount,
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}

function serializeAccessCode(doc: AccessCodeDoc, user?: ManagerUserDoc | null): AccessCode {
  return {
    id: doc._id.toString(),
    displayIdentifier: doc.displayIdentifier,
    assignedTo: doc.assignedTo.toString(),
    assignedToName: user?.displayName,
    assignedToEmail: user?.email,
    assignedType: doc.assignedType as 'MANAGER' | 'FIELD_EXECUTIVE',
    status: doc.status as 'ACTIVE' | 'REVOKED' | 'EXPIRED',
    expiresAt: doc.expiresAt ? new Date(doc.expiresAt).toISOString() : null,
    lastUsedAt: doc.lastUsedAt ? new Date(doc.lastUsedAt).toISOString() : null,
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}

function serializeActivityLog(
  doc: ActivityLogDoc,
  performer?: ManagerUserDoc | null,
  target?: ManagerUserDoc | null,
): ActivityLog {
  return {
    id: doc._id.toString(),
    visitId: doc.visitId.toString(),
    action: doc.action as ActivityLog['action'],
    performedBy: doc.performedBy.toString(),
    performedByName: performer?.displayName,
    performedByRole: doc.performedByRole,
    targetUserId: doc.targetUserId ? doc.targetUserId.toString() : null,
    targetUserName: target?.displayName,
    previousValue: doc.previousValue ?? null,
    newValue: doc.newValue ?? null,
    notes: doc.notes ?? '',
    visitDate: doc.visitDate,
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}

function escapeRegex(text: string): string {
  return text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
}

export class FieldOpsService {
  private readonly storage: AttachmentStorageService;

  constructor(storageService?: AttachmentStorageService) {
    this.storage =
      storageService ??
      createStorageService({
        CLOUDINARY_CLOUD_NAME: env.CLOUDINARY_CLOUD_NAME,
        CLOUDINARY_API_KEY: env.CLOUDINARY_API_KEY,
        CLOUDINARY_API_SECRET: env.CLOUDINARY_API_SECRET,
        CLOUDINARY_UPLOAD_PRESET: env.CLOUDINARY_UPLOAD_PRESET,
        CLOUDFLARE_R2_ACCOUNT_ID: env.CLOUDFLARE_R2_ACCOUNT_ID,
        CLOUDFLARE_R2_ACCESS_KEY_ID: env.CLOUDFLARE_R2_ACCESS_KEY_ID,
        CLOUDFLARE_R2_SECRET_ACCESS_KEY: env.CLOUDFLARE_R2_SECRET_ACCESS_KEY,
        CLOUDFLARE_R2_BUCKET_NAME: env.CLOUDFLARE_R2_BUCKET_NAME,
        CLOUDFLARE_R2_PUBLIC_URL: env.CLOUDFLARE_R2_PUBLIC_URL,
        API_URL: env.API_URL,
      });

    void this.cleanupDuplicateVisits().catch((err) =>
      console.warn('[FieldOpsService] Background cleanupDuplicateVisits error:', err),
    );
  }

  public async cleanupDuplicateVisits(): Promise<{ removedCount: number }> {
    try {
      const visits = await FieldVisitModel.find({}).sort({ updatedAt: -1, createdAt: -1 }).exec();
      const statusScore: Record<string, number> = {
        COMPLETED: 5,
        ACTIVE: 4,
        SCHEDULED: 3,
        PENDING: 2,
        PENDING_APPROVAL: 2,
        CANCELLED: 1,
      };

      const seenMap = new Map<string, (typeof visits)[0]>();
      const idsToRemove: Types.ObjectId[] = [];

      for (const v of visits) {
        const rawName = (v.clientName || '').trim();
        const normalizedName = rawName.toLowerCase();
        const leadIdStr = v.leadId ? v.leadId.toString() : '';
        const scheduledDateStr = (v.scheduledDate || '').trim();

        const keys: string[] = [];
        if (v.sourceLeadVisitId) {
          keys.push(`sourceLeadVisit:${v.sourceLeadVisitId.toString()}`);
        } else if (v.sourceLeadFollowUpId) {
          keys.push(`sourceLeadFollowUp:${v.sourceLeadFollowUpId.toString()}`);
        } else {
          // Manual visits without linked lead activity
          if (normalizedName && scheduledDateStr) {
            keys.push(`manualNameDate:${normalizedName}:${scheduledDateStr}`);
          }
          if (leadIdStr && scheduledDateStr) {
            keys.push(`manualLeadDate:${leadIdStr}:${scheduledDateStr}`);
          }
        }

        if (keys.length === 0) continue;

        let matchedExisting: (typeof visits)[0] | undefined;
        for (const k of keys) {
          if (seenMap.has(k)) {
            matchedExisting = seenMap.get(k);
            break;
          }
        }

        if (!matchedExisting) {
          for (const k of keys) {
            seenMap.set(k, v);
          }
        } else {
          const currentScore = statusScore[v.status] ?? 0;
          const existingScore = statusScore[matchedExisting.status] ?? 0;

          if (currentScore > existingScore) {
            idsToRemove.push(matchedExisting._id as Types.ObjectId);
            for (const k of keys) {
              seenMap.set(k, v);
            }
          } else {
            idsToRemove.push(v._id as Types.ObjectId);
          }
        }
      }

      if (idsToRemove.length > 0) {
        await FieldVisitModel.deleteMany({ _id: mongoose.trusted({ $in: idsToRemove }) }).exec();
        await ActivityLogModel.deleteMany({ visitId: mongoose.trusted({ $in: idsToRemove }) }).exec();
        await VisitAttachmentModel.deleteMany({ visitId: mongoose.trusted({ $in: idsToRemove }) }).exec();
        console.log(`[FieldOpsService] Cleaned up ${idsToRemove.length} duplicate field visits.`);
      }

      return { removedCount: idsToRemove.length };
    } catch (err) {
      console.warn('[FieldOpsService] Failed to cleanup duplicate visits:', err);
      return { removedCount: 0 };
    }
  }
  // ─── Managers ─────────────────────────────────────────────────────────────

  public async createManager(
    input: CreateManagerRequest,
    adminUserId: string,
  ): Promise<FieldOpManager & { rawCode: string }> {
    const passwordHash = await hashPassword(input.password);
    const employeeId = input.employeeId?.trim() ? input.employeeId.trim() : undefined;
    const phone = input.phone?.trim() ? input.phone.trim() : undefined;
    let doc: ManagerUserDoc;
    try {
      doc = await UserModel.create({
        email: input.email.trim().toLowerCase(),
        displayName: input.displayName.trim(),
        passwordHash,
        role: 'MANAGER',
        ...(phone ? { phone } : {}),
        ...(employeeId ? { employeeId } : {}),
        status: 'ACTIVE',
      });
    } catch (error: unknown) {
      const errStr = String(error);
      if (errStr.includes('employeeId')) {
        throw new AppError(
          409,
          'EMPLOYEE_ID_EXISTS',
          'A manager or user with this Employee ID already exists.',
        );
      }
      if ((error as { code?: number })?.code === 11_000) {
        throw new AppError(
          409,
          'EMAIL_ALREADY_REGISTERED',
          'A user with this email address already exists.',
        );
      }
      throw error;
    }

    const rawCode =
      input.accessCode?.trim() ||
      generateRawCode(input.employeeId ? `MGR-${input.employeeId.toUpperCase()}` : 'MGR');
    const hashedCode = await hashCode(rawCode);
    const displayIdentifier = rawCode;
    await AccessCodeModel.create({
      hashedCode,
      displayIdentifier,
      assignedTo: doc._id,
      assignedType: 'MANAGER',
      createdBy: new Types.ObjectId(adminUserId),
      status: 'ACTIVE',
    });

    return { ...serializeManager(doc), rawCode };
  }

  public async listManagers(): Promise<FieldOpManager[]> {
    const managers = (await UserModel.find({ role: mongoose.trusted({ $in: ['MANAGER', 'LEAD_EXECUTIVE_MANAGER'] }) })
      .sort({ displayName: 1 })
      .lean()
      .exec()) as unknown as ManagerUserDoc[];
    return Promise.all(
      managers.map(async (m) => {
        const [teamCount, executiveCount] = await Promise.all([
          FieldOpsTeamModel.countDocuments({ managerId: m._id, status: 'ACTIVE' }),
          UserModel.countDocuments({
            managerId: m._id,
            role: mongoose.trusted({ $in: ['MEMBER', 'FIELD_EXECUTIVE'] }),
            status: 'ACTIVE',
          }),
        ]);
        return serializeManager(m, teamCount, executiveCount);
      }),
    );
  }

  public async getManager(managerId: string): Promise<FieldOpManager> {
    if (!isValidObjectId(managerId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Manager not found.');
    const m = (await UserModel.findOne({
      _id: managerId,
      role: mongoose.trusted({ $in: ['MANAGER', 'LEAD_EXECUTIVE_MANAGER'] }),
    })
      .lean()
      .exec()) as unknown as ManagerUserDoc | null;
    if (!m) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Manager not found.');
    const [teamCount, executiveCount] = await Promise.all([
      FieldOpsTeamModel.countDocuments({ managerId: m._id, status: 'ACTIVE' }),
      UserModel.countDocuments({
        managerId: m._id,
        role: mongoose.trusted({ $in: ['MEMBER', 'FIELD_EXECUTIVE'] }),
        status: 'ACTIVE',
      }),
    ]);
    return serializeManager(m, teamCount, executiveCount);
  }

  public async updateManager(
    managerId: string,
    input: UpdateManagerRequest,
  ): Promise<FieldOpManager> {
    if (!isValidObjectId(managerId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Manager not found.');
    const updates: Record<string, unknown> = {};
    if (input.displayName !== undefined) updates.displayName = input.displayName.trim();
    if (input.phone !== undefined) updates.phone = input.phone?.trim() ?? null;
    if (input.employeeId !== undefined) updates.employeeId = input.employeeId?.trim() ?? null;
    if (input.status !== undefined) updates.status = input.status;

    let updated: ManagerUserDoc | null;
    try {
      updated = await UserModel.findOneAndUpdate(
        { _id: managerId, role: mongoose.trusted({ $in: ['MANAGER', 'LEAD_EXECUTIVE_MANAGER'] }) },
        { $set: updates },
        { new: true },
      )
        .lean()
        .exec();
    } catch (error: unknown) {
      const errStr = String(error);
      if (errStr.includes('employeeId')) {
        throw new AppError(
          409,
          'EMPLOYEE_ID_EXISTS',
          'A manager or user with this Employee ID already exists.',
        );
      }
      throw error;
    }

    if (!updated) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Manager not found.');

    const [teamCount, executiveCount] = await Promise.all([
      FieldOpsTeamModel.countDocuments({ managerId: updated._id, status: 'ACTIVE' }),
      UserModel.countDocuments({
        managerId: updated._id,
        role: mongoose.trusted({ $in: ['MEMBER', 'FIELD_EXECUTIVE'] }),
        status: 'ACTIVE',
      }),
    ]);
    return serializeManager(updated, teamCount, executiveCount);
  }

  public async disableManager(managerId: string): Promise<FieldOpManager> {
    return this.updateManager(managerId, { status: 'SUSPENDED' });
  }

  public async resetUserPassword(
    userId: string,
    newPassword: string,
    actorId: string,
    actorRole: string,
  ): Promise<void> {
    if (!isValidObjectId(userId)) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'User not found.');
    const user = await UserModel.findById(userId).exec();
    if (!user) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'User not found.');

    const normRole = normalizeUserRole(actorRole);
    if (normRole === 'MANAGER') {
      const isMember = user.role === 'MEMBER' || user.role === 'FIELD_EXECUTIVE';
      if (user.managerId?.toString() !== actorId || !isMember) {
        throw new AppError(
          403,
          'INSUFFICIENT_PERMISSIONS',
          "You can only reset passwords for your team's members.",
        );
      }
    }

    const { default: argon2 } = await import('argon2');
    const passwordHash = await argon2.hash(newPassword, {
      type: argon2.argon2id,
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1,
    });

    user.passwordHash = passwordHash;
    await user.save();
  }

  // ─── Teams ────────────────────────────────────────────────────────────────

  public async createTeam(
    input: CreateTeamRequest,
    actorId: string,
    actorRole: string,
  ): Promise<Team> {
    if (!isValidObjectId(input.managerId))
      throw new AppError(400, 'INVALID_MANAGER_ID', 'Invalid manager ID.');
    const normRole = normalizeUserRole(actorRole);
    if (normRole === 'MANAGER' && input.managerId !== actorId) {
      throw new AppError(
        403,
        'INSUFFICIENT_PERMISSIONS',
        'You can only create teams for yourself.',
      );
    }
    const manager = (await UserModel.findOne({
      _id: input.managerId,
      role: mongoose.trusted({ $in: ['MANAGER', 'LEAD_EXECUTIVE_MANAGER'] }),
      status: 'ACTIVE',
    })
      .lean()
      .exec()) as unknown as ManagerUserDoc | null;
    if (!manager) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Manager not found.');

    let doc: TeamDoc;
    try {
      doc = await FieldOpsTeamModel.create({
        name: input.name,
        code: input.code.toUpperCase(),
        managerId: new Types.ObjectId(input.managerId),
        description: input.description ?? null,
      });
    } catch (error: unknown) {
      if ((error as { code?: number })?.code === 11_000)
        throw new AppError(409, 'TEAM_CODE_EXISTS', 'A team with this code already exists.');
      throw error;
    }
    return serializeTeam(doc, manager, 0);
  }

  public async listTeams(actorId: string, actorRole: string): Promise<Team[]> {
    const query: Record<string, unknown> = { status: 'ACTIVE' };
    const normRole = normalizeUserRole(actorRole);
    if (normRole === 'MANAGER') query.managerId = new Types.ObjectId(actorId);
    if (normRole === 'MEMBER') {
      const user = (await UserModel.findById(actorId)
        .lean()
        .exec()) as unknown as ManagerUserDoc | null;
      if (user?.teamId) query._id = user.teamId;
      else return [];
    }

    const teams = (await FieldOpsTeamModel.find(query)
      .sort({ name: 1 })
      .lean()
      .exec()) as unknown as TeamDoc[];
    return Promise.all(
      teams.map(async (t) => {
        const [manager, executiveCount] = await Promise.all([
          UserModel.findById(t.managerId).lean().exec(),
          UserModel.countDocuments({
            teamId: t._id,
            role: mongoose.trusted({ $in: ['MEMBER', 'FIELD_EXECUTIVE'] }),
            status: 'ACTIVE',
          }),
        ]);
        return serializeTeam(t, manager, executiveCount);
      }),
    );
  }

  public async updateTeam(
    teamId: string,
    input: UpdateTeamRequest,
    actorId: string,
    actorRole: string,
  ): Promise<Team> {
    if (!isValidObjectId(teamId)) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Team not found.');
    const team = (await FieldOpsTeamModel.findById(teamId)
      .lean()
      .exec()) as unknown as TeamDoc | null;
    if (!team) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Team not found.');
    const normRole = normalizeUserRole(actorRole);
    if (normRole === 'MANAGER' && team.managerId.toString() !== actorId) {
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'You can only update your own teams.');
    }
    const updated = (await FieldOpsTeamModel.findByIdAndUpdate(
      teamId,
      { $set: input },
      { new: true },
    )
      .lean()
      .exec()) as unknown as TeamDoc | null;
    if (!updated) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Team not found.');
    const [manager, executiveCount] = await Promise.all([
      UserModel.findById(updated.managerId).lean().exec(),
      UserModel.countDocuments({
        teamId: updated._id,
        role: mongoose.trusted({ $in: ['MEMBER', 'FIELD_EXECUTIVE'] }),
        status: 'ACTIVE',
      }),
    ]);
    return serializeTeam(updated, manager, executiveCount);
  }

  public async addExecutiveToTeam(
    teamId: string,
    input: CreateFieldExecutiveRequest,
    actorId: string,
    actorRole: string,
  ): Promise<{ user: Record<string, unknown>; rawCode: string }> {
    if (!isValidObjectId(teamId)) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Team not found.');
    const team = (await FieldOpsTeamModel.findById(teamId)
      .lean()
      .exec()) as unknown as TeamDoc | null;
    if (!team) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Team not found.');
    const normRole = normalizeUserRole(actorRole);
    if (normRole === 'MANAGER' && team.managerId.toString() !== actorId) {
      throw new AppError(
        403,
        'INSUFFICIENT_PERMISSIONS',
        'You can only add team members to your own teams.',
      );
    }

    const passwordHash = await hashPassword(input.password);
    const employeeId = input.employeeId?.trim() ? input.employeeId.trim() : undefined;
    const phone = input.phone?.trim() ? input.phone.trim() : undefined;
    let exec: ManagerUserDoc;
    try {
      exec = await UserModel.create({
        email: input.email.trim().toLowerCase(),
        displayName: input.displayName.trim(),
        passwordHash,
        role: 'MEMBER',
        teamId: new Types.ObjectId(teamId),
        managerId: team.managerId,
        ...(phone ? { phone } : {}),
        ...(employeeId ? { employeeId } : {}),
        status: 'ACTIVE',
      });
    } catch (error: unknown) {
      const errStr = String(error);
      if (errStr.includes('employeeId')) {
        throw new AppError(
          409,
          'EMPLOYEE_ID_EXISTS',
          'A member or user with this Employee ID already exists.',
        );
      }
      if ((error as { code?: number })?.code === 11_000) {
        throw new AppError(
          409,
          'EMAIL_ALREADY_REGISTERED',
          'A user with this email address already exists.',
        );
      }
      throw error;
    }

    const rawCode =
      input.accessCode?.trim() ||
      generateRawCode(input.employeeId ? `MBR-${input.employeeId.toUpperCase()}` : 'MBR');
    const hashedCode = await hashCode(rawCode);
    const displayIdentifier = rawCode;
    await AccessCodeModel.create({
      hashedCode,
      displayIdentifier,
      assignedTo: exec._id,
      assignedType: 'MEMBER',
      createdBy: new Types.ObjectId(actorId),
      status: 'ACTIVE',
    });

    return {
      user: {
        id: exec._id.toString(),
        email: exec.email,
        displayName: exec.displayName,
        teamId,
        role: 'MEMBER',
      },
      rawCode,
    };
  }

  public async removeExecutiveFromTeam(
    teamId: string,
    executiveUserId: string,
    actorId: string,
    actorRole: string,
  ): Promise<void> {
    if (!isValidObjectId(teamId) || !isValidObjectId(executiveUserId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Not found.');
    const team = (await FieldOpsTeamModel.findById(teamId)
      .lean()
      .exec()) as unknown as TeamDoc | null;
    if (!team) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Team not found.');
    const normRole = normalizeUserRole(actorRole);
    if (normRole === 'MANAGER' && team.managerId.toString() !== actorId) {
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'You can only manage your own teams.');
    }
    await UserModel.findOneAndUpdate(
      {
        _id: executiveUserId,
        teamId: new Types.ObjectId(teamId),
        role: mongoose.trusted({ $in: ['MEMBER', 'FIELD_EXECUTIVE'] }),
      },
      { $set: { teamId: null } },
    );
  }

  public async listExecutives(
    actorId: string,
    actorRole: string,
  ): Promise<
    Array<{
      id: string;
      displayName: string;
      email: string;
      employeeId?: string | undefined;
      phone?: string | undefined;
      teamId?: string | undefined;
      teamName?: string | undefined;
      managerId?: string | undefined;
      managerName?: string | undefined;
    }>
  > {
    const query: Record<string, unknown> = {
      role: mongoose.trusted({ $in: ['MEMBER', 'FIELD_EXECUTIVE', 'EXECUTIVE'] }),
      status: 'ACTIVE',
    };
    const normRole = normalizeUserRole(actorRole);
    if (normRole === 'MANAGER') {
      query.managerId = new Types.ObjectId(actorId);
    }
    const users = (await UserModel.find(query)
      .sort({ displayName: 1 })
      .lean()
      .exec()) as unknown as ManagerUserDoc[];
    return Promise.all(
      users.map(async (u) => {
        const team = u.teamId
          ? ((await FieldOpsTeamModel.findById(u.teamId).lean().exec()) as unknown as TeamDoc)
          : null;
        const mgr = u.managerId
          ? ((await UserModel.findById(u.managerId).lean().exec()) as unknown as ManagerUserDoc)
          : null;
        return {
          id: u._id.toString(),
          displayName: u.displayName ?? 'Executive',
          email: u.email ?? '',
          employeeId: u.employeeId ?? undefined,
          phone: u.phone ?? undefined,
          teamId: u.teamId?.toString(),
          teamName: team?.name,
          managerId: u.managerId?.toString(),
          managerName: mgr?.displayName,
        };
      }),
    );
  }

  // ─── Access Codes ─────────────────────────────────────────────────────────

  public async createAccessCode(
    input: CreateAccessCodeRequest,
    adminUserId: string,
  ): Promise<AccessCodeCreated> {
    if (!isValidObjectId(input.assignedTo))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'User not found.');
    const assignedUser = (await UserModel.findOne({ _id: input.assignedTo, status: 'ACTIVE' })
      .lean()
      .exec()) as unknown as ManagerUserDoc | null;
    if (!assignedUser) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'User not found.');

    await AccessCodeModel.updateMany(
      { assignedTo: new Types.ObjectId(input.assignedTo), status: 'ACTIVE' },
      { $set: { status: 'REVOKED' } },
    );

    const prefix = input.assignedType === 'MANAGER' ? 'MGR' : 'EXEC';
    const rawCode =
      input.customCode?.trim() ||
      generateRawCode(
        assignedUser.employeeId ? `${prefix}-${assignedUser.employeeId.toUpperCase()}` : prefix,
      );
    const hashedCode = await hashCode(rawCode);
    const displayIdentifier = rawCode;

    const doc = (await AccessCodeModel.create({
      hashedCode,
      displayIdentifier,
      assignedTo: new Types.ObjectId(input.assignedTo),
      assignedType: input.assignedType,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      createdBy: new Types.ObjectId(adminUserId),
      status: 'ACTIVE',
    })) as unknown as AccessCodeDoc;

    return {
      ...serializeAccessCode(doc, assignedUser),
      rawCode,
    };
  }

  public async listAccessCodes(): Promise<AccessCode[]> {
    const docs = (await AccessCodeModel.find()
      .sort({ createdAt: -1 })
      .lean()
      .exec()) as unknown as AccessCodeDoc[];
    return Promise.all(
      docs.map(async (doc) => {
        const user = (await UserModel.findById(doc.assignedTo)
          .lean()
          .exec()) as unknown as ManagerUserDoc | null;
        return serializeAccessCode(doc, user);
      }),
    );
  }

  public async regenerateAccessCode(
    codeId: string,
    _adminUserId: string,
  ): Promise<AccessCodeCreated> {
    if (!isValidObjectId(codeId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Access code not found.');
    const existing = (await AccessCodeModel.findById(codeId)
      .lean()
      .exec()) as unknown as AccessCodeDoc | null;
    if (!existing) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Access code not found.');

    const user = (await UserModel.findById(existing.assignedTo)
      .lean()
      .exec()) as unknown as ManagerUserDoc | null;
    const prefix = existing.assignedType === 'MANAGER' ? 'MGR' : 'EXEC';
    const rawCode = generateRawCode(
      user?.employeeId ? `${prefix}-${user.employeeId.toUpperCase()}` : prefix,
    );
    const hashedCode = await hashCode(rawCode);
    const displayIdentifier = rawCode;

    const updated = (await AccessCodeModel.findByIdAndUpdate(
      codeId,
      {
        $set: {
          hashedCode,
          displayIdentifier,
          status: 'ACTIVE',
          failedAttempts: 0,
          lockedUntil: null,
          lastUsedAt: null,
        },
      },
      { new: true },
    )
      .lean()
      .exec()) as unknown as AccessCodeDoc | null;
    if (!updated) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Access code not found.');

    return { ...serializeAccessCode(updated, user), rawCode };
  }

  public async setFixedAccessCode(codeId: string, customCode: string): Promise<AccessCodeCreated> {
    if (!isValidObjectId(codeId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Access code not found.');
    const rawCode = customCode.trim();
    if (!rawCode || rawCode.length < 3)
      throw new AppError(400, 'INVALID_CODE', 'Access code must be at least 3 characters.');

    const hashedCode = await hashCode(rawCode);
    const displayIdentifier = rawCode;

    const updated = (await AccessCodeModel.findByIdAndUpdate(
      codeId,
      {
        $set: {
          hashedCode,
          displayIdentifier,
          status: 'ACTIVE',
          failedAttempts: 0,
          lockedUntil: null,
          lastUsedAt: null,
        },
      },
      { new: true },
    )
      .lean()
      .exec()) as unknown as AccessCodeDoc | null;

    if (!updated) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Access code not found.');
    const user = (await UserModel.findById(updated.assignedTo)
      .lean()
      .exec()) as unknown as ManagerUserDoc | null;
    return { ...serializeAccessCode(updated, user), rawCode };
  }

  public async updateAccessCodeStatus(
    codeId: string,
    status: 'ACTIVE' | 'REVOKED',
  ): Promise<AccessCode> {
    if (!isValidObjectId(codeId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Access code not found.');
    const updated = (await AccessCodeModel.findByIdAndUpdate(
      codeId,
      { $set: { status } },
      { new: true },
    )
      .lean()
      .exec()) as unknown as AccessCodeDoc | null;
    if (!updated) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Access code not found.');
    const user = (await UserModel.findById(updated.assignedTo)
      .lean()
      .exec()) as unknown as ManagerUserDoc | null;
    return serializeAccessCode(updated, user);
  }

  public async verifyAccessCode(userId: string, rawCode: string): Promise<boolean> {
    const clean = rawCode.trim();
    if (!clean || !isValidObjectId(userId)) return false;

    try {
      const docs = (await AccessCodeModel.find({
        assignedTo: new Types.ObjectId(userId),
        status: 'ACTIVE',
      })
        .select('+hashedCode +lockedUntil +failedAttempts')
        .lean()
        .exec()) as unknown as AccessCodeDoc[];

      if (!docs || docs.length === 0) return false;

      for (const doc of docs) {
        if (doc.lockedUntil && new Date(doc.lockedUntil).getTime() > Date.now()) continue;
        if (doc.expiresAt && new Date(doc.expiresAt).getTime() < Date.now()) {
          await AccessCodeModel.findByIdAndUpdate(doc._id, { $set: { status: 'EXPIRED' } });
          continue;
        }

        const matchDisplay =
          Boolean(doc.displayIdentifier) &&
          String(doc.displayIdentifier).trim().toLowerCase() === clean.toLowerCase();

        let validHash = false;
        if (doc.hashedCode) {
          validHash = await verifyCode(String(doc.hashedCode), clean);
        }

        if (validHash || matchDisplay) {
          await AccessCodeModel.findByIdAndUpdate(doc._id, {
            $set: { lastUsedAt: new Date(), failedAttempts: 0, lockedUntil: null },
          });
          return true;
        }
      }

      const firstDoc = docs[0];
      if (firstDoc) {
        const failedAttempts = (firstDoc.failedAttempts ?? 0) + 1;
        const lockedUntil = failedAttempts >= 5 ? new Date(Date.now() + 15 * 60_000) : null;
        await AccessCodeModel.findByIdAndUpdate(firstDoc._id, {
          $set: { failedAttempts, ...(lockedUntil ? { lockedUntil } : {}) },
        });
      }

      return false;
    } catch {
      return false;
    }
  }

  // ─── Field Visits ─────────────────────────────────────────────────────────

  private async getNextVisitCode(): Promise<string> {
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

  private extractLeadDetails(
    leadDoc: { businessSnapshot?: unknown } | null,
    fallback: {
      clientName?: string | undefined;
      clientCompany?: string | undefined;
      clientPhone?: string | undefined;
      clientAddress?: string | undefined;
    },
  ): {
    clientName: string | undefined;
    clientCompany: string | undefined;
    clientPhone: string | undefined;
    clientAddress: string | undefined;
  } {
    let name: string | undefined = fallback.clientName?.trim() || undefined;
    let company: string | undefined = fallback.clientCompany?.trim() || undefined;
    let phone: string | undefined = fallback.clientPhone?.trim() || undefined;
    let address: string | undefined = fallback.clientAddress?.trim() || undefined;

    if (leadDoc?.businessSnapshot && typeof leadDoc.businessSnapshot === 'object') {
      const snap = leadDoc.businessSnapshot as Record<string, unknown>;
      const snapName = typeof snap.name === 'string' && snap.name.trim() ? snap.name.trim() : undefined;
      const snapPhone = typeof snap.phone === 'string' && snap.phone.trim() ? snap.phone.trim() : undefined;

      if (!name && snapName) {
        name = snapName;
      }
      if (!company && snapName) {
        company = snapName;
      }
      if (!phone && snapPhone) {
        phone = snapPhone;
      }

      if (!address) {
        if (typeof snap.address === 'string' && snap.address.trim()) {
          address = snap.address.trim();
        } else if (snap.address && typeof snap.address === 'object') {
          const addr = snap.address as { fullAddress?: string; city?: string; state?: string; country?: string };
          address = addr.fullAddress?.trim() || addr.city?.trim() || undefined;
        }
      }
    }

    return { clientName: name, clientCompany: company, clientPhone: phone, clientAddress: address };
  }

  public async startVisit(
    input: StartVisitRequest,
    actorId: string,
    actorRole: string,
  ): Promise<FieldVisit> {
    let executive: ManagerUserDoc | null = null;
    const cleanId = (input.executiveId || actorId).trim();

    if (isValidObjectId(cleanId)) {
      executive = await UserModel.findOne({ _id: cleanId }).lean().exec();
    }
    if (!executive && isValidObjectId(actorId)) {
      executive = await UserModel.findById(actorId).lean().exec();
    }
    if (!executive) {
      throw new AppError(
        404,
        'RESOURCE_NOT_FOUND',
        `Field executive '${input.executiveId ?? actorId}' not found or inactive.`,
      );
    }

    if (actorRole === 'LEAD_EXECUTIVE_MANAGER') {
      if (!executive.managerId || executive.managerId.toString() !== actorId) {
        throw new AppError(
          403,
          'INSUFFICIENT_PERMISSIONS',
          'You can only start visits for executives in your teams.',
        );
      }
    }

    let leadDoc: { businessSnapshot?: unknown } | null = null;
    if (input.leadId && isValidObjectId(input.leadId)) {
      leadDoc = await SavedLeadModel.findById(input.leadId).lean().exec();
    }

    const { clientName, clientCompany, clientPhone, clientAddress } = this.extractLeadDetails(
      leadDoc,
      {
        clientName: input.clientName,
        clientCompany: input.clientCompany,
        clientPhone: input.clientPhone,
        clientAddress: input.clientAddress,
      },
    );

    const trimmedClientName = (clientName || '').trim();
    const leadObjId = input.leadId && isValidObjectId(input.leadId) ? new Types.ObjectId(input.leadId) : null;

    if (trimmedClientName || leadObjId) {
      const orConditions: any[] = [];
      if (trimmedClientName) {
        orConditions.push({
          clientName: mongoose.trusted({ $regex: new RegExp(`^${escapeRegex(trimmedClientName)}$`, 'i') }),
        });
      }
      if (leadObjId) {
        orConditions.push({ leadId: leadObjId });
      }

      const existingVisit = await FieldVisitModel.findOne({
        status: 'ACTIVE',
        $or: orConditions,
      }).lean().exec();

      if (existingVisit) {
        throw new AppError(
          409,
          'DUPLICATE_CLIENT',
          'An active visit is already in progress for this client in field operations.',
        );
      }
    }

    const visitId = await this.getNextVisitCode();
    const now = new Date();
    const scheduledDate = now.toISOString().slice(0, 10);
    const scheduledTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

    const executiveObjectId = new Types.ObjectId(executive._id.toString());
    const teamObjectId =
      executive.teamId && isValidObjectId(executive.teamId.toString())
        ? new Types.ObjectId(executive.teamId.toString())
        : null;
    const managerObjectId =
      executive.managerId && isValidObjectId(executive.managerId.toString())
        ? new Types.ObjectId(executive.managerId.toString())
        : null;
    const createdByObjectId = isValidObjectId(actorId)
      ? new Types.ObjectId(actorId)
      : executiveObjectId;
    const leadObjectId =
      input.leadId && isValidObjectId(input.leadId) ? new Types.ObjectId(input.leadId) : null;

    const doc = (await FieldVisitModel.create({
      visitId,
      leadId: leadObjectId,
      clientName: clientName || null,
      clientCompany: clientCompany || null,
      clientPhone: clientPhone || null,
      clientAddress: clientAddress || null,
      visitAddress: clientAddress || null,
      executiveId: executiveObjectId,
      teamId: teamObjectId,
      managerId: managerObjectId,
      scheduledDate,
      scheduledTime,
      checkInTime: now,
      purpose: input.purpose || 'Client Visit',
      notes: input.notes ?? '',
      status: 'ACTIVE',
      createdBy: createdByObjectId,
    })) as unknown as VisitDoc;

    try {
      await this.logActivity({
        visitId: doc._id,
        action: 'CREATED',
        performedBy: createdByObjectId,
        performedByRole: actorRole,
        targetUserId: executiveObjectId,
        newValue: 'ACTIVE',
        notes: `Started visit ${visitId}: ${input.purpose || 'Client Visit'}`,
        visitDate: doc.scheduledDate,
      });
    } catch (logErr) {
      console.warn('Failed to log activity for startVisit:', logErr);
    }

    const team = teamObjectId
      ? ((await FieldOpsTeamModel.findById(teamObjectId).lean().exec()) as unknown as TeamDoc)
      : null;
    const mgr = managerObjectId
      ? ((await UserModel.findById(managerObjectId).lean().exec()) as unknown as ManagerUserDoc)
      : null;

    return serializeVisit(doc, {
      leadName: clientName,
      executiveName: executive.displayName,
      executiveEmail: executive.email,
      teamName: team?.name,
      managerName: mgr?.displayName,
    });
  }

  public async updateActiveVisit(
    visitId: string,
    input: UpdateActiveVisitRequest,
    actorId: string,
    actorRole: string,
  ): Promise<FieldVisit> {
    if (!isValidObjectId(visitId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');
    const doc = (await FieldVisitModel.findById(visitId).lean().exec()) as unknown as VisitDoc | null;
    if (!doc) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    if (actorRole === 'FIELD_EXECUTIVE' && doc.executiveId.toString() !== actorId) {
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'You can only update your own visits.');
    }
    if (
      actorRole === 'LEAD_EXECUTIVE_MANAGER' &&
      (!doc.managerId || doc.managerId.toString() !== actorId)
    ) {
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'You can only update visits from your teams.');
    }

    if (doc.status === 'CANCELLED') {
      throw new AppError(409, 'VISIT_CANCELLED', 'Cannot update a cancelled visit.');
    }

    const updateSet: Record<string, unknown> = {};
    if (input.clientRequirements !== undefined) updateSet.clientRequirements = input.clientRequirements;
    if (input.loadRequirements !== undefined) updateSet.loadRequirements = input.loadRequirements;
    if (input.discussionNotes !== undefined) updateSet.discussionNotes = input.discussionNotes;
    if (input.clientFeedback !== undefined) updateSet.clientFeedback = input.clientFeedback;
    if (input.purpose !== undefined) updateSet.purpose = input.purpose;
    if (input.visitAddress !== undefined) updateSet.visitAddress = input.visitAddress;

    const updated = (await FieldVisitModel.findByIdAndUpdate(
      visitId,
      { $set: updateSet },
      { new: true },
    ).lean().exec()) as unknown as VisitDoc | null;

    if (!updated) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    const exec = (await UserModel.findById(updated.executiveId).lean().exec()) as unknown as ManagerUserDoc | null;
    const team = updated.teamId
      ? ((await FieldOpsTeamModel.findById(updated.teamId).lean().exec()) as unknown as TeamDoc)
      : null;
    const mgr = updated.managerId
      ? ((await UserModel.findById(updated.managerId).lean().exec()) as unknown as ManagerUserDoc)
      : null;

    let leadName: string | undefined;
    if (updated.leadId) {
      const lead = await SavedLeadModel.findById(updated.leadId).select('businessSnapshot.name').lean().exec();
      leadName = lead?.businessSnapshot?.name;
    }

    const attachmentCount = await VisitAttachmentModel.countDocuments({ visitId: updated._id });
    const attachments = (await VisitAttachmentModel.find({ visitId: updated._id })
      .sort({ createdAt: -1 })
      .lean()
      .exec()) as unknown as VisitAttachmentDoc[];

    return serializeVisit(updated, {
      leadName: leadName ?? updated.clientName ?? undefined,
      executiveName: exec?.displayName,
      executiveEmail: exec?.email,
      teamName: team?.name,
      managerName: mgr?.displayName,
      attachmentCount,
      attachments: attachments.map((att) => serializeAttachment(att)),
    });
  }

  public async checkoutVisit(
    visitId: string,
    input: CheckoutVisitRequest,
    actorId: string,
    actorRole: string,
  ): Promise<FieldVisit> {
    if (!isValidObjectId(visitId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');
    const doc = (await FieldVisitModel.findById(visitId).lean().exec()) as unknown as VisitDoc | null;
    if (!doc) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    if (actorRole === 'FIELD_EXECUTIVE' && doc.executiveId.toString() !== actorId) {
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'You can only check out your own visits.');
    }
    if (
      actorRole === 'LEAD_EXECUTIVE_MANAGER' &&
      (!doc.managerId || doc.managerId.toString() !== actorId)
    ) {
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'You can only check out visits from your teams.');
    }

    if (doc.status === 'COMPLETED') {
      throw new AppError(409, 'ALREADY_COMPLETED', 'This visit is already checked out and completed.');
    }
    if (doc.status === 'CANCELLED') {
      throw new AppError(409, 'VISIT_CANCELLED', 'Cannot check out a cancelled visit.');
    }

    const checkOut = new Date();
    const checkIn = doc.checkInTime ? new Date(doc.checkInTime) : new Date(doc.createdAt);
    const diffMs = checkOut.getTime() - checkIn.getTime();
    // Ensure duration is always positive and at least 1 minute
    const durationMinutes = Math.max(1, Math.round(diffMs / 60000));

    // Determine Action Plan Item if nextAction or actionType or followUpDate provided
    let initialActionPlan: Record<string, unknown> | null = null;
    const actionType =
      input.actionType ||
      (input.outcome === 'Quote Requested' || input.outcome === 'PROPOSAL_SUBMITTED'
        ? 'PRICE_QUOTATION'
        : input.outcome === 'Demo Scheduled'
          ? 'DEMO_PRESENTATION'
          : input.followUpDate || input.nextAction
            ? 'FOLLOW_UP_CALL'
            : undefined);

    const actionDue = input.followUpDate || (actionType ? new Date(Date.now() + 86400000).toISOString().slice(0, 10) : undefined);

    if (actionType && actionDue) {
      const exec = (await UserModel.findById(doc.executiveId).lean().exec()) as unknown as ManagerUserDoc | null;
      initialActionPlan = {
        id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        actionType,
        title: input.actionTitle?.trim() || input.nextAction?.trim() || `Follow-up for ${doc.clientName || 'Client'}`,
        dueAt: actionDue,
        priority: input.actionPriority || 'MEDIUM',
        status: 'PENDING',
        notes: input.actionNotes?.trim() || input.clientFeedback?.trim() || '',
        assignedToUserId: doc.executiveId,
        assignedToUserName: exec?.displayName || 'Executive',
        createdAt: new Date(),
      };
    }

    const updateFields: Record<string, unknown> = {
      checkOutTime: checkOut,
      completedAt: checkOut,
      durationMinutes,
      status: 'COMPLETED',
      summary: input.summary,
      completionNotes: input.summary,
      outcome: input.outcome,
      clientFeedback: input.clientFeedback ?? doc.clientFeedback ?? '',
      nextAction: input.nextAction ?? (initialActionPlan ? (initialActionPlan.title as string) : ''),
      followUpDate: input.followUpDate ?? (actionDue ?? null),
      ...(input.notes ? { notes: input.notes } : {}),
    };

    if (initialActionPlan) {
      updateFields.nextActionType = initialActionPlan.actionType;
      updateFields.nextActionDueAt = new Date(initialActionPlan.dueAt as string);
      updateFields.nextActionPriority = initialActionPlan.priority;
      updateFields.nextActionStatus = 'PENDING';
    }

    const updated = (await FieldVisitModel.findByIdAndUpdate(
      visitId,
      {
        $set: updateFields,
        ...(initialActionPlan ? { $push: { actionPlans: initialActionPlan } } : {}),
      },
      { new: true },
    ).lean().exec()) as unknown as VisitDoc | null;

    if (!updated) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    if (updated.leadId) {
      const leadUpdate: Record<string, unknown> = {
        lastActivityAt: new Date(),
        lastContactedAt: new Date(),
      };
      if (input.outcome === 'DEAL_CLOSED' || input.outcome === 'Deal Closed / Won') {
        leadUpdate.stage = 'WON';
        leadUpdate.status = 'WON';
      } else if (
        input.outcome === 'PROPOSAL_SUBMITTED' ||
        input.outcome === 'Quote Requested' ||
        actionType === 'PRICE_QUOTATION'
      ) {
        leadUpdate.stage = 'PROPOSAL';
        leadUpdate.status = 'PROPOSAL';
      } else if (
        input.outcome === 'FOLLOW_UP_NEEDED' ||
        input.outcome === 'Follow-up Required' ||
        input.followUpDate
      ) {
        leadUpdate.status = 'FOLLOW_UP';
        const targetDate = input.followUpDate ? new Date(input.followUpDate) : new Date(Date.now() + 86400000);
        leadUpdate.followUpAt = targetDate;
        leadUpdate.nextFollowUpAt = targetDate;
      } else if (input.outcome === 'Demo Scheduled') {
        leadUpdate.stage = 'MEETING_SCHEDULED';
      } else if (input.outcome === 'NOT_INTERESTED' || input.outcome === 'Not Interested / Lost') {
        leadUpdate.stage = 'LOST';
        leadUpdate.status = 'LOST';
      }
      await SavedLeadModel.findByIdAndUpdate(updated.leadId, {
        $set: leadUpdate,
      }).exec();
    }

    const actorObjectId = isValidObjectId(actorId) ? new Types.ObjectId(actorId) : updated.executiveId;
    try {
      await this.logActivity({
        visitId: updated._id,
        action: 'COMPLETED',
        performedBy: actorObjectId,
        performedByRole: actorRole,
        targetUserId: updated.executiveId,
        previousValue: doc.status,
        newValue: 'COMPLETED',
        notes: `Checked out visit ${updated.visitId ?? updated._id}. Outcome: ${input.outcome}. Summary: ${input.summary}`,
        visitDate: updated.scheduledDate,
      });
    } catch (logErr) {
      console.warn('Failed to log activity for checkoutVisit:', logErr);
    }

    const exec = (await UserModel.findById(updated.executiveId).lean().exec()) as unknown as ManagerUserDoc | null;
    const team = updated.teamId
      ? ((await FieldOpsTeamModel.findById(updated.teamId).lean().exec()) as unknown as TeamDoc)
      : null;
    const mgr = updated.managerId
      ? ((await UserModel.findById(updated.managerId).lean().exec()) as unknown as ManagerUserDoc)
      : null;

    let leadName: string | undefined;
    if (updated.leadId) {
      const lead = await SavedLeadModel.findById(updated.leadId).select('businessSnapshot.name').lean().exec();
      leadName = lead?.businessSnapshot?.name;
    }

    const attachmentCount = await VisitAttachmentModel.countDocuments({ visitId: updated._id });
    const attachments = (await VisitAttachmentModel.find({ visitId: updated._id })
      .sort({ createdAt: -1 })
      .lean()
      .exec()) as unknown as VisitAttachmentDoc[];

    return serializeVisit(updated, {
      leadName: leadName ?? updated.clientName ?? undefined,
      executiveName: exec?.displayName,
      executiveEmail: exec?.email,
      teamName: team?.name,
      managerName: mgr?.displayName,
      attachmentCount,
      attachments: attachments.map((att) => serializeAttachment(att)),
    });
  }

  // ─── Attachments ────────────────────────────────────────────────────────────

  public async presignAttachmentUpload(
    visitId: string,
    input: PresignAttachmentUploadRequest,
    actorId: string,
    actorRole: string,
  ): Promise<PresignAttachmentUploadResponse> {
    if (!isValidObjectId(visitId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');
    const doc = (await FieldVisitModel.findById(visitId).lean().exec()) as unknown as VisitDoc | null;
    if (!doc) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    if (actorRole === 'FIELD_EXECUTIVE' && doc.executiveId.toString() !== actorId) {
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'You can only upload attachments to your own visits.');
    }

    const storageKey = this.storage.generateStorageKey(visitId, input.category, input.name);
    return await this.storage.generatePresignedUploadUrl(storageKey, input.mimeType, 900);
  }

  public async addVisitAttachment(
    visitId: string,
    input: UploadAttachmentRequest,
    actorId: string,
    actorRole: string,
  ): Promise<VisitAttachment> {
    if (!isValidObjectId(visitId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');
    const doc = (await FieldVisitModel.findById(visitId).lean().exec()) as unknown as VisitDoc | null;
    if (!doc) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    if (actorRole === 'FIELD_EXECUTIVE' && doc.executiveId.toString() !== actorId) {
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'You can only add attachments to your own visits.');
    }

    const user = (await UserModel.findById(actorId).lean().exec()) as unknown as ManagerUserDoc | null;

    let storageKey = input.storageKey?.trim();
    let url = input.url?.trim() || '';
    let storageProvider = input.storageProvider || this.storage.getStorageProvider();

    // If client supplied dataUrl (direct stream / fallback), upload to Cloudflare R2 / storage
    // and DO NOT store dataUrl in MongoDB!
    if (!storageKey && input.dataUrl) {
      const match = input.dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (match && match[1] && match[2]) {
        const mime = match[1];
        const buffer = Buffer.from(match[2], 'base64');
        storageKey = this.storage.generateStorageKey(visitId, input.category, input.name);
        const uploadResult = await this.storage.uploadBuffer(storageKey, buffer, mime);
        url = uploadResult.url;
        storageProvider = uploadResult.storageProvider;
      }
    }

    if (storageKey && !url) {
      url = await this.storage.resolveAttachmentUrl(storageKey);
    }

    const attachment = (await VisitAttachmentModel.create({
      visitId: new Types.ObjectId(visitId),
      name: input.name,
      category: input.category,
      mimeType: input.mimeType,
      size: input.size,
      storageProvider,
      storageKey: storageKey || '',
      url,
      // dataUrl is purposely omitted from MongoDB so heavy binary strings are NOT saved to DB
      uploadedBy: new Types.ObjectId(actorId),
      uploadedByName: user?.displayName ?? 'User',
    })) as unknown as VisitAttachmentDoc;

    return serializeAttachment(attachment, url);
  }

  public async listVisitAttachments(
    visitId: string,
    actorId: string,
    actorRole: string,
  ): Promise<VisitAttachment[]> {
    if (!isValidObjectId(visitId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');
    const doc = (await FieldVisitModel.findById(visitId).lean().exec()) as unknown as VisitDoc | null;
    if (!doc) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    if (actorRole === 'FIELD_EXECUTIVE' && doc.executiveId.toString() !== actorId) {
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'You can only view attachments of your own visits.');
    }

    const docs = (await VisitAttachmentModel.find({ visitId: new Types.ObjectId(visitId) })
      .sort({ createdAt: -1 })
      .lean()
      .exec()) as unknown as VisitAttachmentDoc[];

    return await Promise.all(
      docs.map(async (d) => {
        const resolvedUrl = await this.storage.resolveAttachmentUrl(d.storageKey, d.url);
        return serializeAttachment(d, resolvedUrl);
      }),
    );
  }

  public async getVisitAttachment(
    visitId: string,
    attachmentId: string,
    actorId: string,
    actorRole: string,
  ): Promise<VisitAttachment> {
    if (!isValidObjectId(visitId) || !isValidObjectId(attachmentId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Not found.');
    const doc = (await FieldVisitModel.findById(visitId).lean().exec()) as unknown as VisitDoc | null;
    if (!doc) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    if (actorRole === 'FIELD_EXECUTIVE' && doc.executiveId.toString() !== actorId) {
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'Access denied.');
    }

    const attachment = (await VisitAttachmentModel.findOne({
      _id: new Types.ObjectId(attachmentId),
      visitId: new Types.ObjectId(visitId),
    }).lean().exec()) as unknown as VisitAttachmentDoc | null;

    if (!attachment) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Attachment not found.');

    const resolvedUrl = await this.storage.resolveAttachmentUrl(attachment.storageKey, attachment.url);
    return serializeAttachment(attachment, resolvedUrl);
  }

  public async deleteVisitAttachment(
    visitId: string,
    attachmentId: string,
    actorId: string,
    actorRole: string,
  ): Promise<void> {
    if (!isValidObjectId(visitId) || !isValidObjectId(attachmentId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Not found.');
    const doc = (await FieldVisitModel.findById(visitId).lean().exec()) as unknown as VisitDoc | null;
    if (!doc) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    if (actorRole === 'FIELD_EXECUTIVE' && doc.executiveId.toString() !== actorId) {
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'You can only delete attachments of your own visits.');
    }

    const attachment = (await VisitAttachmentModel.findOne({
      _id: new Types.ObjectId(attachmentId),
      visitId: new Types.ObjectId(visitId),
    }).lean().exec()) as unknown as VisitAttachmentDoc | null;

    if (!attachment) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Attachment not found.');

    if (attachment.storageKey) {
      await this.storage.deleteObject(attachment.storageKey);
    }

    await VisitAttachmentModel.findOneAndDelete({
      _id: new Types.ObjectId(attachmentId),
      visitId: new Types.ObjectId(visitId),
    }).exec();
  }

  public async getStorageFile(storageKey: string): Promise<Buffer | null> {
    return this.storage.getLocalFile(storageKey);
  }

  public async uploadStorageBuffer(
    storageKey: string,
    buffer: Buffer,
    mimeType: string,
  ): Promise<{ storageKey: string; url: string; storageProvider: VisitAttachmentStorageProvider }> {
    return this.storage.uploadBuffer(storageKey, buffer, mimeType);
  }

  // ─── Action Plans & Follow-ups ─────────────────────────────────────────────

  public async addActionPlan(
    visitId: string,
    input: AddActionPlanRequest,
    actorId: string,
    actorRole: string,
  ): Promise<FieldVisit> {
    if (!isValidObjectId(visitId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');
    const doc = await FieldVisitModel.findById(visitId);
    if (!doc) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    if (actorRole === 'FIELD_EXECUTIVE' && doc.executiveId.toString() !== actorId) {
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'You can only add action plans to your own visits.');
    }
    if (
      actorRole === 'LEAD_EXECUTIVE_MANAGER' &&
      doc.managerId &&
      doc.managerId.toString() !== actorId
    ) {
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'You can only manage visits from your teams.');
    }

    const execUser = await UserModel.findById(doc.executiveId).lean().exec();
    const actionId = `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const newAction = {
      id: actionId,
      actionType: input.actionType,
      title: input.title || input.actionType.replace(/_/g, ' '),
      dueAt: input.dueAt,
      priority: input.priority || 'MEDIUM',
      status: 'PENDING',
      notes: input.notes || '',
      assignedToUserId: doc.executiveId,
      assignedToUserName: execUser?.displayName || '',
      completedAt: null,
      completionNotes: '',
      rescheduledFrom: null,
      rescheduleReason: '',
      createdAt: new Date(),
    };

    doc.actionPlans.push(newAction as any);
    doc.nextActionType = newAction.actionType;
    doc.nextActionDueAt = new Date(newAction.dueAt);
    doc.nextActionPriority = newAction.priority;
    doc.nextActionStatus = 'PENDING';
    doc.nextAction = newAction.title;
    doc.followUpDate = newAction.dueAt;
    await doc.save();

    if (doc.leadId) {
      await SavedLeadModel.findByIdAndUpdate(doc.leadId, {
        $set: {
          lastActivityAt: new Date(),
          status: 'FOLLOW_UP',
          followUpAt: new Date(newAction.dueAt),
          nextFollowUpAt: new Date(newAction.dueAt),
        },
      }).exec();
    }

    const actorObjectId = isValidObjectId(actorId) ? new Types.ObjectId(actorId) : doc.executiveId;
    try {
      await this.logActivity({
        visitId: doc._id,
        action: 'NOTES_ADDED',
        performedBy: actorObjectId,
        performedByRole: actorRole,
        targetUserId: doc.executiveId,
        newValue: 'ACTION_PLAN_ADDED',
        notes: `Added action plan: ${newAction.title} due ${newAction.dueAt}`,
        visitDate: doc.scheduledDate,
      });
    } catch (logErr) {
      console.warn('Failed to log activity for addActionPlan:', logErr);
    }

    return this.getFieldVisit(visitId, actorId, actorRole);
  }

  public async completeActionPlan(
    visitId: string,
    actionId: string,
    input: CompleteActionPlanRequest,
    actorId: string,
    actorRole: string,
  ): Promise<FieldVisit> {
    if (!isValidObjectId(visitId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');
    const doc = await FieldVisitModel.findById(visitId);
    if (!doc) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    if (actorRole === 'FIELD_EXECUTIVE' && doc.executiveId.toString() !== actorId) {
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'You can only update action plans of your own visits.');
    }
    if (
      actorRole === 'LEAD_EXECUTIVE_MANAGER' &&
      doc.managerId &&
      doc.managerId.toString() !== actorId
    ) {
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'You can only manage visits from your teams.');
    }

    const action = (doc.actionPlans as any[]).find((a: any) => a.id === actionId);
    if (!action) {
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Action plan item not found.');
    }

    action.status = 'COMPLETED';
    action.completedAt = new Date();
    action.completionNotes = input.completionNotes || '';

    // Check remaining pending action plans
    const pendingActions = (doc.actionPlans as any[])
      .filter((a: any) => a.status === 'PENDING')
      .sort((a: any, b: any) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime());

    if (pendingActions.length > 0) {
      const nextOne = pendingActions[0];
      doc.nextActionType = nextOne.actionType;
      doc.nextActionDueAt = new Date(nextOne.dueAt);
      doc.nextActionPriority = nextOne.priority;
      doc.nextActionStatus = 'PENDING';
      doc.nextAction = nextOne.title;
      doc.followUpDate = nextOne.dueAt;
    } else {
      doc.nextActionStatus = 'COMPLETED';
    }

    await doc.save();

    if (doc.leadId) {
      const nextOne = pendingActions.length > 0 ? pendingActions[0] : null;
      await SavedLeadModel.findByIdAndUpdate(doc.leadId, {
        $set: {
          lastActivityAt: new Date(),
          ...(nextOne
            ? { followUpAt: new Date(nextOne.dueAt), nextFollowUpAt: new Date(nextOne.dueAt) }
            : {}),
        },
      }).exec();
    }

    const actorObjectId = isValidObjectId(actorId) ? new Types.ObjectId(actorId) : doc.executiveId;
    try {
      await this.logActivity({
        visitId: doc._id,
        action: 'STATUS_CHANGED',
        performedBy: actorObjectId,
        performedByRole: actorRole,
        targetUserId: doc.executiveId,
        newValue: 'ACTION_PLAN_COMPLETED',
        notes: `Completed action plan: ${action.title}. Notes: ${input.completionNotes || 'Done'}`,
        visitDate: doc.scheduledDate,
      });
    } catch (logErr) {
      console.warn('Failed to log activity for completeActionPlan:', logErr);
    }

    return this.getFieldVisit(visitId, actorId, actorRole);
  }

  public async rescheduleActionPlan(
    visitId: string,
    actionId: string,
    input: RescheduleActionPlanRequest,
    actorId: string,
    actorRole: string,
  ): Promise<FieldVisit> {
    if (!isValidObjectId(visitId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');
    const doc = await FieldVisitModel.findById(visitId);
    if (!doc) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    if (actorRole === 'FIELD_EXECUTIVE' && doc.executiveId.toString() !== actorId) {
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'You can only reschedule action plans of your own visits.');
    }
    if (
      actorRole === 'LEAD_EXECUTIVE_MANAGER' &&
      doc.managerId &&
      doc.managerId.toString() !== actorId
    ) {
      throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'You can only manage visits from your teams.');
    }

    const existingAction = (doc.actionPlans as any[]).find((a: any) => a.id === actionId);
    if (!existingAction) {
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Action plan item not found.');
    }

    existingAction.status = 'RESCHEDULED';
    existingAction.rescheduleReason = input.reason || '';

    const newActionId = `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const newAction = {
      id: newActionId,
      actionType: existingAction.actionType,
      title: existingAction.title,
      dueAt: input.newDueAt,
      priority: existingAction.priority,
      status: 'PENDING',
      notes: existingAction.notes,
      assignedToUserId: existingAction.assignedToUserId,
      assignedToUserName: existingAction.assignedToUserName,
      completedAt: null,
      completionNotes: '',
      rescheduledFrom: existingAction.id,
      rescheduleReason: input.reason || '',
      createdAt: new Date(),
    };

    doc.actionPlans.push(newAction as any);
    doc.nextActionType = newAction.actionType;
    doc.nextActionDueAt = new Date(newAction.dueAt);
    doc.nextActionPriority = newAction.priority;
    doc.nextActionStatus = 'PENDING';
    doc.nextAction = newAction.title;
    doc.followUpDate = newAction.dueAt;
    await doc.save();

    if (doc.leadId) {
      await SavedLeadModel.findByIdAndUpdate(doc.leadId, {
        $set: {
          lastActivityAt: new Date(),
          status: 'FOLLOW_UP',
          followUpAt: new Date(newAction.dueAt),
          nextFollowUpAt: new Date(newAction.dueAt),
        },
      }).exec();
    }

    const actorObjectId = isValidObjectId(actorId) ? new Types.ObjectId(actorId) : doc.executiveId;
    try {
      await this.logActivity({
        visitId: doc._id,
        action: 'RESCHEDULED',
        performedBy: actorObjectId,
        performedByRole: actorRole,
        targetUserId: doc.executiveId,
        previousValue: existingAction.dueAt,
        newValue: input.newDueAt,
        notes: `Rescheduled action "${existingAction.title}" to ${input.newDueAt}. Reason: ${input.reason || 'None'}`,
        visitDate: doc.scheduledDate,
      });
    } catch (logErr) {
      console.warn('Failed to log activity for rescheduleActionPlan:', logErr);
    }

    return this.getFieldVisit(visitId, actorId, actorRole);
  }

  public async createFieldVisit(
    input: CreateFieldVisitRequest,
    actorId: string,
    actorRole: string,
  ): Promise<FieldVisit> {
    let executive: ManagerUserDoc | null = null;
    const cleanId = (input.executiveId || actorId).trim();

    if (isValidObjectId(cleanId)) {
      executive = await UserModel.findOne({ _id: cleanId }).lean().exec();
    }

    if (!executive && isValidObjectId(actorId)) {
      executive = await UserModel.findById(actorId).lean().exec();
    }

    if (!executive) {
      throw new AppError(
        404,
        'RESOURCE_NOT_FOUND',
        `Field executive '${input.executiveId}' not found or inactive.`,
      );
    }

    const normRole = normalizeUserRole(actorRole);
    if (normRole === 'MANAGER') {
      if (!executive.managerId || executive.managerId.toString() !== actorId) {
        throw new AppError(
          403,
          'INSUFFICIENT_PERMISSIONS',
          'You can only schedule visits for executives in your teams.',
        );
      }
    }

    let leadDoc: { businessSnapshot?: unknown } | null = null;
    if (input.leadId && isValidObjectId(input.leadId)) {
      leadDoc = await SavedLeadModel.findById(input.leadId).lean().exec();
    }

    const { clientName, clientCompany, clientPhone, clientAddress } = this.extractLeadDetails(
      leadDoc,
      {
        clientName: input.clientName,
        clientCompany: input.clientCompany,
        clientPhone: input.clientPhone,
        clientAddress: input.visitAddress,
      },
    );

    const trimmedClientName = (clientName || '').trim();
    const leadObjId = input.leadId && isValidObjectId(input.leadId) ? new Types.ObjectId(input.leadId) : null;

    if (trimmedClientName || leadObjId) {
      const orConditions: any[] = [];
      if (trimmedClientName) {
        orConditions.push({
          clientName: mongoose.trusted({ $regex: new RegExp(`^${escapeRegex(trimmedClientName)}$`, 'i') }),
        });
      }
      if (leadObjId) {
        orConditions.push({ leadId: leadObjId });
      }

      const existingVisit = await FieldVisitModel.findOne({
        status: mongoose.trusted({ $in: ['SCHEDULED', 'ACTIVE', 'PENDING', 'PENDING_APPROVAL'] }),
        scheduledDate: input.scheduledDate,
        $or: orConditions,
      }).lean().exec();

      if (existingVisit) {
        throw new AppError(
          409,
          'DUPLICATE_CLIENT',
          'A visit is already scheduled for this client on the selected date.',
        );
      }
    }

    const visitId = await this.getNextVisitCode();
    const executiveObjectId = new Types.ObjectId(executive._id.toString());
    const teamObjectId =
      executive.teamId && isValidObjectId(executive.teamId.toString())
        ? new Types.ObjectId(executive.teamId.toString())
        : null;
    const managerObjectId =
      executive.managerId && isValidObjectId(executive.managerId.toString())
        ? new Types.ObjectId(executive.managerId.toString())
        : null;
    const createdByObjectId = isValidObjectId(actorId)
      ? new Types.ObjectId(actorId)
      : executiveObjectId;
    const leadObjectId =
      input.leadId && isValidObjectId(input.leadId) ? new Types.ObjectId(input.leadId) : null;

    const doc = (await FieldVisitModel.create({
      visitId,
      leadId: leadObjectId,
      clientName: clientName || null,
      clientCompany: clientCompany || null,
      clientPhone: clientPhone || null,
      clientAddress: clientAddress || null,
      executiveId: executiveObjectId,
      teamId: teamObjectId,
      managerId: managerObjectId,
      scheduledDate: input.scheduledDate,
      scheduledTime: input.scheduledTime ?? null,
      purpose: input.purpose ?? 'Client Visit',
      notes: input.notes ?? '',
      visitAddress: input.visitAddress ?? clientAddress ?? null,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      createdBy: createdByObjectId,
      status: 'SCHEDULED',
      reminder1hSent: false,
      reminder30mSent: false,
    })) as unknown as VisitDoc;

    try {
      await this.logActivity({
        visitId: doc._id,
        action: 'CREATED',
        performedBy: createdByObjectId,
        performedByRole: actorRole,
        targetUserId: executiveObjectId,
        newValue: 'SCHEDULED',
        notes: input.notes ?? '',
        visitDate: doc.scheduledDate,
      });
    } catch (logErr) {
      console.warn('Failed to log activity for createFieldVisit:', logErr);
    }

    try {
      const { NotificationService } = await import('../notifications/notification.service.js');
      const notifService = new NotificationService();
      void notifService.processReminders();
    } catch {
      // non-blocking
    }

    return serializeVisit(doc, {
      leadName: clientName,
      executiveName: executive.displayName,
      executiveEmail: executive.email,
    });
  }

  public async listFieldVisits(
    actorId: string,
    actorRole: string,
    filters?: {
      status?: string;
      date?: string;
      executiveId?: string;
      managerId?: string;
      teamId?: string;
      leadId?: string;
      search?: string;
    },
  ): Promise<FieldVisit[]> {
    // Auto-sync recent attendance records so they appear date-wise in the visits list
    try {
      const recentAttendances = await AttendanceModel.find()
        .sort({ createdAt: -1 })
        .limit(30)
        .lean();
      for (const att of recentAttendances) {
        const visitId = `ATT-${att.date.replace(/-/g, '')}-${att._id.toString().slice(-4).toUpperCase()}`;
        const exists = await FieldVisitModel.exists({ visitId });
        if (!exists) {
          const user = await UserModel.findById(att.userId).lean();
          await this.syncAttendanceToFieldVisit(att as unknown as AttendanceDoc, user);
        }
      }
    } catch {
      // Non-blocking sync
    }

    const normRole = normalizeUserRole(actorRole);
    const query: Record<string, unknown> = {
      hiddenFromVisitsList: mongoose.trusted({ $ne: true }),
    };
    if (normRole === 'MEMBER') {
      query.executiveId = new Types.ObjectId(actorId);
    } else if (normRole === 'MANAGER') {
      query.managerId = new Types.ObjectId(actorId);
    } else if (normRole === 'ADMIN') {
      if (filters?.managerId && isValidObjectId(filters.managerId))
        query.managerId = new Types.ObjectId(filters.managerId);
      if (filters?.teamId && isValidObjectId(filters.teamId))
        query.teamId = new Types.ObjectId(filters.teamId);
    }

    if (filters?.status && filters.status !== 'all') query.status = filters.status;
    if (filters?.date) query.scheduledDate = filters.date;
    if (filters?.leadId && isValidObjectId(filters.leadId)) {
      query.leadId = new Types.ObjectId(filters.leadId);
    }
    if (
      filters?.executiveId &&
      isValidObjectId(filters.executiveId) &&
      actorRole !== 'FIELD_EXECUTIVE' &&
      actorRole !== 'EXECUTIVE'
    )
      query.executiveId = new Types.ObjectId(filters.executiveId);

    if (filters?.search && filters.search.trim()) {
      const regex = new RegExp(filters.search.trim(), 'i');
      query.$or = [
        { visitId: regex },
        { purpose: regex },
        { clientName: regex },
        { clientCompany: regex },
        { visitAddress: regex },
      ];
    }

    const docs = (await FieldVisitModel.find(query)
      .sort({ scheduledDate: -1, createdAt: -1 })
      .limit(300)
      .lean()
      .exec()) as unknown as VisitDoc[];
    return Promise.all(
      docs.map(async (doc) => {
        const exec = (await UserModel.findById(doc.executiveId)
          .lean()
          .exec()) as unknown as ManagerUserDoc | null;
        const team = doc.teamId
          ? ((await FieldOpsTeamModel.findById(doc.teamId).lean().exec()) as unknown as TeamDoc)
          : null;
        const mgr = doc.managerId
          ? ((await UserModel.findById(doc.managerId).lean().exec()) as unknown as ManagerUserDoc)
          : null;

        let leadName: string | undefined;
        let leadStage: string | undefined;
        let leadStatus: string | undefined;
        let leadPriority: string | undefined;
        if (doc.leadId) {
          const lead = (await SavedLeadModel.findById(doc.leadId)
            .select('businessSnapshot.name stage status priority')
            .lean()
            .exec()) as {
            businessSnapshot?: { name?: string };
            stage?: string;
            status?: string;
            priority?: string;
          } | null;
          leadName = lead?.businessSnapshot?.name;
          leadStage = lead?.stage;
          leadStatus = lead?.status;
          leadPriority = lead?.priority;
        }
        const attachmentCount = await VisitAttachmentModel.countDocuments({ visitId: doc._id });

        return serializeVisit(doc, {
          leadName: leadName ?? doc.clientName ?? undefined,
          leadStage,
          leadStatus,
          leadPriority,
          executiveName: exec?.displayName,
          executiveEmail: exec?.email,
          teamName: team?.name,
          managerName: mgr?.displayName,
          attachmentCount,
        });
      }),
    );
  }

  public async getFieldVisit(
    visitId: string,
    actorId: string,
    actorRole: string,
  ): Promise<FieldVisit> {
    if (!isValidObjectId(visitId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');
    const doc = (await FieldVisitModel.findById(visitId)
      .lean()
      .exec()) as unknown as VisitDoc | null;
    if (!doc) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    const normRole = normalizeUserRole(actorRole);
    if (normRole === 'MEMBER' && doc.executiveId.toString() !== actorId) {
      throw new AppError(
        403,
        'INSUFFICIENT_PERMISSIONS',
        'You can only view your own field visits.',
      );
    }
    if (
      normRole === 'MANAGER' &&
      (!doc.managerId || doc.managerId.toString() !== actorId)
    ) {
      throw new AppError(
        403,
        'INSUFFICIENT_PERMISSIONS',
        'You can only view visits from your teams.',
      );
    }

    const exec = (await UserModel.findById(doc.executiveId)
      .lean()
      .exec()) as unknown as ManagerUserDoc | null;
    const team = doc.teamId
      ? ((await FieldOpsTeamModel.findById(doc.teamId).lean().exec()) as unknown as TeamDoc)
      : null;
    const mgr = doc.managerId
      ? ((await UserModel.findById(doc.managerId).lean().exec()) as unknown as ManagerUserDoc)
      : null;

    let leadName: string | undefined;
    let leadStage: string | undefined;
    let leadStatus: string | undefined;
    let leadPriority: string | undefined;
    if (doc.leadId) {
      const lead = (await SavedLeadModel.findById(doc.leadId)
        .select('businessSnapshot.name stage status priority')
        .lean()
        .exec()) as {
        businessSnapshot?: { name?: string };
        stage?: string;
        status?: string;
        priority?: string;
      } | null;
      leadName = lead?.businessSnapshot?.name;
      leadStage = lead?.stage;
      leadStatus = lead?.status;
      leadPriority = lead?.priority;
    }

    const attachmentCount = await VisitAttachmentModel.countDocuments({ visitId: doc._id });
    const attachments = (await VisitAttachmentModel.find({ visitId: doc._id })
      .sort({ createdAt: -1 })
      .lean()
      .exec()) as unknown as VisitAttachmentDoc[];

    return serializeVisit(doc, {
      leadName: leadName ?? doc.clientName ?? undefined,
      leadStage,
      leadStatus,
      leadPriority,
      executiveName: exec?.displayName,
      executiveEmail: exec?.email,
      teamName: team?.name,
      managerName: mgr?.displayName,
      attachmentCount,
      attachments: attachments.map((att) => serializeAttachment(att)),
    });
  }

  public async connectVisitToLead(
    visitId: string,
    leadId: string,
    actorId: string,
    actorRole: string,
  ): Promise<FieldVisit> {
    if (!isValidObjectId(visitId) || !isValidObjectId(leadId)) {
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit or Lead not found.');
    }
    const lead = (await SavedLeadModel.findById(leadId).lean().exec()) as {
      businessSnapshot?: {
        name?: string;
        phone?: string;
        address?: { fullAddress?: string; city?: string };
      };
    } | null;
    if (!lead) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');

    const name = lead.businessSnapshot?.name;
    const phone = lead.businessSnapshot?.phone;
    const addr =
      lead.businessSnapshot?.address?.fullAddress || lead.businessSnapshot?.address?.city;

    const updated = await FieldVisitModel.findByIdAndUpdate(
      visitId,
      {
        $set: {
          leadId: new Types.ObjectId(leadId),
          ...(name ? { clientName: name, clientCompany: name } : {}),
          ...(phone ? { clientPhone: phone } : {}),
          ...(addr ? { clientAddress: addr } : {}),
        },
      },
      { new: true },
    )
      .lean()
      .exec();
    if (!updated) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    await SavedLeadModel.findByIdAndUpdate(leadId, {
      $set: { lastActivityAt: new Date() },
    }).exec();

    return this.getFieldVisit(visitId, actorId, actorRole);
  }

  public async convertVisitToSavedLead(
    visitId: string,
    actorId: string,
    actorRole: string,
  ): Promise<{ visit: FieldVisit; leadId: string }> {
    if (!isValidObjectId(visitId)) {
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');
    }
    const visit = (await FieldVisitModel.findById(visitId)
      .lean()
      .exec()) as unknown as VisitDoc | null;
    if (!visit) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    if (visit.leadId) {
      const enriched = await this.getFieldVisit(visitId, actorId, actorRole);
      return { visit: enriched, leadId: visit.leadId.toString() };
    }

    const businessName =
      visit.clientCompany?.trim() ||
      visit.clientName?.trim() ||
      `Client ${visit.visitId || 'Visit'}`;
    const userObjectId = isValidObjectId(actorId)
      ? new Types.ObjectId(actorId)
      : visit.executiveId;

    const newLead = await SavedLeadModel.create({
      userId: userObjectId,
      provider: 'MANUAL',
      providerPlaceId: `VISIT-${visit._id.toString()}`,
      businessSnapshot: {
        id: `VISIT-${visit._id.toString()}`,
        provider: 'MANUAL',
        providerId: `VISIT-${visit._id.toString()}`,
        name: businessName,
        category: 'Field Client',
        type: 'Client Account',
        scale: 'Unknown',
        phone: visit.clientPhone || null,
        mobile: visit.clientPhone || null,
        website: null,
        email: null,
        openingHours: null,
        address: {
          fullAddress: visit.clientAddress || visit.visitAddress || 'Client Location',
          city: 'Local',
        },
        latitude: typeof visit.latitude === 'number' ? visit.latitude : 0,
        longitude: typeof visit.longitude === 'number' ? visit.longitude : 0,
        distanceMeters: 0,
        leadScore: 60,
        dataQuality: 80,
        crmStatus: visit.status === 'COMPLETED' ? 'CONTACTED' : 'NEW',
        notes: '',
        tags: [],
        source: 'field_visit',
        searchLocation: 'Local',
        searchRadiusMeters: 0,
        searchDate: new Date().toISOString(),
      },
      source: 'field_visit',
      locationSource: 'manual_pin',
      status: visit.status === 'COMPLETED' ? 'CONTACTED' : 'NEW',
      stage: visit.status === 'COMPLETED' ? 'CONTACTED' : 'MEETING_SCHEDULED',
      priority: 'MEDIUM',
      lastActivityAt: new Date(),
      lastContactedAt: visit.checkInTime ? new Date(visit.checkInTime) : new Date(),
    });

    await FieldVisitModel.findByIdAndUpdate(visitId, {
      $set: { leadId: newLead._id },
    }).exec();

    const enriched = await this.getFieldVisit(visitId, actorId, actorRole);
    return { visit: enriched, leadId: newLead._id.toString() };
  }

  public async completeFieldVisit(
    visitId: string,
    input: CompleteFieldVisitRequest,
    executiveId: string,
  ): Promise<FieldVisit> {
    if (!isValidObjectId(visitId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');
    const doc = (await FieldVisitModel.findOne({
      _id: visitId,
      executiveId: new Types.ObjectId(executiveId),
    })
      .lean()
      .exec()) as unknown as VisitDoc | null;
    if (!doc) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');
    if (doc.status === 'CANCELLED')
      throw new AppError(409, 'VISIT_CANCELLED', 'Cannot complete a cancelled visit.');
    if (doc.status === 'COMPLETED')
      throw new AppError(409, 'ALREADY_COMPLETED', 'This visit is already completed.');

    // If assigned to a manager's team, mark PENDING_APPROVAL for manager approval; otherwise COMPLETED
    const newStatus = doc.managerId ? 'PENDING_APPROVAL' : 'COMPLETED';

    const updated = (await FieldVisitModel.findByIdAndUpdate(
      visitId,
      {
        $set: {
          status: newStatus,
          completedAt: new Date(),
          completionNotes: input.completionNotes ?? '',
          ...(typeof input.latitude === 'number' ? { latitude: input.latitude } : {}),
          ...(typeof input.longitude === 'number' ? { longitude: input.longitude } : {}),
        },
      },
      { new: true },
    )
      .lean()
      .exec()) as unknown as VisitDoc | null;

    if (!updated) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    await this.logActivity({
      visitId: updated._id,
      action: 'COMPLETED',
      performedBy: executiveId,
      performedByRole: 'FIELD_EXECUTIVE',
      targetUserId: updated.managerId ?? null,
      previousValue: doc.status,
      newValue: newStatus,
      notes: input.completionNotes ?? '',
      visitDate: updated.scheduledDate,
    });

    const exec = (await UserModel.findById(updated.executiveId)
      .lean()
      .exec()) as unknown as ManagerUserDoc | null;
    const mgr = updated.managerId
      ? ((await UserModel.findById(updated.managerId).lean().exec()) as unknown as ManagerUserDoc)
      : null;
    return serializeVisit(updated, {
      executiveName: exec?.displayName,
      executiveEmail: exec?.email,
      managerName: mgr?.displayName,
    });
  }

  public async approveFieldVisit(
    visitId: string,
    actorId: string,
    actorRole: string,
  ): Promise<FieldVisit> {
    if (!isValidObjectId(visitId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');
    const doc = (await FieldVisitModel.findById(visitId)
      .lean()
      .exec()) as unknown as VisitDoc | null;
    if (!doc) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    const normRole = normalizeUserRole(actorRole);
    if (
      normRole === 'MANAGER' &&
      (!doc.managerId || doc.managerId.toString() !== actorId)
    ) {
      throw new AppError(
        403,
        'INSUFFICIENT_PERMISSIONS',
        'You can only approve visits from your teams.',
      );
    }

    const updated = (await FieldVisitModel.findByIdAndUpdate(
      visitId,
      {
        $set: {
          status: 'COMPLETED',
          approvedAt: new Date(),
          approvedBy: new Types.ObjectId(actorId),
        },
      },
      { new: true },
    )
      .lean()
      .exec()) as unknown as VisitDoc | null;

    if (!updated) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    await this.logActivity({
      visitId: updated._id,
      action: 'APPROVED',
      performedBy: actorId,
      performedByRole: actorRole,
      targetUserId: updated.executiveId,
      previousValue: doc.status,
      newValue: 'COMPLETED',
      visitDate: updated.scheduledDate,
    });

    const exec = (await UserModel.findById(updated.executiveId)
      .lean()
      .exec()) as unknown as ManagerUserDoc | null;
    const mgr = updated.managerId
      ? ((await UserModel.findById(updated.managerId).lean().exec()) as unknown as ManagerUserDoc)
      : null;
    const approver = (await UserModel.findById(actorId)
      .lean()
      .exec()) as unknown as ManagerUserDoc | null;

    return serializeVisit(updated, {
      executiveName: exec?.displayName,
      executiveEmail: exec?.email,
      managerName: mgr?.displayName,
      approvedByName: approver?.displayName,
    });
  }

  public async cancelFieldVisit(
    visitId: string,
    actorId: string,
    actorRole: string,
  ): Promise<FieldVisit> {
    if (!isValidObjectId(visitId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');
    const doc = (await FieldVisitModel.findById(visitId)
      .lean()
      .exec()) as unknown as VisitDoc | null;
    if (!doc) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');
    const normRole = normalizeUserRole(actorRole);
    if (
      normRole === 'MANAGER' &&
      (!doc.managerId || doc.managerId.toString() !== actorId)
    ) {
      throw new AppError(
        403,
        'INSUFFICIENT_PERMISSIONS',
        'You can only cancel visits from your teams.',
      );
    }
    if (doc.status === 'COMPLETED')
      throw new AppError(409, 'ALREADY_COMPLETED', 'Cannot cancel a completed visit.');
    if (doc.status === 'CANCELLED')
      throw new AppError(409, 'ALREADY_CANCELLED', 'Visit is already cancelled.');

    const updated = (await FieldVisitModel.findByIdAndUpdate(
      visitId,
      { $set: { status: 'CANCELLED' } },
      { new: true },
    )
      .lean()
      .exec()) as unknown as VisitDoc | null;
    if (!updated) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');
    await this.logActivity({
      visitId: updated._id,
      action: 'CANCELLED',
      performedBy: actorId,
      performedByRole: actorRole,
      targetUserId: updated.executiveId,
      previousValue: doc.status,
      newValue: 'CANCELLED',
      visitDate: updated.scheduledDate,
    });
    const exec = (await UserModel.findById(updated.executiveId)
      .lean()
      .exec()) as unknown as ManagerUserDoc | null;
    return serializeVisit(updated, {
      executiveName: exec?.displayName,
      executiveEmail: exec?.email,
    });
  }

  public async hideVisitFromVisitsList(
    visitId: string,
    actorId: string,
    actorRole: string,
  ): Promise<{ success: boolean; message: string; visitId: string }> {
    if (!isValidObjectId(visitId))
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');
    const doc = (await FieldVisitModel.findById(visitId)
      .lean()
      .exec()) as unknown as VisitDoc | null;
    if (!doc) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Field visit not found.');

    const normRole = normalizeUserRole(actorRole);
    if (
      normRole === 'MANAGER' &&
      doc.managerId &&
      doc.managerId.toString() !== actorId
    ) {
      throw new AppError(
        403,
        'INSUFFICIENT_PERMISSIONS',
        'You can only manage visits from your teams.',
      );
    }
    if (
      normRole === 'MEMBER' &&
      doc.executiveId.toString() !== actorId &&
      doc.createdBy.toString() !== actorId
    ) {
      throw new AppError(
        403,
        'INSUFFICIENT_PERMISSIONS',
        'You can only remove visits assigned to you.',
      );
    }

    await FieldVisitModel.findByIdAndUpdate(visitId, {
      $set: { hiddenFromVisitsList: true },
    }).exec();

    await this.logActivity({
      visitId: doc._id,
      action: 'REMOVED_FROM_VISITS_LIST',
      performedBy: actorId,
      performedByRole: actorRole,
      targetUserId: doc.executiveId,
      previousValue: doc.hiddenFromVisitsList ? 'true' : 'false',
      newValue: 'true',
      notes: 'Visit removed/hidden from visits list page.',
      visitDate: doc.scheduledDate,
    });

    return { success: true, message: 'Visit removed from visits view.', visitId };
  }

  public async getDateStats(
    date: string,
    actorId: string,
    actorRole: string,
    filters?: { executiveId?: string; teamId?: string },
  ): Promise<DateFieldVisitStats> {
    const query = this.buildVisitScope(actorId, actorRole, filters);
    query.scheduledDate = date;
    const [total, scheduled, pending, pendingApproval, completed, cancelled] = await Promise.all([
      FieldVisitModel.countDocuments(query),
      FieldVisitModel.countDocuments({ ...query, status: 'SCHEDULED' }),
      FieldVisitModel.countDocuments({ ...query, status: 'PENDING' }),
      FieldVisitModel.countDocuments({ ...query, status: 'PENDING_APPROVAL' }),
      FieldVisitModel.countDocuments({ ...query, status: 'COMPLETED' }),
      FieldVisitModel.countDocuments({ ...query, status: 'CANCELLED' }),
    ]);
    return {
      date,
      total,
      scheduled,
      pending,
      pendingApproval,
      completed,
      cancelled,
      completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  }

  public async getMonthSummary(
    year: number,
    month: number,
    actorId: string,
    actorRole: string,
    filters?: { executiveId?: string; teamId?: string },
  ): Promise<MonthVisitSummary> {
    const start = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const end = `${year}-${String(month).padStart(2, '0')}-${String(endDate).padStart(2, '0')}`;
    const rows = await FieldVisitModel.aggregate<{
      _id: { date: string; status: string };
      count: number;
    }>([
      {
        $match: {
          ...this.buildVisitScope(actorId, actorRole, filters),
          scheduledDate: { $gte: start, $lte: end },
        },
      },
      { $group: { _id: { date: '$scheduledDate', status: '$status' }, count: { $sum: 1 } } },
    ]).exec();
    const days: MonthVisitSummary['days'] = {};
    for (const row of rows) {
      const day = (days[row._id.date] ??= { total: 0, scheduled: 0, pending: 0, completed: 0 });
      day.total += row.count;
      if (row._id.status === 'SCHEDULED') day.scheduled += row.count;
      if (row._id.status === 'PENDING' || row._id.status === 'PENDING_APPROVAL')
        day.pending += row.count;
      if (row._id.status === 'COMPLETED') day.completed += row.count;
    }
    return { month: `${year}-${String(month).padStart(2, '0')}`, days };
  }

  public async listActivityLogs(
    date: string,
    actorId: string,
    actorRole: string,
    filters?: { executiveId?: string },
  ): Promise<ActivityLog[]> {
    const scope = this.buildVisitScope(
      actorId,
      actorRole,
      filters?.executiveId ? { executiveId: filters.executiveId } : undefined,
    );
    const visits = await FieldVisitModel.find(scope).select('_id').lean().exec();
    // Some legacy visits have malformed string ids. Mongoose's
    // isValidObjectId() is intentionally permissive, so validate the exact
    // Mongo ObjectId format before matching activity records.
    const visitIds = visits
      .map((visit) => String(visit._id))
      .filter((id) => /^[a-f\d]{24}$/i.test(id))
      .map((id) => new Types.ObjectId(id));
    if (!visitIds.length) return [];
    const allowedVisitIds = new Set(visitIds.map((id) => id.toString()));
    const logs = (await ActivityLogModel.find({ visitDate: date })
      .sort({ createdAt: -1 })
      .limit(500)
      .lean()
      .exec()) as unknown as ActivityLogDoc[];
    const scopedLogs = logs.filter((log) => allowedVisitIds.has(String(log.visitId))).slice(0, 100);
    const userIds = [
      ...new Set(
        scopedLogs.flatMap((log) =>
          [log.performedBy, log.targetUserId].filter(Boolean).map(String),
        ),
      ),
    ];
    const validUserObjectIds = userIds
      .filter((id) => isValidObjectId(id))
      .map((id) => new Types.ObjectId(id));
    const users = validUserObjectIds.length
      ? await UserModel.find({ _id: mongoose.trusted({ $in: validUserObjectIds }) })
          .lean()
          .exec()
      : [];
    const userMap = new Map(
      users.map((user) => [user._id.toString(), user as unknown as ManagerUserDoc]),
    );
    return scopedLogs.map((log) =>
      serializeActivityLog(
        log,
        userMap.get(log.performedBy.toString()),
        log.targetUserId ? userMap.get(log.targetUserId.toString()) : null,
      ),
    );
  }

  private buildVisitScope(
    actorId: string,
    actorRole: string,
    filters?: { executiveId?: string; teamId?: string },
  ): Record<string, unknown> {
    const normRole = normalizeUserRole(actorRole);
    const query: Record<string, unknown> = {};
    if (normRole === 'MEMBER')
      query.executiveId = new Types.ObjectId(actorId);
    else if (normRole === 'MANAGER') query.managerId = new Types.ObjectId(actorId);
    if (
      filters?.executiveId &&
      isValidObjectId(filters.executiveId) &&
      normRole !== 'MEMBER'
    )
      query.executiveId = new Types.ObjectId(filters.executiveId);
    if (filters?.teamId && isValidObjectId(filters.teamId))
      query.teamId = new Types.ObjectId(filters.teamId);
    return query;
  }

  private async logActivity(input: {
    visitId: Types.ObjectId | string;
    action: ActivityLog['action'];
    performedBy: Types.ObjectId | string;
    performedByRole: string;
    targetUserId?: Types.ObjectId | string | null;
    previousValue?: string | null;
    newValue?: string | null;
    notes?: string;
    visitDate: string;
  }): Promise<void> {
    try {
      const visitObjectId = isValidObjectId(input.visitId)
        ? new Types.ObjectId(input.visitId.toString())
        : null;
      const performedByObjectId = isValidObjectId(input.performedBy)
        ? new Types.ObjectId(input.performedBy.toString())
        : null;
      const targetUserObjectId =
        input.targetUserId && isValidObjectId(input.targetUserId)
          ? new Types.ObjectId(input.targetUserId.toString())
          : null;

      if (!visitObjectId || !performedByObjectId) {
        return;
      }

      await ActivityLogModel.create({
        visitId: visitObjectId,
        action: input.action,
        performedBy: performedByObjectId,
        performedByRole: input.performedByRole,
        targetUserId: targetUserObjectId,
        previousValue: input.previousValue ?? null,
        newValue: input.newValue ?? null,
        notes: input.notes ?? '',
        visitDate: input.visitDate,
      });
    } catch (err) {
      console.warn('ActivityLogModel.create failed:', err);
    }
  }

  public async getFieldVisitStats(actorId: string, actorRole: string): Promise<FieldVisitStats> {
    const normRole = normalizeUserRole(actorRole);
    const query: Record<string, unknown> = {};
    if (normRole === 'MEMBER')
      query.executiveId = new Types.ObjectId(actorId);
    else if (normRole === 'MANAGER') query.managerId = new Types.ObjectId(actorId);

    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const today = `${y}-${m}-${day}`;

    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    const wy = weekStart.getFullYear();
    const wm = String(weekStart.getMonth() + 1).padStart(2, '0');
    const wday = String(weekStart.getDate()).padStart(2, '0');
    const weekStartStr = `${wy}-${wm}-${wday}`;

    const [total, scheduled, pending, completed, cancelled, todayVisits, thisWeekVisits] =
      await Promise.all([
        FieldVisitModel.collection.countDocuments(query),
        FieldVisitModel.collection.countDocuments({ ...query, status: 'SCHEDULED' }),
        FieldVisitModel.collection.countDocuments({ ...query, status: 'PENDING' }),
        FieldVisitModel.collection.countDocuments({ ...query, status: 'COMPLETED' }),
        FieldVisitModel.collection.countDocuments({ ...query, status: 'CANCELLED' }),
        FieldVisitModel.collection.countDocuments({ ...query, scheduledDate: today }),
        FieldVisitModel.collection.countDocuments({
          ...query,
          scheduledDate: { $gte: weekStartStr },
        }),
      ]);

    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {
      total,
      scheduled,
      pending,
      completed,
      cancelled,
      todayVisits,
      thisWeekVisits,
      completionRate,
    };
  }

  public async transitionOverdueVisitsToPending(): Promise<number> {
    const today = new Date().toISOString().slice(0, 10);
    const result = await FieldVisitModel.collection.updateMany(
      { status: 'SCHEDULED', scheduledDate: { $lt: today } },
      { $set: { status: 'PENDING' } },
    );
    return result.modifiedCount;
  }

  // ─── Global Attendance Tracking ───────────────────────────────────────────

  public async getCurrentAttendance(userId: string): Promise<AttendanceRecord | null> {
    const doc = await AttendanceModel.findOne({
      userId: new Types.ObjectId(userId),
      status: 'CHECKED_IN',
    })
      .sort({ createdAt: -1 })
      .lean();

    if (!doc) {
      return null;
    }
    return serializeAttendance(doc as unknown as AttendanceDoc);
  }

  private async syncAttendanceToFieldVisit(
    attDoc: AttendanceDoc,
    user?: {
      displayName?: string;
      email?: string;
      role?: string;
      teamId?: Types.ObjectId | null;
      managerId?: Types.ObjectId | null;
    } | null,
  ): Promise<void> {
    const visitId = `ATT-${attDoc.date.replace(/-/g, '')}-${attDoc._id.toString().slice(-4).toUpperCase()}`;
    const existing = await FieldVisitModel.findOne({ visitId });
    const checkInMsg = attDoc.checkInNotes?.trim() || '';
    const checkOutMsg = attDoc.checkOutNotes?.trim() || '';
    const combinedMsg = [
      checkInMsg ? `In: ${checkInMsg}` : '',
      checkOutMsg ? `Out: ${checkOutMsg}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    const roleLabel = (attDoc.userRole || user?.role || 'Employee').replace(/_/g, ' ');
    const clientName = attDoc.userName || user?.displayName || user?.email || 'Employee Check-In';

    if (!existing) {
      await FieldVisitModel.create({
        visitId,
        leadId: null,
        clientName,
        clientCompany: `${roleLabel} Check-In`,
        executiveId: new Types.ObjectId(attDoc.userId.toString()),
        teamId: user?.teamId || null,
        managerId: user?.managerId || null,
        scheduledDate: attDoc.date,
        scheduledTime: new Date(attDoc.checkInTime).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        checkInTime: new Date(attDoc.checkInTime),
        checkOutTime: attDoc.checkOutTime ? new Date(attDoc.checkOutTime) : null,
        durationMinutes: attDoc.durationMinutes ?? null,
        status: attDoc.status === 'CHECKED_OUT' ? 'COMPLETED' : 'ACTIVE',
        purpose: checkInMsg ? `Check-In: ${checkInMsg}` : 'Daily Check-In',
        notes: checkInMsg,
        completionNotes: checkOutMsg,
        summary: combinedMsg || 'Daily Attendance',
        discussionNotes: combinedMsg || checkInMsg,
        completedAt: attDoc.checkOutTime ? new Date(attDoc.checkOutTime) : null,
        createdBy: new Types.ObjectId(attDoc.userId.toString()),
      });
    } else {
      existing.checkOutTime = attDoc.checkOutTime ? new Date(attDoc.checkOutTime) : null;
      existing.durationMinutes = attDoc.durationMinutes ?? null;
      existing.status = attDoc.status === 'CHECKED_OUT' ? 'COMPLETED' : 'ACTIVE';
      if (checkOutMsg) existing.completionNotes = checkOutMsg;
      if (checkInMsg) existing.notes = checkInMsg;
      if (combinedMsg) {
        existing.summary = combinedMsg;
        existing.discussionNotes = combinedMsg;
      }
      if (attDoc.checkOutTime) existing.completedAt = new Date(attDoc.checkOutTime);
      await existing.save();
    }
  }

  public async checkInAttendance(userId: string, notes?: string): Promise<AttendanceRecord> {
    const user = await UserModel.findById(userId).lean();
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }

    const existing = await AttendanceModel.findOne({
      userId: new Types.ObjectId(userId),
      status: 'CHECKED_IN',
    });
    if (existing) {
      return serializeAttendance(existing as unknown as AttendanceDoc);
    }

    const now = new Date();
    const date = now.toISOString().slice(0, 10);
    const created = await AttendanceModel.create({
      userId: new Types.ObjectId(userId),
      userName: user.displayName || user.email,
      userRole: user.role,
      date,
      checkInTime: now,
      checkInNotes: notes || '',
      status: 'CHECKED_IN',
    });

    try {
      await this.syncAttendanceToFieldVisit(created as unknown as AttendanceDoc, user);
    } catch {
      // Non-blocking sync
    }

    return serializeAttendance(created as unknown as AttendanceDoc);
  }

  public async checkOutAttendance(userId: string, notes?: string): Promise<AttendanceRecord> {
    const existing = await AttendanceModel.findOne({
      userId: new Types.ObjectId(userId),
      status: 'CHECKED_IN',
    }).sort({ createdAt: -1 });

    if (!existing) {
      throw new AppError(400, 'NO_ACTIVE_CHECKIN', 'No active check-in session found to check out from.');
    }

    const checkOutTime = new Date();
    const durationMinutes = Math.max(
      0,
      Math.round((checkOutTime.getTime() - new Date(existing.checkInTime).getTime()) / (1000 * 60)),
    );

    existing.checkOutTime = checkOutTime;
    if (notes) {
      existing.checkOutNotes = notes;
    }
    existing.durationMinutes = durationMinutes;
    existing.status = 'CHECKED_OUT';
    await existing.save();

    try {
      const user = await UserModel.findById(userId).lean();
      await this.syncAttendanceToFieldVisit(existing as unknown as AttendanceDoc, user);
    } catch {
      // Non-blocking sync
    }

    return serializeAttendance(existing as unknown as AttendanceDoc);
  }

  public async getAttendanceHistory(
    userId: string,
    role: string,
    limit = 50,
  ): Promise<AttendanceRecord[]> {
    const query =
      role === 'ADMIN' || role === 'SUPER_ADMIN'
        ? {}
        : { userId: new Types.ObjectId(userId) };

    const docs = await AttendanceModel.find(query)
      .sort({ checkInTime: -1 })
      .limit(limit)
      .lean();

    return docs.map((doc) => serializeAttendance(doc as unknown as AttendanceDoc));
  }
}
