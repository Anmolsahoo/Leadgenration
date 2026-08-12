import { Schema, model } from 'mongoose';

const leadNoteSchema = new Schema(
  {
    savedLeadId: { type: Schema.Types.ObjectId, ref: 'SavedLead', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, trim: true, maxlength: 10_000 },
  },
  { timestamps: true, versionKey: false },
);

leadNoteSchema.index({ savedLeadId: 1, createdAt: -1 });
leadNoteSchema.index({ userId: 1 });

export const LeadNoteModel = model('LeadNote', leadNoteSchema);
