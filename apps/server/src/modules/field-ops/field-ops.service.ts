import { randomBytes } from "node:crypto";
import type {
  AccessCode,
  AccessCodeCreated,
  CompleteFieldVisitRequest,
  CreateAccessCodeRequest,
  CreateFieldExecutiveRequest,
  CreateFieldVisitRequest,
  CreateManagerRequest,
  CreateTeamRequest,
  FieldOpManager,
  FieldVisit,
  FieldVisitStats,
  Team,
  UpdateTeamRequest,
} from "@leadsphere/contracts";
import { Types, isValidObjectId } from "mongoose";
import { AppError } from "../../shared/errors/app-error.js";
import { UserModel } from "../users/user.model.js";
import { AccessCodeModel } from "./access-code.model.js";
import { FieldVisitModel } from "./field-visit.model.js";
import { FieldOpsTeamModel } from "./team.model.js";

async function hashCode(code: string): Promise<string> {
  const { default: argon2 } = await import("argon2");
  return argon2.hash(code, { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 });
}

async function verifyCode(hash: string, code: string): Promise<boolean> {
  try {
    const { default: argon2 } = await import("argon2");
    return await argon2.verify(hash, code);
  } catch {
    return false;
  }
}

async function hashPassword(password: string): Promise<string> {
  const { default: argon2 } = await import("argon2");
  return argon2.hash(password, { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 });
}

function generateRawCode(prefix = "LS"): string {
  const rand = randomBytes(4).toString("hex").toUpperCase();
  return `${prefix}-${rand}`;
}

function serializeVisit(
  doc: Record<string, any>,
  extra?: {
    executiveName?: string | undefined;
    executiveEmail?: string | undefined;
    teamName?: string | undefined;
    managerName?: string | undefined;
    approvedByName?: string | undefined;
  },
): FieldVisit {
  return {
    id: (doc._id as { toString(): string }).toString(),
    leadId: doc.leadId ? (doc.leadId as { toString(): string }).toString() : null,
    executiveId: (doc.executiveId as { toString(): string }).toString(),
    executiveName: extra?.executiveName,
    executiveEmail: extra?.executiveEmail,
    teamId: doc.teamId ? (doc.teamId as { toString(): string }).toString() : null,
    teamName: extra?.teamName,
    managerId: doc.managerId ? (doc.managerId as { toString(): string }).toString() : null,
    managerName: extra?.managerName,
    scheduledDate: doc.scheduledDate as string,
    scheduledTime: (doc.scheduledTime as string | null | undefined) ?? null,
    status: doc.status as FieldVisit["status"],
    purpose: (doc.purpose as string | undefined) ?? "",
    notes: (doc.notes as string | undefined) ?? "",
    visitAddress: (doc.visitAddress as string | null | undefined) ?? null,
    latitude: (doc.latitude as number | null | undefined) ?? null,
    longitude: (doc.longitude as number | null | undefined) ?? null,
    completedAt: doc.completedAt ? (doc.completedAt as Date).toISOString() : null,
    completionNotes: (doc.completionNotes as string | undefined) ?? "",
    approvedAt: doc.approvedAt ? (doc.approvedAt as Date).toISOString() : null,
    approvedBy: doc.approvedBy ? (doc.approvedBy as { toString(): string }).toString() : null,
    approvedByName: extra?.approvedByName,
    createdBy: (doc.createdBy as { toString(): string }).toString(),
    createdAt: (doc.createdAt as Date).toISOString(),
  };
}

function serializeTeam(
  doc: Record<string, any>,
  managerUser?: Record<string, any> | null,
  executiveCount = 0,
): Team {
  return {
    id: (doc._id as { toString(): string }).toString(),
    name: doc.name as string,
    code: doc.code as string,
    managerId: (doc.managerId as { toString(): string }).toString(),
    managerName: managerUser?.displayName as string | undefined,
    managerEmail: managerUser?.email as string | undefined,
    description: (doc.description as string | null | undefined) ?? null,
    status: doc.status as Team["status"],
    executiveCount,
    createdAt: (doc.createdAt as Date).toISOString(),
  };
}

function serializeManager(
  doc: Record<string, any>,
  teamCount = 0,
  executiveCount = 0,
): FieldOpManager {
  return {
    id: (doc._id as { toString(): string }).toString(),
    email: doc.email as string,
    displayName: doc.displayName as string,
    phone: (doc.phone as string | null | undefined) ?? null,
    employeeId: (doc.employeeId as string | null | undefined) ?? null,
    status: doc.status as "ACTIVE" | "SUSPENDED" | "DELETED",
    teamCount,
    executiveCount,
    createdAt: (doc.createdAt as Date).toISOString(),
  };
}

function serializeAccessCode(
  doc: Record<string, any>,
  user?: Record<string, any> | null,
): AccessCode {
  return {
    id: (doc._id as { toString(): string }).toString(),
    displayIdentifier: doc.displayIdentifier as string,
    assignedTo: (doc.assignedTo as { toString(): string }).toString(),
    assignedToName: user?.displayName as string | undefined,
    assignedToEmail: user?.email as string | undefined,
    assignedType: doc.assignedType as "MANAGER" | "FIELD_EXECUTIVE",
    status: doc.status as "ACTIVE" | "REVOKED" | "EXPIRED",
    expiresAt: doc.expiresAt ? (doc.expiresAt as Date).toISOString() : null,
    lastUsedAt: doc.lastUsedAt ? (doc.lastUsedAt as Date).toISOString() : null,
    createdAt: (doc.createdAt as Date).toISOString(),
  };
}

export class FieldOpsService {
  // ─── Managers ─────────────────────────────────────────────────────────────

  public async createManager(input: CreateManagerRequest, adminUserId: string): Promise<FieldOpManager & { rawCode: string }> {
    const passwordHash = await hashPassword(input.password);
    let doc: Record<string, any>;
    try {
      doc = (await UserModel.create({
        email: input.email,
        displayName: input.displayName,
        passwordHash,
        role: "LEAD_EXECUTIVE_MANAGER",
        phone: input.phone ?? null,
        employeeId: input.employeeId ?? null,
        status: "ACTIVE",
      })) as unknown as Record<string, any>;
    } catch (error: unknown) {
      if ((error as { code?: number })?.code === 11_000)
        throw new AppError(409, "EMAIL_ALREADY_REGISTERED", "A user with this email already exists.");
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
    const managers = await UserModel.find({ role: "LEAD_EXECUTIVE_MANAGER" }).sort({ displayName: 1 }).lean().exec();
    return Promise.all(
      managers.map(async (m) => {
        const mDoc = m as unknown as Record<string, any>;
        const [teamCount, executiveCount] = await Promise.all([
          FieldOpsTeamModel.countDocuments({ managerId: m._id, status: "ACTIVE" }),
          UserModel.countDocuments({ managerId: m._id, role: "FIELD_EXECUTIVE", status: "ACTIVE" }),
        ]);
        return serializeManager(mDoc, teamCount, executiveCount);
      }),
    );
  }

  public async getManager(managerId: string): Promise<FieldOpManager> {
    if (!isValidObjectId(managerId)) throw new AppError(404, "RESOURCE_NOT_FOUND", "Manager not found.");
    const m = await UserModel.findOne({ _id: managerId, role: "LEAD_EXECUTIVE_MANAGER" }).lean().exec();
    if (!m) throw new AppError(404, "RESOURCE_NOT_FOUND", "Manager not found.");
    const mDoc = m as unknown as Record<string, any>;
    const [teamCount, executiveCount] = await Promise.all([
      FieldOpsTeamModel.countDocuments({ managerId: m._id, status: "ACTIVE" }),
      UserModel.countDocuments({ managerId: m._id, role: "FIELD_EXECUTIVE", status: "ACTIVE" }),
    ]);
    return serializeManager(mDoc, teamCount, executiveCount);
  }

  public async resetUserPassword(userId: string, newPassword: string, actorId: string, actorRole: string): Promise<void> {
    if (!isValidObjectId(userId)) throw new AppError(404, "RESOURCE_NOT_FOUND", "User not found.");
    const user = await UserModel.findById(userId).exec();
    if (!user) throw new AppError(404, "RESOURCE_NOT_FOUND", "User not found.");

    if (actorRole === "LEAD_EXECUTIVE_MANAGER") {
      if (user.managerId?.toString() !== actorId || user.role !== "FIELD_EXECUTIVE") {
        throw new AppError(403, "INSUFFICIENT_PERMISSIONS", "You can only reset passwords for your team's executives.");
      }
    }

    const { default: argon2 } = await import("argon2");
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

  public async createTeam(input: CreateTeamRequest, actorId: string, actorRole: string): Promise<Team> {
    if (!isValidObjectId(input.managerId)) throw new AppError(400, "INVALID_MANAGER_ID", "Invalid manager ID.");
    if (actorRole === "LEAD_EXECUTIVE_MANAGER" && input.managerId !== actorId) {
      throw new AppError(403, "INSUFFICIENT_PERMISSIONS", "You can only create teams for yourself.");
    }
    const manager = await UserModel.findOne({ _id: input.managerId, role: "LEAD_EXECUTIVE_MANAGER", status: "ACTIVE" }).lean().exec();
    if (!manager) throw new AppError(404, "RESOURCE_NOT_FOUND", "Manager not found.");

    let doc: Record<string, any>;
    try {
      doc = (await FieldOpsTeamModel.create({ name: input.name, code: input.code.toUpperCase(), managerId: new Types.ObjectId(input.managerId), description: input.description ?? null })) as unknown as Record<string, any>;
    } catch (error: unknown) {
      if ((error as { code?: number })?.code === 11_000)
        throw new AppError(409, "TEAM_CODE_EXISTS", "A team with this code already exists.");
      throw error;
    }
    return serializeTeam(doc, manager as unknown as Record<string, any>, 0);
  }

  public async listTeams(actorId: string, actorRole: string): Promise<Team[]> {
    const query: Record<string, unknown> = { status: "ACTIVE" };
    if (actorRole === "LEAD_EXECUTIVE_MANAGER") query.managerId = new Types.ObjectId(actorId);
    if (actorRole === "FIELD_EXECUTIVE") {
      const user = await UserModel.findById(actorId).lean().exec();
      const userDoc = user as unknown as Record<string, any>;
      if (userDoc?.teamId) query._id = userDoc.teamId;
      else return [];
    }

    const teams = await FieldOpsTeamModel.find(query).sort({ name: 1 }).lean().exec();
    return Promise.all(
      teams.map(async (t) => {
        const tDoc = t as unknown as Record<string, any>;
        const [manager, executiveCount] = await Promise.all([
          UserModel.findById(t.managerId).lean().exec(),
          UserModel.countDocuments({ teamId: t._id, role: "FIELD_EXECUTIVE", status: "ACTIVE" }),
        ]);
        return serializeTeam(tDoc, manager as unknown as Record<string, any> | null, executiveCount);
      }),
    );
  }

  public async updateTeam(teamId: string, input: UpdateTeamRequest, actorId: string, actorRole: string): Promise<Team> {
    if (!isValidObjectId(teamId)) throw new AppError(404, "RESOURCE_NOT_FOUND", "Team not found.");
    const team = await FieldOpsTeamModel.findById(teamId).lean().exec();
    if (!team) throw new AppError(404, "RESOURCE_NOT_FOUND", "Team not found.");
    const teamDoc = team as unknown as Record<string, any>;
    if (actorRole === "LEAD_EXECUTIVE_MANAGER" && teamDoc.managerId.toString() !== actorId) {
      throw new AppError(403, "INSUFFICIENT_PERMISSIONS", "You can only update your own teams.");
    }
    const updated = (await FieldOpsTeamModel.findByIdAndUpdate(teamId, { $set: input }, { new: true }).lean().exec()) as unknown as Record<string, any>;
    const [manager, executiveCount] = await Promise.all([
      UserModel.findById(updated.managerId).lean().exec(),
      UserModel.countDocuments({ teamId: updated._id, role: "FIELD_EXECUTIVE", status: "ACTIVE" }),
    ]);
    return serializeTeam(updated, manager as unknown as Record<string, any> | null, executiveCount);
  }

  public async addExecutiveToTeam(teamId: string, input: CreateFieldExecutiveRequest, actorId: string, actorRole: string): Promise<{ user: Record<string, unknown>; rawCode: string }> {
    if (!isValidObjectId(teamId)) throw new AppError(404, "RESOURCE_NOT_FOUND", "Team not found.");
    const team = await FieldOpsTeamModel.findById(teamId).lean().exec();
    if (!team) throw new AppError(404, "RESOURCE_NOT_FOUND", "Team not found.");
    const teamDoc = team as unknown as Record<string, any>;
    if (actorRole === "LEAD_EXECUTIVE_MANAGER" && teamDoc.managerId.toString() !== actorId) {
      throw new AppError(403, "INSUFFICIENT_PERMISSIONS", "You can only add executives to your own teams.");
    }

    const passwordHash = await hashPassword(input.password);
    let exec: Record<string, any>;
    try {
      exec = (await UserModel.create({
        email: input.email,
        displayName: input.displayName,
        passwordHash,
        role: "FIELD_EXECUTIVE",
        teamId: new Types.ObjectId(teamId),
        managerId: teamDoc.managerId,
        phone: input.phone ?? null,
        employeeId: input.employeeId ?? null,
        status: "ACTIVE",
      })) as unknown as Record<string, any>;
    } catch (error: unknown) {
      if ((error as { code?: number })?.code === 11_000)
        throw new AppError(409, "EMAIL_ALREADY_REGISTERED", "A user with this email already exists.");
      throw error;
    }

    const rawCode =
      input.accessCode?.trim() ||
      generateRawCode(input.employeeId ? `EXEC-${input.employeeId.toUpperCase()}` : 'EXEC');
    const hashedCode = await hashCode(rawCode);
    const displayIdentifier = rawCode;
    await AccessCodeModel.create({
      hashedCode,
      displayIdentifier,
      assignedTo: exec._id,
      assignedType: 'FIELD_EXECUTIVE',
      createdBy: new Types.ObjectId(actorId),
      status: 'ACTIVE',
    });

    return { user: { id: (exec._id as { toString(): string }).toString(), email: exec.email, displayName: exec.displayName, teamId, role: "FIELD_EXECUTIVE" }, rawCode };
  }

  public async removeExecutiveFromTeam(teamId: string, executiveUserId: string, actorId: string, actorRole: string): Promise<void> {
    if (!isValidObjectId(teamId) || !isValidObjectId(executiveUserId)) throw new AppError(404, "RESOURCE_NOT_FOUND", "Not found.");
    const team = await FieldOpsTeamModel.findById(teamId).lean().exec();
    if (!team) throw new AppError(404, "RESOURCE_NOT_FOUND", "Team not found.");
    const teamDoc = team as unknown as Record<string, any>;
    if (actorRole === "LEAD_EXECUTIVE_MANAGER" && teamDoc.managerId.toString() !== actorId) {
      throw new AppError(403, "INSUFFICIENT_PERMISSIONS", "You can only manage your own teams.");
    }
    await UserModel.findOneAndUpdate({ _id: executiveUserId, teamId: new Types.ObjectId(teamId), role: "FIELD_EXECUTIVE" }, { $set: { teamId: null } });
  }

  public async listExecutives(actorId: string, actorRole: string): Promise<Array<{
    id: string;
    displayName: string;
    email: string;
    employeeId?: string | undefined;
    phone?: string | undefined;
    teamId?: string | undefined;
    teamName?: string | undefined;
    managerId?: string | undefined;
    managerName?: string | undefined;
  }>> {
    const query: Record<string, unknown> = { role: "FIELD_EXECUTIVE", status: "ACTIVE" };
    if (actorRole === "LEAD_EXECUTIVE_MANAGER") {
      query.managerId = new Types.ObjectId(actorId);
    }
    const users = await UserModel.find(query).sort({ displayName: 1 }).lean().exec();
    return Promise.all(
      users.map(async (u) => {
        const doc = u as unknown as Record<string, any>;
        const team = doc.teamId ? await FieldOpsTeamModel.findById(doc.teamId).lean().exec() : null;
        const mgr = doc.managerId ? await UserModel.findById(doc.managerId).lean().exec() : null;
        return {
          id: doc._id.toString(),
          displayName: (doc.displayName as string) ?? "Executive",
          email: (doc.email as string) ?? "",
          employeeId: doc.employeeId as string | undefined,
          phone: doc.phone as string | undefined,
          teamId: doc.teamId?.toString(),
          teamName: (team as any)?.name as string | undefined,
          managerId: doc.managerId?.toString(),
          managerName: (mgr as any)?.displayName as string | undefined,
        };
      }),
    );
  }

  // ─── Access Codes ─────────────────────────────────────────────────────────

  public async createAccessCode(input: CreateAccessCodeRequest, adminUserId: string): Promise<AccessCodeCreated> {
    if (!isValidObjectId(input.assignedTo)) throw new AppError(404, "RESOURCE_NOT_FOUND", "User not found.");
    const assignedUser = await UserModel.findOne({ _id: input.assignedTo, status: "ACTIVE" }).lean().exec();
    if (!assignedUser) throw new AppError(404, "RESOURCE_NOT_FOUND", "User not found.");

    await AccessCodeModel.updateMany({ assignedTo: new Types.ObjectId(input.assignedTo), status: "ACTIVE" }, { $set: { status: "REVOKED" } });

    const prefix = input.assignedType === "MANAGER" ? "MGR" : "EXEC";
    const rawCode =
      input.customCode?.trim() ||
      generateRawCode(assignedUser.employeeId ? `${prefix}-${assignedUser.employeeId.toUpperCase()}` : prefix);
    const hashedCode = await hashCode(rawCode);
    const displayIdentifier = rawCode;

    const doc = (await AccessCodeModel.create({
      hashedCode,
      displayIdentifier,
      assignedTo: new Types.ObjectId(input.assignedTo),
      assignedType: input.assignedType,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      createdBy: new Types.ObjectId(adminUserId),
      status: "ACTIVE",
    })) as unknown as Record<string, any>;

    return {
      ...serializeAccessCode(doc, assignedUser as unknown as Record<string, any>),
      rawCode,
    };
  }

  public async listAccessCodes(): Promise<AccessCode[]> {
    const docs = await AccessCodeModel.find().sort({ createdAt: -1 }).lean().exec();
    return Promise.all(
      docs.map(async (doc) => {
        const user = await UserModel.findById((doc as unknown as Record<string, any>).assignedTo).lean().exec();
        return serializeAccessCode(doc as unknown as Record<string, any>, user as unknown as Record<string, any> | null);
      }),
    );
  }

  public async regenerateAccessCode(codeId: string, _adminUserId: string): Promise<AccessCodeCreated> {
    if (!isValidObjectId(codeId)) throw new AppError(404, "RESOURCE_NOT_FOUND", "Access code not found.");
    const existing = await AccessCodeModel.findById(codeId).lean().exec();
    if (!existing) throw new AppError(404, "RESOURCE_NOT_FOUND", "Access code not found.");

    const user = await UserModel.findById(existing.assignedTo).lean().exec();
    const prefix = existing.assignedType === "MANAGER" ? "MGR" : "EXEC";
    const rawCode = generateRawCode(user?.employeeId ? `${prefix}-${user.employeeId.toUpperCase()}` : prefix);
    const hashedCode = await hashCode(rawCode);
    const displayIdentifier = rawCode;

    const updated = (await AccessCodeModel.findByIdAndUpdate(codeId, { $set: { hashedCode, displayIdentifier, status: "ACTIVE", failedAttempts: 0, lockedUntil: null, lastUsedAt: null } }, { new: true }).lean().exec()) as unknown as Record<string, any>;

    return { ...serializeAccessCode(updated, user as unknown as Record<string, any> | null), rawCode };
  }

  public async setFixedAccessCode(codeId: string, customCode: string): Promise<AccessCodeCreated> {
    if (!isValidObjectId(codeId)) throw new AppError(404, "RESOURCE_NOT_FOUND", "Access code not found.");
    const rawCode = customCode.trim();
    if (!rawCode || rawCode.length < 3) throw new AppError(400, "INVALID_CODE", "Access code must be at least 3 characters.");

    const hashedCode = await hashCode(rawCode);
    const displayIdentifier = rawCode;

    const updated = (await AccessCodeModel.findByIdAndUpdate(
      codeId,
      {
        $set: {
          hashedCode,
          displayIdentifier,
          status: "ACTIVE",
          failedAttempts: 0,
          lockedUntil: null,
          lastUsedAt: null,
        },
      },
      { new: true },
    ).lean().exec()) as unknown as Record<string, any> | null;

    if (!updated) throw new AppError(404, "RESOURCE_NOT_FOUND", "Access code not found.");
    const user = await UserModel.findById(updated.assignedTo).lean().exec();
    return { ...serializeAccessCode(updated, user as unknown as Record<string, any> | null), rawCode };
  }

  public async updateAccessCodeStatus(codeId: string, status: "ACTIVE" | "REVOKED"): Promise<AccessCode> {
    if (!isValidObjectId(codeId)) throw new AppError(404, "RESOURCE_NOT_FOUND", "Access code not found.");
    const updated = (await AccessCodeModel.findByIdAndUpdate(codeId, { $set: { status } }, { new: true }).lean().exec()) as unknown as Record<string, any> | null;
    if (!updated) throw new AppError(404, "RESOURCE_NOT_FOUND", "Access code not found.");
    const user = await UserModel.findById(updated.assignedTo).lean().exec();
    return serializeAccessCode(updated, user as unknown as Record<string, any> | null);
  }

  public async verifyAccessCode(userId: string, rawCode: string): Promise<boolean> {
    const clean = rawCode.trim();
    if (!clean || !isValidObjectId(userId)) return false;

    try {
      const docs = (await AccessCodeModel.find({
        assignedTo: new Types.ObjectId(userId),
        status: "ACTIVE",
      })
        .select("+hashedCode +lockedUntil +failedAttempts")
        .lean()
        .exec()) as unknown as Array<Record<string, any>>;

      if (!docs || docs.length === 0) return false;

      for (const doc of docs) {
        if (doc.lockedUntil && new Date(doc.lockedUntil as string | number | Date) > new Date()) continue;
        if (doc.expiresAt && new Date(doc.expiresAt as string | number | Date) < new Date()) {
          await AccessCodeModel.findByIdAndUpdate(doc._id, { $set: { status: "EXPIRED" } });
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
        const failedAttempts = ((firstDoc.failedAttempts as number | undefined) ?? 0) + 1;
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

  public async createFieldVisit(input: CreateFieldVisitRequest, actorId: string, actorRole: string): Promise<FieldVisit> {
    let executive: Record<string, any> | null = null;
    const cleanId = input.executiveId.trim();

    if (isValidObjectId(cleanId)) {
      executive = (await UserModel.findOne({ _id: cleanId, status: "ACTIVE" }).lean().exec()) as unknown as Record<string, any> | null;
    }

    if (!executive) {
      executive = (await UserModel.findOne({
        $or: [
          { employeeId: cleanId },
          { email: cleanId.toLowerCase() },
        ],
        status: "ACTIVE",
      }).lean().exec()) as unknown as Record<string, any> | null;
    }

    if (!executive) {
      throw new AppError(404, "RESOURCE_NOT_FOUND", `Field executive '${input.executiveId}' not found or inactive.`);
    }

    if (actorRole === "LEAD_EXECUTIVE_MANAGER") {
      if (!executive.managerId || executive.managerId.toString() !== actorId) {
        throw new AppError(403, "INSUFFICIENT_PERMISSIONS", "You can only schedule visits for executives in your teams.");
      }
    }

    const doc = (await FieldVisitModel.create({
      leadId: input.leadId && isValidObjectId(input.leadId) ? new Types.ObjectId(input.leadId) : null,
      executiveId: new Types.ObjectId(executive._id.toString()),
      teamId: executive.teamId ? new Types.ObjectId(executive.teamId.toString()) : null,
      managerId: executive.managerId ? new Types.ObjectId(executive.managerId.toString()) : null,
      scheduledDate: input.scheduledDate,
      scheduledTime: input.scheduledTime ?? null,
      purpose: input.purpose ?? "Client Visit",
      notes: input.notes ?? "",
      visitAddress: input.visitAddress ?? null,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      createdBy: new Types.ObjectId(actorId),
      status: "SCHEDULED",
    })) as unknown as Record<string, any>;

    return serializeVisit(doc, { executiveName: executive.displayName as string, executiveEmail: executive.email as string });
  }

  public async listFieldVisits(
    actorId: string,
    actorRole: string,
    filters?: { status?: string; date?: string; executiveId?: string; managerId?: string; teamId?: string },
  ): Promise<FieldVisit[]> {
    const query: Record<string, unknown> = {};
    if (actorRole === "FIELD_EXECUTIVE") {
      query.executiveId = new Types.ObjectId(actorId);
    } else if (actorRole === "LEAD_EXECUTIVE_MANAGER") {
      query.managerId = new Types.ObjectId(actorId);
    } else if (actorRole === "ADMIN") {
      if (filters?.managerId && isValidObjectId(filters.managerId)) query.managerId = new Types.ObjectId(filters.managerId);
      if (filters?.teamId && isValidObjectId(filters.teamId)) query.teamId = new Types.ObjectId(filters.teamId);
    }

    if (filters?.status && filters.status !== "all") query.status = filters.status;
    if (filters?.date) query.scheduledDate = filters.date;
    if (filters?.executiveId && isValidObjectId(filters.executiveId)) query.executiveId = new Types.ObjectId(filters.executiveId);

    const docs = await FieldVisitModel.find(query).sort({ scheduledDate: -1, createdAt: -1 }).limit(300).lean().exec();
    return Promise.all(
      docs.map(async (doc) => {
        const d = doc as unknown as Record<string, any>;
        const exec = await UserModel.findById(d.executiveId).lean().exec();
        const team = d.teamId ? await FieldOpsTeamModel.findById(d.teamId).lean().exec() : null;
        const mgr = d.managerId ? await UserModel.findById(d.managerId).lean().exec() : null;
        return serializeVisit(d, {
          executiveName: (exec as any)?.displayName as string | undefined,
          executiveEmail: (exec as any)?.email as string | undefined,
          teamName: (team as any)?.name as string | undefined,
          managerName: (mgr as any)?.displayName as string | undefined,
        });
      }),
    );
  }

  public async getFieldVisit(visitId: string, actorId: string, actorRole: string): Promise<FieldVisit> {
    if (!isValidObjectId(visitId)) throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");
    const doc = (await FieldVisitModel.findById(visitId).lean().exec()) as unknown as Record<string, any> | null;
    if (!doc) throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");

    if (actorRole === "FIELD_EXECUTIVE" && doc.executiveId.toString() !== actorId) {
      throw new AppError(403, "INSUFFICIENT_PERMISSIONS", "You can only view your own field visits.");
    }
    if (actorRole === "LEAD_EXECUTIVE_MANAGER" && (!doc.managerId || doc.managerId.toString() !== actorId)) {
      throw new AppError(403, "INSUFFICIENT_PERMISSIONS", "You can only view visits from your teams.");
    }

    const exec = await UserModel.findById(doc.executiveId).lean().exec();
    const team = doc.teamId ? await FieldOpsTeamModel.findById(doc.teamId).lean().exec() : null;
    const mgr = doc.managerId ? await UserModel.findById(doc.managerId).lean().exec() : null;
    return serializeVisit(doc, {
      executiveName: (exec as any)?.displayName as string | undefined,
      executiveEmail: (exec as any)?.email as string | undefined,
      teamName: (team as any)?.name as string | undefined,
      managerName: (mgr as any)?.displayName as string | undefined,
    });
  }

  public async completeFieldVisit(visitId: string, input: CompleteFieldVisitRequest, executiveId: string): Promise<FieldVisit> {
    if (!isValidObjectId(visitId)) throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");
    const doc = (await FieldVisitModel.findOne({ _id: visitId, executiveId: new Types.ObjectId(executiveId) }).lean().exec()) as unknown as Record<string, any> | null;
    if (!doc) throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");
    if (doc.status === "CANCELLED") throw new AppError(409, "VISIT_CANCELLED", "Cannot complete a cancelled visit.");
    if (doc.status === "COMPLETED") throw new AppError(409, "ALREADY_COMPLETED", "This visit is already completed.");

    // If assigned to a manager's team, mark PENDING_APPROVAL for manager approval; otherwise COMPLETED
    const newStatus = doc.managerId ? "PENDING_APPROVAL" : "COMPLETED";

    const updated = (await FieldVisitModel.findByIdAndUpdate(
      visitId,
      {
        $set: {
          status: newStatus,
          completedAt: new Date(),
          completionNotes: input.completionNotes ?? "",
          ...(typeof input.latitude === "number" ? { latitude: input.latitude } : {}),
          ...(typeof input.longitude === "number" ? { longitude: input.longitude } : {}),
        },
      },
      { new: true },
    ).lean().exec()) as unknown as Record<string, any>;

    const exec = await UserModel.findById(updated.executiveId).lean().exec();
    const mgr = updated.managerId ? await UserModel.findById(updated.managerId).lean().exec() : null;
    return serializeVisit(updated, {
      executiveName: (exec as any)?.displayName as string | undefined,
      executiveEmail: (exec as any)?.email as string | undefined,
      managerName: (mgr as any)?.displayName as string | undefined,
    });
  }

  public async approveFieldVisit(visitId: string, actorId: string, actorRole: string): Promise<FieldVisit> {
    if (!isValidObjectId(visitId)) throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");
    const doc = (await FieldVisitModel.findById(visitId).lean().exec()) as unknown as Record<string, any> | null;
    if (!doc) throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");

    if (actorRole === "LEAD_EXECUTIVE_MANAGER" && (!doc.managerId || doc.managerId.toString() !== actorId)) {
      throw new AppError(403, "INSUFFICIENT_PERMISSIONS", "You can only approve visits from your teams.");
    }

    const updated = (await FieldVisitModel.findByIdAndUpdate(
      visitId,
      {
        $set: {
          status: "COMPLETED",
          approvedAt: new Date(),
          approvedBy: new Types.ObjectId(actorId),
        },
      },
      { new: true },
    ).lean().exec()) as unknown as Record<string, any>;

    const exec = await UserModel.findById(updated.executiveId).lean().exec();
    const mgr = updated.managerId ? await UserModel.findById(updated.managerId).lean().exec() : null;
    const approver = await UserModel.findById(actorId).lean().exec();

    return serializeVisit(updated, {
      executiveName: (exec as any)?.displayName as string | undefined,
      executiveEmail: (exec as any)?.email as string | undefined,
      managerName: (mgr as any)?.displayName as string | undefined,
      approvedByName: (approver as any)?.displayName as string | undefined,
    });
  }

  public async cancelFieldVisit(visitId: string, actorId: string, actorRole: string): Promise<FieldVisit> {
    if (!isValidObjectId(visitId)) throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");
    const doc = (await FieldVisitModel.findById(visitId).lean().exec()) as unknown as Record<string, any> | null;
    if (!doc) throw new AppError(404, "RESOURCE_NOT_FOUND", "Field visit not found.");
    if (actorRole === "LEAD_EXECUTIVE_MANAGER" && (!doc.managerId || doc.managerId.toString() !== actorId)) {
      throw new AppError(403, "INSUFFICIENT_PERMISSIONS", "You can only cancel visits from your teams.");
    }
    if (doc.status === "COMPLETED") throw new AppError(409, "ALREADY_COMPLETED", "Cannot cancel a completed visit.");
    if (doc.status === "CANCELLED") throw new AppError(409, "ALREADY_CANCELLED", "Visit is already cancelled.");

    const updated = (await FieldVisitModel.findByIdAndUpdate(visitId, { $set: { status: "CANCELLED" } }, { new: true }).lean().exec()) as unknown as Record<string, any>;
    const exec = await UserModel.findById(updated.executiveId).lean().exec();
    return serializeVisit(updated, { executiveName: (exec as any)?.displayName as string | undefined, executiveEmail: (exec as any)?.email as string | undefined });
  }

  public async getFieldVisitStats(actorId: string, actorRole: string): Promise<FieldVisitStats> {
    const query: Record<string, unknown> = {};
    if (actorRole === "FIELD_EXECUTIVE") query.executiveId = new Types.ObjectId(actorId);
    else if (actorRole === "LEAD_EXECUTIVE_MANAGER") query.managerId = new Types.ObjectId(actorId);

    const today = new Date().toISOString().slice(0, 10);
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    const weekStartStr = weekStart.toISOString().slice(0, 10);

    const [total, scheduled, pending, completed, cancelled, todayVisits, thisWeekVisits] = await Promise.all([
      FieldVisitModel.collection.countDocuments(query),
      FieldVisitModel.collection.countDocuments({ ...query, status: "SCHEDULED" }),
      FieldVisitModel.collection.countDocuments({ ...query, status: "PENDING" }),
      FieldVisitModel.collection.countDocuments({ ...query, status: "COMPLETED" }),
      FieldVisitModel.collection.countDocuments({ ...query, status: "CANCELLED" }),
      FieldVisitModel.collection.countDocuments({ ...query, scheduledDate: today }),
      FieldVisitModel.collection.countDocuments({ ...query, scheduledDate: { $gte: weekStartStr } }),
    ]);

    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, scheduled, pending, completed, cancelled, todayVisits, thisWeekVisits, completionRate };
  }

  public async transitionOverdueVisitsToPending(): Promise<number> {
    const today = new Date().toISOString().slice(0, 10);
    const result = await FieldVisitModel.collection.updateMany(
      { status: "SCHEDULED", scheduledDate: { $lt: today } },
      { $set: { status: "PENDING" } },
    );
    return result.modifiedCount;
  }
}
