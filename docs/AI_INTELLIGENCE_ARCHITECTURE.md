# LeadSphere AI Business Audit & Strategy Intelligence — Architecture & Specification Document (Day 1)

> **Feature Name:** AI Business Audit & Strategy Intelligence  
> **Phase:** Day 1 — Architecture, Codebase Analysis, Database Design & API Planning  
> **Target Release:** LeadSphere v1.1.0  
> **Status:** Architecture Complete / Ready for Day 2 Implementation  

---

## 1. Executive Overview & Workflow Pipeline

The **AI Business Audit & Strategy Intelligence** module extends LeadSphere from a local B2B lead discovery and ground operations platform into an end-to-end sales intelligence and consulting powerhouse.

### The End-to-End Workflow Pipeline:
```
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│                         AI BUSINESS AUDIT & STRATEGY PIPELINE                            │
└──────────────────────────────────────────────────────────────────────────────────────────┘

 1. BUSINESS / LEAD INFORMATION
    • Ingests existing CRM Saved Lead (businessName, phone, email, address, category, type)
               │
               ▼
 2. WEBSITE URL EXTRACTION & VALIDATION
    • Reads lead's website URL (or custom user-provided URL)
    • Validates protocol (HTTP/HTTPS) & protects against SSRF (blocks local/private subnets)
               │
               ▼
 3. WEBSITE RESEARCH ENGINE (Asynchronous Crawler / Extractor)
    • Fetches landing page & key subpages (About, Services, Contact) within safety budget
    • Extracts metadata, technology stack hints, structural headers (H1-H3), copy highlights
               │
               ▼
 4. AI BUSINESS AUDIT ENGINE
    • Multi-vector evaluation: Value Proposition, Online Visibility, UX/UI, SEO, Contact Signals
    • Produces structured findings (Strengths, Weaknesses), Opportunities, Risks & Recommendations
               │
               ▼
 5. AI STRATEGY & ROADMAP ENGINE
    • Translates audit insights into strategic growth pillars, market positioning, and phased roadmap
               │
               ▼
 6. CLIENT CONVERSION STRATEGY (Sales Enablement)
    • Tailored sales battlecard for Field Executives & Managers:
      - Target problem & quantifiable business impact
      - Recommended Oditech / LeadSphere service packages
      - Discovery & objection-handling questions
      - Multi-channel outreach scripts (WhatsApp, Phone, Email) and follow-up rhythm
               │
               ▼
 7. PROFESSIONAL AUDIT & STRATEGY PDF DOSSIERS
    • Generates client-facing, executive-grade PDF reports utilizing LeadSphere's design system
               │
               ▼
 8. PERSISTENCE & CRM ATTACHMENT
    • Associates all generated artifacts directly to the Saved Lead in MongoDB
    • Accessible via Lead Detail Drawer and exports history
```

---

## 2. Codebase Inspection & Reusable Component Inventory

LeadSphere's existing codebase was thoroughly audited to ensure **zero code duplication** and seamless integration with existing patterns.

| Area | Existing Asset / Pattern in LeadSphere | How It Is Reused for AI Intelligence |
| :--- | :--- | :--- |
| **Monorepo Architecture** | Turborepo + pnpm workspaces (`apps/web`, `apps/server`, `packages/contracts`, `packages/config`) | New contracts added to `@leadsphere/contracts`, backend logic in `@leadsphere/server/src/modules/ai-intelligence`, UI in `@leadsphere/web` |
| **Lead & CRM Domain** | [`SavedLeadModel`](file:///C:/Users/ANMOL/Documents/all%20projects/oditech%20global/LeadSphere/apps/server/src/modules/leads/saved-lead.model.ts) (`businessSnapshot`, `userId`, `assignedToUserId`, `status`) | AI audit documents hold a foreign key `leadId` referencing `SavedLead`. Lead business info serves as prompt context |
| **Background Processing** | BullMQ v5 with Redis 7 (`searchQueue`, `enrichmentQueue`, `worker.ts`) | Dedicated `ai-audit-queue` created on same Redis instance; worker process handles website scraping and LLM generation asynchronously |
| **PDF Generation** | `jspdf` (v4.2.1) + `jspdf-autotable` (v5.0.8) in `apps/web/src/features/field-ops/visit-exports.ts` | The PDF generation logic, styling palette (`slate-900` banner, `sky-400` accents), table layouts, and pagination are reused to format the Audit & Strategy PDFs |
| **Cloud Storage** | Cloudinary & Cloudflare R2 services (`apps/server/src/modules/storage/`) | Stores generated PDF binaries with signed URLs if cloud caching/sharing is desired |
| **API Conventions** | REST endpoints under `/api/v1/`, `createRequireAuth`, `requireCsrf`, Zod validation | All endpoints follow `/api/v1/leads/:leadId/ai-...` pattern with standard authentication and CSRF guards |
| **Error Handling** | [`AppError`](file:///C:/Users/ANMOL/Documents/all%20projects/oditech%20global/LeadSphere/apps/server/src/shared/errors/app-error.ts), `errorHandler` returning `{ error: { code, message, requestId } }` | Standardized error codes: `AI_AUDIT_NOT_FOUND`, `INVALID_WEBSITE_URL`, `WEBSITE_UNREACHABLE`, `AI_GENERATION_FAILED` |
| **Security & RBAC** | Ownership checks (`leadService.get(userId, role, leadId)`) | Verifies user ownership or manager oversight before allowing AI generation or report access |
| **UI Components** | `Card`, `Button`, `Input`, `Toast`, `Modal`, `LeadDetailDrawer` | Audit tab and Intelligence badges integrate directly into the existing `LeadDetailDrawer` |

---

## 3. Conceptual Subsystem Modules

```
apps/server/src/modules/ai-intelligence/
├── ai-intelligence.module.ts            # Dependency injection & router registration
├── ai-intelligence.routes.ts            # Express REST endpoint declarations
├── ai-intelligence.service.ts           # Orchestrator service coordinating research, audit & strategy
├── ai-intelligence.worker.ts            # BullMQ background processor for async scraping & LLM tasks
├── models/
│   ├── ai-audit.model.ts                # MongoDB model for Website Research & Business Audit
│   ├── ai-strategy.model.ts             # MongoDB model for Digital Growth Strategy & Roadmap
│   ├── client-conversion-strategy.model.ts # MongoDB model for Sales Enablement & Pitches
│   └── ai-generation-job.model.ts       # MongoDB model for async BullMQ job state tracking
├── providers/
│   ├── ai-provider.interface.ts         # Abstract provider contract (generateStructuredReport)
│   ├── gemini-ai.provider.ts            # Google Gemini 2.5 Flash / Pro provider
│   ├── openai.provider.ts               # Fallback OpenAI GPT-4o provider
│   └── mock-ai.provider.ts              # Zero-cost mock provider for local offline testing
├── research/
│   ├── website-research.service.ts      # HTTP crawler, HTML sanitization, SSRF protection
│   └── html-metadata-extractor.ts       # Meta tags, OpenGraph, headers, and body extraction
└── pdf/
    ├── audit-pdf.service.ts             # Server-side / client-compatible Audit PDF builder
    └── strategy-pdf.service.ts          # Server-side / client-compatible Strategy PDF builder
```

---

## 4. MongoDB Database Schemas & Data Models

### 4.1 AI Business Audit Model (`AiAuditModel`)
**Collection:** `aiaudits`
```typescript
import { Schema, model, Types } from 'mongoose';

const aiAuditSchema = new Schema(
  {
    leadId: { type: Schema.Types.ObjectId, ref: 'SavedLead', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    websiteUrl: { type: String, required: true, trim: true },
    businessInformation: {
      name: { type: String, required: true },
      category: { type: String },
      type: { type: String },
      phone: { type: String },
      email: { type: String },
      address: { type: String },
      city: { type: String },
      socialLinks: [{ platform: String, url: String }],
    },
    websiteResearch: {
      isReachable: { type: Boolean, required: true },
      statusCode: { type: Number },
      responseTimeMs: { type: Number },
      title: { type: String },
      metaDescription: { type: String },
      detectedTech: [{ type: String }],
      pagesScanned: { type: Number, default: 1 },
      extractedHighlights: [{ type: String }],
      rawSummary: { type: String },
    },
    findings: {
      overallScore: { type: Number, min: 0, max: 100, default: 0 },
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
        category: { type: String },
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
        timeframe: { type: String, enum: ['IMMEDIATE', 'SHORT_TERM', 'LONG_TERM'], default: 'SHORT_TERM' },
      },
    ],
    missingInformation: [{ type: String }],
    generatedAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['DRAFT', 'COMPLETED', 'FAILED'], default: 'COMPLETED' },
  },
  { timestamps: true, versionKey: false },
);

aiAuditSchema.index({ leadId: 1, createdAt: -1 });
aiAuditSchema.index({ userId: 1, createdAt: -1 });
```

---

### 4.2 AI Strategy Model (`AiStrategyModel`)
**Collection:** `aistrategies`
```typescript
const aiStrategySchema = new Schema(
  {
    leadId: { type: Schema.Types.ObjectId, ref: 'SavedLead', required: true, index: true },
    auditId: { type: Schema.Types.ObjectId, ref: 'AiAudit', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    businessOverview: { type: String, required: true },
    businessOpportunities: [
      {
        title: { type: String, required: true },
        marketPotential: { type: String, required: true },
        priority: { type: String, enum: ['HIGH', 'MEDIUM', 'LOW'], default: 'HIGH' },
      },
    ],
    digitalStrategy: {
      corePillars: [{ type: String }],
      targetAudience: { type: String },
      positioningStatement: { type: String },
      channelsToLeverage: [{ type: String }],
    },
    recommendedSolutions: [
      {
        solutionName: { type: String, required: true },
        description: { type: String, required: true },
        businessBenefit: { type: String, required: true },
        estimatedRoi: { type: String },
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
```

---

### 4.3 Client Conversion Strategy Model (`ClientConversionStrategyModel`)
**Collection:** `clientconversionstrategies`
```typescript
const clientConversionStrategySchema = new Schema(
  {
    leadId: { type: Schema.Types.ObjectId, ref: 'SavedLead', required: true, index: true },
    auditId: { type: Schema.Types.ObjectId, ref: 'AiAudit', required: true, index: true },
    strategyId: { type: Schema.Types.ObjectId, ref: 'AiStrategy' },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    targetProblem: { type: String, required: true },
    businessImpact: {
      revenueLossRisk: { type: String },
      missedLeadVolume: { type: String },
      operationalInefficiency: { type: String },
      summary: { type: String, required: true },
    },
    recommendedService: {
      serviceName: { type: String, required: true },
      scope: { type: String, required: true },
      packageTier: { type: String, enum: ['STARTER', 'GROWTH', 'ENTERPRISE'], default: 'GROWTH' },
    },
    valueProposition: { type: String, required: true },
    suggestedApproach: {
      executiveAngle: { type: String },
      technicalAngle: { type: String },
      commercialAngle: { type: String },
    },
    discoveryQuestions: [
      {
        question: { type: String, required: true },
        rationale: { type: String, required: true },
        listenFor: { type: String, required: true },
      },
    ],
    outreachStrategy: [
      {
        channel: { type: String, enum: ['WHATSAPP', 'CALL', 'EMAIL', 'IN_PERSON'], required: true },
        openingPitch: { type: String, required: true },
        hook: { type: String, required: true },
        callToAction: { type: String, required: true },
      },
    ],
    followUpStrategy: [
      {
        dayOffset: { type: Number, required: true },
        medium: { type: String, required: true },
        touchpointObjective: { type: String, required: true },
        suggestedScript: { type: String, required: true },
      },
    ],
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, versionKey: false },
);

clientConversionStrategySchema.index({ leadId: 1, createdAt: -1 });
```

---

### 4.4 AI Generation Job Model (`AiGenerationJobModel`)
**Collection:** `aigenerationjobs`
```typescript
const aiGenerationJobSchema = new Schema(
  {
    leadId: { type: Schema.Types.ObjectId, ref: 'SavedLead', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['FULL_PIPELINE', 'AUDIT_ONLY', 'STRATEGY_ONLY', 'CONVERSION_ONLY'],
      default: 'FULL_PIPELINE',
    },
    status: {
      type: String,
      enum: ['QUEUED', 'RESEARCHING', 'AUDITING', 'STRATEGIZING', 'COMPLETED', 'FAILED'],
      default: 'QUEUED',
      index: true,
    },
    progress: { type: Number, min: 0, max: 100, default: 0 },
    currentStepMessage: { type: String },
    error: {
      code: { type: String },
      message: { type: String },
      details: { type: Schema.Types.Mixed },
    },
    auditId: { type: Schema.Types.ObjectId, ref: 'AiAudit' },
    strategyId: { type: Schema.Types.ObjectId, ref: 'AiStrategy' },
    conversionStrategyId: { type: Schema.Types.ObjectId, ref: 'ClientConversionStrategy' },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date },
  },
  { timestamps: true, versionKey: false },
);

aiGenerationJobSchema.index({ leadId: 1, status: 1 });
```

---

## 5. REST API Contracts & Endpoint Specifications

All endpoints adhere to LeadSphere's `/api/v1` convention with standard CSRF protection, HttpOnly authentication cookies, and Zod runtime schema validation.

### 5.1 Endpoint Route Table

| Method | Endpoint Path | Middleware | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/leads/:leadId/ai-audit` | `requireAuth`, `requireCsrf`, `validateBody` | Initiates Website Research + AI Business Audit job |
| `GET` | `/api/v1/leads/:leadId/ai-audit` | `requireAuth` | Retrieves the latest completed AI Audit for the lead |
| `POST` | `/api/v1/leads/:leadId/ai-strategy` | `requireAuth`, `requireCsrf`, `validateBody` | Generates AI Growth Strategy & Roadmap |
| `GET` | `/api/v1/leads/:leadId/ai-strategy` | `requireAuth` | Retrieves the latest AI Strategy for the lead |
| `POST` | `/api/v1/leads/:leadId/conversion-strategy` | `requireAuth`, `requireCsrf`, `validateBody` | Generates Client Pitch & Sales Conversion Plan |
| `GET` | `/api/v1/leads/:leadId/conversion-strategy` | `requireAuth` | Retrieves Client Conversion Strategy |
| `GET` | `/api/v1/leads/:leadId/ai-generation-status` | `requireAuth` | Polls background BullMQ generation progress |
| `POST` | `/api/v1/leads/:leadId/audit-pdf` | `requireAuth`, `requireCsrf` | Compiles & downloads professional Audit PDF dossier |
| `POST` | `/api/v1/leads/:leadId/strategy-pdf` | `requireAuth`, `requireCsrf` | Compiles & downloads professional Strategy PDF |
| `GET` | `/api/v1/leads/:leadId/ai-history` | `requireAuth` | Lists historical audits and strategies for this lead |

---

## 6. Security Architecture & Threat Mitigation

### 6.1 Authentication & Multi-Tenancy Scoping
1. **Strict Ownership Scoping**:
   - Every request checks `leadService.get(userId, role, leadId)`.
   - A standard user or field executive **cannot** generate or view audits for leads they do not own or are not assigned to.
   - Unauthorized attempts return `404 Not Found` (preventing ID enumeration) or `403 Forbidden`.
2. **Double-Submit CSRF Protection**:
   - All state-changing triggers (`POST /ai-audit`, `POST /ai-strategy`, etc.) enforce the existing `requireCsrf` middleware with `x-csrf-token` header validation.

### 6.2 SSRF (Server-Side Request Forgery) Defense
When crawling target business websites:
- **Private IP Blacklist**: Rejects hostnames resolving to private RFC 1918 addresses (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), loopback (`127.0.0.0/8`, `::1`), cloud metadata IPs (`169.254.169.254`), and local DNS (`*.localhost`, `*.local`).
- **Strict Protocols**: Only `http:` and `https:` are permitted.
- **Resource Constraints**:
  - Request timeout capped at **10,000 ms**.
  - Response body read size capped at **2 MB** per page to prevent memory exhaustion / zip-bomb attacks.
  - Max redirects capped at **3**.

### 6.3 AI Secrets Isolation
- AI provider keys (`AI_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`) are backend-only environment variables.
- **Never** exposed via `VITE_*` and **never** imported into frontend React code.
- Prompt templates and token limits are strictly enforced on the server to prevent prompt injection and quota abuse.

---

## 7. Environment Variables Plan

All variables will be registered in `apps/server/src/config/env.ts` with Zod schema validation:

```env
# ============================================================================
# LeadSphere AI Business Audit & Strategy Configuration
# ============================================================================

# Active AI Provider: 'gemini' | 'openai' | 'mock'
AI_PROVIDER=gemini

# Primary AI Model API Key (Backend Only - NEVER expose to client)
AI_API_KEY=your_gemini_or_openai_api_key_here

# Specific Model Target
AI_MODEL=gemini-2.5-flash

# Crawler / Website Research Parameters
WEBSITE_RESEARCH_TIMEOUT_MS=12000
MAX_WEBSITE_PAGES=3
MAX_AI_TOKENS=4096

# Fallback Offline Mocking (Useful for zero-cost dev/test runs)
AI_ENABLE_MOCK_FALLBACK=true
```

---

## 8. PDF Generation Architecture: Client & Server Unified Dossiers

LeadSphere will maintain two complementary PDF pipelines:

1. **Fast Interactive Client-Side Dossier (`apps/web`)**:
   - Leverages existing `jspdf` and `jspdf-autotable` installed in `@leadsphere/web`.
   - Generates instant downloads directly in the user's browser without consuming server CPU or memory.
   - Uses LeadSphere's executive template:
     - Dark Slate-900 Header Banner with Brand Logo and Gold Lead Score badge.
     - 4-Tier Findings Table (SEO, UI/UX, Content, Visibility).
     - Color-coded Opportunities & Risks Matrix (Emerald for Opportunities, Rose for Risks).
     - Actionable Phased Implementation Table.
2. **Server-Side Rendered & Storage-Backed Dossier (`apps/server`)**:
   - Compiles and persists PDF buffers directly to Cloudinary or Cloudflare R2 via `apps/server/src/modules/storage/`.
   - Generates shareable, persistent URLs that can be emailed or sent to clients via WhatsApp links.

---

## 9. Day 1 Deliverables Checklist & Sign-Off

- [x] **Monorepo & Codebase Analyzed**: Identified all existing lead models, background queues, PDF libraries, and reusable components.
- [x] **Zero Redundancy Guaranteed**: Reuses existing `SavedLead`, BullMQ Redis infrastructure, `jspdf-autotable`, and auth guards.
- [x] **New Architecture Documented**: Conceptual modules, service boundaries, and crawler/LLM workflows specified.
- [x] **MongoDB Schemas Designed**: 4 complete Mongoose models (`AiAudit`, `AiStrategy`, `ClientConversionStrategy`, `AiGenerationJob`).
- [x] **API Contracts Defined**: 10 REST endpoints with Zod schemas matching LeadSphere's `/api/v1` conventions.
- [x] **Security & SSRF Protections Planned**: Private IP blocking, ownership verification, CSRF, and secret isolation.
- [x] **Environment Variables Planned**: Validated Zod schema ready for `apps/server/src/config/env.ts`.
