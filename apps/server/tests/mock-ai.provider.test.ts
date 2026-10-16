import {
  aiAuditAnalysisResultSchema,
  type AiAuditBusinessInfo,
  type WebsiteResearchResult,
} from '@leadsphere/contracts';
import { describe, expect, it } from 'vitest';
import { createAiProvider } from '../src/modules/ai-intelligence/providers/ai-provider.factory.js';
import { MockAiProvider } from '../src/modules/ai-intelligence/providers/mock-ai.provider.js';

describe('MockAiProvider & Provider Factory', () => {
  const sampleBusiness: AiAuditBusinessInfo = {
    name: 'Omni Cloud Solutions',
    websiteUrl: 'https://omnicloud.io',
    industry: 'Cloud Hosting & DevOps',
    location: 'Austin, TX',
    businessType: 'B2B Tech',
    contactPerson: 'Alex Rivera',
    existingRequirements: 'Looking to upgrade lead conversion funnel and SEO',
    additionalNotes: 'High priority enterprise client',
  };

  const sampleResearchSuccess: WebsiteResearchResult = {
    isReachable: true,
    statusCode: 200,
    responseTimeMs: 240,
    title: 'Omni Cloud Solutions — Scalable Kubernetes & Cloud Migration',
    metaDescription:
      'Premier cloud migration and automated Kubernetes infrastructure engineering for enterprise systems.',
    headline: 'Deploy Resilient Infrastructure at Enterprise Scale',
    detectedTech: ['Next.js', 'React', 'Tailwind CSS', 'Vercel'],
    pagesScanned: 3,
    pages: [],
    services: ['Cloud Migration', 'Kubernetes Management', 'DevOps Automation'],
    products: [],
    contactInfo: {
      emails: ['hello@omnicloud.io'],
      phones: ['+1 512-555-0144'],
      addresses: ['100 Congress Ave, Austin, TX'],
      socialLinks: [
        { platform: 'LinkedIn', url: 'https://linkedin.com/company/omnicloud' },
        { platform: 'GitHub', url: 'https://github.com/omnicloud' },
      ],
    },
    navigation: [],
    technicalObservations: {
      technologies: ['Next.js', 'React', 'Tailwind CSS'],
      sslValid: true,
      responseTimeMs: 240,
      serverHeader: 'vercel',
    },
    extractedHighlights: ['Over 500 successful enterprise cloud migrations.'],
    rawSummary: 'Leading enterprise cloud modernization partner.',
  };

  const sampleResearchUnreachable: WebsiteResearchResult = {
    isReachable: false,
    statusCode: undefined,
    responseTimeMs: 0,
    title: '',
    metaDescription: '',
    headline: '',
    detectedTech: [],
    pagesScanned: 0,
    pages: [],
    services: [],
    products: [],
    contactInfo: { emails: [], phones: [], addresses: [], socialLinks: [] },
    navigation: [],
    technicalObservations: {
      technologies: [],
      sslValid: false,
      responseTimeMs: 0,
    },
    extractedHighlights: [],
    rawSummary: '',
    error: {
      code: 'WEBSITE_UNREACHABLE',
      message: 'Connection timed out or domain DNS failed to resolve.',
    },
  };

  it('generates a comprehensive audit for a healthy modern website', async () => {
    const provider = new MockAiProvider();
    const result = await provider.generateBusinessAudit({
      businessInformation: sampleBusiness,
      websiteResearch: sampleResearchSuccess,
    });

    expect(result).toBeDefined();
    expect(result.findings.overallScore).toBeGreaterThanOrEqual(70);
    expect(result.findings.seoScore).toBeGreaterThanOrEqual(70);
    expect(result.findings.uiUxScore).toBeGreaterThanOrEqual(70);
    expect(result.findings.contentScore).toBeGreaterThanOrEqual(70);

    expect(result.findings.strengths.length).toBeGreaterThan(0);
    expect(result.opportunities.length).toBe(4);
    expect(result.risks.length).toBeGreaterThan(0);
    expect(result.recommendations.length).toBe(4);
    expect(result.executiveSummary).toContain('Omni Cloud Solutions');

    // Schema validation
    const parsed = aiAuditAnalysisResultSchema.safeParse(result);
    expect(parsed.success).toBe(true);
  });

  it('generates an appropriate low-score audit for an unreachable website', async () => {
    const provider = new MockAiProvider();
    const result = await provider.generateBusinessAudit({
      businessInformation: sampleBusiness,
      websiteResearch: sampleResearchUnreachable,
    });

    expect(result).toBeDefined();
    expect(result.findings.overallScore).toBeLessThan(50);
    expect(result.findings.weaknesses).toContain('Target website is unreachable or timed out during scan.');
    expect(result.executiveSummary).toContain('lacks a dependable, high-converting digital storefront');

    const parsed = aiAuditAnalysisResultSchema.safeParse(result);
    expect(parsed.success).toBe(true);
  });

  it('factory defaults to MockAiProvider when AI_PROVIDER is mock', () => {
    const provider = createAiProvider('mock');
    expect(provider).toBeDefined();
    expect(provider.name).toBe('MockAiProvider');
  });
});
