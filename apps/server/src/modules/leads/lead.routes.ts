import {
  saveLeadRequestSchema,
  updateLeadRequestSchema,
  type SaveLeadRequest,
  type SavedLead,
  type UpdateLeadRequest,
} from '@leadsphere/contracts';
import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../../shared/middleware/validate.js';
import { createRequireAuth } from '../auth/auth.middleware.js';
import type { AuthService } from '../auth/auth.service.js';
import { requireCsrf } from '../auth/csrf.middleware.js';
import { LeadService } from './lead.service.js';

const noteSchema = z.object({ body: z.string().trim().min(1).max(10_000) });
const tagSchema = z.object({ name: z.string().trim().min(1).max(50) });
const idSchema = z.string().min(1).max(100);

export interface LeadOperations {
  list(userId: string): Promise<SavedLead[]>;
  get(userId: string, id: string): Promise<SavedLead>;
  create(userId: string, input: SaveLeadRequest): Promise<SavedLead>;
  update(userId: string, id: string, input: UpdateLeadRequest): Promise<SavedLead>;
  addNote(userId: string, id: string, body: string): Promise<void>;
  addTag(userId: string, id: string, name: string): Promise<void>;
  delete(userId: string, id: string): Promise<void>;
}

export function createLeadRouter(
  authService: AuthService,
  injectedService?: LeadOperations,
): Router {
  const service = injectedService ?? new LeadService();
  const router = Router();
  router.use(createRequireAuth(authService));
  router.get('/', async (request, response) =>
    response.json({ leads: await service.list(request.authUser!.id) }),
  );
  router.get('/:id', async (request, response) =>
    response.json({
      lead: await service.get(request.authUser!.id, idSchema.parse(request.params.id)),
    }),
  );
  router.post('/', requireCsrf, validateBody(saveLeadRequestSchema), async (request, response) =>
    response.status(201).json({
      lead: await service.create(
        request.authUser!.id,
        saveLeadRequestSchema.parse(request.validatedBody),
      ),
    }),
  );
  router.patch(
    '/:id',
    requireCsrf,
    validateBody(updateLeadRequestSchema),
    async (request, response) =>
      response.json({
        lead: await service.update(
          request.authUser!.id,
          idSchema.parse(request.params.id),
          updateLeadRequestSchema.parse(request.validatedBody),
        ),
      }),
  );
  router.post('/:id/notes', requireCsrf, validateBody(noteSchema), async (request, response) => {
    await service.addNote(
      request.authUser!.id,
      idSchema.parse(request.params.id),
      noteSchema.parse(request.validatedBody).body,
    );
    response.status(201).json({ status: 'created' });
  });
  router.post('/:id/tags', requireCsrf, validateBody(tagSchema), async (request, response) => {
    await service.addTag(
      request.authUser!.id,
      idSchema.parse(request.params.id),
      tagSchema.parse(request.validatedBody).name,
    );
    response.status(201).json({ status: 'created' });
  });
  router.delete('/:id', requireCsrf, async (request, response) => {
    await service.delete(request.authUser!.id, idSchema.parse(request.params.id));
    response.status(204).end();
  });
  return router;
}
