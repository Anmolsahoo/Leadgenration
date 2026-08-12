import pino from 'pino';
import { env } from '../../config/env.js';

export const logger = pino({
  level: env.LOG_LEVEL,
  base: {
    service: 'leadsphere-server',
    environment: env.NODE_ENV,
  },
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers.set-cookie',
      '*.password',
      '*.passwordHash',
      '*.token',
      '*.tokenHash',
      '*.JWT_ACCESS_SECRET',
      '*.JWT_REFRESH_SECRET',
      '*.GOOGLE_MAPS_SERVER_API_KEY',
    ],
    censor: '[REDACTED]',
  },
});
