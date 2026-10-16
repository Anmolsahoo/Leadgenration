import {
  aiAuditAnalysisResultSchema,
  aiStrategyResultSchema,
  type AiAuditAnalysisResult,
  type AiStrategyResult,
} from '@leadsphere/contracts';
import type {
  AiAuditPromptInput,
  AiProvider,
  AiStrategyPromptInput,
} from './ai-provider.interface.js';

export class MockAiProvider implements AiProvider {
  public readonly name = 'MockAiProvider';

  public async generateBusinessAudit(input: AiAuditPromptInput): Promise<AiAuditAnalysisResult> {
    const { businessInformation: biz, websiteResearch: res } = input;

    const isReachable = Boolean(res.isReachable);
    const hasSsl = Boolean(res.technicalObservations?.sslValid);
    const responseTime = res.responseTimeMs || 0;
    const hasMeta = Boolean(res.metaDescription && res.metaDescription.trim().length > 20);
    const hasHeadline = Boolean(res.headline && res.headline.trim().length > 5);
    const techList = res.detectedTech || [];
    const hasModernTech = techList.some((t) =>
      /react|next|vue|angular|tailwind|vite|nuxt/i.test(t),
    );
    const servicesCount = res.services?.length || 0;
    const hasEmails = (res.contactInfo?.emails?.length || 0) > 0;
    const hasPhones = (res.contactInfo?.phones?.length || 0) > 0;
    const hasSocials = (res.contactInfo?.socialLinks?.length || 0) > 0;

    // 1. Calculate realistic domain scores (0-100)
    let seoScore = isReachable ? 45 : 15;
    if (hasMeta) seoScore += 25;
    if (res.title && res.title.length >= 10 && res.title.length <= 70) seoScore += 15;
    if (hasHeadline) seoScore += 15;
    seoScore = Math.min(100, Math.max(10, seoScore));

    let uiUxScore = isReachable ? 50 : 15;
    if (hasSsl) uiUxScore += 20;
    if (responseTime > 0 && responseTime < 600) uiUxScore += 15;
    else if (responseTime > 1500) uiUxScore -= 15;
    if (hasModernTech) uiUxScore += 15;
    uiUxScore = Math.min(100, Math.max(10, uiUxScore));

    let contentScore = isReachable ? 40 : 20;
    if (servicesCount > 0) contentScore += 20;
    if (hasEmails || hasPhones) contentScore += 20;
    if (hasSocials) contentScore += 10;
    if (res.extractedHighlights && res.extractedHighlights.length > 0) contentScore += 10;
    contentScore = Math.min(100, Math.max(10, contentScore));

    const overallScore = Math.round(seoScore * 0.35 + uiUxScore * 0.35 + contentScore * 0.3);

    // 2. Strengths & Weaknesses
    const strengths: string[] = [];
    const weaknesses: string[] = [];
    const seoObservations: string[] = [];
    const uiUxObservations: string[] = [];
    const contentObservations: string[] = [];

    if (isReachable) {
      strengths.push(`Online presence active with HTTP ${res.statusCode || 200} response status.`);
      if (hasSsl) {
        strengths.push('Valid SSL/TLS certificate configured, securing client communications.');
      } else {
        weaknesses.push('Missing or invalid SSL certificate (HTTPS), exposing users to security warnings.');
      }

      if (hasModernTech) {
        strengths.push(`Modern frontend framework identified (${techList.join(', ')}).`);
      } else if (techList.length > 0) {
        strengths.push(`Established CMS / tech infrastructure identified: ${techList.join(', ')}.`);
      }

      if (hasMeta) {
        seoObservations.push(`Meta description is configured (${res.metaDescription?.slice(0, 80)}...).`);
      } else {
        weaknesses.push('Missing or incomplete search meta description on the landing page.');
        seoObservations.push('No meta description tag detected; search engines will auto-generate snippets.');
      }

      if (hasHeadline) {
        contentObservations.push(`Clear hero headline identified: "${res.headline}".`);
      } else {
        contentObservations.push('No primary H1 headline found; value proposition may be ambiguous to first-time visitors.');
      }

      if (servicesCount > 0) {
        strengths.push(`Clear core services catalog detected (${servicesCount} services structured).`);
      } else {
        weaknesses.push('No distinct services or product offerings structured for search crawlers.');
      }

      if (hasEmails || hasPhones) {
        strengths.push('Direct contact channels (email/phone) are publicly visible for prospect inquiries.');
      } else {
        weaknesses.push('No direct phone or email contact markers found on scanned pages.');
      }

      if (responseTime > 1000) {
        uiUxObservations.push(`Page load latency is high (${responseTime}ms), which may degrade mobile bounce rates.`);
      } else {
        uiUxObservations.push(`Fast initial server response time (${responseTime}ms).`);
      }
    } else {
      const isMissingWebsite = !biz.websiteUrl || res.error?.code === 'NO_WEBSITE_FOUND';
      if (isMissingWebsite) {
        weaknesses.push('No official website or online web presence currently registered for this business.');
        weaknesses.push('Zero search engine discoverability; potential clients cannot find or vet offerings online.');
        weaknesses.push('Missing digital trust markers, portfolio, customer reviews, and automated inquiry channels.');
        seoObservations.push('Business has zero organic search footprint; all search-based demand is ceded to competitors.');
        uiUxObservations.push('No digital storefront or mobile-responsive interface available for customer interactions.');
        contentObservations.push('Value proposition and service details are completely absent from the public web.');
        strengths.push(`Established regional presence in ${biz.location || 'its local market'} with strong offline expansion potential.`);
        strengths.push('Massive greenfield upside: deploying a modern web presence will yield immediate market capture.');
      } else {
        weaknesses.push('Target website is unreachable or timed out during scan.');
        weaknesses.push('Lack of an active public digital storefront severely hinders lead conversion.');
        seoObservations.push('Domain is currently not indexing reliably due to connectivity or DNS failures.');
        uiUxObservations.push('No active user interface available for customer interactions.');
        contentObservations.push('Zero digital content or brand messaging currently visible to search engines.');
      }
    }

    // 3. Opportunities
    const opportunities = [
      {
        title: 'Local SEO & High-Intent Search Acceleration',
        description: `Enhance Google Search and Maps visibility for ${biz.name} targeting ${biz.location || 'regional markets'} and ${biz.industry || 'its primary industry'}.`,
        impact: 'HIGH' as const,
        category: 'SEO & Visibility',
      },
      {
        title: 'Frictionless Customer Conversion Funnels',
        description: 'Introduce instant WhatsApp chat widgets, direct booking/inquiry forms, and interactive quote calculators to reduce visitor drop-off.',
        impact: 'HIGH' as const,
        category: 'Conversion (CRO)',
      },
      {
        title: 'Mobile Experience & Core Web Vitals Modernization',
        description: 'Optimize page load performance, responsive layouts, and asset compression to maximize search ranking and mobile retention.',
        impact: 'MEDIUM' as const,
        category: 'UI/UX & Speed',
      },
      {
        title: 'Automated Multi-Channel Lead Engagement',
        description: 'Deploy automated lead routing and CRM notifications for inbound inquiries across web, phone, and social channels.',
        impact: 'MEDIUM' as const,
        category: 'Sales Enablement',
      },
    ];

    // 4. Risks & Mitigations
    const risks = [
      {
        title: hasSsl ? 'Competitor Local Dominance' : 'Loss of Customer Trust via Security Alerts',
        severity: hasSsl ? ('MEDIUM' as const) : ('HIGH' as const),
        mitigation: hasSsl
          ? 'Establish verified local directory listings and review generation campaigns to capture local search share.'
          : 'Immediately install and enforce a trusted SSL certificate to prevent browser warning screens.',
      },
      {
        title: 'Uncaptured Inbound Prospect Traffic',
        severity: 'HIGH' as const,
        mitigation: 'Implement high-contrast Call-to-Action (CTA) buttons and a persistent mobile-friendly contact bar across all pages.',
      },
      {
        title: 'High Mobile Bounce Rate Risk',
        severity: 'MEDIUM' as const,
        mitigation: 'Streamline navigation menus and compress hero media assets to ensure under 2.5s largest contentful paint (LCP).',
      },
    ];

    // 5. Prioritized Actionable Recommendations
    const recommendations = [
      {
        priority: 1,
        action: 'Revamp Primary Landing Page & Conversion CTAs',
        expectedOutcome: 'Increase inbound consultation and quote inquiries by 25-35% within 30 days.',
        timeframe: 'IMMEDIATE' as const,
      },
      {
        priority: 2,
        action: 'Deploy On-Page SEO & Structured Schema Markup',
        expectedOutcome: 'Rank for high-intent commercial keywords in local map packs and organic snippets.',
        timeframe: 'SHORT_TERM' as const,
      },
      {
        priority: 3,
        action: 'Integrate WhatsApp Business & Instant Chat Routing',
        expectedOutcome: 'Capture high-urgency prospects who prefer messaging over traditional email forms.',
        timeframe: 'SHORT_TERM' as const,
      },
      {
        priority: 4,
        action: 'Establish Digital Reputation & Review Automation System',
        expectedOutcome: 'Build enduring social proof and credibility against local competitors.',
        timeframe: 'LONG_TERM' as const,
      },
    ];

    const executiveSummary = isReachable
      ? `${biz.name} exhibits a viable digital presence (Overall Health Score: ${overallScore}/100) with key operational signals in place. Priority growth levers center on optimizing search metadata, eliminating conversion friction on mobile devices, and deploying targeted local acquisition funnels.`
      : `${biz.name} currently lacks a dependable, high-converting digital storefront (Overall Health Score: ${overallScore}/100). The single highest-leverage strategic move is establishing a secured, modern web presence tailored for local lead capture.`;

    const result: AiAuditAnalysisResult = {
      executiveSummary,
      findings: {
        overallScore,
        seoScore,
        uiUxScore,
        contentScore,
        strengths,
        weaknesses,
        seoObservations,
        uiUxObservations,
        contentObservations,
      },
      opportunities,
      risks,
      recommendations,
      analyzedAt: new Date().toISOString(),
    };

    return aiAuditAnalysisResultSchema.parse(result);
  }

  public async generateStrategy(input: AiStrategyPromptInput): Promise<AiStrategyResult> {
    const { businessInformation: biz, websiteResearch: res, auditResult: audit } = input;

    const bizName = biz.name || 'The Client';
    const industry = biz.industry || 'B2B Solutions';
    const overallScore = audit.findings?.overallScore || 50;
    const isMissingWebsite = !biz.websiteUrl || !res?.isReachable || res?.error?.code === 'NO_WEBSITE_FOUND';

    if (isMissingWebsite) {
      const businessOverview = `${bizName} operates within the ${industry} sector without an active web presence or online storefront (Digital Maturity Score: ${overallScore}/100). Establishing a high-converting, professional website and local digital foundation is an immediate, mandatory prerequisite to capture lost market demand, establish customer trust, and unlock profitable inbound growth.`;

      const businessOpportunities = [
        {
          title: 'Launch Official Web Presence & Digital Brand Hub',
          marketPotential: 'Over 80% of B2B and consumer prospects research vendors online before transacting. Deploying a modern website establishes foundational credibility and immediately captures high-intent prospects.',
          priority: 'HIGH' as const,
          estimatedRevenueImpact: '+$50,000 - $120,000 ARR',
        },
        {
          title: 'Local Search & Google Business Profile Domination',
          marketPotential: 'Dominating local Google Map packs and localized search queries to capture regional buyers actively looking for verified services.',
          priority: 'HIGH' as const,
          estimatedRevenueImpact: '+$35,000 - $75,000 ARR',
        },
        {
          title: 'Direct Digital Inbound & WhatsApp Lead Capture',
          marketPotential: 'Capturing 24/7 quote requests and consultations via automated mobile-responsive contact forms and instant messaging routing.',
          priority: 'MEDIUM' as const,
          estimatedRevenueImpact: '+$25,000 - $55,000 ARR',
        },
      ];

      const digitalStrategy = {
        corePillars: [
          'Digital Foundation: Official Website Launch (Required)',
          'Local & Organic Search Discoverability',
          'Frictionless Inbound Lead Capture',
        ],
        targetAudience: `Local & Regional Buyers Seeking Verified, Professional ${industry} Providers`,
        positioningStatement: `${bizName} is establishing its modern digital footprint to deliver trusted, professional ${industry} solutions with transparent communication and proven expertise.`,
        channelsToLeverage: [
          'Official Mobile-Responsive Website',
          'Google Business Profile & Google Maps',
          'Local & Regional Business Directories',
          'Direct WhatsApp & Phone Consultation CTAs',
        ],
      };

      const recommendedSolutions = [
        {
          solutionName: 'Turnkey Business Website & Digital Presence Package',
          description: 'Essential foundational requirement: custom-designed responsive 5-page website with domain registration, SSL security, mobile optimization, and contact inquiry forms.',
          businessBenefit: 'Creates an official digital presence, establishes institutional trust, and serves as the central hub for all customer acquisition.',
          estimatedRoi: '6.0x ROI within 6 Months',
          complexity: 'LOW' as const,
        },
        {
          solutionName: 'Local Search & Google Maps Optimization Package',
          description: 'Complete Google Business Profile setup, local citation building, and review acquisition workflows.',
          businessBenefit: 'Ranks the business in local map packs and search snippets where nearby prospective buyers search.',
          estimatedRoi: '4.5x ROI within 90 Days',
          complexity: 'LOW' as const,
        },
        {
          solutionName: 'Inbound Lead Notification & Instant Messaging Pipeline',
          description: 'Automated WhatsApp chat routing and instant SMS/email notifications for incoming prospect inquiries.',
          businessBenefit: 'Ensures zero missed opportunities by alerting sales reps within seconds of customer inquiry submission.',
          estimatedRoi: '3.2x ROI within 90 Days',
          complexity: 'MEDIUM' as const,
        },
      ];

      const implementationRoadmap = [
        {
          phase: 'Phase 1: Digital Foundation & Website Launch (Online Presence Required)',
          timeframe: 'Weeks 1 - 3',
          deliverables: [
            'Register custom domain and secure cloud hosting infrastructure',
            'Design and launch modern 5-page mobile-responsive website',
            'Configure business email addresses and interactive contact forms',
          ],
          milestones: [
            'Official Website Live on HTTPS',
            'Contact Forms Tested & Operational',
            'Brand Domain Secured & Verified',
          ],
        },
        {
          phase: 'Phase 2: Local Search Discovery & Directory Presence',
          timeframe: 'Weeks 4 - 6',
          deliverables: [
            'Claim and fully verify Google Business Profile with location markers',
            'Submit business NAP (Name, Address, Phone) to 25+ regional and trade directories',
            'Deploy local customer review generation system',
          ],
          milestones: [
            'Google Business Profile Active with Map Pin',
            'Consistent NAP Citations across Web',
            'Initial Customer Reviews Published',
          ],
        },
        {
          phase: 'Phase 3: Lead Scaling & Customer Acquisition',
          timeframe: 'Weeks 7 - 12',
          deliverables: [
            'Activate targeted local search and social advertising campaigns',
            'Integrate CRM lead pipeline for automated follow-ups and quote generation',
            'Review analytics and optimize conversion rates across the website',
          ],
          milestones: [
            'Consistent Weekly Inbound Inquiries Generated',
            'Positive Customer Acquisition ROI Achieved',
          ],
        },
      ];

      return aiStrategyResultSchema.parse({
        businessOverview,
        businessOpportunities,
        digitalStrategy,
        recommendedSolutions,
        implementationRoadmap,
        generatedAt: new Date().toISOString(),
      });
    }

    const businessOverview = `${bizName} operates within the ${industry} domain with a digital maturity score of ${overallScore}/100. By shifting from reactive client acquisition to a structured, inbound revenue engine, ${bizName} can capture high-value enterprise accounts and establish long-term competitive differentiation.`;

    const businessOpportunities = [
      {
        title: 'High-Intent Inbound Organic Lead Funnel',
        marketPotential: 'Substantial expansion in organic search rankings by addressing long-tail service keywords and localized technical intent.',
        priority: 'HIGH' as const,
        estimatedRevenueImpact: '+$40,000 - $90,000 ARR',
      },
      {
        title: 'Enterprise Solution Packaging & Premium Positioning',
        marketPotential: 'Restructuring commodity services into differentiated, high-ticket recurring solution packages tailored for mid-market decision makers.',
        priority: 'HIGH' as const,
        estimatedRevenueImpact: '+$60,000 - $140,000 ARR',
      },
      {
        title: 'Interactive Scope & ROI Self-Qualification Engine',
        marketPotential: 'Compressing sales cycles by 30% through automated pre-meeting scope calculators and instant meeting scheduling.',
        priority: 'MEDIUM' as const,
        estimatedRevenueImpact: '+$25,000 - $55,000 ARR',
      },
    ];

    const digitalStrategy = {
      corePillars: [
        'Technical Authority & Modernization',
        'High-Intent Inbound Acquisition',
        'Frictionless Conversion Architecture',
      ],
      targetAudience: biz.businessType
        ? `${biz.businessType} Enterprise & Mid-Market Decision Makers`
        : 'Enterprise Directors, Founders & Procurement Leads',
      positioningStatement: `${bizName} is the specialized technical partner delivering reliable, enterprise-grade ${industry} solutions with quantifiable business outcomes.`,
      channelsToLeverage: [
        'Organic Search & Programmatic SEO',
        'Account-Based LinkedIn Outreach',
        'High-Conversion Case Study Hubs',
        'Automated Inbound Discovery Scheduling',
      ],
    };

    const recommendedSolutions = [
      {
        solutionName: 'Enterprise Web & Search Infrastructure Revamp',
        description: 'Overhaul metadata, structured schema, subpage hierarchy, and mobile performance to eliminate SEO cannibalization.',
        businessBenefit: 'Multiplies organic search discoverability by 3x and boosts high-intent organic lead flow.',
        estimatedRoi: '3.5x ROI within 6 Months',
        complexity: 'MEDIUM' as const,
      },
      {
        solutionName: 'Automated Inbound Lead Qualification Pipeline',
        description: 'Deploy dynamic calendar scheduling widgets, pre-qualification questionnaires, and instant CRM routing.',
        businessBenefit: 'Cuts qualification latency to zero, preventing prospect drop-off during peak evaluation phases.',
        estimatedRoi: '2.8x ROI within 90 Days',
        complexity: 'LOW' as const,
      },
      {
        solutionName: 'Authority Content & Case Study Engineering',
        description: 'Publish deep-dive architectural case studies showcasing system architecture and quantifiable ROI metrics.',
        businessBenefit: 'Establishes institutional trust with enterprise buyers and shortens procurement approval timelines.',
        estimatedRoi: '4.0x ROI within 1 Year',
        complexity: 'HIGH' as const,
      },
    ];

    const implementationRoadmap = [
      {
        phase: 'Phase 1: Foundation & Quick Wins',
        timeframe: 'Weeks 1 - 2',
        deliverables: [
          'Fix duplicate meta descriptions and title tags across all indexed subpages',
          'Deploy frictionless calendar booking integration on core service pages',
          'Implement enterprise tracking analytics and conversion goals',
        ],
        milestones: [
          '100% Unique Page Titles Validated',
          'Zero-Friction Inbound Booking Live',
          'Analytics & Conversion Tracking Verified',
        ],
      },
      {
        phase: 'Phase 2: Core Platform & Conversion Engine',
        timeframe: 'Weeks 3 - 6',
        deliverables: [
          'Re-architect service subpages with explicit business value propositions',
          'Build interactive project scope estimator widget for prospective clients',
          'Establish automated CRM lead routing and lead scoring workflows',
        ],
        milestones: [
          'Service Architecture Live with Full Schema',
          'Interactive Estimator Capturing Qualified Leads',
          'Lead Scoring & Automated Nurturing Activated',
        ],
      },
      {
        phase: 'Phase 3: Scale, Authority & Expansion',
        timeframe: 'Weeks 7 - 12',
        deliverables: [
          'Publish 4 in-depth technical case studies highlighting measurable ROI',
          'Launch dedicated regional landing pages targeting high-value enterprise markets',
          'Initiate targeted multi-channel remarketing campaigns',
        ],
        milestones: [
          '3x Expansion in Organic Search Impressions',
          'First Enterprise Closed Deals from Inbound Strategic Pipeline',
        ],
      },
    ];

    const result: AiStrategyResult = {
      businessOverview,
      businessOpportunities,
      digitalStrategy,
      recommendedSolutions,
      implementationRoadmap,
      generatedAt: new Date().toISOString(),
    };

    return aiStrategyResultSchema.parse(result);
  }
}
