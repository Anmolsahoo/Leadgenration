import { Schema, model } from 'mongoose';

export const accessCodeStatuses = ['ACTIVE', 'REVOKED', 'EXPIRED'] as const;
export const accessCodeAssignedTypes = ['MANAGER', 'MEMBER', 'FIELD_EXECUTIVE'] as const;

const accessCodeSchema = new Schema(
  {
    hashedCode: { type: String, required: true, select: false },
    displayIdentifier: { type: String, required: true, trim: true, maxlength: 64 },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    assignedType: { type: String, required: true, enum: accessCodeAssignedTypes },
    status: { type: String, required: true, enum: accessCodeStatuses, default: 'ACTIVE' },
    expiresAt: { type: Date, default: null },
    lastUsedAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    failedAttempts: { type: Number, default: 0 },
    lockedUntil: { type: Date, default: null, select: false },
  },
  { timestamps: true, versionKey: false },
);

accessCodeSchema.index({ assignedTo: 1 });
accessCodeSchema.index({ status: 1 });
accessCodeSchema.index({ expiresAt: 1 }, { sparse: true });

export const AccessCodeModel = model('AccessCode', accessCodeSchema);
