import { Schema, model } from 'mongoose';

export const leadStages = [
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'MEETING_SCHEDULED',
  'PROPOSAL',
  'NEGOTIATION',
  'WON',
  'LOST',
  'ON_HOLD',
] as const;

export const leadStatuses = [
  'NEW',
  'CONTACTED',
  'INTERESTED',
  'FOLLOW_UP',
  'PROPOSAL',
  'WON',
  'LOST',
  'OPEN',
  'ACTIVE',
  'CLOSED',
  'ARCHIVED',
] as const;

export const leadPriorities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL', 'URGENT'] as const;
export const leadApprovalStatuses = ['NONE', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED'] as const;

const savedLeadSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    provider: {
      type: String,
      required: true,
      enum: ['GOOGLE', 'OPENSTREETMAP'],
      default: 'OPENSTREETMAP',
    },
    providerPlaceId: { type: String, required: true, trim: true },
    businessSnapshot: { type: Schema.Types.Mixed, required: true },
    sourceSearchId: { type: Schema.Types.ObjectId, ref: 'Search' },
    status: { type: String, required: true, enum: leadStatuses, default: 'NEW' },
    stage: { type: String, required: true, enum: leadStages, default: 'NEW' },
    priority: { type: String, required: true, enum: leadPriorities, default: 'MEDIUM' },
    assignedPerson: { type: String, trim: true, maxlength: 120 },
    assignedToUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    assignedManagerId: { type: Schema.Types.ObjectId, ref: 'User' },
    approvalStatus: { type: String, enum: leadApprovalStatuses, default: 'NONE' },
    approvedAt: { type: Date },
    approvedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    managerReviewNotes: { type: String, trim: true, maxlength: 1000 },
    assignedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    assignedAt: { type: Date },
    followUpAt: { type: Date },
    nextFollowUpAt: { type: Date },
    lastActivityAt: { type: Date },
    lastContactedAt: { type: Date },
    estimatedValue: { type: Number, min: 0 },
    userDisplayNameOverride: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true, versionKey: false },
);

savedLeadSchema.index({ userId: 1 });
savedLeadSchema.index({ assignedToUserId: 1 });
savedLeadSchema.index({ assignedManagerId: 1 });
savedLeadSchema.index({ approvalStatus: 1 });
savedLeadSchema.index({ providerPlaceId: 1 });
savedLeadSchema.index({ userId: 1, provider: 1, providerPlaceId: 1 }, { unique: true });
savedLeadSchema.index({ userId: 1, status: 1 });
savedLeadSchema.index({ userId: 1, stage: 1 });
savedLeadSchema.index({ userId: 1, assignedToUserId: 1 });
savedLeadSchema.index({ userId: 1, followUpAt: 1 });
savedLeadSchema.index({ userId: 1, nextFollowUpAt: 1 });
savedLeadSchema.index({ userId: 1, lastActivityAt: -1 });

export const SavedLeadModel = model('SavedLead', savedLeadSchema);
