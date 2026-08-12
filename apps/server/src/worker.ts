import { connectMongo, disconnectMongo } from './infrastructure/database/mongodb.js';
import { logger } from './infrastructure/logging/logger.js';
import { closeQueues, queueEvents } from './infrastructure/queues/queues.js';
import { connectRedis, disconnectRedis } from './infrastructure/redis/redis.js';
import { createSearchWorker } from './modules/searches/search.worker.js';

async function bootstrapWorker(): Promise<void> {
  await Promise.all([
    connectMongo(),
    connectRedis(),
    ...queueEvents.map(async (events) => events.waitUntilReady()),
  ]);
  logger.info('LeadSphere worker infrastructure ready');
  const searchWorker = createSearchWorker();
  await searchWorker.waitUntilReady();

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Worker shutdown started');
    await Promise.allSettled([
      searchWorker.close(),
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
