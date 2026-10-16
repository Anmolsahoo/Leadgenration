import { randomUUID } from 'node:crypto';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { ensureMongoConnected } from './infrastructure/database/mongodb.js';
import { logger } from './infrastructure/logging/logger.js';
import { createAuthModule } from './modules/auth/auth.module.js';
import type { AuthService } from './modules/auth/auth.service.js';
import { createHealthRouter } from './modules/health/health.routes.js';
import { HealthService } from './modules/health/health.service.js';
import { errorHandler } from './shared/middleware/error-handler.js';
import { notFoundHandler } from './shared/middleware/not-found.js';
import { createLocationRouter } from './modules/locations/location.routes.js';
import { LocationService } from './modules/locations/location.service.js';
import { createSearchRouter } from './modules/searches/search.routes.js';
import { SearchService } from './modules/searches/search.service.js';
import { createLeadRouter } from './modules/leads/lead.routes.js';
import { createExportRouter, type ExportOperations } from './modules/exports/export.routes.js';
import {
  createDashboardRouter,
  type DashboardOperations,
} from './modules/dashboard/dashboard.routes.js';
import { createPlaceRouter } from './modules/places/place.routes.js';
import type { PlaceEnrichmentService } from './modules/places/place-enrichment.service.js';
import type { LeadOperations } from './modules/leads/lead.routes.js';
import type { GoogleOAuthOperations } from './modules/auth/google-oauth.service.js';
import { createFieldOpsRouter } from './modules/field-ops/field-ops.routes.js';
import { createNotificationRouter } from './modules/notifications/notification.routes.js';
import { createAiIntelligenceRouter } from './modules/ai-intelligence/ai-intelligence.routes.js';
import type { WebsiteResearchService } from './modules/ai-intelligence/research/website-research.service.js';
import type { AiProvider } from './modules/ai-intelligence/providers/ai-provider.interface.js';

export interface AppDependencies {
  healthService?: HealthService;
  authService?: AuthService;
  locationService?: LocationService;
  searchService?: SearchService;
  placeEnrichmentService?: PlaceEnrichmentService;
  leadService?: LeadOperations;
  exportService?: ExportOperations;
  dashboardService?: DashboardOperations;
  googleOAuth?: GoogleOAuthOperations;
  researchService?: WebsiteResearchService;
  aiProvider?: AiProvider;
}

export function createApp(dependencies: AppDependencies = {}): Express {
  const app = express();
  const healthService = dependencies.healthService ?? new HealthService();
  const authModule = createAuthModule(dependencies.authService, dependencies.googleOAuth);

  app.disable('x-powered-by');
  app.set('etag', false);
  app.set('trust proxy', 1);
  app.use(
    pinoHttp({
      logger,
      genReqId(request, response) {
        const suppliedId = request.headers['x-request-id'];
        const requestId =
          typeof suppliedId === 'string' && suppliedId.length <= 128 ? suppliedId : randomUUID();
        response.setHeader('x-request-id', requestId);
        return requestId;
      },
      customProps: (request) => ({ requestId: request.id }),
    }),
  );
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (
          origin === undefined ||
          env.corsAllowedOrigins.includes(origin) ||
          (env.NODE_ENV === 'development' &&
            /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|172\.\d+\.\d+\.\d+)(:\d+)?$/.test(
              origin,
            ))
        ) {
          callback(null, true);
        } else {
          callback(new Error('Origin is not allowed by CORS'));
        }
      },
      credentials: true,
    }),
  );
  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: false, limit: '25mb' }));

  app.get('/', (_req, res) => {
    res.json({
      name: 'LeadSphere API',
      version: '1.0.0',
      status: 'operational',
      health: '/health',
      docs: '/api/v1',
      app: env.APP_URL,
    });
  });

  app.get('/favicon.ico', (_req, res) => {
    res.status(204).end();
  });

  app.use(['/api/v1', '/health'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
    next();
  });

  if (env.NODE_ENV !== 'test' && process.env.NODE_ENV !== 'test') {
    app.use('/api/v1', async (_req, _res, next) => {
      try {
        await ensureMongoConnected();
        next();
      } catch (error) {
        next(error);
      }
    });
  }

  app.use('/health', createHealthRouter(healthService));
  app.use('/api/v1/auth', authModule.router);
  app.use(
    '/api/v1/locations',
    createLocationRouter(
      authModule.authService,
      dependencies.locationService ?? new LocationService(),
    ),
  );
  app.use(
    '/api/v1/searches',
    createSearchRouter(authModule.authService, dependencies.searchService ?? new SearchService()),
  );
  app.use('/api/v1/leads', createLeadRouter(authModule.authService, dependencies.leadService));
  const aiIntelligenceRouter = createAiIntelligenceRouter(
    authModule.authService,
    dependencies.leadService,
    dependencies.researchService,
    dependencies.aiProvider,
  );
  app.use('/api/v1/leads', aiIntelligenceRouter);
  app.use('/api/leads', aiIntelligenceRouter);
  app.use(
    '/api/v1/exports',
    createExportRouter(authModule.authService, dependencies.exportService),
  );
  app.use(
    '/api/v1/dashboard',
    createDashboardRouter(authModule.authService, dependencies.dashboardService),
  );
  app.use(
    '/api/v1/places',
    createPlaceRouter(authModule.authService, dependencies.placeEnrichmentService),
  );
  app.use('/api/v1/field-ops', createFieldOpsRouter(authModule.authService));
  app.use('/api/v1/notifications', createNotificationRouter(authModule.authService));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
const app = createApp();

export default app;

