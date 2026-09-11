import { Schema, model } from 'mongoose';

export const visitAttachmentCategories = [
  'PHOTO',
  'DOCUMENT',
  'AUDIT',
  'STRATEGY_PLAN',
] as const;

const visitAttachmentSchema = new Schema(
  {
    visitId: { type: Schema.Types.ObjectId, ref: 'FieldVisit', required: true, index: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, enum: visitAttachmentCategories },
    mimeType: { type: String, required: true, trim: true },
    size: { type: Number, required: true },
    dataUrl: { type: String, required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    uploadedByName: { type: String, trim: true, default: '' },
  },
  { timestamps: true, versionKey: false },
);

visitAttachmentSchema.index({ visitId: 1, createdAt: -1 });

export const VisitAttachmentModel = model('VisitAttachment', visitAttachmentSchema);
