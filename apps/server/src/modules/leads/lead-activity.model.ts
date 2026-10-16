import { Schema, model } from 'mongoose';

export const leadActivityTypes = [
  'ASSIGNED',
  'REASSIGNED',
  'CALL',
  'EMAIL',
  'WHATSAPP',
  'MEETING',
  'VISIT',
  'FOLLOW_UP',
  'NOTE',
  'STATUS_CHANGED',
  'STAGE_CHANGED',
  'PRIORITY_CHANGED',
  'PROPOSAL_SENT',
  'NEGOTIATION_UPDATED',
  'WON',
  'LOST',
  'ADMIN_NOTE',
  'SUBMITTED_FOR_REVIEW',
  'APPROVED_BY_MANAGER',
  'REJECTED_BY_MANAGER',
] as const;

const leadActivitySchema = new Schema(
  {
    leadId: { type: Schema.Types.ObjectId, ref: 'SavedLead', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    activityType: {
      type: String,
      required: true,
      enum: leadActivityTypes,
    },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, default: '', maxlength: 10000 },
    outcome: { type: String, trim: true, maxlength: 200 },
    oldValue: { type: String, trim: true, maxlength: 500 },
    newValue: { type: String, trim: true, maxlength: 500 },
    occurredAt: { type: Date, required: true, default: Date.now },
    location: { type: String, trim: true, maxlength: 200 },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true, versionKey: false },
);

leadActivitySchema.index({ leadId: 1 });
leadActivitySchema.index({ userId: 1 });
leadActivitySchema.index({ activityType: 1 });
leadActivitySchema.index({ occurredAt: -1 });
leadActivitySchema.index({ leadId: 1, occurredAt: -1 });
leadActivitySchema.index({ userId: 1, occurredAt: -1 });

export const LeadActivityModel = model('LeadActivity', leadActivitySchema);
