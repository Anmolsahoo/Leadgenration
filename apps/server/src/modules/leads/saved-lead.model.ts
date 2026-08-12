import { Schema, model } from 'mongoose';

export const leadStatuses = [
  'NEW',
  'CONTACTED',
  'INTERESTED',
  'FOLLOW_UP',
  'PROPOSAL',
  'WON',
  'LOST',
] as const;

export const leadPriorities = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;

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
    assignedPerson: { type: String, trim: true, maxlength: 120 },
    followUpAt: { type: Date },
    priority: { type: String, required: true, enum: leadPriorities, default: 'MEDIUM' },
    estimatedValue: { type: Number, min: 0 },
    userDisplayNameOverride: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true, versionKey: false },
);

savedLeadSchema.index({ userId: 1 });
savedLeadSchema.index({ providerPlaceId: 1 });
savedLeadSchema.index({ userId: 1, provider: 1, providerPlaceId: 1 }, { unique: true });
savedLeadSchema.index({ userId: 1, status: 1 });
savedLeadSchema.index({ userId: 1, followUpAt: 1 });

export const SavedLeadModel = model('SavedLead', savedLeadSchema);
