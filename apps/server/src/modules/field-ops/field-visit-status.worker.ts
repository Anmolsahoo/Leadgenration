import { Worker } from 'bullmq';
import { env } from '../../config/env.js';
import { logger } from '../../infrastructure/logging/logger.js';
import { FieldOpsService } from './field-ops.service.js';

const FIELD_VISIT_STATUS_QUEUE = 'field-visit-status';

export function createFieldVisitStatusWorker(): Worker {
  const connection = { url: env.REDIS_URL };
  const service = new FieldOpsService();

  const worker = new Worker(
    FIELD_VISIT_STATUS_QUEUE,
    async (_job) => {
      const count = await service.transitionOverdueVisitsToPending();
      if (count > 0) {
        logger.info({ count }, 'Transitioned overdue field visits to PENDING');
      }
    },
    { connection },
  );

  worker.on('failed', (_job, error) => {
    logger.error({ err: error }, 'Field visit status worker job failed');
  });

  return worker;
}

export { FIELD_VISIT_STATUS_QUEUE };
