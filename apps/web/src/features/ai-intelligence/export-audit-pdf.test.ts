import { describe, expect, it, vi, beforeEach } from 'vitest';
import type {
  AiAuditAnalysisResult,
  AiAuditRecord,
  AiStrategyRecord,
  SavedLead,
} from '@leadsphere/contracts';
import { exportAuditPdf } from './export-audit-pdf';

describe('exportAuditPdf', () => {
  beforeEach(() => {
    // Mock URL methods in jsdom if needed
    if (!window.URL.createObjectURL) {
      window.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    }
    if (!window.URL.revokeObjectURL) {
      window.URL.revokeObjectURL = vi.fn();
    }
  });

  const mockLead: SavedLead = {
    id: 'lead-101',
    business: {
      id: 'biz-101',
      name: 'Oditech Global',
      category: 'Digital Marketing & PR',
      type: 'Agency',
      scale: 'Small',
      phone: '+91 7683963999',
      mobile: '+91 9178624577',
      email: 'contact@oditechglobal.com',
      website: 'http://oditechglobal.com/',
      address: {
        fullAddress: 'Patia, Bhubaneswar, Odisha',
        locality: 'Patia',
        city: 'Bhubaneswar',
        district: 'Khordha',
        state: 'Odisha',
        pincode: '751024',
        country: 'India',
      },
      latitude: 20.2961,
      longitude: 85.8245,
      distanceMeters: 450,
      leadScore: 85,
      dataQuality: 90,
      source: 'Google Places',
      provider: 'GOOGLE',
      providerId: 'ChIJ123456',
      openingHours: null,
      notes: '',
      tags: [],
      searchLocation: 'Bhubaneswar',
      searchRadiusMeters: 5000,
      searchDate: '2026-09-21T10:00:00.000Z',
      crmStatus: 'NEW',
    },
    status: 'NEW',
    stage: 'QUALIFIED',
    priority: 'HIGH',
    source: 'google_maps',
    locationSource: 'google_places',
    assignedPerson: 'Executive Rep',
    teamId: null,
    teamName: null,
    assignedToUserId: 'user-1',
    assignedToName: 'Executive Rep',
    assignedToEmail: 'rep@leadsphere.com',
    assignedManagerId: null,
    assignedManagerName: null,
    supportingExecutives: [],
    approvalStatus: 'NONE',
    approvedAt: null,
    approvedByUserId: null,
    approvedByName: null,
    managerReviewNotes: null,
    assignedByUserId: 'user-1',
    assignedByName: 'Admin',
    assignedAt: '2026-09-21T09:00:00.000Z',
    createdByUserId: 'user-1',
    createdByName: 'Admin',
    followUpAt: '2026-09-22T10:00:00.000Z',
    nextFollowUpAt: '2026-09-22T10:00:00.000Z',
    lastActivityAt: '2026-09-21T10:00:00.000Z',
    lastContactedAt: null,
    estimatedValue: 50000,
    notes: [],
    tags: [],
    createdAt: '2026-09-21T10:00:00.000Z',
  };

  const mockAuditResult: AiAuditAnalysisResult = {
    executiveSummary:
      'Oditech Global scores 32/100 (Critical) because canonical tags point to homepage, and Google has already indexed duplicate routes. Combined with no analytics and a phone NAP conflict, immediate action is required.',
    findings: {
      overallScore: 32,
      seoScore: 20,
      uiUxScore: 42,
      contentScore: 34,
      strengths: ['PR and political marketing regional niche', 'Broad service portfolio'],
      weaknesses: [
        'Canonical tag duplicates across all service routes',
        'robots.txt blocks JS bundle in assets directory',
        'No Google Analytics 4 or conversion tracking',
      ],
      seoObservations: ['Every route has duplicate title tag matching homepage'],
      uiUxObservations: ['Mobile CTA buttons lack direct click-to-call links'],
      contentObservations: ['Zero client testimonials or case studies on live site'],
    },
    opportunities: [
      {
        title: 'Fix Indexability Defect & Canonicals',
        category: 'SEO',
        impact: 'HIGH',
        description: 'Permit search engine crawlers to index individual service sub-pages independently.',
      },
    ],
    risks: [
      {
        title: 'Search Ranking Suppression',
        severity: 'HIGH',
        mitigation: 'Implement self-referencing canonical tags on each route.',
      },
    ],
    recommendations: [
      {
        priority: 1,
        timeframe: 'IMMEDIATE',
        action: 'Make canonical tags self-referential per route',
        expectedOutcome: 'Allows subpages to rank independently on Google SERP',
      },
      {
        priority: 2,
        timeframe: 'SHORT_TERM',
        action: 'Deploy dedicated landing pages with case studies',
        expectedOutcome: 'Boosts conversion rate by 35%+',
      },
      {
        priority: 3,
        timeframe: 'LONG_TERM',
        action: 'Activate high-intent content marketing flywheel',
        expectedOutcome: 'Establishes sustainable inbound organic lead pipeline',
      },
    ],
  };

  const mockAuditRecord: AiAuditRecord = {
    id: 'audit-1',
    leadId: 'lead-101',
    userId: 'user-1',
    websiteUrl: 'http://oditechglobal.com/',
    businessInformation: {
      name: 'Oditech Global',
      websiteUrl: 'http://oditechglobal.com/',
      industry: 'Digital Marketing & PR',
      location: 'Bhubaneswar, Odisha',
      businessType: 'Agency',
      contactPerson: 'Lead Executive',
      existingRequirements: '',
      additionalNotes: '',
    },
    websiteResearch: {
      isReachable: true,
      statusCode: 200,
      responseTimeMs: 320,
      title: 'Oditech Global',
      metaDescription: 'Digital Marketing & PR',
      headline: 'We deliver buyers',
      detectedTech: ['React', 'Vercel', 'Meta Pixel'],
      pagesScanned: 5,
      pages: [],
      services: ['SEO', 'PR', 'Branding'],
      products: [],
      navigation: [],
      contactInfo: {
        emails: ['contact@oditechglobal.com'],
        phones: ['+91 7683963999'],
        addresses: ['Patia, Bhubaneswar, Odisha'],
        socialLinks: [],
      },
      technicalObservations: {
        technologies: ['React', 'Vercel'],
        sslValid: true,
        responseTimeMs: 320,
      },
      extractedHighlights: [],
      rawSummary: '',
    },
    status: 'AUDIT_COMPLETED',
    auditResult: mockAuditResult,
    createdAt: '2026-09-21T10:00:00.000Z',
    updatedAt: '2026-09-21T10:00:00.000Z',
  };

  const mockStrategyRecord: AiStrategyRecord = {
    id: 'strat-1',
    leadId: 'lead-101',
    auditId: 'audit-1',
    userId: 'user-1',
    businessOverview: 'Regional full-service agency with political and corporate PR capabilities.',
    businessOpportunities: [
      {
        title: 'Regional Political & Commercial Campaign Retainers',
        marketPotential: 'High demand for election and brand crisis PR in Odisha',
        priority: 'HIGH',
        estimatedRevenueImpact: '+$120,000 ARR',
      },
    ],
    digitalStrategy: {
      corePillars: ['Technical SEO Hygeine', 'Authority Positioning', 'Inbound Funnels'],
      targetAudience: 'Enterprise decision makers & campaign directors',
      positioningStatement: 'Oditech Global delivers verified customer acquisition and PR dominance.',
      channelsToLeverage: ['Local Search', 'LinkedIn ABM', 'Direct Referrals'],
    },
    recommendedSolutions: [
      {
        solutionName: 'Full-Funnel Organic Acquisition Package',
        description: 'Fix technical SEO and launch dedicated conversion landing pages.',
        businessBenefit: 'Recover 3x suppressed search traffic within 60 days.',
        estimatedRoi: '4.5x ROI',
        complexity: 'LOW',
      },
    ],
    implementationRoadmap: [
      {
        phase: 'Phase 1: Foundation & Urgent Technical Remediation',
        timeframe: 'Weeks 1–3',
        deliverables: ['Fix canonicals and robots.txt', 'Install GA4 and Tag Manager'],
        milestones: ['Zero crawl errors on Search Console', 'Mobile score 80+'],
      },
      {
        phase: 'Phase 2: Growth Acceleration & Conversion Optimization',
        timeframe: 'Weeks 4–6',
        deliverables: ['Launch service landing pages', 'Publish customer case studies'],
        milestones: ['Top 5 keywords on Page 1', 'Conversion rate +35%'],
      },
      {
        phase: 'Phase 3: Market Dominance, Retention & Scale',
        timeframe: 'Weeks 7–12',
        deliverables: ['Deploy CRM nurture workflows', 'Launch authority referral loop'],
        milestones: ['CAC down 30%', '90+ Digital Health score verified'],
      },
    ],
    generatedAt: '2026-09-21T10:00:00.000Z',
    createdAt: '2026-09-21T10:00:00.000Z',
  };

  it('exports a multi-page PDF successfully when audit and strategy are both provided', async () => {
    await expect(
      exportAuditPdf({
        lead: mockLead,
        auditRecord: mockAuditRecord,
        auditResult: mockAuditResult,
        strategyRecord: mockStrategyRecord,
      }),
    ).resolves.not.toThrow();
  });

  it('exports a multi-page PDF successfully when strategyRecord is null/undefined (auto-enrichment)', async () => {
    await expect(
      exportAuditPdf({
        lead: mockLead,
        auditRecord: mockAuditRecord,
        auditResult: mockAuditResult,
        strategyRecord: null,
      }),
    ).resolves.not.toThrow();
  });

  it('exports a multi-page PDF successfully for a business without a website', async () => {
    const noWebsiteLead: SavedLead = {
      ...mockLead,
      business: {
        ...mockLead.business,
        website: null,
      },
    };

    await expect(
      exportAuditPdf({
        lead: noWebsiteLead,
        auditRecord: null,
        auditResult: mockAuditResult,
        strategyRecord: null,
      }),
    ).resolves.not.toThrow();
  });
});
