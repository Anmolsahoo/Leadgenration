import { Schema, model, type Document, type InferSchemaType } from 'mongoose';

const aiStrategySchema = new Schema(
  {
    leadId: { type: Schema.Types.ObjectId, ref: 'SavedLead', required: true, index: true },
    auditId: { type: Schema.Types.ObjectId, ref: 'AiAudit', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    businessOverview: { type: String, required: true, default: '' },
    businessOpportunities: [
      {
        title: { type: String, required: true },
        marketPotential: { type: String, required: true },
        priority: { type: String, enum: ['HIGH', 'MEDIUM', 'LOW'], default: 'HIGH' },
        estimatedRevenueImpact: { type: String },
      },
    ],
    digitalStrategy: {
      corePillars: [{ type: String }],
      targetAudience: { type: String, default: '' },
      positioningStatement: { type: String, default: '' },
      channelsToLeverage: [{ type: String }],
    },
    recommendedSolutions: [
      {
        solutionName: { type: String, required: true },
        description: { type: String, required: true },
        businessBenefit: { type: String, required: true },
        estimatedRoi: { type: String, default: '' },
        complexity: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'], default: 'MEDIUM' },
      },
    ],
    implementationRoadmap: [
      {
        phase: { type: String, required: true },
        timeframe: { type: String, required: true },
        deliverables: [{ type: String }],
        milestones: [{ type: String }],
      },
    ],
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, versionKey: false },
);

aiStrategySchema.index({ leadId: 1, createdAt: -1 });
aiStrategySchema.index({ userId: 1, createdAt: -1 });

export type AiStrategySchemaType = InferSchemaType<typeof aiStrategySchema>;
export type AiStrategyDocument = Document & AiStrategySchemaType;

export const AiStrategyModel = model<AiStrategyDocument>('AiStrategy', aiStrategySchema, 'aistrategies');
