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
  'QUALIFIED',
  'CONVERTED',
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

export const leadSources = ['manual', 'google_maps', 'field_visit', 'import', 'other'] as const;

export const leadLocationSources = ['manual_pin', 'google_places', 'geocoded'] as const;

const savedLeadSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    provider: {
      type: String,
      required: true,
      enum: ['GOOGLE', 'OPENSTREETMAP', 'MANUAL'],
      default: 'OPENSTREETMAP',
    },
    providerPlaceId: { type: String, required: true, trim: true },
    businessSnapshot: { type: Schema.Types.Mixed, required: true },
    sourceSearchId: { type: Schema.Types.ObjectId, ref: 'Search' },
    source: { type: String, enum: leadSources, default: 'manual' },
    locationSource: { type: String, enum: leadLocationSources, default: 'manual_pin' },
    status: { type: String, required: true, enum: leadStatuses, default: 'NEW' },
    stage: { type: String, required: true, enum: leadStages, default: 'NEW' },
    priority: { type: String, required: true, enum: leadPriorities, default: 'MEDIUM' },
    assignedPerson: { type: String, trim: true, maxlength: 120 },
    teamId: { type: Schema.Types.ObjectId, ref: 'FieldOpsTeam', default: null },
    assignedToUserId: { type: Schema.Types.ObjectId, ref: 'User' },
    assignedManagerId: { type: Schema.Types.ObjectId, ref: 'User' },
    supportingExecutives: [
      {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        teamId: { type: Schema.Types.ObjectId, ref: 'FieldOpsTeam', default: null },
        role: { type: String, default: 'MEMBER' },
        addedAt: { type: Date, default: Date.now },
        addedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
      },
    ],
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
savedLeadSchema.index({ source: 1 });
savedLeadSchema.index({ assignedToUserId: 1 });
savedLeadSchema.index({ assignedManagerId: 1 });
savedLeadSchema.index({ teamId: 1 }, { sparse: true });
savedLeadSchema.index({ 'supportingExecutives.userId': 1 });
savedLeadSchema.index({ approvalStatus: 1 });
savedLeadSchema.index({ providerPlaceId: 1 });
savedLeadSchema.index({ userId: 1, provider: 1, providerPlaceId: 1 }, { unique: true });
savedLeadSchema.index({ userId: 1, status: 1 });
savedLeadSchema.index({ userId: 1, stage: 1 });
savedLeadSchema.index({ userId: 1, assignedToUserId: 1 });
savedLeadSchema.index({ userId: 1, followUpAt: 1 });
savedLeadSchema.index({ userId: 1, nextFollowUpAt: 1 });
savedLeadSchema.index({ userId: 1, lastActivityAt: -1 });
savedLeadSchema.index({ 'businessSnapshot.name': 1, 'businessSnapshot.phone': 1 });
savedLeadSchema.index({ 'businessSnapshot.name': 1, 'businessSnapshot.address.city': 1 });
savedLeadSchema.index({ 'businessSnapshot.latitude': 1, 'businessSnapshot.longitude': 1 });

export const SavedLeadModel = model('SavedLead', savedLeadSchema);
