import { Schema, model } from 'mongoose';

export const fieldVisitStatuses = [
  'SCHEDULED',
  'PENDING',
  'PENDING_APPROVAL',
  'COMPLETED',
  'CANCELLED',
] as const;

const fieldVisitSchema = new Schema(
  {
    leadId: { type: Schema.Types.ObjectId, ref: 'SavedLead', default: null },
    executiveId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    teamId: { type: Schema.Types.ObjectId, ref: 'FieldOpsTeam', default: null },
    managerId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    scheduledDate: { type: String, required: true, trim: true },
    scheduledTime: { type: String, trim: true, default: null },
    status: { type: String, required: true, enum: fieldVisitStatuses, default: 'SCHEDULED' },
    purpose: { type: String, trim: true, maxlength: 500, default: 'Client Visit' },
    notes: { type: String, trim: true, maxlength: 5000, default: '' },
    visitAddress: { type: String, trim: true, maxlength: 500, default: null },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    completedAt: { type: Date, default: null },
    completionNotes: { type: String, trim: true, maxlength: 5000, default: '' },
    approvedAt: { type: Date, default: null },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, versionKey: false },
);

fieldVisitSchema.index({ executiveId: 1 });
fieldVisitSchema.index({ teamId: 1 }, { sparse: true });
fieldVisitSchema.index({ managerId: 1 }, { sparse: true });
fieldVisitSchema.index({ status: 1 });
fieldVisitSchema.index({ scheduledDate: -1 });
fieldVisitSchema.index({ executiveId: 1, scheduledDate: -1 });
fieldVisitSchema.index({ teamId: 1, scheduledDate: -1 });
fieldVisitSchema.index({ status: 1, scheduledDate: 1 });

export const FieldVisitModel = model('FieldVisit', fieldVisitSchema);
