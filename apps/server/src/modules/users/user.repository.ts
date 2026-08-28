import type { AuthUser, UserRole } from '@leadsphere/contracts';
import { isValidObjectId, mongo } from 'mongoose';
import { EmailAlreadyExistsError } from './user.errors.js';
import { UserModel } from './user.model.js';

export interface UserWithPassword extends AuthUser {
  passwordHash?: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'DELETED';
}

export interface CreateUserInput {
  email: string;
  displayName: string;
  passwordHash: string;
  role?: UserRole;
}

export interface UserRepository {
  create(input: CreateUserInput): Promise<AuthUser>;
  findByEmailWithPassword(email: string): Promise<UserWithPassword | null>;
  findActiveById(id: string): Promise<AuthUser | null>;
  findOrCreateGoogleUser(input: {
    subject: string;
    email: string;
    displayName: string;
  }): Promise<AuthUser>;
  findByEmployeeId(employeeId: string): Promise<AuthUser | null>;
  findByRole(role: UserRole, status?: 'ACTIVE' | 'SUSPENDED'): Promise<AuthUser[]>;
  findByManagerId(managerId: string): Promise<AuthUser[]>;
  findByTeamId(teamId: string): Promise<AuthUser[]>;
}

function toAuthUser(document: {
  _id: { toString(): string };
  email: string;
  displayName: string;
  role: UserRole;
  managerId?: { toString(): string } | null;
  teamId?: { toString(): string } | null;
  employeeId?: string | null;
  phone?: string | null;
}): AuthUser {
  return {
    id: document._id.toString(),
    email: document.email,
    displayName: document.displayName,
    role: document.role,
    managerId: document.managerId ? document.managerId.toString() : null,
    teamId: document.teamId ? document.teamId.toString() : null,
    employeeId: document.employeeId ?? null,
    phone: document.phone ?? null,
  };
}

export class MongooseUserRepository implements UserRepository {
  public async create(input: CreateUserInput): Promise<AuthUser> {
    try {
      const document = await UserModel.create({
        ...input,
        role: input.role ?? 'USER',
      });

      return toAuthUser(document);
    } catch (error: unknown) {
      if (error instanceof mongo.MongoServerError && error.code === 11_000) {
        throw new EmailAlreadyExistsError();
      }
      throw error;
    }
  }

  public async findByEmailWithPassword(email: string): Promise<UserWithPassword | null> {
    const clean = email.trim().toLowerCase();
    if (!clean) return null;
    const document = await UserModel.findOne({ email: clean, status: 'ACTIVE' })
      .select('+passwordHash')
      .lean()
      .exec();

    if (!document) return null;

    return {
      ...toAuthUser(document),
      ...(document.passwordHash ? { passwordHash: document.passwordHash } : {}),
      status: document.status,
    };
  }

  public async findActiveById(id: string): Promise<AuthUser | null> {
    if (!isValidObjectId(id)) return null;

    const document = await UserModel.findOne({ _id: id, status: 'ACTIVE' }).lean().exec();
    return document ? toAuthUser(document) : null;
  }

  public async findOrCreateGoogleUser(input: {
    subject: string;
    email: string;
    displayName: string;
  }): Promise<AuthUser> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await UserModel.findOne({
      $or: [{ googleSubject: input.subject }, { email: normalizedEmail }],
    })
      .select('+googleSubject')
      .exec();

    if (existing) {
      if (existing.status !== 'ACTIVE') throw new Error('Google account is not active.');
      if (existing.googleSubject && existing.googleSubject !== input.subject) {
        throw new Error('This email is linked to another Google account.');
      }
      existing.googleSubject = input.subject;
      if (!existing.displayName.trim()) existing.displayName = input.displayName;
      await existing.save();
      return toAuthUser(existing);
    }

    try {
      const created = await UserModel.create({
        email: normalizedEmail,
        displayName: input.displayName,
        googleSubject: input.subject,
        role: 'USER',
        status: 'ACTIVE',
      });
      return toAuthUser(created);
    } catch (error: unknown) {
      if (error instanceof mongo.MongoServerError && error.code === 11_000) {
        throw new EmailAlreadyExistsError();
      }
      throw error;
    }
  }

  public async findByEmployeeId(employeeId: string): Promise<AuthUser | null> {
    const clean = employeeId.trim();
    if (!clean) return null;
    const document = await UserModel.findOne({
      $or: [
        { employeeId: clean },
        { employeeId: clean.toUpperCase() },
        { employeeId: clean.toLowerCase() },
      ],
      status: 'ACTIVE',
    })
      .lean()
      .exec();
    return document ? toAuthUser(document) : null;
  }

  public async findByRole(
    role: UserRole,
    status: 'ACTIVE' | 'SUSPENDED' = 'ACTIVE',
  ): Promise<AuthUser[]> {
    const documents = await UserModel.find({ role, status }).sort({ displayName: 1 }).lean().exec();
    return documents.map(toAuthUser);
  }

  public async findByManagerId(managerId: string): Promise<AuthUser[]> {
    if (!isValidObjectId(managerId)) return [];
    const documents = await UserModel.find({ managerId, status: 'ACTIVE' })
      .sort({ displayName: 1 })
      .lean()
      .exec();
    return documents.map(toAuthUser);
  }

  public async findByTeamId(teamId: string): Promise<AuthUser[]> {
    if (!isValidObjectId(teamId)) return [];
    const documents = await UserModel.find({ teamId, status: 'ACTIVE' })
      .sort({ displayName: 1 })
      .lean()
      .exec();
    return documents.map(toAuthUser);
  }
}
