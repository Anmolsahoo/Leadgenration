import { logger } from '../../infrastructure/logging/logger.js';
import { FieldOpsService } from './field-ops.service.js';

export interface SchedulerHandle {
  stop: () => void;
}

export function startFieldVisitStatusScheduler(intervalMs = 5 * 60_000): SchedulerHandle {
  const service = new FieldOpsService();
  let running = false;

  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const count = await service.transitionOverdueVisitsToPending();
      if (count > 0) {
        logger.info({ count }, 'Transitioned overdue field visits to PENDING');
      }
    } catch (error: unknown) {
      logger.error({ err: error }, 'Field visit status scheduler tick failed');
    } finally {
      running = false;
    }
  };

  const timer = setInterval(() => {
    void tick();
  }, intervalMs);
  timer.unref?.();

  return {
    stop: () => clearInterval(timer),
  };
}
