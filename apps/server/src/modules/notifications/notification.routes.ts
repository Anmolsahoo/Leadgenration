import { Router } from 'express';
import { createRequireAuth } from '../auth/auth.middleware.js';
import type { AuthService } from '../auth/auth.service.js';
import { requireCsrf } from '../auth/csrf.middleware.js';
import { NotificationService } from './notification.service.js';

export function createNotificationRouter(authService: AuthService): Router {
  const router = Router();
  const requireAuth = createRequireAuth(authService);
  const service = new NotificationService();

  router.get('/', requireAuth, async (request, response) => {
    const result = await service.listNotifications(request.authUser!.id);
    response.json(result);
  });

  router.patch('/:id/read', requireCsrf, requireAuth, async (request, response) => {
    const success = await service.markAsRead(String(request.params.id), request.authUser!.id);
    response.json({ success });
  });

  router.post('/mark-all-read', requireCsrf, requireAuth, async (request, response) => {
    const count = await service.markAllAsRead(request.authUser!.id);
    response.json({ success: true, count });
  });

  router.delete('/clear-all', requireCsrf, requireAuth, async (request, response) => {
    const count = await service.clearAllNotifications(request.authUser!.id);
    response.json({ success: true, count });
  });

  router.post('/clear-all', requireCsrf, requireAuth, async (request, response) => {
    const count = await service.clearAllNotifications(request.authUser!.id);
    response.json({ success: true, count });
  });

  router.delete('/:id', requireCsrf, requireAuth, async (request, response) => {
    const success = await service.deleteNotification(String(request.params.id), request.authUser!.id);
    response.json({ success });
  });

  router.post('/trigger-reminders', requireCsrf, requireAuth, async (_request, response) => {
    const result = await service.processReminders();
    response.json({ success: true, ...result });
  });

  router.post('/test-reminder', requireCsrf, requireAuth, async (request, response) => {
    const type = request.body?.type === '30M' ? 'VISIT_REMINDER_30M' : 'VISIT_REMINDER_1H';
    const is30m = type === 'VISIT_REMINDER_30M';
    await service.createNotification({
      userId: request.authUser!.id,
      type,
      title: is30m ? '🚨 30-Min Reminder: Visit with Test Client' : '⏰ 1-Hour Reminder: Visit with Test Client',
      body: is30m ? 'Your visit with Test Client starts in 30 minutes! Please prepare to check-in.' : 'Upcoming visit scheduled in 1 hour with Test Client. Tap to view location.',
      clientName: 'Test Client',
      scheduledAt: new Date(Date.now() + (is30m ? 30 : 60) * 60_000),
    });
    response.json({ success: true, message: 'Test reminder created successfully.' });
  });

  router.get('/vapid-public-key', requireAuth, (_request, response) => {
    response.json({ publicKey: service.getVapidPublicKey() });
  });

  router.post('/push-subscribe', requireCsrf, requireAuth, async (request, response) => {
    const sub = request.body?.subscription;
    const deviceType = request.body?.deviceType;
    const userAgent = request.headers['user-agent'];
    const success = await service.subscribeToPush(request.authUser!.id, sub, deviceType, userAgent);
    response.json({ success });
  });

  router.post('/push-unsubscribe', requireCsrf, requireAuth, async (request, response) => {
    const endpoint = request.body?.endpoint;
    const success = await service.unsubscribeFromPush(request.authUser!.id, endpoint);
    response.json({ success });
  });

  router.post('/test-push', requireCsrf, requireAuth, async (request, response) => {
    const type = request.body?.type === '30M' ? 'VISIT_REMINDER_30M' : 'VISIT_REMINDER_1H';
    const is30m = type === 'VISIT_REMINDER_30M';
    const title = is30m ? '🚨 30-Min Reminder: Visit with Test Client' : '⏰ 1-Hour Reminder: Visit with Test Client';
    const body = is30m
      ? 'Your visit with Test Client starts in 30 minutes! Please prepare to check-in.'
      : 'Upcoming visit scheduled in 1 hour with Test Client. Tap to view location.';
    const sentCount = await service.sendPushToUser(request.authUser!.id, {
      title,
      body,
      type,
      data: { url: '/field-ops' },
    });
    response.json({ success: true, sentCount, message: `Dispatched push to ${sentCount} device(s).` });
  });

  return router;
}
