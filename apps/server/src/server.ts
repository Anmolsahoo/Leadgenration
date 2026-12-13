import { createServer, type Server } from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectMongo, disconnectMongo } from './infrastructure/database/mongodb.js';
import { logger } from './infrastructure/logging/logger.js';
import { closeQueues } from './infrastructure/queues/queues.js';
import { startFieldVisitStatusScheduler } from './modules/field-ops/field-visit-status.worker.js';
import { startReminderScheduler } from './modules/notifications/reminder.worker.js';
import { startSearchWorker } from './modules/searches/search.worker.js';

function listenWithPortFallback(
  httpServer: Server,
  initialPort: number,
  maxRetries = 10,
): Promise<number> {
  return new Promise((resolve, reject) => {
    let currentPort = initialPort;
    let attempts = 0;

    const tryListen = () => {
      const onError = (err: NodeJS.ErrnoException) => {
        httpServer.off('error', onError);
        if (err.code === 'EADDRINUSE' && attempts < maxRetries) {
          attempts++;
          currentPort++;
          logger.warn(
            { occupiedPort: currentPort - 1, nextPort: currentPort },
            `Port ${currentPort - 1} in use. Automatically falling back to port ${currentPort}...`,
          );
          tryListen();
        } else {
          reject(err);
        }
      };

      httpServer.once('error', onError);
      httpServer.listen(currentPort, () => {
        httpServer.off('error', onError);
        resolve(currentPort);
      });
    };

    tryListen();
  });
}

async function bootstrap(): Promise<void> {
  await connectMongo();
  await startSearchWorker();
  const fieldVisitScheduler = startFieldVisitStatusScheduler();
  const reminderScheduler = startReminderScheduler();
  logger.info('LeadSphere in-process workers and schedulers ready');

  const server = createServer(createApp());
  const boundPort = await listenWithPortFallback(server, env.API_PORT);
  logger.info({ port: boundPort }, `LeadSphere API listening on port ${boundPort}`);

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'API shutdown started');

    fieldVisitScheduler.stop();
    reminderScheduler.stop();

    const closeError = await new Promise<Error | undefined>((resolveClose) => {
      server.close((error) => resolveClose(error));
    });
    if (closeError) logger.error({ err: closeError }, 'HTTP server close failed');
    await Promise.allSettled([closeQueues(), disconnectMongo()]);
    process.exit(closeError ? 1 : 0);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

bootstrap().catch((error: unknown) => {
  logger.fatal({ err: error }, 'API startup failed');
  process.exit(1);
});
