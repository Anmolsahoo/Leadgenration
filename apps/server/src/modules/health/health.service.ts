import type { HealthResponse } from '@leadsphere/contracts';
import { isMongoConnected } from '../../infrastructure/database/mongodb.js';
import { isRedisConnected } from '../../infrastructure/redis/redis.js';

export interface DependencyChecks {
  isDatabaseConnected(): boolean;
  isRedisConnected(): boolean;
}

const defaultChecks: DependencyChecks = {
  isDatabaseConnected: isMongoConnected,
  isRedisConnected,
};

export class HealthService {
  public constructor(private readonly checks: DependencyChecks = defaultChecks) {}

  public getHealth(): HealthResponse {
    const databaseConnected = this.checks.isDatabaseConnected();
    const redisConnected = this.checks.isRedisConnected();

    return {
      status: databaseConnected && redisConnected ? 'ok' : 'degraded',
      database: databaseConnected ? 'connected' : 'disconnected',
      redis: redisConnected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    };
  }
}
