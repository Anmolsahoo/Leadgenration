import { Schema, model } from 'mongoose';

const refreshSessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    familyId: { type: String, required: true },
    tokenHash: { type: String, required: true, select: false },
    expiresAt: { type: Date, required: true },
    rotatedAt: { type: Date },
    revokedAt: { type: Date },
    replacedBySessionId: { type: Schema.Types.ObjectId, ref: 'RefreshSession' },
    ipHash: { type: String, select: false },
    userAgent: { type: String, maxlength: 512 },
  },
  { timestamps: true, versionKey: false },
);

refreshSessionSchema.index({ userId: 1, createdAt: -1 });
refreshSessionSchema.index({ familyId: 1 });
refreshSessionSchema.index({ tokenHash: 1 }, { unique: true });
refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshSessionModel = model('RefreshSession', refreshSessionSchema);
