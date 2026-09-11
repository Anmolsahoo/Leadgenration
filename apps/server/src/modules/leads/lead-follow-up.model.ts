import { Schema, model } from 'mongoose';

export const leadFollowUpStatuses = ['PENDING', 'COMPLETED', 'CANCELLED', 'OVERDUE'] as const;
export const leadFollowUpPriorities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL', 'URGENT'] as const;

const leadFollowUpSchema = new Schema(
  {
    leadId: { type: Schema.Types.ObjectId, ref: 'SavedLead', required: true },
    assignedToUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    dueAt: { type: Date, required: true },
    priority: {
      type: String,
      required: true,
      enum: leadFollowUpPriorities,
      default: 'MEDIUM',
    },
    status: {
      type: String,
      required: true,
      enum: leadFollowUpStatuses,
      default: 'PENDING',
    },
    reason: { type: String, trim: true, default: '', maxlength: 500 },
    sourceActivityId: { type: Schema.Types.ObjectId, ref: 'LeadActivity' },
    completedAt: { type: Date },
    reminder1hSent: { type: Boolean, default: false },
    reminder30mSent: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false },
);

leadFollowUpSchema.index({ leadId: 1 });
leadFollowUpSchema.index({ assignedToUserId: 1 });
leadFollowUpSchema.index({ status: 1 });
leadFollowUpSchema.index({ dueAt: 1 });
leadFollowUpSchema.index({ assignedToUserId: 1, status: 1, dueAt: 1 });

export const LeadFollowUpModel = model('LeadFollowUp', leadFollowUpSchema);
