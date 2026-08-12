import { Schema, model } from 'mongoose';

const adminAuditLogSchema = new Schema(
  {
    actorUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true, maxlength: 100 },
    targetType: { type: String, required: true, maxlength: 100 },
    targetId: { type: String, maxlength: 200 },
    metadata: { type: Schema.Types.Mixed },
    requestId: { type: String, required: true, maxlength: 128 },
  },
  { timestamps: true, versionKey: false },
);

adminAuditLogSchema.index({ actorUserId: 1, createdAt: -1 });
adminAuditLogSchema.index({ action: 1, createdAt: -1 });
adminAuditLogSchema.index({ targetType: 1, targetId: 1 });

export const AdminAuditLogModel = model('AdminAuditLog', adminAuditLogSchema);
