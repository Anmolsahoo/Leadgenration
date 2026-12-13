import type { HealthResponse } from '@leadsphere/contracts';
import { isMongoConnected } from '../../infrastructure/database/mongodb.js';

export interface DependencyChecks {
  isDatabaseConnected(): boolean;
}

const defaultChecks: DependencyChecks = {
  isDatabaseConnected: isMongoConnected,
};

export class HealthService {
  public constructor(private readonly checks: DependencyChecks = defaultChecks) {}

  public getHealth(): HealthResponse {
    const databaseConnected = this.checks.isDatabaseConnected();

    return {
      status: databaseConnected ? 'ok' : 'degraded',
      database: databaseConnected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    };
  }
}
