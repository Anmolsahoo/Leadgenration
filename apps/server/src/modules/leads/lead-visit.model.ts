import { Schema, model } from 'mongoose';

export const leadVisitOutcomes = [
  'SUCCESSFUL',
  'FOLLOW_UP_REQUIRED',
  'NO_RESPONSE',
  'NOT_INTERESTED',
  'PROPOSAL_REQUESTED',
  'MEETING_REQUIRED',
  'CLOSED_WON',
  'CLOSED_LOST',
] as const;

const leadVisitSchema = new Schema(
  {
    leadId: { type: Schema.Types.ObjectId, ref: 'SavedLead', required: true },
    executiveUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    visitDate: { type: String, required: true, trim: true },
    checkInAt: { type: Date },
    checkOutAt: { type: Date },
    visitType: { type: String, required: true, default: 'IN_PERSON', trim: true },
    address: { type: String, trim: true, maxlength: 500 },
    latitude: { type: Number },
    longitude: { type: Number },
    contactPerson: { type: String, trim: true, maxlength: 120 },
    purpose: { type: String, required: true, trim: true, maxlength: 500, default: 'Client Visit' },
    outcome: {
      type: String,
      required: true,
      enum: leadVisitOutcomes,
      default: 'FOLLOW_UP_REQUIRED',
    },
    notes: { type: String, trim: true, default: '', maxlength: 10000 },
    nextAction: { type: String, trim: true, maxlength: 500 },
    nextFollowUpAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);

leadVisitSchema.index({ leadId: 1 });
leadVisitSchema.index({ executiveUserId: 1 });
leadVisitSchema.index({ visitDate: -1 });
leadVisitSchema.index({ outcome: 1 });
leadVisitSchema.index({ leadId: 1, visitDate: -1 });
leadVisitSchema.index({ executiveUserId: 1, visitDate: -1 });

export const LeadVisitModel = model('LeadVisit', leadVisitSchema);
