import { Schema, model } from 'mongoose';

export const exportStatuses = ['QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED', 'EXPIRED'] as const;

const exportJobSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    searchId: { type: Schema.Types.ObjectId, ref: 'Search' },
    status: { type: String, required: true, enum: exportStatuses, default: 'QUEUED' },
    selectionMode: { type: String, required: true, enum: ['SELECTED', 'FILTERED'] },
    allowedColumns: { type: [String], required: true, default: [] },
    recordCount: { type: Number, required: true, min: 0, default: 0 },
    fileName: { type: String, maxlength: 255 },
    mimeType: { type: String, maxlength: 150 },
    fileData: { type: Buffer, select: false },
    storageKey: { type: String, select: false },
    expiresAt: { type: Date },
    errorCode: { type: String, maxlength: 100 },
    completedAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);

exportJobSchema.index({ userId: 1, createdAt: -1 });
exportJobSchema.index({ searchId: 1 });
exportJobSchema.index({ status: 1 });
exportJobSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const ExportJobModel = model('ExportJob', exportJobSchema);
