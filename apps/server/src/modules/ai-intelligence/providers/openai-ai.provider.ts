import {
  aiAuditAnalysisResultSchema,
  aiStrategyResultSchema,
  type AiAuditAnalysisResult,
  type AiStrategyResult,
} from '@leadsphere/contracts';
import { logger } from '../../../infrastructure/logging/logger.js';
import type {
  AiAuditPromptInput,
  AiProvider,
  AiStrategyPromptInput,
} from './ai-provider.interface.js';
import { MockAiProvider } from './mock-ai.provider.js';

export class OpenAiProvider implements AiProvider {
  public readonly name = 'OpenAiProvider';

  public constructor(
    private readonly apiKey: string,
    private readonly modelName: string = 'gpt-4o-mini',
    private readonly enableMockFallback: boolean = true,
  ) {}

  public async generateBusinessAudit(input: AiAuditPromptInput): Promise<AiAuditAnalysisResult> {
    const { businessInformation: biz, websiteResearch: res } = input;

    const systemPrompt = `
You are a senior digital business strategist and technical auditor for LeadSphere.
Analyze the provided business details and website crawler findings to produce an authoritative, executive-grade business audit.
Return a STRICT valid JSON object matching this schema:
{
  "executiveSummary": "string (2-3 sentences providing high-level diagnosis and core strategic opportunity)",
  "findings": {
    "overallScore": number between 0 and 100,
    "seoScore": number between 0 and 100,
    "uiUxScore": number between 0 and 100,
    "contentScore": number between 0 and 100,
    "strengths": ["list of key advantages and positive signals found"],
    "weaknesses": ["list of vulnerabilities, missing components, or bottlenecks"],
    "seoObservations": ["observations on meta tags, titles, headings, and discoverability"],
    "uiUxObservations": ["observations on performance, mobile-friendliness, and design modernity"],
    "contentObservations": ["observations on value proposition clarity, copy, and credibility"]
  },
  "opportunities": [
    {
      "title": "string",
      "description": "string",
      "impact": "HIGH" | "MEDIUM" | "LOW",
      "category": "string (e.g. SEO, Conversion, Brand, Automation)"
    }
  ],
  "risks": [
    {
      "title": "string",
      "severity": "HIGH" | "MEDIUM" | "LOW",
      "mitigation": "string (actionable strategy to neutralize the risk)"
    }
  ],
  "recommendations": [
    {
      "priority": number (1 to 4),
      "action": "string",
      "expectedOutcome": "string",
      "timeframe": "IMMEDIATE" | "SHORT_TERM" | "LONG_TERM"
    }
  ]
}
SPECIAL INSTRUCTION FOR LEADS WITHOUT AN ACTIVE WEBSITE:
If target website is missing, unreachable, or has "NO_WEBSITE_FOUND":
- Evaluate the business based on their offline presence, industry category, location, and known contact details.
- Score overall digital health realistically low (20 to 35, CRITICAL ATTENTION).
- Strengths should acknowledge offline market presence and greenfield digital upside.
- Weaknesses MUST prominently cite the absence of an official website and zero search discoverability.
- Recommendation #1 MUST be: "Design and Launch Professional Mobile-Responsive Business Website".
- Opportunity #1 MUST be: "Launch Official Web Presence & Establish Local Digital Authority".
`.trim();

    const userPrompt = `
Analyze the following business and research data:
Business Information:
- Name: ${biz.name}
- Target Website: ${biz.websiteUrl}
- Industry: ${biz.industry || 'Not specified'}
- Location: ${biz.location || 'Not specified'}
- Business Type: ${biz.businessType || 'Not specified'}
- Requirements/Context: ${biz.existingRequirements || 'None noted'}
- Notes: ${biz.additionalNotes || 'None'}

Website Research Scanned Signals:
- Is Reachable: ${res.isReachable}
- HTTP Status: ${res.statusCode || 'N/A'}
- Response Latency: ${res.responseTimeMs}ms
- Page Title: ${res.title || 'None detected'}
- Meta Description: ${res.metaDescription || 'None detected'}
- Hero Headline: ${res.headline || 'None detected'}
- Detected Tech Stack: ${(res.detectedTech || []).join(', ') || 'Standard web stack'}
- Pages Scanned: ${res.pagesScanned}
- Services Discovered: ${(res.services || []).join(', ') || 'None specifically isolated'}
- Discovered Contact Channels: Emails: ${(res.contactInfo?.emails || []).join(', ') || 'None'}; Phones: ${(res.contactInfo?.phones || []).join(', ') || 'None'}
- SSL Valid: ${res.technicalObservations?.sslValid}
- Server Signals: ${res.technicalObservations?.serverHeader || 'Standard'}
- Copy Highlights: ${(res.extractedHighlights || []).join(' | ') || 'None'}
- Crawler Error/Warning: ${res.error ? `${res.error.code}: ${res.error.message}` : 'None'}
`.trim();

    const endpoint = 'https://api.openai.com/v1/chat/completions';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.modelName,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.2,
          max_tokens: 4096,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new Error(`OpenAI API returned status ${response.status}: ${errorText.slice(0, 300)}`);
      }

      const data: any = await response.json();
      const rawContent = data.choices?.[0]?.message?.content;
      if (!rawContent || typeof rawContent !== 'string') {
        throw new Error('OpenAI API returned empty message content');
      }

      const parsed = JSON.parse(rawContent);
      parsed.analyzedAt = new Date().toISOString();

      return aiAuditAnalysisResultSchema.parse(parsed);
    } catch (err: any) {
      clearTimeout(timeout);
      logger.warn(
        { err: err?.message, model: this.modelName },
        'OpenAI generation encountered an error',
      );

      if (this.enableMockFallback) {
        logger.info('Falling back to deterministic MockAiProvider for business audit generation');
        const fallback = new MockAiProvider();
        return fallback.generateBusinessAudit(input);
      }

      throw err;
    }
  }

  public async generateStrategy(input: AiStrategyPromptInput): Promise<AiStrategyResult> {
    const { businessInformation: biz, websiteResearch: res, auditResult: audit, preferences } = input;

    const systemPrompt = `
You are an elite B2B enterprise growth strategist and digital transformation consultant for LeadSphere.
Synthesize the provided business background, website crawler data, and audit diagnostics into an authoritative strategic growth roadmap.
Return a STRICT valid JSON object matching this schema:
{
  "businessOverview": "string (3-4 sentences synthesizing current standing and overarching strategic growth pivot)",
  "businessOpportunities": [
    {
      "title": "string",
      "marketPotential": "string",
      "priority": "HIGH" | "MEDIUM" | "LOW",
      "estimatedRevenueImpact": "string (e.g. '+$50k - $120k ARR')"
    }
  ],
  "digitalStrategy": {
    "corePillars": ["string"],
    "targetAudience": "string",
    "positioningStatement": "string",
    "channelsToLeverage": ["string"]
  },
  "recommendedSolutions": [
    {
      "solutionName": "string",
      "description": "string",
      "businessBenefit": "string",
      "estimatedRoi": "string",
      "complexity": "LOW" | "MEDIUM" | "HIGH"
    }
  ],
  "implementationRoadmap": [
    {
      "phase": "string",
      "timeframe": "string",
      "deliverables": ["string"],
      "milestones": ["string"]
    }
  ]
}
SPECIAL INSTRUCTION FOR LEADS WITHOUT AN ACTIVE WEBSITE:
If the target website is missing, not available, or marked with NO_WEBSITE_FOUND:
- State clearly in "businessOverview" and throughout the strategy that establishing an authoritative online presence and developing a modern website is an immediate, mandatory prerequisite for growth.
- In "digitalStrategy.corePillars", Pillar 1 MUST be: "Digital Foundation: High-Converting Website Launch & Brand Hub (Required)".
- In "recommendedSolutions", Solution #1 MUST be a turnkey website development and digital presence package.
- In "implementationRoadmap", Phase 1 MUST focus directly on domain acquisition, web presence development, professional email, and contact infrastructure.
`.trim();

    const userPrompt = `
Synthesize a growth strategy for:
Business: ${biz.name} (${biz.websiteUrl})
Industry: ${biz.industry || 'B2B Services'}
Location: ${biz.location || 'Not specified'}
Pages Crawled: ${res.pagesScanned || 1}
Discovered Tech: ${(res.detectedTech || []).join(', ') || 'Standard web stack'}
Audit Overall Health Score: ${audit.findings?.overallScore || 'N/A'}/100
Strengths: ${(audit.findings?.strengths || []).join('; ')}
Weaknesses: ${(audit.findings?.weaknesses || []).join('; ')}
Client Focus: ${preferences?.focusArea || 'Revenue expansion'}
Target Budget: ${preferences?.targetBudget || 'Standard'}
`.trim();

    const endpoint = 'https://api.openai.com/v1/chat/completions';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.modelName,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.2,
          max_tokens: 4096,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new Error(`OpenAI API returned status ${response.status}: ${errorText.slice(0, 300)}`);
      }

      const data: any = await response.json();
      const rawContent = data.choices?.[0]?.message?.content;
      if (!rawContent || typeof rawContent !== 'string') {
        throw new Error('OpenAI API returned empty message content');
      }

      const parsed = JSON.parse(rawContent);
      parsed.generatedAt = new Date().toISOString();

      return aiStrategyResultSchema.parse(parsed);
    } catch (err: any) {
      clearTimeout(timeout);
      logger.warn(
        { err: err?.message, model: this.modelName },
        'OpenAI strategy generation encountered an error',
      );

      if (this.enableMockFallback) {
        logger.info('Falling back to deterministic MockAiProvider for strategy generation');
        const fallback = new MockAiProvider();
        return fallback.generateStrategy(input);
      }

      throw err;
    }
  }
}
