import {
  startAiAuditRequestSchema,
  startAiStrategyRequestSchema,
} from '@leadsphere/contracts';
import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../../shared/middleware/validate.js';
import { createRequireAuth } from '../auth/auth.middleware.js';
import type { AuthService } from '../auth/auth.service.js';
import { requireCsrf } from '../auth/csrf.middleware.js';
import type { LeadOperations } from '../leads/lead.routes.js';
import { AiIntelligenceService } from './ai-intelligence.service.js';
import type { AiProvider } from './providers/ai-provider.interface.js';
import type { WebsiteResearchService } from './research/website-research.service.js';

const leadIdParamSchema = z.string().min(1).max(100);

export function createAiIntelligenceRouter(
  authService: AuthService,
  leadService?: LeadOperations,
  researchService?: WebsiteResearchService,
  aiProvider?: AiProvider,
): Router {
  const service = new AiIntelligenceService(leadService, researchService, aiProvider);
  const router = Router();
  router.use(createRequireAuth(authService));

  /**
   * POST /:leadId/ai-audit
   * Triggers website research for the specified lead and returns the structured intelligence.
   */
  router.post(
    '/:leadId/ai-audit',
    requireCsrf,
    validateBody(startAiAuditRequestSchema),
    async (request, response) => {
      const leadId = leadIdParamSchema.parse(request.params.leadId);
      const input = startAiAuditRequestSchema.parse(request.validatedBody);

      const audit = await service.startResearch(
        request.authUser!.id,
        request.authUser!.role,
        leadId,
        input,
      );

      response.status(201).json({ success: true, audit });
    },
  );

  /**
   * GET /:leadId/ai-audit
   * Retrieves the latest AI audit & website research record for this lead.
   */
  router.get('/:leadId/ai-audit', async (request, response) => {
    const leadId = leadIdParamSchema.parse(request.params.leadId);
    const audit = await service.getLatestAudit(
      request.authUser!.id,
      request.authUser!.role,
      leadId,
    );

    response.json({ audit });
  });

  /**
   * POST /:leadId/ai-strategy
   * Synthesizes audit findings into an executive growth blueprint and phased implementation roadmap.
   */
  router.post(
    '/:leadId/ai-strategy',
    requireCsrf,
    validateBody(startAiStrategyRequestSchema.optional().default({})),
    async (request, response) => {
      const leadId = leadIdParamSchema.parse(request.params.leadId);
      const input = startAiStrategyRequestSchema.parse(request.validatedBody || {});

      const strategy = await service.generateStrategy(
        request.authUser!.id,
        request.authUser!.role,
        leadId,
        input,
      );

      response.status(201).json({ success: true, strategy });
    },
  );

  /**
   * GET /:leadId/ai-strategy
   * Retrieves the latest AI strategy record for this lead.
   */
  router.get('/:leadId/ai-strategy', async (request, response) => {
    const leadId = leadIdParamSchema.parse(request.params.leadId);
    const strategy = await service.getLatestStrategy(
      request.authUser!.id,
      request.authUser!.role,
      leadId,
    );

    response.json({ strategy });
  });

  return router;
}

