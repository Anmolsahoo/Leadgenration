import { connectMongo, disconnectMongo } from './infrastructure/database/mongodb.js';
import { logger } from './infrastructure/logging/logger.js';
import { closeQueues, queueEvents } from './infrastructure/queues/queues.js';
import { connectRedis, disconnectRedis } from './infrastructure/redis/redis.js';
import { createSearchWorker } from './modules/searches/search.worker.js';
import {
  createFieldVisitStatusWorker,
  FIELD_VISIT_STATUS_QUEUE,
} from './modules/field-ops/field-visit-status.worker.js';
import { Queue } from 'bullmq';
import { env } from './config/env.js';

async function bootstrapWorker(): Promise<void> {
  await Promise.all([
    connectMongo(),
    connectRedis(),
    ...queueEvents.map(async (events) => events.waitUntilReady()),
  ]);
  logger.info('LeadSphere worker infrastructure ready');
  const searchWorker = createSearchWorker();
  await searchWorker.waitUntilReady();

  // Field visit auto-pending: schedule repeatable job every 5 minutes
  const fieldVisitQueue = new Queue(FIELD_VISIT_STATUS_QUEUE, {
    connection: { url: env.REDIS_URL },
  });
  await fieldVisitQueue.add(
    'transition-overdue',
    {},
    { repeat: { every: 5 * 60_000 }, jobId: 'field-visit-status-recurring' },
  );
  const fieldVisitWorker = createFieldVisitStatusWorker();
  await fieldVisitWorker.waitUntilReady();
  logger.info('Field visit status worker ready');

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Worker shutdown started');
    await Promise.allSettled([
      searchWorker.close(),
      fieldVisitWorker.close(),
      fieldVisitQueue.close(),
      closeQueues(),
      disconnectMongo(),
      disconnectRedis(),
    ]);
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

bootstrapWorker().catch((error: unknown) => {
  logger.fatal({ err: error }, 'Worker startup failed');
  process.exit(1);
});
