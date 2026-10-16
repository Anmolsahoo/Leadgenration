import { Schema, model } from 'mongoose';

export const activityLogActions = [
  'CREATED',
  'ASSIGNED',
  'RESCHEDULED',
  'STATUS_CHANGED',
  'COMPLETED',
  'APPROVED',
  'CANCELLED',
  'NOTES_ADDED',
  'REMOVED_FROM_VISITS_LIST',
] as const;

const activityLogSchema = new Schema(
  {
    visitId: { type: Schema.Types.ObjectId, ref: 'FieldVisit', required: true, index: true },
    action: { type: String, enum: activityLogActions, required: true },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    performedByRole: { type: String, required: true },
    targetUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    previousValue: { type: String, default: null },
    newValue: { type: String, default: null },
    notes: { type: String, default: '' },
    visitDate: { type: String, required: true },
  },
  { timestamps: true, versionKey: false },
);

activityLogSchema.index({ visitId: 1, createdAt: -1 });
activityLogSchema.index({ visitDate: 1, createdAt: -1 });
activityLogSchema.index({ performedBy: 1, createdAt: -1 });
activityLogSchema.index({ targetUserId: 1, createdAt: -1 }, { sparse: true });

export const ActivityLogModel = model('ActivityLog', activityLogSchema);
