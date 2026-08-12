import { createServer } from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectMongo, disconnectMongo } from './infrastructure/database/mongodb.js';
import { logger } from './infrastructure/logging/logger.js';
import { closeQueues } from './infrastructure/queues/queues.js';
import { connectRedis, disconnectRedis } from './infrastructure/redis/redis.js';

async function bootstrap(): Promise<void> {
  await Promise.all([connectMongo(), connectRedis()]);

  const server = createServer(createApp());
  server.listen(env.API_PORT, () => {
    logger.info({ port: env.API_PORT }, 'LeadSphere API listening');
  });

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'API shutdown started');

    const closeError = await new Promise<Error | undefined>((resolveClose) => {
      server.close((error) => resolveClose(error));
    });
    if (closeError) logger.error({ err: closeError }, 'HTTP server close failed');
    await Promise.allSettled([closeQueues(), disconnectMongo(), disconnectRedis()]);
    process.exit(closeError ? 1 : 0);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

bootstrap().catch((error: unknown) => {
  logger.fatal({ err: error }, 'API startup failed');
  process.exit(1);
});
