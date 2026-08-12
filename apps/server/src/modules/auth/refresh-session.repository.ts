import mongoose, { Types } from 'mongoose';
import { RefreshSessionModel } from './refresh-session.model.js';

export interface RefreshSessionRecord {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  rotatedAt?: Date;
  revokedAt?: Date;
}

export interface CreateRefreshSessionInput {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
  ipHash?: string;
  userAgent?: string;
}

export interface RefreshSessionRepository {
  nextId(): string;
  create(input: CreateRefreshSessionInput): Promise<void>;
  consume(id: string, tokenHash: string, replacementId: string): Promise<boolean>;
  findById(id: string): Promise<RefreshSessionRecord | null>;
  revokeFamily(familyId: string): Promise<void>;
  revokeSession(id: string): Promise<void>;
}

export class MongooseRefreshSessionRepository implements RefreshSessionRepository {
  public nextId(): string {
    return new Types.ObjectId().toString();
  }

  public async create(input: CreateRefreshSessionInput): Promise<void> {
    await RefreshSessionModel.create({
      _id: input.id,
      userId: input.userId,
      familyId: input.familyId,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      ...(input.ipHash === undefined ? {} : { ipHash: input.ipHash }),
      ...(input.userAgent === undefined ? {} : { userAgent: input.userAgent }),
    });
  }

  public async consume(id: string, tokenHash: string, replacementId: string): Promise<boolean> {
    const result = await RefreshSessionModel.updateOne(
      {
        _id: id,
        tokenHash,
        rotatedAt: mongoose.trusted({ $exists: false }),
        revokedAt: mongoose.trusted({ $exists: false }),
        expiresAt: mongoose.trusted({ $gt: new Date() }),
      },
      {
        $set: {
          rotatedAt: new Date(),
          replacedBySessionId: replacementId,
        },
      },
    ).exec();

    return result.modifiedCount === 1;
  }

  public async findById(id: string): Promise<RefreshSessionRecord | null> {
    const session = await RefreshSessionModel.findById(id).select('+tokenHash').lean().exec();
    if (!session) return null;

    return {
      id: session._id.toString(),
      userId: session.userId.toString(),
      familyId: session.familyId,
      tokenHash: session.tokenHash,
      expiresAt: session.expiresAt,
      ...(session.rotatedAt == null ? {} : { rotatedAt: session.rotatedAt }),
      ...(session.revokedAt == null ? {} : { revokedAt: session.revokedAt }),
    };
  }

  public async revokeFamily(familyId: string): Promise<void> {
    await RefreshSessionModel.updateMany(
      { familyId, revokedAt: mongoose.trusted({ $exists: false }) },
      { $set: { revokedAt: new Date() } },
    ).exec();
  }

  public async revokeSession(id: string): Promise<void> {
    await RefreshSessionModel.updateOne(
      { _id: id, revokedAt: mongoose.trusted({ $exists: false }) },
      { $set: { revokedAt: new Date() } },
    ).exec();
  }
}
