import { randomBytes } from 'node:crypto';
import {
  normalizeUserRole,
  type AccessCode,
  type AccessCodeCreated,
  type ActivityLog,
  type DateFieldVisitStats,
  type CompleteFieldVisitRequest,
  type CreateAccessCodeRequest,
  type CreateFieldExecutiveRequest,
  type CreateFieldVisitRequest,
  type CreateManagerRequest,
  type CreateTeamRequest,
  type FieldOpManager,
  type FieldVisit,
  type FieldVisitStats,
  type MonthVisitSummary,
  type Team,
  type UpdateManagerRequest,
  type UpdateTeamRequest,
} from '@leadsphere/contracts';
import { Types, isValidObjectId } from 'mongoose';
import { AppError } from '../../shared/errors/app-error.js';
import { UserModel } from '../users/user.model.js';
import { AccessCodeModel } from './access-code.model.js';
import { FieldVisitModel } from './field-visit.model.js';
import { FieldOpsTeamModel } from './team.model.js';
import { ActivityLogModel } from './activity-log.model.js';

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
  leadId?: Types.ObjectId | string | null;
  executiveId: Types.ObjectId | string;
  teamId?: Types.ObjectId | string | null;
  managerId?: Types.ObjectId | string | null;
  scheduledDate: string;
  scheduledTime?: string | null;
  status: string;
  purpose?: string;
  notes?: string;
  visitAddress?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  completedAt?: Date | string | null;
  completionNotes?: string;
  approvedAt?: Date | string | null;
  approvedBy?: Types.ObjectId | string | null;
  createdBy: Types.ObjectId | string;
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

function serializeVisit(
  doc: VisitDoc,
  extra?: {
    executiveName?: string | undefined;
    executiveEmail?: string | undefined;
    teamName?: string | undefined;
    managerName?: string | undefined;
    approvedByName?: string | undefined;
  },
): FieldVisit {
  return {
    id: doc._id.toString(),
    leadId: doc.leadId ? doc.leadId.toString() : null,
    executiveId: doc.executiveId.toString(),
    executiveName: extra?.executiveName,
    executiveEmail: extra?.executiveEmail,
    teamId: doc.teamId ? doc.teamId.toString() : null,
    teamName: extra?.teamName,
    managerId: doc.managerId ? doc.managerId.toString() : null,
    managerName: extra?.managerName,
    scheduledDate: doc.scheduledDate,
    scheduledTime: doc.scheduledTime ?? null,
    status: doc.status as FieldVisit['status'],
    purpose: doc.purpose ?? '',
    notes: doc.notes ?? '',
    visitAddress: doc.visitAddress ?? null,
    latitude: doc.latitude ?? null,
    longitude: doc.longitude ?? null,
    completedAt: doc.completedAt ? new Date(doc.completedAt).toISOString() : null,
    completionNotes: doc.completionNotes ?? '',
    approvedAt: doc.approvedAt ? new Date(doc.approvedAt).toISOString() : null,
    approvedBy: doc.approvedBy ? doc.approvedBy.toString() : null,
    approvedByName: extra?.approvedByName,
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

export class FieldOpsService {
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
    const managers = (await UserModel.find({ role: { $in: ['MANAGER', 'LEAD_EXECUTIVE_MANAGER'] } })
      .sort({ displayName: 1 })
      .lean()
      .exec()) as unknown as ManagerUserDoc[];
    return Promise.all(
      managers.map(async (m) => {
        const [teamCount, executiveCount] = await Promise.all([
          FieldOpsTeamModel.countDocuments({ managerId: m._id, status: 'ACTIVE' }),
          UserModel.countDocuments({
            managerId: m._id,
            role: { $in: ['MEMBER', 'FIELD_EXECUTIVE'] },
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
      role: { $in: ['MANAGER', 'LEAD_EXECUTIVE_MANAGER'] },
    })
      .lean()
      .exec()) as unknown as ManagerUserDoc | null;
    if (!m) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Manager not found.');
    const [teamCount, executiveCount] = await Promise.all([
      FieldOpsTeamModel.countDocuments({ managerId: m._id, status: 'ACTIVE' }),
      UserModel.countDocuments({
        managerId: m._id,
        role: { $in: ['MEMBER', 'FIELD_EXECUTIVE'] },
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
      updated = (await UserModel.findOneAndUpdate(
        { _id: managerId, role: { $in: ['MANAGER', 'LEAD_EXECUTIVE_MANAGER'] } },
        { $set: updates },
        { new: true },
      )
        .lean()
        .exec()) as unknown as ManagerUserDoc | null;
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
        role: { $in: ['MEMBER', 'FIELD_EXECUTIVE'] },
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
      role: { $in: ['MANAGER', 'LEAD_EXECUTIVE_MANAGER'] },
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
            role: { $in: ['MEMBER', 'FIELD_EXECUTIVE'] },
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
        role: { $in: ['MEMBER', 'FIELD_EXECUTIVE'] },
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
        role: { $in: ['MEMBER', 'FIELD_EXECUTIVE'] },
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
      role: { $in: ['MEMBER', 'FIELD_EXECUTIVE', 'EXECUTIVE'] },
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

  public async createFieldVisit(
    input: CreateFieldVisitRequest,
    actorId: string,
    actorRole: string,
  ): Promise<FieldVisit> {
    let executive: ManagerUserDoc | null = null;
    const cleanId = (input.executiveId || actorId).trim();

    if (isValidObjectId(cleanId)) {
      executive = (await UserModel.findOne({ _id: cleanId })
        .lean()
        .exec()) as unknown as ManagerUserDoc | null;
    }

    if (!executive && isValidObjectId(actorId)) {
      executive = (await UserModel.findById(actorId)
        .lean()
        .exec()) as unknown as ManagerUserDoc | null;
    }

    if (!executive) {
      throw new AppError(
        404,
        'RESOURCE_NOT_FOUND',
        `Field executive '${input.executiveId}' not found or inactive.`,
      );
    }

    if (actorRole === 'LEAD_EXECUTIVE_MANAGER') {
      if (!executive.managerId || executive.managerId.toString() !== actorId) {
        throw new AppError(
          403,
          'INSUFFICIENT_PERMISSIONS',
          'You can only schedule visits for executives in your teams.',
        );
      }
    }

    const doc = (await FieldVisitModel.create({
      leadId:
        input.leadId && isValidObjectId(input.leadId) ? new Types.ObjectId(input.leadId) : null,
      executiveId: new Types.ObjectId(executive._id.toString()),
      teamId: executive.teamId ? new Types.ObjectId(executive.teamId.toString()) : null,
      managerId: executive.managerId ? new Types.ObjectId(executive.managerId.toString()) : null,
      scheduledDate: input.scheduledDate,
      scheduledTime: input.scheduledTime ?? null,
      purpose: input.purpose ?? 'Client Visit',
      notes: input.notes ?? '',
      visitAddress: input.visitAddress ?? null,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      createdBy: new Types.ObjectId(actorId),
      status: 'SCHEDULED',
    })) as unknown as VisitDoc;

    await this.logActivity({
      visitId: doc._id,
      action: 'CREATED',
      performedBy: actorId,
      performedByRole: actorRole,
      targetUserId: executive._id,
      newValue: 'SCHEDULED',
      notes: input.notes ?? '',
      visitDate: doc.scheduledDate,
    });

    return serializeVisit(doc, {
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
    },
  ): Promise<FieldVisit[]> {
    const query: Record<string, unknown> = {};
    if (actorRole === 'FIELD_EXECUTIVE' || actorRole === 'EXECUTIVE') {
      query.executiveId = new Types.ObjectId(actorId);
    } else if (actorRole === 'USER') {
      query.$or = [
        { createdBy: new Types.ObjectId(actorId) },
        { executiveId: new Types.ObjectId(actorId) },
      ];
    } else if (actorRole === 'LEAD_EXECUTIVE_MANAGER') {
      query.managerId = new Types.ObjectId(actorId);
    } else if (actorRole === 'ADMIN') {
      if (filters?.managerId && isValidObjectId(filters.managerId))
        query.managerId = new Types.ObjectId(filters.managerId);
      if (filters?.teamId && isValidObjectId(filters.teamId))
        query.teamId = new Types.ObjectId(filters.teamId);
    }

    if (filters?.status && filters.status !== 'all') query.status = filters.status;
    if (filters?.date) query.scheduledDate = filters.date;
    if (
      filters?.executiveId &&
      isValidObjectId(filters.executiveId) &&
      actorRole !== 'FIELD_EXECUTIVE' &&
      actorRole !== 'EXECUTIVE'
    )
      query.executiveId = new Types.ObjectId(filters.executiveId);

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
        return serializeVisit(doc, {
          executiveName: exec?.displayName,
          executiveEmail: exec?.email,
          teamName: team?.name,
          managerName: mgr?.displayName,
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

    if (actorRole === 'FIELD_EXECUTIVE' && doc.executiveId.toString() !== actorId) {
      throw new AppError(
        403,
        'INSUFFICIENT_PERMISSIONS',
        'You can only view your own field visits.',
      );
    }
    if (
      actorRole === 'LEAD_EXECUTIVE_MANAGER' &&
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
    return serializeVisit(doc, {
      executiveName: exec?.displayName,
      executiveEmail: exec?.email,
      teamName: team?.name,
      managerName: mgr?.displayName,
    });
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

    if (
      actorRole === 'LEAD_EXECUTIVE_MANAGER' &&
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
    if (
      actorRole === 'LEAD_EXECUTIVE_MANAGER' &&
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
    const users = userIds.length
      ? await UserModel.find({ _id: { $in: userIds } })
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
    const query: Record<string, unknown> = {};
    if (actorRole === 'FIELD_EXECUTIVE' || actorRole === 'EXECUTIVE')
      query.executiveId = new Types.ObjectId(actorId);
    else if (actorRole === 'LEAD_EXECUTIVE_MANAGER') query.managerId = new Types.ObjectId(actorId);
    if (
      filters?.executiveId &&
      isValidObjectId(filters.executiveId) &&
      actorRole !== 'FIELD_EXECUTIVE' &&
      actorRole !== 'EXECUTIVE'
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
    await ActivityLogModel.create(input);
  }

  public async getFieldVisitStats(actorId: string, actorRole: string): Promise<FieldVisitStats> {
    const query: Record<string, unknown> = {};
    if (actorRole === 'FIELD_EXECUTIVE' || actorRole === 'EXECUTIVE')
      query.executiveId = new Types.ObjectId(actorId);
    else if (actorRole === 'USER')
      query.$or = [
        { createdBy: new Types.ObjectId(actorId) },
        { executiveId: new Types.ObjectId(actorId) },
      ];
    else if (actorRole === 'LEAD_EXECUTIVE_MANAGER') query.managerId = new Types.ObjectId(actorId);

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
}
