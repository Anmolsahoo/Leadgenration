import { resolve } from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({
  path: [resolve(process.cwd(), '.env'), resolve(process.cwd(), '../../.env')],
  quiet: true,
});

const booleanFromString = z.enum(['true', 'false']).transform((value) => value === 'true');

const optionalNonEmptyString = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).optional(),
);

const environmentSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_PORT: z.preprocess(
      (val) => val ?? process.env.PORT,
      z.coerce.number().int().positive().max(65_535).default(4100),
    ),
    APP_URL: z.string().url().default('http://localhost:3000'),
    API_URL: z.string().url().default('http://localhost:4100'),
    MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
    REDIS_URL: z.string().min(1, 'REDIS_URL is required'),
    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must contain at least 32 characters'),
    JWT_REFRESH_SECRET: z
      .string()
      .min(32, 'JWT_REFRESH_SECRET must contain at least 32 characters'),
    JWT_ACCESS_TTL: z.string().default('15m'),
    JWT_REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(30),
    BUSINESS_DATA_PROVIDER: z.enum(['osm', 'google']).default('osm'),
    NOMINATIM_BASE_URL: z.string().url().default('https://nominatim.openstreetmap.org'),
    OVERPASS_API_URL: z.string().url().default('https://overpass.openstreetmap.fr/api/interpreter'),
    OVERPASS_API_URLS: z
      .string()
      .default(
        'https://overpass.openstreetmap.fr/api/interpreter,https://overpass-api.de/api/interpreter,https://lz4.overpass-api.de/api/interpreter,https://overpass.kumi.systems/api/interpreter',
      ),
    OSM_USER_AGENT: z
      .string()
      .trim()
      .min(10)
      .default('LeadSphere/1.0 preetiranjanoditech@gmail.com'),
    OSM_TILE_URL: z.string().url().default('https://tile.openstreetmap.org/{z}/{x}/{y}.png'),
    NOMINATIM_MIN_REQUEST_INTERVAL_MS: z.coerce.number().int().min(1000).default(1100),
    OVERPASS_TIMEOUT_MS: z.coerce.number().int().min(3000).max(120_000).default(12_000),
    OVERPASS_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(3),
    OSM_SEARCH_CACHE_TTL_SECONDS: z.coerce.number().int().min(60).default(86_400),
    GOOGLE_MAPS_SERVER_API_KEY: optionalNonEmptyString,
    GOOGLE_OAUTH_CLIENT_ID: optionalNonEmptyString,
    GOOGLE_OAUTH_CLIENT_SECRET: optionalNonEmptyString,
    GOOGLE_OAUTH_REDIRECT_URI: z
      .string()
      .url()
      .default('http://localhost:4000/api/v1/auth/google/callback'),
    CORS_ALLOWED_ORIGINS: z.string().default('http://localhost:3000'),
    COOKIE_SECURE: booleanFromString.default('false'),
    COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('lax'),
    COOKIE_DOMAIN: optionalNonEmptyString,
    LOGIN_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().max(500).default(30),
    REGISTER_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().max(500).default(30),
    EXPORT_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().max(100).default(10),
    SEARCH_CELL_RADIUS_METERS: z.coerce.number().int().min(100).max(5_000).default(800),
    MAX_SEARCH_CELLS_PER_SEARCH: z.coerce.number().int().min(1).max(100).default(30),
    GOOGLE_REQUEST_CONCURRENCY: z.coerce.number().int().min(1).max(20).default(3),
    GOOGLE_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(3),
    MAX_ENRICHMENT_PER_SEARCH: z.coerce.number().int().min(1).max(500).default(100),
    LEAD_SCORE_HAS_PHONE: z.coerce.number().int().min(0).max(100).default(20),
    LEAD_SCORE_HAS_EMAIL: z.coerce.number().int().min(0).max(100).default(10),
    LEAD_SCORE_NO_WEBSITE: z.coerce.number().int().min(0).max(100).default(25),
    LEAD_SCORE_HAS_ADDRESS: z.coerce.number().int().min(0).max(100).default(10),
    LEAD_SCORE_WITHIN_2KM: z.coerce.number().int().min(0).max(100).default(10),
    LEAD_SCORE_HAS_OPENING_HOURS: z.coerce.number().int().min(0).max(100).default(5),
    LEAD_SCORE_NAMED_BUSINESS: z.coerce.number().int().min(0).max(100).default(10),
    LEAD_SCORE_HAS_CONTACT: z.coerce.number().int().min(0).max(100).default(10),
    FREE_SEARCHES_PER_MONTH: z.coerce.number().int().min(0).default(10),
    PROVIDER_DATA_TTL_HOURS: z.coerce.number().int().positive().default(24),
    EXPORT_FILE_TTL_HOURS: z.coerce.number().int().positive().default(24),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    VAPID_PUBLIC_KEY: z
      .string()
      .default('BMi_iHO5mse3BHbVFshvLgg95jxY6QrZPDutiks2IV4FrrqYQUcCqyoExAYByzv2isV24hBrWq8-zzezncD_CC4'),
    VAPID_PRIVATE_KEY: z
      .string()
      .default('jPFluCEnCpJic_9EsS41J4XVoHD3-Qa8SHmawCT9tJA'),
    VAPID_SUBJECT: z.string().default('mailto:admin@leadsphere.com'),
    CLOUDFLARE_R2_ACCOUNT_ID: optionalNonEmptyString,
    CLOUDFLARE_R2_ACCESS_KEY_ID: optionalNonEmptyString,
    CLOUDFLARE_R2_SECRET_ACCESS_KEY: optionalNonEmptyString,
    CLOUDFLARE_R2_BUCKET_NAME: optionalNonEmptyString,
    CLOUDFLARE_R2_PUBLIC_URL: optionalNonEmptyString,
    CLOUDINARY_CLOUD_NAME: optionalNonEmptyString,
    CLOUDINARY_API_KEY: optionalNonEmptyString,
    CLOUDINARY_API_SECRET: optionalNonEmptyString,
    CLOUDINARY_UPLOAD_PRESET: optionalNonEmptyString,
    AI_PROVIDER: z.enum(['gemini', 'openai', 'mock']).default('mock'),
    AI_API_KEY: optionalNonEmptyString,
    GEMINI_API_KEY: optionalNonEmptyString,
    OPENAI_API_KEY: optionalNonEmptyString,
    AI_MODEL: z.string().default('gemini-3.6-flash'),
    AI_ENABLE_MOCK_FALLBACK: booleanFromString.default('true'),
    MAX_AI_TOKENS: z.coerce.number().int().positive().default(4096),
  })
  .superRefine((configuration, context) => {
    if (configuration.JWT_ACCESS_SECRET === configuration.JWT_REFRESH_SECRET) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT access and refresh secrets must be different.',
      });
    }
    if (configuration.COOKIE_SAME_SITE === 'none' && !configuration.COOKIE_SECURE) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true when COOKIE_SAME_SITE is none.',
      });
    }
    if (
      configuration.NODE_ENV !== 'test' &&
      configuration.BUSINESS_DATA_PROVIDER === 'google' &&
      !configuration.GOOGLE_MAPS_SERVER_API_KEY
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['GOOGLE_MAPS_SERVER_API_KEY'],
        message: 'GOOGLE_MAPS_SERVER_API_KEY is required when BUSINESS_DATA_PROVIDER=google.',
      });
    }
    const googleOAuthValues = [
      configuration.GOOGLE_OAUTH_CLIENT_ID,
      configuration.GOOGLE_OAUTH_CLIENT_SECRET,
    ];
    if (googleOAuthValues.some(Boolean) && !googleOAuthValues.every(Boolean)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['GOOGLE_OAUTH_CLIENT_ID'],
        message:
          'GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET must be configured together.',
      });
    }
  });

const parsedEnvironment = environmentSchema.safeParse(process.env);

if (!parsedEnvironment.success) {
  const messages = parsedEnvironment.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('\n');

  throw new Error(`Invalid environment configuration:\n${messages}`);
}

export const env = {
  ...parsedEnvironment.data,
  corsAllowedOrigins: parsedEnvironment.data.CORS_ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  overpassApiUrls: parsedEnvironment.data.OVERPASS_API_URLS.split(',')
    .map((url) => url.trim())
    .filter(Boolean),
  googleOAuthEnabled: Boolean(
    parsedEnvironment.data.GOOGLE_OAUTH_CLIENT_ID &&
    parsedEnvironment.data.GOOGLE_OAUTH_CLIENT_SECRET,
  ),
};

export type Environment = typeof env;
