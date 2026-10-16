import {
  addActionPlanRequestSchema,
  checkInRequestSchema,
  checkOutRequestSchema,
  checkoutVisitRequestSchema,
  completeActionPlanRequestSchema,
  completeFieldVisitRequestSchema,
  createAccessCodeRequestSchema,
  createFieldExecutiveRequestSchema,
  createFieldVisitRequestSchema,
  createManagerRequestSchema,
  createTeamRequestSchema,
  rescheduleActionPlanRequestSchema,
  resetUserPasswordRequestSchema,
  setAccessCodeRequestSchema,
  startVisitRequestSchema,
  updateActiveVisitRequestSchema,
  updateManagerRequestSchema,
  updateTeamRequestSchema,
  uploadAttachmentRequestSchema,
  presignAttachmentUploadRequestSchema,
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
    requireRole('ADMIN', 'MANAGER'),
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

  router.patch(
    '/managers/:id',
    requireCsrf,
    requireAuth,
    requireRole('ADMIN'),
    validateBody(updateManagerRequestSchema),
    async (request, response) => {
      const manager = await service.updateManager(
        String(request.params.id),
        updateManagerRequestSchema.parse(request.body),
      );
      response.json({ manager });
    },
  );

  router.post(
    '/managers/:id/disable',
    requireCsrf,
    requireAuth,
    requireRole('ADMIN'),
    async (request, response) => {
      const manager = await service.disableManager(String(request.params.id));
      response.json({ manager });
    },
  );

  // ─── Teams ────────────────────────────────────────────────────────────────

  router.post(
    '/teams',
    requireCsrf,
    requireAuth,
    requireRole('ADMIN', 'MANAGER'),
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
    requireRole('ADMIN', 'MANAGER', 'MEMBER'),
    async (request, response) => {
      const teams = await service.listTeams(request.authUser!.id, request.authUser!.role);
      response.json({ teams });
    },
  );

  router.patch(
    '/teams/:id',
    requireCsrf,
    requireAuth,
    requireRole('ADMIN', 'MANAGER'),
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
    requireRole('ADMIN', 'MANAGER'),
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
    requireRole('ADMIN', 'MANAGER'),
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
    requireRole('ADMIN', 'MANAGER'),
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
    requireRole('ADMIN', 'MANAGER', 'MEMBER'),
    async (request, response) => {
      const stats = await service.getFieldVisitStats(request.authUser!.id, request.authUser!.role);
      response.json({ stats });
    },
  );

  router.get(
    '/field-visits/date-stats',
    requireAuth,
    requireRole('ADMIN', 'MANAGER', 'MEMBER'),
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
    requireRole('ADMIN', 'MANAGER', 'MEMBER'),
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
    requireRole('ADMIN', 'MANAGER', 'MEMBER'),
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
    requireRole('ADMIN', 'MANAGER', 'MEMBER'),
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

  router.post(
    '/field-visits/cleanup-duplicates',
    requireCsrf,
    requireAuth,
    async (_request, response) => {
      const result = await service.cleanupDuplicateVisits();
      response.status(200).json({ success: true, ...result });
    },
  );

  router.post(
    '/field-visits/start',
    requireCsrf,
    requireAuth,
    requireRole('USER', 'ADMIN', 'EXECUTIVE', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE'),
    validateBody(startVisitRequestSchema),
    async (request, response) => {
      const visit = await service.startVisit(
        startVisitRequestSchema.parse(request.body),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.status(201).json({ visit });
    },
  );

  router.patch(
    '/field-visits/:id/active',
    requireCsrf,
    requireAuth,
    requireRole('USER', 'ADMIN', 'EXECUTIVE', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE'),
    validateBody(updateActiveVisitRequestSchema),
    async (request, response) => {
      const visit = await service.updateActiveVisit(
        String(request.params.id),
        updateActiveVisitRequestSchema.parse(request.body),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.json({ visit });
    },
  );

  router.post(
    '/field-visits/:id/checkout',
    requireCsrf,
    requireAuth,
    requireRole('USER', 'ADMIN', 'EXECUTIVE', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE'),
    validateBody(checkoutVisitRequestSchema),
    async (request, response) => {
      const visit = await service.checkoutVisit(
        String(request.params.id),
        checkoutVisitRequestSchema.parse(request.body),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.json({ visit });
    },
  );

  router.post(
    '/field-visits/:id/connect-lead',
    requireCsrf,
    requireAuth,
    requireRole('USER', 'ADMIN', 'EXECUTIVE', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE'),
    validateBody(z.object({ leadId: z.string().min(1) })),
    async (request, response) => {
      const { leadId } = request.body as { leadId: string };
      const visit = await service.connectVisitToLead(
        String(request.params.id),
        leadId,
        request.authUser!.id,
        request.authUser!.role,
      );
      response.json({ visit });
    },
  );

  router.post(
    '/field-visits/:id/convert-to-lead',
    requireCsrf,
    requireAuth,
    requireRole('USER', 'ADMIN', 'EXECUTIVE', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE'),
    async (request, response) => {
      const result = await service.convertVisitToSavedLead(
        String(request.params.id),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.json(result);
    },
  );

  router.get(
    '/field-visits/:id/attachments',
    requireAuth,
    requireRole('USER', 'ADMIN', 'EXECUTIVE', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE'),
    async (request, response) => {
      const attachments = await service.listVisitAttachments(
        String(request.params.id),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.json({ attachments });
    },
  );

  router.post(
    '/field-visits/:id/attachments/presign-upload',
    requireCsrf,
    requireAuth,
    requireRole('USER', 'ADMIN', 'EXECUTIVE', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE'),
    validateBody(presignAttachmentUploadRequestSchema),
    async (request, response) => {
      const result = await service.presignAttachmentUpload(
        String(request.params.id),
        presignAttachmentUploadRequestSchema.parse(request.body),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.json(result);
    },
  );

  router.post(
    '/field-visits/:id/attachments',
    requireCsrf,
    requireAuth,
    requireRole('USER', 'ADMIN', 'EXECUTIVE', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE'),
    validateBody(uploadAttachmentRequestSchema),
    async (request, response) => {
      const attachment = await service.addVisitAttachment(
        String(request.params.id),
        uploadAttachmentRequestSchema.parse(request.body),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.status(201).json({ attachment });
    },
  );

  router.get(
    '/field-visits/:id/attachments/:attachmentId',
    requireAuth,
    requireRole('USER', 'ADMIN', 'EXECUTIVE', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE'),
    async (request, response) => {
      const attachment = await service.getVisitAttachment(
        String(request.params.id),
        String(request.params.attachmentId),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.json({ attachment });
    },
  );

  router.delete(
    '/field-visits/:id/attachments/:attachmentId',
    requireCsrf,
    requireAuth,
    requireRole('USER', 'ADMIN', 'EXECUTIVE', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE'),
    async (request, response) => {
      await service.deleteVisitAttachment(
        String(request.params.id),
        String(request.params.attachmentId),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.json({ success: true, message: 'Attachment deleted.' });
    },
  );

  router.get('/storage/file/*key', async (request, response) => {
    const rawKey = request.params.key;
    const key = Array.isArray(rawKey) ? rawKey.join('/') : String(rawKey || '');
    const file = await service.getStorageFile(key);
    if (!file) {
      response.status(404).send('File not found');
      return;
    }
    response.setHeader('Cache-Control', 'public, max-age=86400');
    response.send(file);
  });

  router.put('/storage/upload', async (request, response) => {
    const key = String(request.query.key || '');
    if (!key) {
      response.status(400).send('Missing key');
      return;
    }
    const chunks: Buffer[] = [];
    request.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
    request.on('end', async () => {
      try {
        const buffer = Buffer.concat(chunks);
        const mimeType = request.headers['content-type'] || 'application/octet-stream';
        const res = await service.uploadStorageBuffer(key, buffer, mimeType);
        response.json({ success: true, ...res });
      } catch (err) {
        response.status(500).send(err instanceof Error ? err.message : 'Upload failed');
      }
    });
  });

  // ─── Action Plans & Follow-ups ─────────────────────────────────────────────

  router.post(
    '/field-visits/:id/actions',
    requireCsrf,
    requireAuth,
    requireRole('USER', 'ADMIN', 'EXECUTIVE', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE'),
    validateBody(addActionPlanRequestSchema),
    async (request, response) => {
      const visit = await service.addActionPlan(
        String(request.params.id),
        addActionPlanRequestSchema.parse(request.body),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.status(201).json({ visit });
    },
  );

  router.patch(
    '/field-visits/:id/actions/:actionId/complete',
    requireCsrf,
    requireAuth,
    requireRole('USER', 'ADMIN', 'EXECUTIVE', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE'),
    validateBody(completeActionPlanRequestSchema),
    async (request, response) => {
      const visit = await service.completeActionPlan(
        String(request.params.id),
        String(request.params.actionId),
        completeActionPlanRequestSchema.parse(request.body),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.json({ visit });
    },
  );

  router.patch(
    '/field-visits/:id/actions/:actionId/reschedule',
    requireCsrf,
    requireAuth,
    requireRole('USER', 'ADMIN', 'EXECUTIVE', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE'),
    validateBody(rescheduleActionPlanRequestSchema),
    async (request, response) => {
      const visit = await service.rescheduleActionPlan(
        String(request.params.id),
        String(request.params.actionId),
        rescheduleActionPlanRequestSchema.parse(request.body),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.json({ visit });
    },
  );

  router.get(
    '/field-visits',
    requireAuth,
    requireRole('ADMIN', 'MANAGER', 'MEMBER'),
    async (request, response) => {
      const { status, date, executiveId, managerId, teamId, leadId, search } =
        request.query as Record<string, string | undefined>;
      const filters: {
        status?: string;
        date?: string;
        executiveId?: string;
        managerId?: string;
        teamId?: string;
        leadId?: string;
        search?: string;
      } = {};
      if (status) filters.status = status;
      if (date) filters.date = date;
      if (executiveId) filters.executiveId = executiveId;
      if (managerId) filters.managerId = managerId;
      if (teamId) filters.teamId = teamId;
      if (leadId) filters.leadId = leadId;
      if (search) filters.search = search;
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
    requireRole('ADMIN', 'MANAGER', 'MEMBER', 'USER', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE', 'EXECUTIVE'),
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
    requireRole('MEMBER'),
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
    requireRole('ADMIN', 'MANAGER'),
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
    requireRole('ADMIN', 'MANAGER'),
    async (request, response) => {
      const visit = await service.cancelFieldVisit(
        String(request.params.id),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.json({ visit });
    },
  );

  router.delete(
    '/field-visits/:id',
    requireCsrf,
    requireAuth,
    requireRole('ADMIN', 'MANAGER', 'MEMBER', 'USER', 'LEAD_EXECUTIVE_MANAGER', 'FIELD_EXECUTIVE', 'EXECUTIVE'),
    async (request, response) => {
      const result = await service.hideVisitFromVisitsList(
        String(request.params.id),
        request.authUser!.id,
        request.authUser!.role,
      );
      response.json(result);
    },
  );

  // ─── Attendance (Global Check-In / Check-Out) ───────────────────────────

  router.get(
    '/attendance/current',
    requireAuth,
    async (request, response) => {
      const attendance = await service.getCurrentAttendance(request.authUser!.id);
      response.json({ attendance });
    },
  );

  router.post(
    '/attendance/check-in',
    requireCsrf,
    requireAuth,
    validateBody(checkInRequestSchema),
    async (request, response) => {
      const body = checkInRequestSchema.parse(request.body);
      const attendance = await service.checkInAttendance(request.authUser!.id, body.notes);
      response.status(201).json({ attendance });
    },
  );

  router.post(
    '/attendance/check-out',
    requireCsrf,
    requireAuth,
    validateBody(checkOutRequestSchema),
    async (request, response) => {
      const body = checkOutRequestSchema.parse(request.body);
      const attendance = await service.checkOutAttendance(request.authUser!.id, body.notes);
      response.json({ attendance });
    },
  );

  router.get(
    '/attendance/history',
    requireAuth,
    async (request, response) => {
      const history = await service.getAttendanceHistory(
        request.authUser!.id,
        request.authUser!.role,
      );
      response.json({ history });
    },
  );

  return router;
}
