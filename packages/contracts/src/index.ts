import { z } from 'zod';

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    requestId: z.string().optional(),
    details: z.unknown().optional(),
  }),
});

export type ApiErrorResponse = z.infer<typeof apiErrorSchema>;

export const dependencyStatusSchema = z.enum(['connected', 'disconnected']);

export const healthResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  database: dependencyStatusSchema,
  redis: dependencyStatusSchema,
  timestamp: z.string().datetime(),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const searchStatusSchema = z.enum([
  'QUEUED',
  'SEARCHING',
  'PROCESSING',
  'DEDUPLICATING',
  'FILTERING',
  'SCORING',
  'ENRICHING',
  'COMPLETED',
  'PARTIAL',
  'FAILED',
  'CANCELLED',
]);

export type SearchStatus = z.infer<typeof searchStatusSchema>;

export const selectedLocationSchema = z.object({
  placeId: z.string().min(1),
  name: z.string().min(1),
  formattedAddress: z.string().min(1),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export type SelectedLocation = z.infer<typeof selectedLocationSchema>;

export const businessScaleSchema = z.enum([
  'Micro',
  'Small',
  'Medium',
  'Large',
  'Enterprise',
  'Any Scale',
  'Unknown',
]);
export type BusinessScale = z.infer<typeof businessScaleSchema>;

export const searchDraftSchema = z.object({
  location: selectedLocationSchema,
  category: z.string().trim().min(1).max(120).default('Other'),
  businessType: z.string().trim().min(1, 'Choose a supported business category.').max(120),
  scale: businessScaleSchema.default('Any Scale'),
  keyword: z.string().trim().max(120).default(''),
  radiusMeters: z.number().int().min(100).max(10_000),
});

export type SearchDraft = z.infer<typeof searchDraftSchema>;

export const locationSearchResultSchema = z.object({
  id: z.string().min(1),
  displayName: z.string().min(1),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  type: z.string(),
  address: z.record(z.string()),
});

export type LocationSearchResult = z.infer<typeof locationSearchResultSchema>;
export const locationSearchResponseSchema = z.object({
  results: z.array(locationSearchResultSchema).max(5),
  attribution: z.literal('© OpenStreetMap contributors'),
});
export type LocationSearchResponse = z.infer<typeof locationSearchResponseSchema>;

export const businessProviderSchema = z.enum(['OPENSTREETMAP', 'GOOGLE']);
export type BusinessProvider = z.infer<typeof businessProviderSchema>;

export const businessAddressSchema = z.preprocess(
  (value) =>
    typeof value === 'string'
      ? {
          fullAddress: value.trim() || null,
          locality: null,
          city: null,
          district: null,
          state: null,
          pincode: null,
          country: null,
        }
      : value,
  z.object({
    fullAddress: z.string().nullable(),
    locality: z.string().nullable(),
    city: z.string().nullable(),
    district: z.string().nullable(),
    state: z.string().nullable(),
    pincode: z.string().nullable(),
    country: z.string().nullable(),
  }),
);
export type BusinessAddress = z.infer<typeof businessAddressSchema>;

export const businessResultSchema = z.object({
  id: z.string(),
  provider: businessProviderSchema,
  providerId: z.string(),
  osmType: z.enum(['node', 'way', 'relation']).optional(),
  osmId: z.number().int().positive().optional(),
  name: z.string(),
  category: z.string(),
  type: z.string().default('Business'),
  scale: businessScaleSchema.default('Unknown'),
  phone: z.string().nullable(),
  mobile: z.string().nullable().default(null),
  website: z.string().nullable(),
  email: z.string().nullable(),
  openingHours: z.string().nullable(),
  address: businessAddressSchema,
  latitude: z.number(),
  longitude: z.number(),
  distanceMeters: z.number().nonnegative(),
  leadScore: z.number().int().min(0).max(100),
  dataQuality: z.number().int().min(0).max(100).default(0),
  crmStatus: z
    .enum(['NEW', 'CONTACTED', 'INTERESTED', 'FOLLOW_UP', 'PROPOSAL', 'WON', 'LOST'])
    .default('NEW'),
  notes: z.string().default(''),
  tags: z.array(z.string()).default([]),
  source: z.string(),
  searchLocation: z.string().default(''),
  searchRadiusMeters: z.number().int().nonnegative().default(0),
  searchDate: z.string().datetime().default('1970-01-01T00:00:00.000Z'),
});
export type BusinessResult = z.infer<typeof businessResultSchema>;

export const createSearchRequestSchema = searchDraftSchema;
export type CreateSearchRequest = z.infer<typeof createSearchRequestSchema>;

export const createSearchResponseSchema = z.object({
  id: z.string(),
  status: searchStatusSchema,
});
export type CreateSearchResponse = z.infer<typeof createSearchResponseSchema>;

export const searchResponseSchema = z.object({
  id: z.string(),
  status: searchStatusSchema,
  locationName: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  radiusMeters: z.number(),
  businessType: z.string(),
  category: z.string(),
  scale: businessScaleSchema,
  keyword: z.string(),
  progressPercent: z.number(),
  progressMessage: z.string(),
  summary: z.object({
    discovered: z.number(),
    duplicatesRemoved: z.number(),
    withinRadius: z.number(),
    withPhone: z.number().int().nonnegative().default(0),
    withWebsite: z.number().int().nonnegative().default(0),
    withoutWebsite: z.number().int().nonnegative().default(0),
    withEmail: z.number().int().nonnegative().default(0),
    withFullAddress: z.number().int().nonnegative().default(0),
    savedLeads: z.number().int().nonnegative().default(0),
  }),
  places: z.array(businessResultSchema),
  pagination: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    pages: z.number(),
  }),
  errorCode: z.string().optional(),
});
export type SearchResponse = z.infer<typeof searchResponseSchema>;

export const dashboardSummarySchema = z.object({
  searchesThisMonth: z.number().int().nonnegative(),
  businessesDiscovered: z.number().int().nonnegative(),
  savedLeads: z.number().int().nonnegative(),
  hotLeads: z.number().int().nonnegative(),
});
export type DashboardSummary = z.infer<typeof dashboardSummarySchema>;

export const searchProgressEventSchema = z.object({
  searchId: z.string(),
  status: searchStatusSchema,
  progressPercent: z.number().min(0).max(100),
  progressMessage: z.string(),
  discovered: z.number().int().nonnegative(),
  duplicatesRemoved: z.number().int().nonnegative(),
  withinRadius: z.number().int().nonnegative(),
  requestCount: z.number().int().nonnegative(),
  errorCode: z.string().optional(),
});
export type SearchProgressEvent = z.infer<typeof searchProgressEventSchema>;

export const enrichmentRequestSchema = z.object({
  searchId: z.string().min(1),
  providerIds: z.array(z.string().min(1)).min(1).max(100),
});
export type EnrichmentRequest = z.infer<typeof enrichmentRequestSchema>;

export const enrichmentResponseSchema = z.object({
  businesses: z.array(businessResultSchema),
  refreshed: z.number().int().nonnegative(),
  cached: z.number().int().nonnegative(),
  missing: z.number().int().nonnegative(),
});
export type EnrichmentResponse = z.infer<typeof enrichmentResponseSchema>;

export const leadStatusSchema = z.enum([
  'NEW',
  'CONTACTED',
  'INTERESTED',
  'FOLLOW_UP',
  'PROPOSAL',
  'WON',
  'LOST',
]);
export const leadPrioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);
export const saveLeadRequestSchema = z.object({
  business: businessResultSchema,
  searchId: z.string().min(1),
});
export type SaveLeadRequest = z.infer<typeof saveLeadRequestSchema>;
export const updateLeadRequestSchema = z.object({
  status: leadStatusSchema.optional(),
  priority: leadPrioritySchema.optional(),
  followUpAt: z.string().datetime().nullable().optional(),
  assignedPerson: z.string().trim().max(120).nullable().optional(),
  estimatedValue: z.number().nonnegative().nullable().optional(),
});
export type UpdateLeadRequest = z.infer<typeof updateLeadRequestSchema>;
export const savedLeadSchema = z.object({
  id: z.string(),
  business: businessResultSchema,
  status: leadStatusSchema,
  priority: leadPrioritySchema,
  assignedPerson: z.string().nullable(),
  followUpAt: z.string().nullable(),
  estimatedValue: z.number().nullable(),
  notes: z.array(z.object({ id: z.string(), body: z.string(), createdAt: z.string() })),
  tags: z.array(z.object({ id: z.string(), name: z.string() })),
});
export type SavedLead = z.infer<typeof savedLeadSchema>;
export const exportFilterSchema = z.object({
  name: z.string().trim().max(200).optional(),
  category: z.string().trim().max(120).optional(),
  type: z.string().trim().max(120).optional(),
  scale: businessScaleSchema.optional(),
  city: z.string().trim().max(120).optional(),
  district: z.string().trim().max(120).optional(),
  state: z.string().trim().max(120).optional(),
  pincode: z.string().trim().max(20).optional(),
  maxDistanceMeters: z.number().int().min(100).max(10_000).optional(),
  minLeadScore: z.number().int().min(0).max(100).optional(),
  minDataQuality: z.number().int().min(0).max(100).optional(),
  contact: z.enum(['all', 'phone', 'noPhone', 'email']).default('all'),
  website: z.enum(['all', 'present', 'missing']).default('all'),
  addressQuality: z.enum(['all', 'full', 'partial']).default('all'),
  crmStatus: z
    .enum(['all', 'NEW', 'CONTACTED', 'INTERESTED', 'FOLLOW_UP', 'PROPOSAL', 'WON', 'LOST'])
    .default('all'),
  sortBy: z
    .enum([
      'distance',
      'leadScore',
      'dataQuality',
      'businessName',
      'category',
      'type',
      'scale',
      'city',
    ])
    .default('distance'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});
export type ExportFilter = z.infer<typeof exportFilterSchema>;
export const exportRequestSchema = z.object({
  searchId: z.string().min(1),
  providerIds: z.array(z.string().min(1)).min(1).max(100).optional(),
  filters: exportFilterSchema.optional(),
});
export type ExportRequest = z.infer<typeof exportRequestSchema>;
export const exportStatusSchema = z.enum([
  'QUEUED',
  'PROCESSING',
  'COMPLETED',
  'FAILED',
  'EXPIRED',
]);
export const exportHistoryItemSchema = z.object({
  id: z.string(),
  searchId: z.string().nullable(),
  status: exportStatusSchema,
  selectionMode: z.enum(['SELECTED', 'FILTERED']),
  recordCount: z.number().int().nonnegative(),
  fileName: z.string().nullable(),
  createdAt: z.string().datetime(),
  completedAt: z.string().datetime().nullable(),
  expiresAt: z.string().datetime().nullable(),
  errorCode: z.string().nullable(),
  downloadable: z.boolean(),
});
export type ExportHistoryItem = z.infer<typeof exportHistoryItemSchema>;

export const userRoleSchema = z.enum(['USER', 'ADMIN']);
export type UserRole = z.infer<typeof userRoleSchema>;

export const authUserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  displayName: z.string(),
  role: userRoleSchema,
});

export type AuthUser = z.infer<typeof authUserSchema>;

export const passwordSchema = z
  .string()
  .min(12, 'Password must contain at least 12 characters.')
  .max(128, 'Password must contain at most 128 characters.')
  .regex(/[a-z]/, 'Password must contain a lowercase letter.')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter.')
  .regex(/[0-9]/, 'Password must contain a number.');

export const registerRequestSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(254).toLowerCase(),
  displayName: z.string().trim().min(2).max(120),
  password: passwordSchema,
});

export type RegisterRequest = z.infer<typeof registerRequestSchema>;

export const loginRequestSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(254).toLowerCase(),
  password: z.string().min(1).max(128),
});

export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const authResponseSchema = z.object({ user: authUserSchema });
export type AuthResponse = z.infer<typeof authResponseSchema>;

export const csrfResponseSchema = z.object({ csrfToken: z.string().min(32) });
export type CsrfResponse = z.infer<typeof csrfResponseSchema>;
