import type { SavedLead } from '@leadsphere/contracts';
import { Types } from 'mongoose';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { TokenService } from '../src/modules/auth/token.service.js';
import { AiAuditModel } from '../src/modules/ai-intelligence/models/ai-audit.model.js';
import { MockAiProvider } from '../src/modules/ai-intelligence/providers/mock-ai.provider.js';
import { WebsiteResearchService } from '../src/modules/ai-intelligence/research/website-research.service.js';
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

describe('AI Business Intelligence HTTP Endpoints', () => {
  const sampleLeadId = new Types.ObjectId().toString();
  const sampleLead: SavedLead = {
    id: sampleLeadId,
    business: {
      id: 'place-100',
      provider: 'GOOGLE',
      providerId: 'place-100',
      name: 'Alpha Software Lab',
      category: 'Software Company',
      type: 'B2B',
      scale: 'Medium',
      phone: '+1 415-555-0199',
      mobile: null,
      website: 'https://alphasoftware.io',
      email: 'contact@alphasoftware.io',
      openingHours: null,
      address: {
        fullAddress: '500 Howard St, San Francisco, CA',
        locality: 'SOMA',
        city: 'San Francisco',
        district: null,
        state: 'CA',
        pincode: '94105',
        country: 'USA',
      },
      latitude: 37.789,
      longitude: -122.399,
      distanceMeters: 0,
      leadScore: 78,
      dataQuality: 90,
      crmStatus: 'NEW',
      notes: 'Interested in digital marketing and web revamping.',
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
    assignedPerson: 'Sarah Jenkins',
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
    notes: [{ id: 'note-1', body: 'Client looking to modernize stack.', createdAt: new Date().toISOString() }],
    tags: [],
    createdAt: new Date().toISOString(),
  };

  it('POST /api/v1/leads/:leadId/ai-audit performs research and persists result', async () => {
    const authService = createTestAuthService();
    const leadService = new InMemoryLeadService();

    const mockResearchService = new WebsiteResearchService();
    vi.spyOn(mockResearchService, 'researchWebsite').mockResolvedValue({
      isReachable: true,
      statusCode: 200,
      responseTimeMs: 320,
      title: 'Alpha Software Lab - Modern Cloud Systems',
      metaDescription: 'Building resilient cloud backends and APIs.',
      headline: 'Modernize Your Engineering Operations',
      detectedTech: ['Next.js', 'React', 'Tailwind CSS'],
      pagesScanned: 2,
      pages: [
        {
          url: 'https://alphasoftware.io',
          pageType: 'HOMEPAGE',
          title: 'Alpha Software Lab',
          statusCode: 200,
          contentSnippet: 'Modernize Your Engineering Operations...',
        },
      ],
      services: ['Custom Cloud Architecture', 'Full-Stack Development'],
      products: [],
      contactInfo: {
        emails: ['contact@alphasoftware.io'],
        phones: ['+1 415-555-0199'],
        addresses: ['500 Howard St, San Francisco, CA'],
        socialLinks: [{ platform: 'LinkedIn', url: 'https://linkedin.com/company/alphasoftware' }],
      },
      navigation: [{ label: 'About', url: 'https://alphasoftware.io/about' }],
      technicalObservations: {
        technologies: ['Next.js', 'React', 'Tailwind CSS'],
        sslValid: true,
        responseTimeMs: 320,
        serverHeader: 'vercel',
      },
      extractedHighlights: ['Engineering partner for high-growth tech firms.'],
      rawSummary: 'High-growth technology partner.',
    });

    const mockAuditDoc = {
      _id: new Types.ObjectId(),
      leadId: new Types.ObjectId(sampleLead.id),
      userId: new Types.ObjectId(),
      websiteUrl: 'https://alphasoftware.io',
      businessInformation: {
        name: 'Alpha Software Lab',
        websiteUrl: 'https://alphasoftware.io',
        industry: 'Software Company',
        location: 'San Francisco, CA',
        businessType: 'B2B',
        contactPerson: 'Sarah Jenkins',
        existingRequirements: 'Interested in digital marketing',
        additionalNotes: 'Client looking to modernize stack.',
      },
      websiteResearch: {
        isReachable: true,
        statusCode: 200,
        responseTimeMs: 320,
        title: 'Alpha Software Lab - Modern Cloud Systems',
        metaDescription: 'Building resilient cloud backends and APIs.',
        headline: 'Modernize Your Engineering Operations',
        detectedTech: ['Next.js', 'React', 'Tailwind CSS'],
        pagesScanned: 2,
        pages: [],
        services: ['Custom Cloud Architecture'],
        products: [],
        contactInfo: { emails: ['contact@alphasoftware.io'], phones: [], addresses: [], socialLinks: [] },
        navigation: [],
        technicalObservations: { technologies: [], sslValid: true, responseTimeMs: 320 },
        extractedHighlights: [],
        rawSummary: '',
      },
      auditResult: {
        executiveSummary: 'Alpha Software Lab exhibits a strong technology baseline.',
        findings: {
          overallScore: 82,
          seoScore: 80,
          uiUxScore: 85,
          contentScore: 80,
          strengths: ['Modern frontend stack'],
          weaknesses: ['Missing local schema'],
          seoObservations: ['Title is well formatted'],
          uiUxObservations: ['Fast response'],
          contentObservations: ['Services clear'],
        },
        opportunities: [
          {
            title: 'Local SEO',
            description: 'Optimize for regional queries',
            impact: 'HIGH',
            category: 'SEO',
          },
        ],
        risks: [
          {
            title: 'Competitor dominance',
            severity: 'MEDIUM',
            mitigation: 'Deploy campaigns',
          },
        ],
        recommendations: [
          {
            priority: 1,
            action: 'Add schema',
            expectedOutcome: 'Better rankings',
            timeframe: 'IMMEDIATE',
          },
        ],
        analyzedAt: new Date().toISOString(),
      },
      status: 'AUDIT_COMPLETED',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    vi.spyOn(AiAuditModel, 'create').mockResolvedValue(mockAuditDoc as any);

    const app = createApp({
      authService,
      leadService: leadService as any,
      researchService: mockResearchService,
      aiProvider: new MockAiProvider(),
    });

    const agent = request.agent(app);
    await registerUser(agent, 'founder@leadsphere.app');

    // Fetch authenticated user ID to attach lead
    const meRes = await agent.get('/api/v1/auth/me').expect(200);
    const userId = (meRes.body as any).user.id;
    leadService.addLead(userId, sampleLead);

    const csrfToken = await csrf(agent);

    const res = await agent
      .post(`/api/v1/leads/${sampleLead.id}/ai-audit`)
      .set('x-csrf-token', csrfToken)
      .send({
        websiteUrl: 'https://alphasoftware.io',
        businessInformation: {
          name: 'Alpha Software Lab',
          websiteUrl: 'https://alphasoftware.io',
          industry: 'Software Company',
        },
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.audit).toBeDefined();
    expect(res.body.audit.websiteUrl).toBe('https://alphasoftware.io');
    expect(res.body.audit.status).toBe('AUDIT_COMPLETED');
    expect(res.body.audit.auditResult).toBeDefined();
    expect(res.body.audit.auditResult.findings.overallScore).toBe(82);
  });

  it('POST /api/leads/:leadId/ai-audit works via direct alias', async () => {
    const authService = createTestAuthService();
    const leadService = new InMemoryLeadService();

    const mockResearchService = new WebsiteResearchService();
    vi.spyOn(mockResearchService, 'researchWebsite').mockResolvedValue({
      isReachable: true,
      statusCode: 200,
      responseTimeMs: 200,
      title: 'Alpha Software',
      metaDescription: '',
      headline: '',
      detectedTech: [],
      pagesScanned: 1,
      pages: [],
      services: [],
      products: [],
      contactInfo: { emails: [], phones: [], addresses: [], socialLinks: [] },
      navigation: [],
      technicalObservations: { technologies: [], sslValid: true, responseTimeMs: 200 },
      extractedHighlights: [],
      rawSummary: '',
    });

    vi.spyOn(AiAuditModel, 'create').mockResolvedValue({
      _id: new Types.ObjectId(),
      leadId: new Types.ObjectId(sampleLead.id),
      userId: new Types.ObjectId(),
      websiteUrl: 'https://alphasoftware.io',
      businessInformation: {
        name: 'Alpha Software',
        websiteUrl: 'https://alphasoftware.io',
        industry: '',
        location: '',
        businessType: '',
        contactPerson: '',
        existingRequirements: '',
        additionalNotes: '',
      },
      websiteResearch: {
        isReachable: true,
        statusCode: 200,
        responseTimeMs: 200,
        title: '',
        metaDescription: '',
        headline: '',
        detectedTech: [],
        pagesScanned: 1,
        pages: [],
        services: [],
        products: [],
        contactInfo: { emails: [], phones: [], addresses: [], socialLinks: [] },
        navigation: [],
        technicalObservations: { technologies: [], sslValid: true, responseTimeMs: 200 },
        extractedHighlights: [],
        rawSummary: '',
      },
      status: 'AUDIT_COMPLETED',
      createdAt: new Date(),
    } as any);

    const app = createApp({
      authService,
      leadService: leadService as any,
      researchService: mockResearchService,
      aiProvider: new MockAiProvider(),
    });

    const agent = request.agent(app);
    await registerUser(agent, 'alias-user@leadsphere.app');

    const meRes = await agent.get('/api/v1/auth/me').expect(200);
    const userId = (meRes.body as any).user.id;
    leadService.addLead(userId, sampleLead);

    const csrfToken = await csrf(agent);

    const res = await agent
      .post(`/api/leads/${sampleLead.id}/ai-audit`)
      .set('x-csrf-token', csrfToken)
      .send({
        websiteUrl: 'https://alphasoftware.io',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
  });

  it('rejects unauthenticated requests with 401', async () => {
    const authService = createTestAuthService();
    const app = createApp({ authService });
    const res = await request(app)
      .post(`/api/v1/leads/any-id/ai-audit`)
      .send({ websiteUrl: 'https://example.com' });

    expect(res.status).toBe(401);
  });

  it('returns 404 for leads not owned by the requesting user', async () => {
    const authService = createTestAuthService();
    const leadService = new InMemoryLeadService();
    // Lead owned by some other user
    leadService.addLead('other-user-999', sampleLead);

    const app = createApp({
      authService,
      leadService: leadService as any,
    });

    const agent = request.agent(app);
    await registerUser(agent, 'user-b@leadsphere.app');
    const csrfToken = await csrf(agent);

    const res = await agent
      .post(`/api/v1/leads/${sampleLead.id}/ai-audit`)
      .set('x-csrf-token', csrfToken)
      .send({ websiteUrl: 'https://example.com' });

    expect(res.status).toBe(404);
  });

  it('successfully executes AI audit when lead has no website URL (prescribes website launch)', async () => {
    const authService = createTestAuthService();
    const leadService = new InMemoryLeadService();

    const noWebLeadId = new Types.ObjectId().toString();
    const noWebLead: SavedLead = {
      ...sampleLead,
      id: noWebLeadId,
      business: {
        ...sampleLead.business,
        name: 'Heritage Carpentry Works',
        website: null,
      },
    };

    const mockAuditDoc = {
      _id: new Types.ObjectId(),
      leadId: new Types.ObjectId(noWebLeadId),
      userId: new Types.ObjectId(),
      websiteUrl: '',
      businessInformation: {
        name: 'Heritage Carpentry Works',
        websiteUrl: '',
        industry: 'Construction',
        location: 'San Francisco, CA',
        businessType: 'B2B',
        contactPerson: 'Sarah Jenkins',
        existingRequirements: '',
        additionalNotes: '',
      },
      websiteResearch: {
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
        contactInfo: { emails: [], phones: [], addresses: [], socialLinks: [] },
        navigation: [],
        technicalObservations: { technologies: [], sslValid: false, responseTimeMs: 0 },
        extractedHighlights: [],
        rawSummary: 'Business has no official website.',
        error: { code: 'NO_WEBSITE_FOUND', message: 'No official website registered.' },
      },
      auditResult: {
        executiveSummary: 'Heritage Carpentry Works currently lacks an active web presence.',
        findings: {
          overallScore: 28,
          seoScore: 15,
          uiUxScore: 15,
          contentScore: 20,
          strengths: ['Established offline presence'],
          weaknesses: ['No official website registered'],
          seoObservations: ['Zero search visibility'],
          uiUxObservations: ['No digital interface available'],
          contentObservations: ['Services absent from public web'],
        },
        opportunities: [
          {
            title: 'Launch Official Web Presence',
            description: 'Design and launch responsive website',
            impact: 'HIGH',
            category: 'Web Presence',
          },
        ],
        risks: [
          {
            title: 'Total Competitor Dominance in Search',
            severity: 'HIGH',
            mitigation: 'Deploy website and local Google Business Profile',
          },
        ],
        recommendations: [
          {
            priority: 1,
            action: 'Design and Launch Professional Mobile-Responsive Website',
            expectedOutcome: 'Establish digital trust and inbound lead pipeline',
            timeframe: 'IMMEDIATE',
          },
        ],
        analyzedAt: new Date().toISOString(),
      },
      status: 'AUDIT_COMPLETED',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    vi.spyOn(AiAuditModel, 'create').mockResolvedValue(mockAuditDoc as any);

    const app = createApp({
      authService,
      leadService: leadService as any,
      aiProvider: new MockAiProvider(),
    });

    const agent = request.agent(app);
    await registerUser(agent, 'noweb-user@leadsphere.app');

    const meRes = await agent.get('/api/v1/auth/me').expect(200);
    const userId = (meRes.body as any).user.id;
    leadService.addLead(userId, noWebLead);

    const csrfToken = await csrf(agent);

    const res = await agent
      .post(`/api/leads/${noWebLead.id}/ai-audit`)
      .set('x-csrf-token', csrfToken)
      .send({
        // No websiteUrl provided!
        name: 'Heritage Carpentry Works',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.audit).toBeDefined();
    expect(res.body.audit.businessInformation.websiteUrl).toBe('');
    expect(res.body.audit.websiteResearch.error?.code).toBe('NO_WEBSITE_FOUND');
    expect(res.body.audit.auditResult.recommendations[0].action).toContain('Website');
  });
});
