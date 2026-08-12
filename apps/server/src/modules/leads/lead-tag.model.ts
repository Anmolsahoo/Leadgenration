import { Schema, model } from 'mongoose';

const leadTagSchema = new Schema(
  {
    savedLeadId: { type: Schema.Types.ObjectId, ref: 'SavedLead', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 50 },
    normalizedName: { type: String, required: true, trim: true, lowercase: true, maxlength: 50 },
  },
  { timestamps: true, versionKey: false },
);

leadTagSchema.index({ savedLeadId: 1 });
leadTagSchema.index({ userId: 1 });
leadTagSchema.index({ savedLeadId: 1, normalizedName: 1 }, { unique: true });

export const LeadTagModel = model('LeadTag', leadTagSchema);
