import { Worker } from 'bullmq';
import { env } from '../../config/env.js';
import { logger } from '../../infrastructure/logging/logger.js';
import { NotificationService } from './notification.service.js';

export const REMINDER_QUEUE = 'appointment-reminders';

export function createReminderWorker(): Worker {
  const connection = { url: env.REDIS_URL };
  const service = new NotificationService();

  const worker = new Worker(
    REMINDER_QUEUE,
    async (_job) => {
      const result = await service.processReminders();
      if (result.visitsProcessed > 0 || result.followUpsProcessed > 0) {
        logger.info(result, 'Processed appointment reminders');
      }
    },
    { connection },
  );

  worker.on('failed', (_job, error) => {
    logger.error({ err: error }, 'Reminder worker job failed');
  });

  return worker;
}
