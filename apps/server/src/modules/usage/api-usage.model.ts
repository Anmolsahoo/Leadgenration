import { Schema, model } from 'mongoose';

const apiUsageSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    searchId: { type: Schema.Types.ObjectId, ref: 'Search' },
    provider: { type: String, required: true, enum: ['GOOGLE', 'OPENSTREETMAP'] },
    endpoint: { type: String, required: true, maxlength: 100 },
    requestCount: { type: Number, required: true, min: 1, default: 1 },
    estimatedUnits: { type: Number, required: true, min: 0, default: 1 },
    responseStatus: { type: Number, min: 100, max: 599 },
    occurredAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: false, versionKey: false },
);

apiUsageSchema.index({ userId: 1 });
apiUsageSchema.index({ searchId: 1 });
apiUsageSchema.index({ endpoint: 1 });
apiUsageSchema.index({ occurredAt: -1 });
apiUsageSchema.index({ userId: 1, occurredAt: -1 });

export const ApiUsageModel = model('ApiUsage', apiUsageSchema);
