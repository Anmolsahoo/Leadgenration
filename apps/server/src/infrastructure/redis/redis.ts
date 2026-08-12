import { Redis } from 'ioredis';
import { env } from '../../config/env.js';
import { logger } from '../logging/logger.js';

export const redis = new Redis(env.REDIS_URL, {
  enableReadyCheck: true,
  lazyConnect: true,
  maxRetriesPerRequest: null,
});

redis.on('error', (error: Error) => {
  logger.error({ err: error }, 'Redis connection error');
});

export async function connectRedis(): Promise<void> {
  if (redis.status === 'wait') {
    await redis.connect();
  }

  await redis.ping();
  logger.info('Redis connected');
}

export async function disconnectRedis(): Promise<void> {
  if (redis.status !== 'end') {
    await redis.quit();
  }
}

export function isRedisConnected(): boolean {
  return redis.status === 'ready';
}
