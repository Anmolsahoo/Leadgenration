import { Schema, model } from 'mongoose';

export const workAssignmentTypes = [
  'VISIT',
  'CALL',
  'FOLLOW_UP',
  'EMAIL',
  'WHATSAPP',
  'TASK',
] as const;
export const workAssignmentStatuses = [
  'ASSIGNED',
  'IN_PROGRESS',
  'COMPLETED',
  'PENDING_REVIEW',
  'APPROVED',
  'NEEDS_CORRECTION',
  'REASSIGNED',
  'CANCELLED',
  'OVERDUE',
] as const;

const workAssignmentSchema = new Schema(
  {
    leadId: { type: Schema.Types.ObjectId, ref: 'SavedLead', required: true },
    managerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    assignedToUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    assignedByUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: workAssignmentTypes, required: true },
    status: { type: String, enum: workAssignmentStatuses, required: true, default: 'ASSIGNED' },
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL', 'URGENT'],
      default: 'MEDIUM',
    },
    scheduledAt: { type: Date, default: null },
    dueAt: { type: Date, default: null },
    instructions: { type: String, trim: true, maxlength: 5000, default: '' },
    completionNotes: { type: String, trim: true, maxlength: 5000, default: null },
    previousAssigneeId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

workAssignmentSchema.index({ leadId: 1, createdAt: -1 });
workAssignmentSchema.index({ managerId: 1, status: 1, dueAt: 1 });
workAssignmentSchema.index({ assignedToUserId: 1, status: 1, dueAt: 1 });

export const WorkAssignmentModel = model('WorkAssignment', workAssignmentSchema);
