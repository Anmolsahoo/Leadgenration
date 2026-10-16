import { Schema, model, type Document, type InferSchemaType } from 'mongoose';

export const aiAuditStatuses = [
  'PENDING',
  'RESEARCH_COMPLETED',
  'RESEARCH_FAILED',
  'AUDIT_COMPLETED',
  'AUDIT_FAILED',
  'FAILED',
] as const;

export type AiAuditStatus = (typeof aiAuditStatuses)[number];

const aiAuditSchema = new Schema(
  {
    leadId: { type: Schema.Types.ObjectId, ref: 'SavedLead', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    websiteUrl: { type: String, default: '', trim: true },
    businessInformation: {
      name: { type: String, required: true, trim: true },
      websiteUrl: { type: String, default: '', trim: true },
      industry: { type: String, default: '', trim: true },
      location: { type: String, default: '', trim: true },
      businessType: { type: String, default: '', trim: true },
      contactPerson: { type: String, default: '', trim: true },
      existingRequirements: { type: String, default: '', trim: true },
      additionalNotes: { type: String, default: '', trim: true },
    },
    websiteResearch: {
      isReachable: { type: Boolean, default: false },
      statusCode: { type: Number },
      responseTimeMs: { type: Number, default: 0 },
      title: { type: String, default: '' },
      metaDescription: { type: String, default: '' },
      headline: { type: String, default: '' },
      detectedTech: [{ type: String }],
      pagesScanned: { type: Number, default: 1 },
      pages: [
        {
          url: { type: String, required: true },
          pageType: {
            type: String,
            enum: ['HOMEPAGE', 'ABOUT', 'SERVICES', 'PRODUCTS', 'CONTACT', 'OTHER'],
            default: 'OTHER',
          },
          title: { type: String, default: '' },
          statusCode: { type: Number, default: 200 },
          contentSnippet: { type: String, default: '' },
        },
      ],
      services: [{ type: String }],
      products: [{ type: String }],
      contactInfo: {
        emails: [{ type: String }],
        phones: [{ type: String }],
        addresses: [{ type: String }],
        socialLinks: [
          {
            platform: { type: String, required: true },
            url: { type: String, required: true },
          },
        ],
      },
      navigation: [
        {
          label: { type: String, required: true },
          url: { type: String, required: true },
        },
      ],
      technicalObservations: {
        cms: { type: String },
        technologies: [{ type: String }],
        sslValid: { type: Boolean, default: false },
        responseTimeMs: { type: Number, default: 0 },
        serverHeader: { type: String },
      },
      extractedHighlights: [{ type: String }],
      rawSummary: { type: String, default: '' },
      error: {
        code: { type: String },
        message: { type: String },
      },
    },
    auditResult: {
      executiveSummary: { type: String, default: '' },
      findings: {
        overallScore: { type: Number, min: 0, max: 100, default: 0 },
        seoScore: { type: Number, min: 0, max: 100, default: 0 },
        uiUxScore: { type: Number, min: 0, max: 100, default: 0 },
        contentScore: { type: Number, min: 0, max: 100, default: 0 },
        strengths: [{ type: String }],
        weaknesses: [{ type: String }],
        seoObservations: [{ type: String }],
        uiUxObservations: [{ type: String }],
        contentObservations: [{ type: String }],
      },
      opportunities: [
        {
          title: { type: String, required: true },
          description: { type: String, required: true },
          impact: { type: String, enum: ['HIGH', 'MEDIUM', 'LOW'], default: 'MEDIUM' },
          category: { type: String, default: 'Growth' },
        },
      ],
      risks: [
        {
          title: { type: String, required: true },
          severity: { type: String, enum: ['HIGH', 'MEDIUM', 'LOW'], default: 'MEDIUM' },
          mitigation: { type: String, required: true },
        },
      ],
      recommendations: [
        {
          priority: { type: Number, default: 1 },
          action: { type: String, required: true },
          expectedOutcome: { type: String, required: true },
          timeframe: {
            type: String,
            enum: ['IMMEDIATE', 'SHORT_TERM', 'LONG_TERM'],
            default: 'SHORT_TERM',
          },
        },
      ],
      analyzedAt: { type: String },
    },
    status: {
      type: String,
      enum: aiAuditStatuses,
      default: 'RESEARCH_COMPLETED',
      index: true,
    },
  },
  { timestamps: true, versionKey: false },
);

aiAuditSchema.index({ leadId: 1, createdAt: -1 });
aiAuditSchema.index({ userId: 1, createdAt: -1 });

export type AiAuditDocument = InferSchemaType<typeof aiAuditSchema> & Document;
export const AiAuditModel = model('AiAudit', aiAuditSchema);
