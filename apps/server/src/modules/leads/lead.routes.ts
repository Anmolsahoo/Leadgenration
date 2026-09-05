import {
  addSupportingExecutiveRequestSchema,
  approveLeadWorkRequestSchema,
  assignLeadRequestSchema,
  createWorkAssignmentRequestSchema,
  checkLeadDuplicateRequestSchema,
  createLeadActivityRequestSchema,
  createLeadFollowUpRequestSchema,
  createManualLeadRequestSchema,
  recordLeadVisitRequestSchema,
  rejectLeadWorkRequestSchema,
  saveLeadRequestSchema,
  updateLeadFollowUpRequestSchema,
  updateLeadRequestSchema,
  updateWorkAssignmentRequestSchema,
  type AddSupportingExecutiveRequest,
  type AssignLeadRequest,
  type CheckLeadDuplicateRequest,
  type CheckLeadDuplicateResponse,
  type CreateLeadActivityRequest,
  type CreateLeadFollowUpRequest,
  type CreateManualLeadRequest,
  type LeadActivity,
  type LeadAssignment,
  type LeadFollowUp,
  type LeadOverviewStats,
  type LeadPerformanceStats,
  type LeadVisit,
  type RecordLeadVisitRequest,
  type SaveLeadRequest,
  type SavedLead,
  type UpdateLeadFollowUpRequest,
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
  list(
    userId: string,
    role: string,
    filters?: {
      executiveId?: string | undefined;
      status?: string | undefined;
      stage?: string | undefined;
      priority?: string | undefined;
      search?: string | undefined;
      scope?: 'all' | 'assigned' | 'unassigned' | 'mine' | undefined;
    },
  ): Promise<SavedLead[]>;
  get(userId: string, role: string, id: string): Promise<SavedLead>;
  create(userId: string, input: SaveLeadRequest): Promise<SavedLead>;
  createManual(userId: string, role: string, input: CreateManualLeadRequest): Promise<SavedLead>;
  checkDuplicates(input: CheckLeadDuplicateRequest): Promise<CheckLeadDuplicateResponse>;
  update(userId: string, role: string, id: string, input: UpdateLeadRequest): Promise<SavedLead>;
  assign(adminUserId: string, leadId: string, input: AssignLeadRequest): Promise<SavedLead>;
  addSupportingExecutive(
    userId: string,
    role: string,
    leadId: string,
    input: AddSupportingExecutiveRequest,
  ): Promise<SavedLead>;
  approveWork(
    managerUserId: string,
    role: string,
    leadId: string,
    note?: string,
  ): Promise<SavedLead>;
  rejectWork(
    managerUserId: string,
    role: string,
    leadId: string,
    reason: string,
  ): Promise<SavedLead>;
  recordActivity(
    userId: string,
    role: string,
    leadId: string,
    input: CreateLeadActivityRequest,
  ): Promise<LeadActivity>;
  recordVisit(
    userId: string,
    role: string,
    leadId: string,
    input: RecordLeadVisitRequest,
  ): Promise<LeadVisit>;
  getActivities(
    userId: string,
    role: string,
    leadId?: string,
    filters?: {
      executiveId?: string | undefined;
      type?: string | undefined;
      limit?: number | undefined;
    },
  ): Promise<LeadActivity[]>;
  getVisits(
    userId: string,
    role: string,
    leadId?: string,
    filters?: { executiveId?: string | undefined; outcome?: string | undefined },
  ): Promise<LeadVisit[]>;
  getAssignments(userId: string, role: string, leadId: string): Promise<LeadAssignment[]>;
  getFollowUps(
    userId: string,
    role: string,
    filter?: 'today' | 'upcoming' | 'overdue' | 'completed' | 'all',
    leadId?: string,
    executiveId?: string,
  ): Promise<LeadFollowUp[]>;
  createFollowUp(
    userId: string,
    role: string,
    input: CreateLeadFollowUpRequest,
  ): Promise<LeadFollowUp>;
  updateFollowUp(
    userId: string,
    role: string,
    followUpId: string,
    input: UpdateLeadFollowUpRequest,
  ): Promise<LeadFollowUp>;
  completeFollowUp(userId: string, role: string, followUpId: string): Promise<void>;
  cancelFollowUp(userId: string, role: string, followUpId: string): Promise<void>;
  getOverviewStats(userId: string, role: string): Promise<LeadOverviewStats>;
  getPerformance(userId: string, role: string): Promise<LeadPerformanceStats[]>;
  getExecutives(): Promise<
    Array<{ id: string; displayName: string; email: string; role: string; activeLeads: number }>
  >;
  addNote(userId: string, id: string, body: string): Promise<void>;
  addTag(userId: string, id: string, name: string): Promise<void>;
  delete(userId: string, id: string): Promise<void>;
}

type WorkAssignmentOperations = Pick<
  LeadService,
  'listWorkAssignments' | 'createWorkAssignment' | 'updateWorkAssignment'
>;

export function createLeadRouter(
  authService: AuthService,
  injectedService?: LeadOperations,
): Router {
  const service = injectedService ?? new LeadService();
  const workService = service as LeadOperations & WorkAssignmentOperations;
  const router = Router();
  router.use(createRequireAuth(authService));

  // Lead Operations / Analytics routes
  router.get('/overview', async (request, response) =>
    response.json(await service.getOverviewStats(request.authUser!.id, request.authUser!.role)),
  );

  router.get('/performance', async (request, response) =>
    response.json({
      performance: await service.getPerformance(request.authUser!.id, request.authUser!.role),
    }),
  );

  router.get('/executives', async (request, response) =>
    response.json({
      executives: await service.getExecutives(request.authUser?.id, request.authUser?.role),
    }),
  );

  router.get('/activity', async (request, response) => {
    const filters = {
      executiveId:
        typeof request.query.executiveId === 'string' ? request.query.executiveId : undefined,
      type: typeof request.query.type === 'string' ? request.query.type : undefined,
      limit:
        typeof request.query.limit === 'string' ? parseInt(request.query.limit, 10) : undefined,
    };
    response.json({
      activities: await service.getActivities(
        request.authUser!.id,
        request.authUser!.role,
        undefined,
        filters,
      ),
    });
  });

  router.get('/visits', async (request, response) => {
    const filters = {
      executiveId:
        typeof request.query.executiveId === 'string' ? request.query.executiveId : undefined,
      outcome: typeof request.query.outcome === 'string' ? request.query.outcome : undefined,
    };
    response.json({
      visits: await service.getVisits(
        request.authUser!.id,
        request.authUser!.role,
        undefined,
        filters,
      ),
    });
  });

  router.get('/followups', async (request, response) => {
    const filter =
      typeof request.query.filter === 'string' &&
      ['today', 'upcoming', 'overdue', 'completed', 'all'].includes(request.query.filter)
        ? (request.query.filter as 'today' | 'upcoming' | 'overdue' | 'completed' | 'all')
        : 'all';
    const leadId = typeof request.query.leadId === 'string' ? request.query.leadId : undefined;
    const executiveId =
      typeof request.query.executiveId === 'string' ? request.query.executiveId : undefined;
    response.json({
      followUps: await service.getFollowUps(
        request.authUser!.id,
        request.authUser!.role,
        filter,
        leadId,
        executiveId,
      ),
    });
  });

  router.get('/work-assignments', async (request, response) => {
    response.json({
      workAssignments: await workService.listWorkAssignments(
        request.authUser!.id,
        request.authUser!.role,
        {
          ...(typeof request.query.leadId === 'string' ? { leadId: request.query.leadId } : {}),
          ...(typeof request.query.status === 'string' ? { status: request.query.status } : {}),
          ...(typeof request.query.assignedToUserId === 'string'
            ? { assignedToUserId: request.query.assignedToUserId }
            : {}),
        },
      ),
    });
  });

  router.post(
    '/work-assignments',
    requireCsrf,
    validateBody(createWorkAssignmentRequestSchema),
    async (request, response) =>
      response.status(201).json({
        workAssignment: await workService.createWorkAssignment(
          request.authUser!.id,
          request.authUser!.role,
          createWorkAssignmentRequestSchema.parse(request.validatedBody),
        ),
      }),
  );

  router.patch(
    '/work-assignments/:id',
    requireCsrf,
    validateBody(updateWorkAssignmentRequestSchema),
    async (request, response) =>
      response.json({
        workAssignment: await workService.updateWorkAssignment(
          request.authUser!.id,
          request.authUser!.role,
          idSchema.parse(request.params.id),
          updateWorkAssignmentRequestSchema.parse(request.validatedBody),
        ),
      }),
  );

  router.post(
    '/followups',
    requireCsrf,
    validateBody(createLeadFollowUpRequestSchema),
    async (request, response) => {
      const followUp = await service.createFollowUp(
        request.authUser!.id,
        request.authUser!.role,
        createLeadFollowUpRequestSchema.parse(request.validatedBody),
      );
      response.status(201).json({ followUp });
    },
  );

  router.patch(
    '/followups/:id',
    requireCsrf,
    validateBody(updateLeadFollowUpRequestSchema),
    async (request, response) => {
      const followUp = await service.updateFollowUp(
        request.authUser!.id,
        request.authUser!.role,
        idSchema.parse(request.params.id),
        updateLeadFollowUpRequestSchema.parse(request.validatedBody),
      );
      response.json({ followUp });
    },
  );

  router.post('/followups/:id/complete', requireCsrf, async (request, response) => {
    await service.completeFollowUp(
      request.authUser!.id,
      request.authUser!.role,
      idSchema.parse(request.params.id),
    );
    response.status(200).json({ status: 'completed' });
  });

  router.post('/followups/:id/cancel', requireCsrf, async (request, response) => {
    await service.cancelFollowUp(
      request.authUser!.id,
      request.authUser!.role,
      idSchema.parse(request.params.id),
    );
    response.status(200).json({ status: 'cancelled' });
  });

  // Base list & CRUD
  router.get('/', async (request, response) => {
    const filters = {
      executiveId:
        typeof request.query.executiveId === 'string' ? request.query.executiveId : undefined,
      status: typeof request.query.status === 'string' ? request.query.status : undefined,
      stage: typeof request.query.stage === 'string' ? request.query.stage : undefined,
      priority: typeof request.query.priority === 'string' ? request.query.priority : undefined,
      search: typeof request.query.search === 'string' ? request.query.search : undefined,
      scope:
        typeof request.query.scope === 'string' &&
        ['all', 'assigned', 'unassigned', 'mine'].includes(request.query.scope)
          ? (request.query.scope as 'all' | 'assigned' | 'unassigned' | 'mine')
          : undefined,
    };
    response.json({
      leads: await service.list(request.authUser!.id, request.authUser!.role, filters),
    });
  });

  router.get('/:id', async (request, response) =>
    response.json({
      lead: await service.get(
        request.authUser!.id,
        request.authUser!.role,
        idSchema.parse(request.params.id),
      ),
    }),
  );

  router.post(
    '/check-duplicate',
    requireCsrf,
    validateBody(checkLeadDuplicateRequestSchema),
    async (request, response) =>
      response.json(
        await service.checkDuplicates(checkLeadDuplicateRequestSchema.parse(request.validatedBody)),
      ),
  );

  router.post(
    '/manual',
    requireCsrf,
    validateBody(createManualLeadRequestSchema),
    async (request, response) =>
      response.status(201).json({
        lead: await service.createManual(
          request.authUser!.id,
          request.authUser!.role,
          createManualLeadRequestSchema.parse(request.validatedBody),
        ),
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
          request.authUser!.role,
          idSchema.parse(request.params.id),
          updateLeadRequestSchema.parse(request.validatedBody),
        ),
      }),
  );

  router.post(
    '/:id/assign',
    requireCsrf,
    validateBody(assignLeadRequestSchema),
    async (request, response) =>
      response.json({
        lead: await service.assign(
          request.authUser!.id,
          idSchema.parse(request.params.id),
          assignLeadRequestSchema.parse(request.validatedBody),
        ),
      }),
  );

  router.post(
    '/:id/reassign',
    requireCsrf,
    validateBody(assignLeadRequestSchema),
    async (request, response) =>
      response.json({
        lead: await service.assign(
          request.authUser!.id,
          idSchema.parse(request.params.id),
          assignLeadRequestSchema.parse(request.validatedBody),
        ),
      }),
  );

  router.post(
    '/:id/supporting-executives',
    requireCsrf,
    validateBody(addSupportingExecutiveRequestSchema),
    async (request, response) =>
      response.json({
        lead: await service.addSupportingExecutive(
          request.authUser!.id,
          request.authUser!.role,
          idSchema.parse(request.params.id),
          addSupportingExecutiveRequestSchema.parse(request.validatedBody),
        ),
      }),
  );

  router.post(
    '/:id/approve',
    requireCsrf,
    validateBody(approveLeadWorkRequestSchema.partial()),
    async (request, response) =>
      response.json({
        lead: await service.approveWork(
          request.authUser!.id,
          request.authUser!.role,
          idSchema.parse(request.params.id),
          (request.validatedBody as { note?: string })?.note,
        ),
      }),
  );

  router.post(
    '/:id/reject',
    requireCsrf,
    validateBody(rejectLeadWorkRequestSchema),
    async (request, response) =>
      response.json({
        lead: await service.rejectWork(
          request.authUser!.id,
          request.authUser!.role,
          idSchema.parse(request.params.id),
          (request.validatedBody as { reason: string }).reason,
        ),
      }),
  );

  router.get('/:id/activities', async (request, response) =>
    response.json({
      activities: await service.getActivities(
        request.authUser!.id,
        request.authUser!.role,
        idSchema.parse(request.params.id),
      ),
    }),
  );

  router.post(
    '/:id/activities',
    requireCsrf,
    validateBody(createLeadActivityRequestSchema),
    async (request, response) =>
      response.status(201).json({
        activity: await service.recordActivity(
          request.authUser!.id,
          request.authUser!.role,
          idSchema.parse(request.params.id),
          createLeadActivityRequestSchema.parse(request.validatedBody),
        ),
      }),
  );

  router.get('/:id/visits', async (request, response) =>
    response.json({
      visits: await service.getVisits(
        request.authUser!.id,
        request.authUser!.role,
        idSchema.parse(request.params.id),
      ),
    }),
  );

  router.post(
    '/:id/visits',
    requireCsrf,
    validateBody(recordLeadVisitRequestSchema),
    async (request, response) =>
      response.status(201).json({
        visit: await service.recordVisit(
          request.authUser!.id,
          request.authUser!.role,
          idSchema.parse(request.params.id),
          recordLeadVisitRequestSchema.parse(request.validatedBody),
        ),
      }),
  );

  router.get('/:id/assignments', async (request, response) =>
    response.json({
      assignments: await service.getAssignments(
        request.authUser!.id,
        request.authUser!.role,
        idSchema.parse(request.params.id),
      ),
    }),
  );

  router.get('/:id/followups', async (request, response) =>
    response.json({
      followUps: await service.getFollowUps(
        request.authUser!.id,
        request.authUser!.role,
        'all',
        idSchema.parse(request.params.id),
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
