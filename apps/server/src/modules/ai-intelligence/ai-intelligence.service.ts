import type {
  AiAuditAnalysisResult,
  AiAuditBusinessInfo,
  AiAuditRecord,
  AiStrategyRecord,
  StartAiAuditRequest,
  StartAiStrategyRequest,
  WebsiteResearchResult,
} from '@leadsphere/contracts';
import { Types } from 'mongoose';
import { logger } from '../../infrastructure/logging/logger.js';
import { AppError } from '../../shared/errors/app-error.js';
import type { LeadOperations } from '../leads/lead.routes.js';
import { LeadService } from '../leads/lead.service.js';
import { AiAuditModel } from './models/ai-audit.model.js';
import { AiStrategyModel } from './models/ai-strategy.model.js';
import { createAiProvider } from './providers/ai-provider.factory.js';
import type { AiProvider } from './providers/ai-provider.interface.js';
import { WebsiteResearchService } from './research/website-research.service.js';

export class AiIntelligenceService {
  constructor(
    private readonly leadService: LeadOperations = new LeadService(),
    private readonly researchService: WebsiteResearchService = new WebsiteResearchService(),
    private readonly aiProvider: AiProvider = createAiProvider(),
  ) {}

  /**
   * Performs website research and generates a multi-vector AI Business Audit,
   * persisting both raw signals and AI findings to MongoDB attached to the lead.
   */
  public async startResearch(
    userId: string,
    role: string,
    leadId: string,
    input: StartAiAuditRequest,
  ): Promise<AiAuditRecord> {
    // 1. Enforce lead ownership and access permissions
    const lead = await this.leadService.get(userId, role, leadId);
    if (!lead) {
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');
    }

    // 2. Resolve business information (merge user input with lead snapshot)
    const rawUrl = (
      input.websiteUrl ||
      input.businessInformation?.websiteUrl ||
      lead.business.website ||
      ''
    ).trim();
    const hasWebsite = Boolean(rawUrl.length > 0);

    const businessName =
      input.businessInformation?.name || input.name || lead.business.name || 'Business Lead';

    const businessInfo: AiAuditBusinessInfo = {
      name: businessName,
      websiteUrl: hasWebsite ? rawUrl : '',
      industry:
        input.businessInformation?.industry ??
        input.industry ??
        lead.business.category ??
        '',
      location:
        input.businessInformation?.location ??
        input.location ??
        (lead.business.address?.city
          ? lead.business.address.state
            ? `${lead.business.address.city}, ${lead.business.address.state}`
            : lead.business.address.city
          : lead.business.address?.fullAddress ?? ''),
      businessType:
        input.businessInformation?.businessType ??
        input.businessType ??
        lead.business.type ??
        '',
      contactPerson:
        input.businessInformation?.contactPerson ??
        input.contactPerson ??
        lead.assignedPerson ??
        lead.assignedToName ??
        '',
      existingRequirements:
        input.businessInformation?.existingRequirements ??
        input.existingRequirements ??
        lead.business.notes ??
        '',
      additionalNotes:
        input.businessInformation?.additionalNotes ??
        input.additionalNotes ??
        (lead.notes?.[0]?.body ?? ''),
    };

    // 3. Execute website research crawler or build offline footprint
    let researchResult: WebsiteResearchResult;
    if (hasWebsite) {
      researchResult = await this.researchService.researchWebsite(
        rawUrl,
        businessName,
      );
    } else {
      researchResult = {
        isReachable: false,
        statusCode: 0,
        responseTimeMs: 0,
        title: 'No Website Registered',
        metaDescription: 'No official website registered or available for this business.',
        headline: '',
        detectedTech: [],
        pagesScanned: 0,
        pages: [],
        services: [],
        products: [],
        contactInfo: {
          emails: lead.business.email ? [lead.business.email] : [],
          phones: lead.business.phone ? [lead.business.phone] : [],
          addresses: lead.business.address?.fullAddress ? [lead.business.address.fullAddress] : [],
          socialLinks: [],
        },
        navigation: [],
        technicalObservations: {
          technologies: [],
          sslValid: false,
          responseTimeMs: 0,
          serverHeader: 'None',
        },
        extractedHighlights: [],
        rawSummary: 'Business has no official website or digital footprint registered. Online presence & modern website is an immediate prerequisite.',
        error: {
          code: 'NO_WEBSITE_FOUND',
          message: 'No official website registered or available for this business. Establishing an online presence is required.',
        },
      };
    }

    // 4. Execute AI Business Audit Engine
    let auditResult: AiAuditAnalysisResult | undefined;
    let status: 'AUDIT_COMPLETED' | 'AUDIT_FAILED' | 'RESEARCH_COMPLETED' | 'RESEARCH_FAILED' =
      'AUDIT_COMPLETED';

    try {
      auditResult = await this.aiProvider.generateBusinessAudit({
        businessInformation: businessInfo,
        websiteResearch: researchResult,
      });
      status = 'AUDIT_COMPLETED';
    } catch (auditErr: any) {
      logger.error({ err: auditErr }, 'Failed to generate AI Business Audit findings');
      status = researchResult.error ? 'RESEARCH_FAILED' : 'AUDIT_FAILED';
    }

    // 5. Persist unified intelligence record in MongoDB
    const safeLeadId = Types.ObjectId.isValid(leadId)
      ? new Types.ObjectId(leadId)
      : new Types.ObjectId();
    const safeUserId = Types.ObjectId.isValid(userId)
      ? new Types.ObjectId(userId)
      : new Types.ObjectId();

    const auditDoc = await AiAuditModel.create({
      leadId: safeLeadId,
      userId: safeUserId,
      websiteUrl: rawUrl.trim(),
      businessInformation: businessInfo,
      websiteResearch: researchResult,
      auditResult,
      status,
    });

    return {
      id: auditDoc._id.toString(),
      leadId: auditDoc.leadId.toString(),
      userId: auditDoc.userId.toString(),
      websiteUrl: auditDoc.websiteUrl,
      businessInformation: auditDoc.businessInformation as AiAuditBusinessInfo,
      websiteResearch: auditDoc.websiteResearch as WebsiteResearchResult,
      auditResult: auditDoc.auditResult ? (auditDoc.auditResult as AiAuditAnalysisResult) : undefined,
      status: auditDoc.status as any,
      createdAt: (auditDoc as any).createdAt ? (auditDoc as any).createdAt.toISOString() : new Date().toISOString(),
      updatedAt: (auditDoc as any).updatedAt ? (auditDoc as any).updatedAt.toISOString() : undefined,
    };
  }

  /**
   * Retrieves the latest AI Audit & website research record for a given lead.
   */
  public async getLatestAudit(
    userId: string,
    role: string,
    leadId: string,
  ): Promise<AiAuditRecord | null> {
    // 1. Verify access permissions
    await this.leadService.get(userId, role, leadId);

    // 2. Query MongoDB for latest audit
    const queryLeadId = Types.ObjectId.isValid(leadId) ? new Types.ObjectId(leadId) : null;
    const auditDoc = queryLeadId
      ? await AiAuditModel.findOne({ leadId: queryLeadId })
          .sort({ createdAt: -1 })
          .lean()
          .exec()
      : null;

    if (!auditDoc) {
      return null;
    }

    return {
      id: auditDoc._id.toString(),
      leadId: auditDoc.leadId.toString(),
      userId: auditDoc.userId.toString(),
      websiteUrl: auditDoc.websiteUrl,
      businessInformation: auditDoc.businessInformation as AiAuditBusinessInfo,
      websiteResearch: auditDoc.websiteResearch as WebsiteResearchResult,
      auditResult: auditDoc.auditResult ? (auditDoc.auditResult as AiAuditAnalysisResult) : undefined,
      status: auditDoc.status as any,
      createdAt: (auditDoc as any).createdAt ? (auditDoc as any).createdAt.toISOString() : new Date().toISOString(),
      updatedAt: (auditDoc as any).updatedAt ? (auditDoc as any).updatedAt.toISOString() : undefined,
    };
  }

  /**
   * Synthesizes audit findings and multi-page research into an executive growth strategy
   * and phased implementation roadmap, persisting it to MongoDB attached to the lead.
   */
  public async generateStrategy(
    userId: string,
    role: string,
    leadId: string,
    input?: StartAiStrategyRequest,
  ): Promise<AiStrategyRecord> {
    // 1. Enforce lead ownership and access permissions
    const lead = await this.leadService.get(userId, role, leadId);
    if (!lead) {
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');
    }

    // 2. Fetch or trigger prerequisites (AI Business Audit)
    let audit = await this.getLatestAudit(userId, role, leadId);

    // If no audit exists yet, or audit has no auditResult, generate it automatically
    if (!audit || !audit.auditResult) {
      logger.info({ leadId }, 'No existing audit found for lead, auto-generating AI Business Audit before strategy');
      const websiteUrl = (lead.business.website || '').trim();
      audit = await this.startResearch(userId, role, leadId, { websiteUrl });
    }

    if (!audit.auditResult) {
      throw new AppError(
        500,
        'AUDIT_GENERATION_FAILED',
        'Could not obtain AI business audit findings required for strategic analysis.',
      );
    }

    // 3. Generate Strategy via AI Provider
    const strategyResult = await this.aiProvider.generateStrategy({
      businessInformation: audit.businessInformation,
      websiteResearch: audit.websiteResearch,
      auditResult: audit.auditResult,
      ...(input ? { preferences: input } : {}),
    });

    // 4. Persist in MongoDB
    const safeLeadId = Types.ObjectId.isValid(leadId)
      ? new Types.ObjectId(leadId)
      : new Types.ObjectId();
    const safeAuditId = Types.ObjectId.isValid(audit.id)
      ? new Types.ObjectId(audit.id)
      : new Types.ObjectId();
    const safeUserId = Types.ObjectId.isValid(userId)
      ? new Types.ObjectId(userId)
      : new Types.ObjectId();

    const strategyDoc = await AiStrategyModel.create({
      leadId: safeLeadId,
      auditId: safeAuditId,
      userId: safeUserId,
      businessOverview: strategyResult.businessOverview,
      businessOpportunities: strategyResult.businessOpportunities,
      digitalStrategy: strategyResult.digitalStrategy,
      recommendedSolutions: strategyResult.recommendedSolutions,
      implementationRoadmap: strategyResult.implementationRoadmap,
      generatedAt: strategyResult.generatedAt ? new Date(strategyResult.generatedAt) : new Date(),
    });

    return {
      id: strategyDoc._id.toString(),
      leadId: strategyDoc.leadId.toString(),
      auditId: strategyDoc.auditId.toString(),
      userId: strategyDoc.userId.toString(),
      businessOverview: strategyDoc.businessOverview,
      businessOpportunities: strategyDoc.businessOpportunities as any,
      digitalStrategy: strategyDoc.digitalStrategy as any,
      recommendedSolutions: strategyDoc.recommendedSolutions as any,
      implementationRoadmap: strategyDoc.implementationRoadmap as any,
      generatedAt: strategyDoc.generatedAt.toISOString(),
      createdAt: (strategyDoc as any).createdAt ? (strategyDoc as any).createdAt.toISOString() : new Date().toISOString(),
      updatedAt: (strategyDoc as any).updatedAt ? (strategyDoc as any).updatedAt.toISOString() : undefined,
    };
  }

  /**
   * Retrieves the latest AI Strategy blueprint for a given lead.
   */
  public async getLatestStrategy(
    userId: string,
    role: string,
    leadId: string,
  ): Promise<AiStrategyRecord | null> {
    // 1. Verify access permissions
    await this.leadService.get(userId, role, leadId);

    // 2. Query MongoDB for latest strategy
    const queryLeadId = Types.ObjectId.isValid(leadId) ? new Types.ObjectId(leadId) : null;
    const doc = queryLeadId
      ? await AiStrategyModel.findOne({ leadId: queryLeadId })
          .sort({ createdAt: -1 })
          .lean()
          .exec()
      : null;

    if (!doc) {
      return null;
    }

    return {
      id: doc._id.toString(),
      leadId: doc.leadId.toString(),
      auditId: doc.auditId.toString(),
      userId: doc.userId.toString(),
      businessOverview: doc.businessOverview,
      businessOpportunities: doc.businessOpportunities as any,
      digitalStrategy: doc.digitalStrategy as any,
      recommendedSolutions: doc.recommendedSolutions as any,
      implementationRoadmap: doc.implementationRoadmap as any,
      generatedAt: doc.generatedAt ? new Date(doc.generatedAt).toISOString() : new Date().toISOString(),
      createdAt: (doc as any).createdAt ? new Date((doc as any).createdAt).toISOString() : new Date().toISOString(),
      updatedAt: (doc as any).updatedAt ? new Date((doc as any).updatedAt).toISOString() : undefined,
    };
  }
}


