import { logger } from '../../infrastructure/logging/logger.js';
import { NotificationService } from './notification.service.js';

export interface SchedulerHandle {
  stop: () => void;
}

export function startReminderScheduler(intervalMs = 30_000): SchedulerHandle {
  const service = new NotificationService();
  let running = false;

  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const result = await service.processReminders();
      if (result.visitsProcessed > 0 || result.followUpsProcessed > 0) {
        logger.info(result, 'Processed appointment reminders');
      }
    } catch (error: unknown) {
      logger.error({ err: error }, 'Reminder scheduler tick failed');
    } finally {
      running = false;
    }
  };

  void tick();
  const timer = setInterval(() => {
    void tick();
  }, intervalMs);
  timer.unref?.();

  return {
    stop: () => clearInterval(timer),
  };
}
