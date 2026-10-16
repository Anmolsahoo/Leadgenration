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

export class GeminiAiProvider implements AiProvider {
  public readonly name = 'GeminiAiProvider';

  public constructor(
    private readonly apiKey: string,
    private readonly modelName: string = 'gemini-3.6-flash',
    private readonly enableMockFallback: boolean = false,
  ) {}

  public async generateBusinessAudit(input: AiAuditPromptInput): Promise<AiAuditAnalysisResult> {
    const { businessInformation: biz, websiteResearch: res } = input;

    const systemInstructions = `
You are a senior digital business strategist, technical architect, and conversion optimization auditor for LeadSphere.
Analyze the provided business profile and the FULL multi-page website crawl findings to produce an authoritative, executive-grade business audit.
Return a STRICT valid JSON object matching this schema:
{
  "executiveSummary": "string (2-3 sentences providing high-level diagnosis, competitive edge, and primary growth opportunity)",
  "findings": {
    "overallScore": number between 0 and 100,
    "seoScore": number between 0 and 100,
    "uiUxScore": number between 0 and 100,
    "contentScore": number between 0 and 100,
    "strengths": ["list of 3-5 distinct advantages and positive technical/market signals observed across the crawled site"],
    "weaknesses": ["list of 3-5 vulnerabilities, missing components, friction points, or bottlenecks found"],
    "seoObservations": ["observations on indexing, titles, metadata, subpage structure, and search discoverability"],
    "uiUxObservations": ["observations on latency, navigation, layout modernity, and mobile accessibility"],
    "contentObservations": ["observations on messaging clarity, service differentiation, social proof, and value proposition"]
  },
  "opportunities": [
    {
      "title": "string",
      "description": "string (actionable business growth or technical upgrade opportunity)",
      "impact": "HIGH" | "MEDIUM" | "LOW",
      "category": "string (e.g. SEO, Conversion, Brand, Automation, International)"
    }
  ],
  "risks": [
    {
      "title": "string",
      "severity": "HIGH" | "MEDIUM" | "LOW",
      "mitigation": "string (concrete actionable strategy to neutralize the risk)"
    }
  ],
  "recommendations": [
    {
      "priority": number (1 to 4),
      "action": "string",
      "expectedOutcome": "string (quantifiable business or performance result)",
      "timeframe": "IMMEDIATE" | "SHORT_TERM" | "LONG_TERM"
    }
  ]
}
SPECIAL INSTRUCTION FOR LEADS WITHOUT AN ACTIVE WEBSITE:
If target website is missing, unreachable, or has "NO_WEBSITE_FOUND":
- Accurately assess the business based on their offline presence, industry category, location, and known contact details.
- Score overall digital health realistically low (20 to 35, CRITICAL ATTENTION).
- Strengths should acknowledge their offline industry presence, local market potential, and greenfield digital upside.
- Weaknesses MUST prominently cite the absence of an official website, zero search visibility, and lack of digital trust/inbound channels.
- Recommendation #1 MUST be: "Design and Launch Professional Mobile-Responsive Business Website".
- Opportunity #1 MUST be: "Launch Official Web Presence & Establish Local Digital Authority".
Do NOT include markdown backticks or commentary. Only return the raw JSON object.
`.trim();

    const pagesBreakdown = (res.pages || [])
      .map(
        (p, idx) =>
          `[Page ${idx + 1}: ${p.pageType}] ${p.url} (Status ${p.statusCode}) - Title: "${p.title || 'N/A'}"\nSnippet: "${p.contentSnippet?.slice(0, 200) || 'None'}"`,
      )
      .join('\n\n');

    const userPrompt = `
Analyze the following business and multi-page research data:
Business Information:
- Name: ${biz.name}
- Target Website: ${biz.websiteUrl}
- Industry: ${biz.industry || 'Not specified'}
- Location: ${biz.location || 'Not specified'}
- Business Type: ${biz.businessType || 'Not specified'}
- Requirements/Context: ${biz.existingRequirements || 'None noted'}
- Notes: ${biz.additionalNotes || 'None'}

Full Website Research & Crawler Signals:
- Is Reachable: ${res.isReachable}
- HTTP Status: ${res.statusCode || 'N/A'}
- Response Latency: ${res.responseTimeMs}ms
- Page Title: ${res.title || 'None detected'}
- Meta Description: ${res.metaDescription || 'None detected'}
- Hero Headline: ${res.headline || 'None detected'}
- Detected Tech Stack: ${(res.detectedTech || []).join(', ') || 'Standard web stack'}
- Total Pages Scanned: ${res.pagesScanned}
- Services Discovered: ${(res.services || []).join(', ') || 'None specifically isolated'}
- Products Discovered: ${(res.products || []).join(', ') || 'None specifically isolated'}
- Discovered Contact Channels: Emails: ${(res.contactInfo?.emails || []).join(', ') || 'None'}; Phones: ${(res.contactInfo?.phones || []).join(', ') || 'None'}
- Social Profiles: ${(res.contactInfo?.socialLinks || []).map((s) => `${s.platform} (${s.url})`).join(', ') || 'None'}
- SSL Valid: ${res.technicalObservations?.sslValid}
- Server Signals: ${res.technicalObservations?.serverHeader || 'Standard'}
- Copy Highlights: ${(res.extractedHighlights || []).join(' | ') || 'None'}
- Crawler Error/Warning: ${res.error ? `${res.error.code}: ${res.error.message}` : 'None'}

Scanned Pages Detail:
${pagesBreakdown || 'Homepage only'}
`.trim();

    // Candidate model resilience list to handle temporary Google API spike limits
    const candidateModels = Array.from(
      new Set([this.modelName, 'gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-flash-latest']),
    ).filter(Boolean);

    let lastError: any = null;

    for (const model of candidateModels) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        if (attempt > 1) {
          logger.info({ model, attempt }, 'Waiting 2s for temporary Google Gemini demand spike to settle...');
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }

        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model,
        )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 28_000);

        try {
          const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [{ text: `${systemInstructions}\n\n${userPrompt}` }],
                },
              ],
              generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.2,
                maxOutputTokens: 4096,
              },
            }),
            signal: controller.signal,
          });

          clearTimeout(timeout);

          if (!response.ok) {
            const errorText = await response.text().catch(() => '');
            if (response.status === 503 && attempt === 1) {
              continue;
            }
            if ([503, 404].includes(response.status) && candidateModels.indexOf(model) < candidateModels.length - 1) {
              logger.warn(
                { model, status: response.status },
                'Gemini model busy or unavailable, retrying with next candidate model',
              );
              break;
            }
            throw new Error(`Gemini API (${model}) returned HTTP ${response.status}: ${errorText.slice(0, 300)}`);
          }

          const data: any = await response.json();
          const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!rawText || typeof rawText !== 'string') {
            throw new Error(`Gemini API (${model}) returned empty candidate content`);
          }

          // Clean possible markdown fencing
          const sanitizedJson = rawText.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim();
          const parsed = JSON.parse(sanitizedJson);
          parsed.analyzedAt = new Date().toISOString();

          const toArray = (val: unknown): string[] => {
            if (Array.isArray(val)) return val.map((x) => String(x).trim()).filter(Boolean);
            if (typeof val === 'string' && val.trim()) {
              return val
                .split('\n')
                .map((x) => x.replace(/^[-*•0-9.)\s]+/, '').trim())
                .filter(Boolean);
            }
            return [];
          };

          if (parsed.findings) {
            parsed.findings.strengths = toArray(parsed.findings.strengths);
            parsed.findings.weaknesses = toArray(parsed.findings.weaknesses);
            parsed.findings.seoObservations = toArray(parsed.findings.seoObservations);
            parsed.findings.uiUxObservations = toArray(parsed.findings.uiUxObservations);
            parsed.findings.contentObservations = toArray(parsed.findings.contentObservations);
            parsed.findings.overallScore = Number(parsed.findings.overallScore) || 0;
            parsed.findings.seoScore = Number(parsed.findings.seoScore) || 0;
            parsed.findings.uiUxScore = Number(parsed.findings.uiUxScore) || 0;
            parsed.findings.contentScore = Number(parsed.findings.contentScore) || 0;
          }

          logger.info({ model }, 'Successfully generated real AI business audit via Gemini');
          return aiAuditAnalysisResultSchema.parse(parsed);
        } catch (err: any) {
          clearTimeout(timeout);
          lastError = err;
          logger.warn({ err: err?.message, model, attempt }, 'Gemini model call attempt failed');
        }
      }
    }

    if (this.enableMockFallback) {
      logger.warn('All Gemini models failed, falling back to deterministic MockAiProvider');
      const fallback = new MockAiProvider();
      return fallback.generateBusinessAudit(input);
    }

    throw lastError || new Error('Failed to generate AI business audit via Google Gemini');
  }

  public async generateStrategy(input: AiStrategyPromptInput): Promise<AiStrategyResult> {
    const { businessInformation: biz, websiteResearch: res, auditResult: audit, preferences } = input;

    const systemInstructions = `
You are an elite B2B enterprise growth strategist, digital transformation architect, and revenue consultant for LeadSphere.
Synthesize the provided business background, full multi-page website crawler findings, and technical/SEO diagnostic audit into an authoritative, executive-grade strategic growth blueprint and phased implementation roadmap.
Return a STRICT valid JSON object matching this schema:
{
  "businessOverview": "string (3-4 sentences synthesizing the business's current standing, digital maturity, core opportunity, and overarching strategic imperative)",
  "businessOpportunities": [
    {
      "title": "string (high-impact market opportunity)",
      "marketPotential": "string (explanation of market upside and buyer demand)",
      "priority": "HIGH" | "MEDIUM" | "LOW",
      "estimatedRevenueImpact": "string (e.g. '+$50k - $120k ARR')"
    }
  ],
  "digitalStrategy": {
    "corePillars": ["string (3-4 core growth pillars, e.g. Technical Authority & SEO, Frictionless Inbound Funnel, Enterprise Service Packaging)"],
    "targetAudience": "string (detailed ideal client persona, key decision makers, and procurement profile)",
    "positioningStatement": "string (sharp, authoritative market positioning statement differentiating them from competitors)",
    "channelsToLeverage": ["string (3-5 recommended acquisition and brand distribution channels)"]
  },
  "recommendedSolutions": [
    {
      "solutionName": "string",
      "description": "string",
      "businessBenefit": "string",
      "estimatedRoi": "string (e.g. '3.5x ROI in 6 Months')",
      "complexity": "LOW" | "MEDIUM" | "HIGH"
    }
  ],
  "implementationRoadmap": [
    {
      "phase": "string (e.g. 'Phase 1: Foundation & Technical Quick Wins')",
      "timeframe": "string (e.g. 'Weeks 1 - 2')",
      "deliverables": ["string (3-4 concrete technical and strategic deliverables)"],
      "milestones": ["string (2-3 verifiable milestone outcomes)"]
    }
  ]
}
SPECIAL INSTRUCTION FOR LEADS WITHOUT AN ACTIVE WEBSITE:
If the target website is missing, not available, or marked with NO_WEBSITE_FOUND:
- You MUST explicitly declare in "businessOverview" and throughout the strategy that establishing an authoritative online presence and developing a modern website is an immediate, mandatory prerequisite for commercial growth and inbound lead capture.
- In "digitalStrategy.corePillars", Pillar 1 MUST be: "Digital Foundation: High-Converting Website Launch & Brand Hub (Required)".
- In "recommendedSolutions", Solution #1 MUST be a turnkey website development and digital presence package (e.g. "Turnkey Business Website & Digital Presence Package").
- In "implementationRoadmap", Phase 1 MUST focus directly on domain acquisition, responsive web presence development, professional email, and contact infrastructure.
Do NOT include markdown backticks or commentary. Only return the raw JSON object.
`.trim();

    const auditSummary = `
- Overall Digital Health Score: ${audit.findings?.overallScore || 'N/A'}/100
- SEO Score: ${audit.findings?.seoScore || 'N/A'}/100
- UI/UX & Tech Score: ${audit.findings?.uiUxScore || 'N/A'}/100
- Content & Value Prop Score: ${audit.findings?.contentScore || 'N/A'}/100
- Observed Strengths: ${(audit.findings?.strengths || []).join('; ') || 'None'}
- Observed Weaknesses & Bottlenecks: ${(audit.findings?.weaknesses || []).join('; ') || 'None'}
- Top Audit Opportunities: ${(audit.opportunities || []).map((o) => `${o.title} (${o.impact})`).join('; ') || 'None'}
- Critical Identified Risks: ${(audit.risks || []).map((r) => `${r.title} (${r.severity})`).join('; ') || 'None'}
`.trim();

    const userPrompt = `
Synthesize a strategic growth roadmap for this business:
Business Information:
- Business Name: ${biz.name}
- Target Website: ${biz.websiteUrl}
- Industry / Vertical: ${biz.industry || 'Not specified'}
- Location / Region: ${biz.location || 'Not specified'}
- Business Type: ${biz.businessType || 'Not specified'}
- Requirements / Pain Points: ${biz.existingRequirements || 'None noted'}
- Additional Context: ${biz.additionalNotes || 'None'}

Website Research Signals:
- Pages Scanned: ${res.pagesScanned}
- Services Discovered: ${(res.services || []).join(', ') || 'None'}
- Tech Stack: ${(res.detectedTech || []).join(', ') || 'Standard web stack'}
- Server Latency: ${res.responseTimeMs}ms
- Discovered Contact Channels: Emails: ${(res.contactInfo?.emails || []).join(', ') || 'None'}; Phones: ${(res.contactInfo?.phones || []).join(', ') || 'None'}

Audit Diagnostic Findings:
${auditSummary}

Client Strategic Preferences (if specified):
- Focus Area: ${preferences?.focusArea || 'Holistic Revenue Growth & SEO Expansion'}
- Target Budget: ${preferences?.targetBudget || 'Standard Growth Investment'}
- Timeline Preference: ${preferences?.timelinePreference || 'Quarterly (90 Days)'}
- Custom Goals: ${preferences?.customGoals || 'Scale enterprise client pipeline'}
`.trim();

    const candidateModels = Array.from(
      new Set([this.modelName, 'gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-flash-latest']),
    ).filter(Boolean);

    let lastError: any = null;

    for (const model of candidateModels) {
      for (let attempt = 1; attempt <= 2; attempt++) {
        if (attempt > 1) {
          logger.info({ model, attempt }, 'Waiting 2s for temporary Google Gemini demand spike to settle...');
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }

        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model,
        )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 28_000);

        try {
          const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [{ text: `${systemInstructions}\n\n${userPrompt}` }],
                },
              ],
              generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.2,
                maxOutputTokens: 4096,
              },
            }),
            signal: controller.signal,
          });

          clearTimeout(timeout);

          if (!response.ok) {
            const errorText = await response.text().catch(() => '');
            if (response.status === 503 && attempt === 1) {
              continue;
            }
            if ([503, 404].includes(response.status) && candidateModels.indexOf(model) < candidateModels.length - 1) {
              logger.warn(
                { model, status: response.status },
                'Gemini model busy or unavailable, retrying with next candidate model',
              );
              break;
            }
            throw new Error(`Gemini API (${model}) returned HTTP ${response.status}: ${errorText.slice(0, 300)}`);
          }

          const data: any = await response.json();
          const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!rawText || typeof rawText !== 'string') {
            throw new Error(`Gemini API (${model}) returned empty candidate content`);
          }

          const sanitizedJson = rawText.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim();
          const parsed = JSON.parse(sanitizedJson);
          parsed.generatedAt = new Date().toISOString();

          const toArray = (val: unknown): string[] => {
            if (Array.isArray(val)) return val.map((x) => String(x).trim()).filter(Boolean);
            if (typeof val === 'string' && val.trim()) {
              return val
                .split('\n')
                .map((x) => x.replace(/^[-*•0-9.)\s]+/, '').trim())
                .filter(Boolean);
            }
            return [];
          };

          if (parsed.digitalStrategy) {
            parsed.digitalStrategy.corePillars = toArray(parsed.digitalStrategy.corePillars);
            parsed.digitalStrategy.channelsToLeverage = toArray(parsed.digitalStrategy.channelsToLeverage);
          }

          if (Array.isArray(parsed.implementationRoadmap)) {
            parsed.implementationRoadmap.forEach((phase: any) => {
              phase.deliverables = toArray(phase.deliverables);
              phase.milestones = toArray(phase.milestones);
            });
          }

          logger.info({ model }, 'Successfully generated real AI strategic roadmap via Gemini');
          return aiStrategyResultSchema.parse(parsed);
        } catch (err: any) {
          clearTimeout(timeout);
          lastError = err;
          logger.warn({ err: err?.message, model, attempt }, 'Gemini strategy call attempt failed');
        }
      }
    }

    if (this.enableMockFallback) {
      logger.warn('All Gemini models failed, falling back to deterministic MockAiProvider for strategy');
      const fallback = new MockAiProvider();
      return fallback.generateStrategy(input);
    }

    throw lastError || new Error('Failed to generate strategic growth roadmap via Google Gemini');
  }
}
