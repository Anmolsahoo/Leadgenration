import type { SavedLead } from '@leadsphere/contracts';
import { Types } from 'mongoose';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { TokenService } from '../src/modules/auth/token.service.js';
import { AiAuditModel } from '../src/modules/ai-intelligence/models/ai-audit.model.js';
import { AiStrategyModel } from '../src/modules/ai-intelligence/models/ai-strategy.model.js';
import { MockAiProvider } from '../src/modules/ai-intelligence/providers/mock-ai.provider.js';
import type { LeadOperations } from '../src/modules/leads/lead.routes.js';
import { AppError } from '../src/shared/errors/app-error.js';
import {
  FastPasswordService,
  InMemoryRefreshSessionRepository,
  InMemoryUserRepository,
} from './auth-fakes.js';

class InMemoryLeadService implements Partial<LeadOperations> {
  private readonly leads = new Map<string, { ownerId: string; lead: SavedLead }>();

  public addLead(ownerId: string, lead: SavedLead) {
    this.leads.set(lead.id, { ownerId, lead });
  }

  public get(userId: string, _role: string, id: string): Promise<SavedLead> {
    const entry = this.leads.get(id);
    if (!entry || entry.ownerId !== userId) {
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Saved lead not found.');
    }
    return Promise.resolve(entry.lead);
  }
}

function createTestAuthService() {
  return new AuthService(
    new InMemoryUserRepository(),
    new InMemoryRefreshSessionRepository(),
    new FastPasswordService(),
    new TokenService(),
    { refreshTtlDays: 30, metadataHashSecret: 'test-metadata-secret' },
  );
}

async function csrf(agent: ReturnType<typeof request.agent>): Promise<string> {
  const response = await agent.get('/api/v1/auth/csrf').expect(200);
  return (response.body as { csrfToken: string }).csrfToken;
}

async function registerUser(agent: ReturnType<typeof request.agent>, email: string): Promise<string> {
  const token = await csrf(agent);
  await agent
    .post('/api/v1/auth/register')
    .set('x-csrf-token', token)
    .send({ email, displayName: email.split('@')[0], password: 'StrongPassword123' })
    .expect(201);
  return csrf(agent);
}

describe('AI Strategic Growth Intelligence HTTP Endpoints (Day 4)', () => {
  const sampleLeadId = new Types.ObjectId().toString();
  const sampleLead: SavedLead = {
    id: sampleLeadId,
    business: {
      id: 'place-200',
      provider: 'GOOGLE',
      providerId: 'place-200',
      name: 'OmniTech Logistics',
      category: 'Logistics Services',
      type: 'B2B',
      scale: 'Enterprise',
      phone: '+1 415-555-0244',
      mobile: null,
      website: 'https://omnitechlogistics.com',
      email: 'growth@omnitechlogistics.com',
      openingHours: null,
      address: {
        fullAddress: '100 Market St, San Francisco, CA',
        locality: 'Financial District',
        city: 'San Francisco',
        district: null,
        state: 'CA',
        pincode: '94105',
        country: 'USA',
      },
      latitude: 37.793,
      longitude: -122.396,
      distanceMeters: 0,
      leadScore: 84,
      dataQuality: 92,
      crmStatus: 'NEW',
      notes: 'Needs enterprise integration and modern digital presence.',
      tags: [],
      source: 'search',
      searchLocation: 'San Francisco',
      searchRadiusMeters: 5000,
      searchDate: new Date().toISOString(),
    },
    status: 'NEW',
    stage: 'NEW',
    priority: 'HIGH',
    source: 'google_maps',
    locationSource: 'google_places',
    assignedPerson: 'Marcus Vance',
    teamId: null,
    teamName: null,
    assignedToUserId: null,
    assignedToName: null,
    assignedToEmail: null,
    assignedManagerId: null,
    assignedManagerName: null,
    supportingExecutives: [],
    approvalStatus: 'NONE',
    approvedAt: null,
    approvedByUserId: null,
    approvedByName: null,
    managerReviewNotes: null,
    assignedByUserId: null,
    assignedByName: null,
    assignedAt: null,
    createdByUserId: null,
    createdByName: null,
    followUpAt: null,
    nextFollowUpAt: null,
    lastActivityAt: null,
    lastContactedAt: null,
    estimatedValue: null,
    notes: [],
    tags: [],
    createdAt: new Date().toISOString(),
  };

  it('POST /api/v1/leads/:leadId/ai-strategy generates and persists strategic roadmap', async () => {
    const authService = createTestAuthService();
    const leadService = new InMemoryLeadService();

    // Mock existing audit
    const mockAuditDoc = {
      _id: new Types.ObjectId(),
      leadId: new Types.ObjectId(sampleLead.id),
      userId: new Types.ObjectId(),
      websiteUrl: 'https://omnitechlogistics.com',
      businessInformation: {
        name: 'OmniTech Logistics',
        websiteUrl: 'https://omnitechlogistics.com',
        industry: 'Logistics Services',
        location: 'San Francisco, CA',
        businessType: 'B2B',
        contactPerson: 'Marcus Vance',
        existingRequirements: '',
        additionalNotes: '',
      },
      websiteResearch: {
        isReachable: true,
        statusCode: 200,
        responseTimeMs: 280,
        title: 'OmniTech Logistics',
        metaDescription: 'Enterprise supply chain solutions.',
        headline: 'Intelligent Freight & Fulfillment',
        detectedTech: ['Next.js', 'Tailwind CSS'],
        pagesScanned: 3,
        pages: [],
        services: ['Freight Forwarding', 'Warehouse Automation'],
        products: [],
        contactInfo: { emails: ['growth@omnitechlogistics.com'], phones: [], addresses: [], socialLinks: [] },
        navigation: [],
        technicalObservations: { technologies: [], sslValid: true, responseTimeMs: 280 },
        extractedHighlights: [],
        rawSummary: '',
      },
      auditResult: {
        executiveSummary: 'OmniTech Logistics possesses high baseline technical maturity.',
        findings: {
          overallScore: 85,
          seoScore: 82,
          uiUxScore: 88,
          contentScore: 85,
          strengths: ['Modern tech stack', 'Fast response time'],
          weaknesses: ['Lack of self-service lead qualifier'],
          seoObservations: [],
          uiUxObservations: [],
          contentObservations: [],
        },
        opportunities: [],
        risks: [],
        recommendations: [],
        analyzedAt: new Date().toISOString(),
      },
      status: 'AUDIT_COMPLETED',
      createdAt: new Date(),
    };

    vi.spyOn(AiAuditModel, 'findOne').mockReturnValue({
      sort: () => ({
        lean: () => ({
          exec: () => Promise.resolve(mockAuditDoc),
        }),
      }),
    } as any);

    const mockStrategyDoc = {
      _id: new Types.ObjectId(),
      leadId: new Types.ObjectId(sampleLead.id),
      auditId: mockAuditDoc._id,
      userId: new Types.ObjectId(),
      businessOverview: 'OmniTech Logistics operates within the Logistics Services domain with strong fundamentals.',
      businessOpportunities: [
        {
          title: 'High-Intent Inbound Organic Lead Funnel',
          marketPotential: 'Substantial expansion in regional logistics search.',
          priority: 'HIGH',
          estimatedRevenueImpact: '+$40,000 - $90,000 ARR',
        },
        {
          title: 'Enterprise Solution Packaging & Premium Positioning',
          marketPotential: 'Restructuring commodity services into differentiated packages.',
          priority: 'HIGH',
          estimatedRevenueImpact: '+$60,000 - $140,000 ARR',
        },
        {
          title: 'Interactive Scope & ROI Self-Qualification Engine',
          marketPotential: 'Compressing sales cycles by 30%.',
          priority: 'MEDIUM',
          estimatedRevenueImpact: '+$25,000 - $55,000 ARR',
        },
      ],
      digitalStrategy: {
        corePillars: ['Technical Authority', 'Inbound Acquisition', 'Conversion Funnel'],
        targetAudience: 'Enterprise Logistics Directors',
        positioningStatement: 'OmniTech Logistics is the premier enterprise logistics partner.',
        channelsToLeverage: ['Organic Search', 'LinkedIn ABM'],
      },
      recommendedSolutions: [
        {
          solutionName: 'Enterprise Web & Search Infrastructure Revamp',
          description: 'Overhaul metadata and structured schema.',
          businessBenefit: 'Boosts high-intent organic lead flow.',
          estimatedRoi: '3.5x ROI within 6 Months',
          complexity: 'MEDIUM',
        },
      ],
      implementationRoadmap: [
        {
          phase: 'Phase 1: Foundation & Quick Wins',
          timeframe: 'Weeks 1 - 2',
          deliverables: ['Fix schema metadata', 'Deploy calendar booking'],
          milestones: ['100% Unique Page Titles Validated'],
        },
        {
          phase: 'Phase 2: Core Platform & Conversion Engine',
          timeframe: 'Weeks 3 - 6',
          deliverables: ['Re-architect service subpages', 'Build ROI calculator widget'],
          milestones: ['Interactive Estimator Capturing Qualified Leads'],
        },
        {
          phase: 'Phase 3: Scale & Expansion',
          timeframe: 'Weeks 7 - 12',
          deliverables: ['Publish enterprise case studies', 'Targeted remarketing campaigns'],
          milestones: ['First Enterprise Closed Deals'],
        },
      ],
      generatedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    vi.spyOn(AiStrategyModel, 'create').mockResolvedValue(mockStrategyDoc as any);

    const app = createApp({
      authService,
      leadService: leadService as any,
      aiProvider: new MockAiProvider(),
    });

    const agent = request.agent(app);
    await registerUser(agent, 'director@omnitech.com');

    const meRes = await agent.get('/api/v1/auth/me').expect(200);
    const userId = (meRes.body as any).user.id;
    leadService.addLead(userId, sampleLead);

    const csrfToken = await csrf(agent);

    const res = await agent
      .post(`/api/v1/leads/${sampleLead.id}/ai-strategy`)
      .set('x-csrf-token', csrfToken)
      .send({
        focusArea: 'Enterprise Organic Expansion',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.strategy).toBeDefined();
    expect(res.body.strategy.businessOverview).toContain('OmniTech Logistics');
    expect(res.body.strategy.digitalStrategy.corePillars).toHaveLength(3);
    expect(res.body.strategy.businessOpportunities).toHaveLength(3); // Generated by MockAiProvider
    expect(res.body.strategy.implementationRoadmap).toHaveLength(3); // 3 Phases
  });

  it('GET /api/v1/leads/:leadId/ai-strategy returns latest persisted blueprint', async () => {
    const authService = createTestAuthService();
    const leadService = new InMemoryLeadService();

    const mockStrategyDoc = {
      _id: new Types.ObjectId(),
      leadId: new Types.ObjectId(sampleLead.id),
      auditId: new Types.ObjectId(),
      userId: new Types.ObjectId(),
      businessOverview: 'Existing strategy overview.',
      businessOpportunities: [],
      digitalStrategy: {
        corePillars: ['Pillar 1', 'Pillar 2'],
        targetAudience: 'Enterprise Directors',
        positioningStatement: 'Positioning statement.',
        channelsToLeverage: ['Search'],
      },
      recommendedSolutions: [],
      implementationRoadmap: [],
      generatedAt: new Date(),
      createdAt: new Date(),
    };

    vi.spyOn(AiStrategyModel, 'findOne').mockReturnValue({
      sort: () => ({
        lean: () => ({
          exec: () => Promise.resolve(mockStrategyDoc),
        }),
      }),
    } as any);

    const app = createApp({
      authService,
      leadService: leadService as any,
      aiProvider: new MockAiProvider(),
    });

    const agent = request.agent(app);
    await registerUser(agent, 'viewer@omnitech.com');

    const meRes = await agent.get('/api/v1/auth/me').expect(200);
    const userId = (meRes.body as any).user.id;
    leadService.addLead(userId, sampleLead);

    const res = await agent.get(`/api/v1/leads/${sampleLead.id}/ai-strategy`);

    expect(res.status).toBe(200);
    expect(res.body.strategy).toBeDefined();
    expect(res.body.strategy.businessOverview).toBe('Existing strategy overview.');
    expect(res.body.strategy.digitalStrategy.corePillars).toEqual(['Pillar 1', 'Pillar 2']);
  });

  it('POST /api/v1/leads/:leadId/ai-strategy rejects unauthorized requests with 401', async () => {
    const authService = createTestAuthService();
    const app = createApp({ authService });
    const res = await request(app)
      .post(`/api/v1/leads/any-id/ai-strategy`)
      .send({});

    expect(res.status).toBe(401);
  });
});
