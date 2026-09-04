import {
  completeFieldVisitRequestSchema,
  createAccessCodeRequestSchema,
  createFieldExecutiveRequestSchema,
  createFieldVisitRequestSchema,
  createManagerRequestSchema,
  createTeamRequestSchema,
  resetUserPasswordRequestSchema,
  setAccessCodeRequestSchema,
  updateTeamRequestSchema,
} from '@leadsphere/contracts';
import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../../shared/middleware/validate.js';
import { createRequireAuth, requireRole } from '../auth/auth.middleware.js';
import type { AuthService } from '../auth/auth.service.js';
import { requireCsrf } from '../auth/csrf.middleware.js';
import { AppError } from '../../shared/errors/app-error.js';
import { FieldOpsService } from './field-ops.service.js';

export function createFieldOpsRouter(authService: AuthService): Router {
  const router = Router();
  const requireAuth = createRequireAuth(authService);
  const service = new FieldOpsService();

  // ─── Reset Password (Admin / Manager) ─────────────────────────────────────

  router.post(
    '/users/:id/reset-password',
    requireCsrf,
    requireAuth,
    requireRole('ADMIN', 'LEAD_EXECUTIVE_MANAGER'),
    validateBody(resetUserPasswordRequestSchema),
    async (request, response) => {
      await service.resetUserPassword(
        String(request.params.id),
        (request.validatedBody as { newPassword: string }).newPassword,
        request.authUser!.id,
        request.authUser!.role,
      );
      response.status(200).json({ success: true, message: 'Password updated successfully.' });
    },
  );

  // ─── Managers ─────────────────────────────────────────────────────────────

  router.post(
    '/managers',
    requireCsrf,
    requireAuth,
    requireRole('ADMIN'),
    validateBody(createManagerRequestSchema),
    async (request, response) => {
      const result = await service.createManager(
        createManagerRequestSchema.parse(request.body),
        request.authUser!.id,
      );
      response.status(201).json({ manager: result, rawCode: result.rawCode });
    },
  );

  router.get('/managers', requireAuth, requireRole('ADMIN'), async (_request, response) => {
    const managers = await service.listManagers();
    response.json({ managers });
  });

  router.get('/managers/:id', requireAuth, requireRole('ADMIN'), async (request, response) => {
    const manager = await service.getManager(String(request.params.id));
    response.json({ manager });
  });

  // ─── Teams ────────────────────────────────────────────────────────────────

  router.post(
    '/teams',
    requireCsrf,
    requireAuth,
    requireRole('ADMIN', 'LEAD_EXECUTIVE_MANAGER'),
    validateBody(createTeamRequestSchema),
    async (request, response) => {
      const team = await service.createTeam(
        createTeamRequestSchema.parse(request.body),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.status(201).json({ team });
    },
  );

  router.get(
    '/teams',
    requireAuth,
    requireRole('ADMIN', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE', 'EXECUTIVE'),
    async (request, response) => {
      const teams = await service.listTeams(request.authUser!.id, request.authUser!.role);
      response.json({ teams });
    },
  );

  router.patch(
    '/teams/:id',
    requireCsrf,
    requireAuth,
    requireRole('ADMIN', 'LEAD_EXECUTIVE_MANAGER'),
    validateBody(updateTeamRequestSchema),
    async (request, response) => {
      const team = await service.updateTeam(
        String(request.params.id),
        updateTeamRequestSchema.parse(request.body),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.json({ team });
    },
  );

  router.post(
    '/teams/:id/executives',
    requireCsrf,
    requireAuth,
    requireRole('ADMIN', 'LEAD_EXECUTIVE_MANAGER'),
    validateBody(createFieldExecutiveRequestSchema),
    async (request, response) => {
      const result = await service.addExecutiveToTeam(
        String(request.params.id),
        createFieldExecutiveRequestSchema.parse(request.body),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.status(201).json(result);
    },
  );

  router.delete(
    '/teams/:teamId/executives/:userId',
    requireCsrf,
    requireAuth,
    requireRole('ADMIN', 'LEAD_EXECUTIVE_MANAGER'),
    async (request, response) => {
      await service.removeExecutiveFromTeam(
        String(request.params.teamId),
        String(request.params.userId),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.status(204).send();
    },
  );

  router.get(
    '/executives',
    requireAuth,
    requireRole('ADMIN', 'LEAD_EXECUTIVE_MANAGER'),
    async (request, response) => {
      const executives = await service.listExecutives(request.authUser!.id, request.authUser!.role);
      response.json({ executives });
    },
  );

  // ─── Access Codes ─────────────────────────────────────────────────────────

  router.post(
    '/access-codes',
    requireCsrf,
    requireAuth,
    requireRole('ADMIN'),
    validateBody(createAccessCodeRequestSchema),
    async (request, response) => {
      const result = await service.createAccessCode(
        createAccessCodeRequestSchema.parse(request.body),
        request.authUser!.id,
      );
      response.status(201).json({ accessCode: result });
    },
  );

  router.get('/access-codes', requireAuth, requireRole('ADMIN'), async (_request, response) => {
    const accessCodes = await service.listAccessCodes();
    response.json({ accessCodes });
  });

  router.post(
    '/access-codes/:id/regenerate',
    requireCsrf,
    requireAuth,
    requireRole('ADMIN'),
    async (request, response) => {
      const result = await service.regenerateAccessCode(
        String(request.params.id),
        request.authUser!.id,
      );
      response.json({ accessCode: result });
    },
  );

  router.patch(
    '/access-codes/:id/set-code',
    requireCsrf,
    requireAuth,
    requireRole('ADMIN'),
    validateBody(setAccessCodeRequestSchema),
    async (request, response) => {
      const result = await service.setFixedAccessCode(
        String(request.params.id),
        (request.validatedBody as { accessCode: string }).accessCode,
      );
      response.json({ accessCode: result });
    },
  );

  router.patch(
    '/access-codes/:id',
    requireCsrf,
    requireAuth,
    requireRole('ADMIN'),
    validateBody(z.object({ status: z.enum(['ACTIVE', 'REVOKED']) })),
    async (request, response) => {
      const result = await service.updateAccessCodeStatus(
        String(request.params.id),
        (request.validatedBody as { status: 'ACTIVE' | 'REVOKED' }).status,
      );
      response.json({ accessCode: result });
    },
  );

  // ─── Field Visits ─────────────────────────────────────────────────────────

  router.get(
    '/field-visits/stats',
    requireAuth,
<<<<<<< HEAD
    requireRole('ADMIN', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE', 'EXECUTIVE'),
=======
    requireRole('USER', 'ADMIN', 'EXECUTIVE', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE'),
>>>>>>> e2e0d97 (change in find lead toast msg)
    async (request, response) => {
      const stats = await service.getFieldVisitStats(request.authUser!.id, request.authUser!.role);
      response.json({ stats });
    },
  );

  router.get(
    '/field-visits/date-stats',
    requireAuth,
    requireRole('ADMIN', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE', 'EXECUTIVE'),
    async (request, response) => {
      const { date, executiveId, teamId } = request.query as Record<string, string | undefined>;
      if (!date) throw new AppError(400, 'INVALID_DATE', 'date is required.');
      const stats = await service.getDateStats(date, request.authUser!.id, request.authUser!.role, {
        ...(executiveId ? { executiveId } : {}),
        ...(teamId ? { teamId } : {}),
      });
      response.json(stats);
    },
  );

  router.get(
    '/field-visits/month-summary',
    requireAuth,
    requireRole('ADMIN', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE', 'EXECUTIVE'),
    async (request, response) => {
      const { year, month, executiveId, teamId } = request.query as Record<
        string,
        string | undefined
      >;
      const parsedYear = Number(year);
      const parsedMonth = Number(month);
      if (
        !Number.isInteger(parsedYear) ||
        !Number.isInteger(parsedMonth) ||
        parsedMonth < 1 ||
        parsedMonth > 12
      )
        throw new AppError(400, 'INVALID_MONTH', 'Valid year and month are required.');
      const summary = await service.getMonthSummary(
        parsedYear,
        parsedMonth,
        request.authUser!.id,
        request.authUser!.role,
        {
          ...(executiveId ? { executiveId } : {}),
          ...(teamId ? { teamId } : {}),
        },
      );
      response.json(summary);
    },
  );

  router.get(
    '/activity-logs',
    requireAuth,
    requireRole('ADMIN', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE', 'EXECUTIVE'),
    async (request, response) => {
      const { date, executiveId } = request.query as Record<string, string | undefined>;
      if (!date) throw new AppError(400, 'INVALID_DATE', 'date is required.');
      const logs = await service.listActivityLogs(
        date,
        request.authUser!.id,
        request.authUser!.role,
        executiveId ? { executiveId } : undefined,
      );
      response.json({ logs });
    },
  );

  router.post(
    '/field-visits',
    requireCsrf,
    requireAuth,
    requireRole('USER', 'ADMIN', 'EXECUTIVE', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE'),
    validateBody(createFieldVisitRequestSchema),
    async (request, response) => {
      const visit = await service.createFieldVisit(
        createFieldVisitRequestSchema.parse(request.body),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.status(201).json({ visit });
    },
  );

  router.get(
    '/field-visits',
    requireAuth,
<<<<<<< HEAD
    requireRole('ADMIN', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE', 'EXECUTIVE'),
=======
    requireRole('USER', 'ADMIN', 'EXECUTIVE', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE'),
>>>>>>> e2e0d97 (change in find lead toast msg)
    async (request, response) => {
      const { status, date, executiveId, managerId, teamId } = request.query as Record<
        string,
        string | undefined
      >;
      const filters: {
        status?: string;
        date?: string;
        executiveId?: string;
        managerId?: string;
        teamId?: string;
      } = {};
      if (status) filters.status = status;
      if (date) filters.date = date;
      if (executiveId) filters.executiveId = executiveId;
      if (managerId) filters.managerId = managerId;
      if (teamId) filters.teamId = teamId;
      const visits = await service.listFieldVisits(
        request.authUser!.id,
        request.authUser!.role,
        filters,
      );
      response.json({ visits });
    },
  );

  router.get(
    '/field-visits/:id',
    requireAuth,
    requireRole('ADMIN', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE', 'EXECUTIVE'),
    async (request, response) => {
      const visit = await service.getFieldVisit(
        String(request.params.id),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.json({ visit });
    },
  );

  router.post(
    '/field-visits/:id/complete',
    requireCsrf,
    requireAuth,
    requireRole('FIELD_EXECUTIVE'),
    validateBody(completeFieldVisitRequestSchema),
    async (request, response) => {
      const visit = await service.completeFieldVisit(
        String(request.params.id),
        completeFieldVisitRequestSchema.parse(request.body),
        request.authUser!.id,
      );
      response.json({ visit });
    },
  );

  router.post(
    '/field-visits/:id/approve',
    requireCsrf,
    requireAuth,
    requireRole('ADMIN', 'LEAD_EXECUTIVE_MANAGER'),
    async (request, response) => {
      const visit = await service.approveFieldVisit(
        String(request.params.id),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.json({ visit });
    },
  );

  router.post(
    '/field-visits/:id/cancel',
    requireCsrf,
    requireAuth,
    requireRole('ADMIN', 'LEAD_EXECUTIVE_MANAGER'),
    async (request, response) => {
      const visit = await service.cancelFieldVisit(
        String(request.params.id),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.json({ visit });
    },
  );

  return router;
}
