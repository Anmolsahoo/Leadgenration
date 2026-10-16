import { Schema, model } from 'mongoose';

export const fieldVisitStatuses = [
  'ACTIVE',
  'COMPLETED',
  'CANCELLED',
  'SCHEDULED',
  'PENDING',
  'PENDING_APPROVAL',
] as const;

const loadRequirementSubSchema = new Schema(
  {
    id: { type: String, required: true },
    loadType: { type: String, required: true, trim: true },
    quantity: { type: Number, default: 1 },
    unit: { type: String, default: 'Units', trim: true },
    capacity: { type: String, default: '', trim: true },
    specification: { type: String, default: '', trim: true },
    details: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
  },
  { _id: false },
);

const actionPlanSubSchema = new Schema(
  {
    id: { type: String, required: true },
    actionType: {
      type: String,
      required: true,
      enum: [
        'PRICE_QUOTATION',
        'FOLLOW_UP_CALL',
        'MEETING_REVISIT',
        'DEMO_PRESENTATION',
        'AUDIT_INSPECTION',
        'STRATEGY_MEETING',
        'EMAIL',
        'OTHER',
      ],
      default: 'OTHER',
    },
    title: { type: String, trim: true, default: '' },
    dueAt: { type: String, required: true },
    priority: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'], default: 'MEDIUM' },
    status: {
      type: String,
      enum: ['PENDING', 'COMPLETED', 'RESCHEDULED', 'CANCELLED', 'OVERDUE'],
      default: 'PENDING',
    },
    notes: { type: String, trim: true, default: '' },
    assignedToUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    assignedToUserName: { type: String, trim: true, default: '' },
    completedAt: { type: Date, default: null },
    completionNotes: { type: String, trim: true, default: '' },
    rescheduledFrom: { type: String, default: null },
    rescheduleReason: { type: String, trim: true, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const fieldVisitSchema = new Schema(
  {
    visitId: { type: String, unique: true, sparse: true, index: true },
    leadId: { type: Schema.Types.ObjectId, ref: 'SavedLead', default: null },
    sourceLeadVisitId: { type: Schema.Types.ObjectId, ref: 'LeadVisit', default: null },
    sourceLeadFollowUpId: { type: Schema.Types.ObjectId, ref: 'LeadFollowUp', default: null },
    clientName: { type: String, trim: true, default: null },
    clientCompany: { type: String, trim: true, default: null },
    clientPhone: { type: String, trim: true, default: null },
    clientAddress: { type: String, trim: true, default: null },
    executiveId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    teamId: { type: Schema.Types.ObjectId, ref: 'FieldOpsTeam', default: null },
    managerId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    scheduledDate: { type: String, required: true, trim: true },
    scheduledTime: { type: String, trim: true, default: null },
    checkInTime: { type: Date, default: null },
    checkOutTime: { type: Date, default: null },
    durationMinutes: { type: Number, default: null },
    status: { type: String, required: true, enum: fieldVisitStatuses, default: 'ACTIVE' },
    purpose: { type: String, trim: true, maxlength: 500, default: 'Client Visit' },
    notes: { type: String, trim: true, maxlength: 5000, default: '' },
    clientRequirements: { type: String, trim: true, maxlength: 5000, default: '' },
    loadRequirements: { type: [loadRequirementSubSchema], default: [] },
    discussionNotes: { type: String, trim: true, maxlength: 5000, default: '' },
    clientFeedback: { type: String, trim: true, maxlength: 5000, default: '' },
    outcome: { type: String, trim: true, maxlength: 120, default: '' },
    nextAction: { type: String, trim: true, maxlength: 500, default: '' },
    followUpDate: { type: String, trim: true, default: null },
    actionPlans: { type: [actionPlanSubSchema], default: [] },
    nextActionType: { type: String, default: null },
    nextActionDueAt: { type: Date, default: null },
    nextActionPriority: { type: String, default: 'MEDIUM' },
    nextActionStatus: { type: String, default: null },
    summary: { type: String, trim: true, maxlength: 5000, default: '' },
    visitAddress: { type: String, trim: true, maxlength: 500, default: null },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    completedAt: { type: Date, default: null },
    completionNotes: { type: String, trim: true, maxlength: 5000, default: '' },
    approvedAt: { type: Date, default: null },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reminder1hSent: { type: Boolean, default: false },
    reminder30mSent: { type: Boolean, default: false },
    hiddenFromVisitsList: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, versionKey: false },
);

fieldVisitSchema.index({ executiveId: 1 });
fieldVisitSchema.index({ teamId: 1 }, { sparse: true });
fieldVisitSchema.index({ managerId: 1 }, { sparse: true });
fieldVisitSchema.index({ leadId: 1 }, { sparse: true });
fieldVisitSchema.index({ sourceLeadVisitId: 1 }, { sparse: true });
fieldVisitSchema.index({ sourceLeadFollowUpId: 1 }, { sparse: true });
fieldVisitSchema.index({ status: 1 });
fieldVisitSchema.index({ scheduledDate: -1 });
fieldVisitSchema.index({ executiveId: 1, scheduledDate: -1 });
fieldVisitSchema.index({ teamId: 1, scheduledDate: -1 });
fieldVisitSchema.index({ status: 1, scheduledDate: 1 });

export const FieldVisitModel = model('FieldVisit', fieldVisitSchema);
