import { Schema, model } from 'mongoose';

export const leadAssignmentStatuses = ['ACTIVE', 'REASSIGNED', 'COMPLETED', 'CANCELLED'] as const;
export const leadAssignmentTypes = ['DIRECT', 'AUTOMATIC', 'REASSIGNMENT'] as const;

const leadAssignmentSchema = new Schema(
  {
    leadId: { type: Schema.Types.ObjectId, ref: 'SavedLead', required: true },
    assignedToUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    assignedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    assignmentType: {
      type: String,
      required: true,
      enum: leadAssignmentTypes,
      default: 'DIRECT',
    },
    reason: { type: String, trim: true, maxlength: 500 },
    note: { type: String, trim: true, maxlength: 1000 },
    assignedAt: { type: Date, required: true, default: Date.now },
    endedAt: { type: Date },
    status: {
      type: String,
      required: true,
      enum: leadAssignmentStatuses,
      default: 'ACTIVE',
    },
  },
  { timestamps: true, versionKey: false },
);

leadAssignmentSchema.index({ leadId: 1 });
leadAssignmentSchema.index({ assignedToUserId: 1 });
leadAssignmentSchema.index({ assignedByUserId: 1 });
leadAssignmentSchema.index({ status: 1 });
leadAssignmentSchema.index({ leadId: 1, status: 1 });
leadAssignmentSchema.index({ assignedToUserId: 1, status: 1 });

export const LeadAssignmentModel = model('LeadAssignment', leadAssignmentSchema);
