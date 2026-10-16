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

export const businessScaleSchema = z.preprocess(
  (val) => {
    if (typeof val === 'string') {
      const lower = val.trim().toLowerCase();
      if (lower === 'micro') return 'Micro';
      if (lower === 'small') return 'Small';
      if (lower === 'medium') return 'Medium';
      if (lower === 'large') return 'Large';
      if (lower === 'enterprise') return 'Enterprise';
      if (lower === 'any scale' || lower === 'any_scale' || lower === 'all') return 'Any Scale';
      return 'Unknown';
    }
    return val;
  },
  z.enum([
    'Micro',
    'Small',
    'Medium',
    'Large',
    'Enterprise',
    'Any Scale',
    'Unknown',
  ]),
);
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
  attribution: z.string(),
});
export type LocationSearchResponse = z.infer<typeof locationSearchResponseSchema>;

export const businessProviderSchema = z.preprocess(
  (val) => (typeof val === 'string' ? val.trim().toUpperCase() : val),
  z.enum(['OPENSTREETMAP', 'GOOGLE', 'MANUAL']).catch('OPENSTREETMAP'),
);
export type BusinessProvider = z.infer<typeof businessProviderSchema>;

export const businessAddressSchema = z.preprocess(
  (value) => {
    if (typeof value === 'string') {
      return {
        fullAddress: value.trim() || null,
        locality: null,
        city: null,
        district: null,
        state: null,
        pincode: null,
        country: null,
      };
    }
    if (!value || typeof value !== 'object') {
      return {
        fullAddress: null,
        locality: null,
        city: null,
        district: null,
        state: null,
        pincode: null,
        country: null,
      };
    }
    const record = value as Record<string, unknown>;
    return {
      fullAddress: record.fullAddress ?? null,
      locality: record.locality ?? null,
      city: record.city ?? null,
      district: record.district ?? null,
      state: record.state ?? null,
      pincode: record.pincode ?? null,
      country: record.country ?? null,
    };
  },
  z.object({
    fullAddress: z.string().nullable().default(null),
    locality: z.string().nullable().default(null),
    city: z.string().nullable().default(null),
    district: z.string().nullable().default(null),
    state: z.string().nullable().default(null),
    pincode: z.string().nullable().default(null),
    country: z.string().nullable().default(null),
  }),
);
export type BusinessAddress = z.infer<typeof businessAddressSchema>;

export const businessResultSchema = z.object({
  id: z.string(),
  provider: businessProviderSchema,
  providerId: z.string(),
  name: z.string(),
  category: z.string().default('Other'),
  type: z.string().default('Business'),
  scale: businessScaleSchema.default('Unknown'),
  reviewCount: z.preprocess(
    (val) => (typeof val === 'number' ? Math.round(Math.max(0, val)) : Number(val) || 0),
    z.number().int().nonnegative().default(0).optional(),
  ),
  rating: z.preprocess(
    (val) => (typeof val === 'number' ? Math.max(0, val) : Number(val) || 0),
    z.number().nonnegative().default(0).optional(),
  ),
  employeeCount: z.preprocess(
    (val) => (typeof val === 'number' ? Math.round(Math.max(0, val)) : Number(val) || 0),
    z.number().int().nonnegative().default(0).optional(),
  ),
  branchCount: z.preprocess(
    (val) => (typeof val === 'number' ? Math.round(Math.max(1, val)) : Number(val) || 1),
    z.number().int().nonnegative().default(1).optional(),
  ),
  phone: z.string().nullable().default(null),
  mobile: z.string().nullable().default(null),
  website: z.string().nullable().default(null),
  email: z.string().nullable().default(null),
  openingHours: z.string().nullable().default(null),
  address: businessAddressSchema.default({}),
  latitude: z.preprocess((val) => Number(val) || 0, z.number()),
  longitude: z.preprocess((val) => Number(val) || 0, z.number()),
  distanceMeters: z.preprocess(
    (val) => (typeof val === 'number' ? Math.max(0, val) : Number(val) || 0),
    z.number().nonnegative().default(0),
  ),
  leadScore: z.preprocess(
    (val) => {
      const num = typeof val === 'number' ? val : Number(val);
      if (isNaN(num)) return 0;
      return Math.min(100, Math.max(0, Math.round(num)));
    },
    z.number().int().min(0).max(100).default(0),
  ),
  dataQuality: z.preprocess(
    (val) => {
      const num = typeof val === 'number' ? val : Number(val);
      if (isNaN(num)) return 0;
      return Math.min(100, Math.max(0, Math.round(num)));
    },
    z.number().int().min(0).max(100).default(0),
  ),
  crmStatus: z.preprocess(
    (val) => (typeof val === 'string' ? val.toUpperCase() : val),
    z
      .enum([
        'NEW',
        'CONTACTED',
        'QUALIFIED',
        'CONVERTED',
        'INTERESTED',
        'FOLLOW_UP',
        'PROPOSAL',
        'WON',
        'LOST',
        'OPEN',
        'ACTIVE',
        'CLOSED',
        'ARCHIVED',
      ])
      .catch('NEW')
      .default('NEW'),
  ),
  notes: z.string().default(''),
  tags: z.preprocess((val) => (Array.isArray(val) ? val : []), z.array(z.string()).default([])),
  isSaved: z.boolean().default(false).optional(),
  savedLeadId: z.string().nullable().default(null).optional(),
  source: z.string().default('search'),
  searchLocation: z.string().default(''),
  searchRadiusMeters: z.preprocess(
    (val) => (typeof val === 'number' ? Math.round(Math.max(0, val)) : Number(val) || 0),
    z.number().int().nonnegative().default(0),
  ),
  searchDate: z.preprocess((val) => {
    if (val instanceof Date) return val.toISOString();
    if (typeof val === 'string' && val.trim()) {
      const d = new Date(val);
      if (!isNaN(d.getTime())) return d.toISOString();
    }
    return new Date().toISOString();
  }, z.string().default(() => new Date().toISOString())),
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
  scheduledMeetings: z.number().int().nonnegative().optional().default(0),
  scaleBreakdown: z
    .object({
      micro: z.number().int().nonnegative().default(0),
      small: z.number().int().nonnegative().default(0),
      medium: z.number().int().nonnegative().default(0),
      large: z.number().int().nonnegative().default(0),
    })
    .default({ micro: 0, small: 0, medium: 0, large: 0 }),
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

export const leadStageSchema = z.preprocess(
  (val) => (typeof val === 'string' ? val.trim().toUpperCase() : val),
  z
    .enum([
      'NEW',
      'CONTACTED',
      'QUALIFIED',
      'MEETING_SCHEDULED',
      'PROPOSAL',
      'NEGOTIATION',
      'WON',
      'LOST',
      'ON_HOLD',
    ])
    .catch('NEW'),
);
export type LeadStage = z.infer<typeof leadStageSchema>;

export const leadStatusSchema = z.preprocess(
  (val) => (typeof val === 'string' ? val.trim().toUpperCase() : val),
  z
    .enum([
      'NEW',
      'CONTACTED',
      'QUALIFIED',
      'CONVERTED',
      'INTERESTED',
      'FOLLOW_UP',
      'PROPOSAL',
      'WON',
      'LOST',
      'OPEN',
      'ACTIVE',
      'CLOSED',
      'ARCHIVED',
    ])
    .catch('NEW'),
);
export type LeadStatus = z.infer<typeof leadStatusSchema>;

export const leadPrioritySchema = z.preprocess(
  (val) => (typeof val === 'string' ? val.trim().toUpperCase() : val),
  z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL', 'URGENT']).catch('MEDIUM'),
);
export type LeadPriority = z.infer<typeof leadPrioritySchema>;

export const leadAssignmentStatusSchema = z.enum([
  'ACTIVE',
  'REASSIGNED',
  'COMPLETED',
  'CANCELLED',
]);
export type LeadAssignmentStatus = z.infer<typeof leadAssignmentStatusSchema>;

export const leadApprovalStatusSchema = z.enum([
  'NONE',
  'PENDING_APPROVAL',
  'APPROVED',
  'REJECTED',
]);
export type LeadApprovalStatus = z.infer<typeof leadApprovalStatusSchema>;

export const leadAssignmentSchema = z.object({
  id: z.string(),
  leadId: z.string(),
  assignedToUserId: z.string(),
  assignedToName: z.string().optional(),
  assignedToEmail: z.string().optional(),
  assignedByUserId: z.string(),
  assignedByName: z.string().optional(),
  assignmentType: z.enum(['DIRECT', 'AUTOMATIC', 'REASSIGNMENT']).default('DIRECT'),
  reason: z.string().nullable().default(null),
  note: z.string().nullable().default(null),
  assignedAt: z.string().datetime(),
  endedAt: z.string().datetime().nullable().default(null),
  status: leadAssignmentStatusSchema,
});
export type LeadAssignment = z.infer<typeof leadAssignmentSchema>;

export const workAssignmentTypeSchema = z.enum([
  'VISIT',
  'CALL',
  'FOLLOW_UP',
  'EMAIL',
  'WHATSAPP',
  'TASK',
]);
export type WorkAssignmentType = z.infer<typeof workAssignmentTypeSchema>;

export const workAssignmentStatusSchema = z.enum([
  'ASSIGNED',
  'IN_PROGRESS',
  'COMPLETED',
  'PENDING_REVIEW',
  'APPROVED',
  'NEEDS_CORRECTION',
  'REASSIGNED',
  'CANCELLED',
  'OVERDUE',
]);
export type WorkAssignmentStatus = z.infer<typeof workAssignmentStatusSchema>;

export const workAssignmentSchema = z.object({
  id: z.string(),
  leadId: z.string(),
  leadName: z.string().optional(),
  managerId: z.string(),
  managerName: z.string().optional(),
  assignedToUserId: z.string(),
  assignedToName: z.string().optional(),
  assignedByUserId: z.string(),
  assignedByName: z.string().optional(),
  type: workAssignmentTypeSchema,
  status: workAssignmentStatusSchema,
  priority: leadPrioritySchema,
  scheduledAt: z.string().datetime().nullable().default(null),
  dueAt: z.string().datetime().nullable().default(null),
  instructions: z.string().default(''),
  completionNotes: z.string().nullable().default(null),
  previousAssigneeId: z.string().nullable().default(null),
  completedAt: z.string().datetime().nullable().default(null),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type WorkAssignment = z.infer<typeof workAssignmentSchema>;

export const createWorkAssignmentRequestSchema = z.object({
  leadId: z.string().min(1),
  assignedToUserId: z.string().min(1),
  type: workAssignmentTypeSchema,
  priority: leadPrioritySchema.default('MEDIUM'),
  scheduledAt: z.string().datetime().optional(),
  dueAt: z.string().datetime().optional(),
  instructions: z.string().trim().max(5000).default(''),
});
export type CreateWorkAssignmentRequest = z.infer<typeof createWorkAssignmentRequestSchema>;

export const updateWorkAssignmentRequestSchema = z.object({
  status: workAssignmentStatusSchema.optional(),
  assignedToUserId: z.string().min(1).optional(),
  completionNotes: z.string().trim().max(5000).optional(),
  scheduledAt: z.string().datetime().nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
  instructions: z.string().trim().max(5000).optional(),
  priority: leadPrioritySchema.optional(),
});
export type UpdateWorkAssignmentRequest = z.infer<typeof updateWorkAssignmentRequestSchema>;

export const leadActivityTypeSchema = z.enum([
  'ASSIGNED',
  'REASSIGNED',
  'CALL',
  'EMAIL',
  'WHATSAPP',
  'MEETING',
  'VISIT',
  'FOLLOW_UP',
  'NOTE',
  'STATUS_CHANGED',
  'STAGE_CHANGED',
  'PRIORITY_CHANGED',
  'PROPOSAL_SENT',
  'NEGOTIATION_UPDATED',
  'WON',
  'LOST',
  'ADMIN_NOTE',
  'SUBMITTED_FOR_REVIEW',
  'APPROVED_BY_MANAGER',
  'REJECTED_BY_MANAGER',
]);
export type LeadActivityType = z.infer<typeof leadActivityTypeSchema>;

export const leadActivitySchema = z.object({
  id: z.string(),
  leadId: z.string(),
  leadName: z.string().optional(),
  leadCity: z.string().optional(),
  userId: z.string(),
  userName: z.string().optional(),
  userEmail: z.string().optional(),
  activityType: leadActivityTypeSchema,
  title: z.string(),
  description: z.string().default(''),
  outcome: z.string().nullable().default(null),
  oldValue: z.string().nullable().default(null),
  newValue: z.string().nullable().default(null),
  occurredAt: z.string().datetime(),
  location: z.string().nullable().default(null),
  createdAt: z.string().datetime(),
});
export type LeadActivity = z.infer<typeof leadActivitySchema>;

export const leadVisitOutcomeSchema = z.enum([
  'SUCCESSFUL',
  'FOLLOW_UP_REQUIRED',
  'NO_RESPONSE',
  'NOT_INTERESTED',
  'PROPOSAL_REQUESTED',
  'MEETING_REQUIRED',
  'CLOSED_WON',
  'CLOSED_LOST',
]);
export type LeadVisitOutcome = z.infer<typeof leadVisitOutcomeSchema>;

export const leadVisitSchema = z.object({
  id: z.string(),
  leadId: z.string(),
  leadName: z.string().optional(),
  leadCity: z.string().optional(),
  executiveUserId: z.string(),
  executiveName: z.string().optional(),
  executiveEmail: z.string().optional(),
  visitDate: z.string(),
  checkInAt: z.string().nullable().default(null),
  checkOutAt: z.string().nullable().default(null),
  visitType: z.string().default('IN_PERSON'),
  address: z.string().nullable().default(null),
  latitude: z.number().nullable().default(null),
  longitude: z.number().nullable().default(null),
  contactPerson: z.string().nullable().default(null),
  purpose: z.string().default(''),
  outcome: leadVisitOutcomeSchema,
  notes: z.string().default(''),
  nextAction: z.string().nullable().default(null),
  nextFollowUpAt: z.string().nullable().default(null),
  createdAt: z.string().datetime(),
});
export type LeadVisit = z.infer<typeof leadVisitSchema>;

export const leadFollowUpSchema = z.object({
  id: z.string(),
  leadId: z.string(),
  leadName: z.string().optional(),
  companyName: z.string().optional(),
  assignedToUserId: z.string(),
  assignedToName: z.string().optional(),
  dueAt: z.string().datetime(),
  priority: leadPrioritySchema,
  status: z.enum(['PENDING', 'COMPLETED', 'CANCELLED', 'OVERDUE']).default('PENDING'),
  reason: z.string().default(''),
  sourceActivityId: z.string().nullable().default(null),
  completedAt: z.string().datetime().nullable().default(null),
  createdAt: z.string().datetime(),
});
export type LeadFollowUp = z.infer<typeof leadFollowUpSchema>;

export const createLeadFollowUpRequestSchema = z.object({
  leadId: z.string().min(1),
  dueAt: z.string().datetime(),
  priority: leadPrioritySchema.default('MEDIUM'),
  reason: z.string().trim().min(1).max(500),
  assignedToUserId: z.string().optional(),
});
export type CreateLeadFollowUpRequest = z.infer<typeof createLeadFollowUpRequestSchema>;

export const updateLeadFollowUpRequestSchema = z.object({
  dueAt: z.string().datetime().optional(),
  priority: leadPrioritySchema.optional(),
  reason: z.string().trim().min(1).max(500).optional(),
  status: z.enum(['PENDING', 'COMPLETED', 'CANCELLED']).optional(),
  assignedToUserId: z.string().optional(),
});
export type UpdateLeadFollowUpRequest = z.infer<typeof updateLeadFollowUpRequestSchema>;

export const assignLeadRequestSchema = z.object({
  executiveUserId: z.string().min(1),
  teamId: z.string().optional(),
  note: z.string().trim().max(1000).optional(),
  reason: z.string().trim().max(500).optional(),
  priority: leadPrioritySchema.optional(),
  nextFollowUpAt: z.string().datetime().optional(),
  supportingExecutiveIds: z.array(z.string()).optional(),
});
export type AssignLeadRequest = z.infer<typeof assignLeadRequestSchema>;

export const addSupportingExecutiveRequestSchema = z.object({
  userId: z.string().min(1),
  teamId: z.string().optional(),
});
export type AddSupportingExecutiveRequest = z.infer<typeof addSupportingExecutiveRequestSchema>;

export const createLeadActivityRequestSchema = z.object({
  activityType: leadActivityTypeSchema,
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(10000).default(''),
  outcome: z.string().trim().max(200).optional(),
  occurredAt: z.string().datetime().optional(),
  location: z.string().trim().max(200).optional(),
  nextFollowUpAt: z.string().datetime().optional(),
  nextFollowUpReason: z.string().trim().max(500).optional(),
  stageChange: leadStageSchema.optional(),
  statusChange: leadStatusSchema.optional(),
});
export type CreateLeadActivityRequest = z.infer<typeof createLeadActivityRequestSchema>;

export const recordLeadVisitRequestSchema = z.object({
  visitDate: z.string(),
  checkInAt: z.string().datetime().optional(),
  checkOutAt: z.string().datetime().optional(),
  visitType: z.string().default('IN_PERSON'),
  address: z.string().trim().max(500).optional(),
  contactPerson: z.string().trim().max(120).optional(),
  purpose: z.string().trim().max(500).default('Client Visit'),
  outcome: leadVisitOutcomeSchema.default('FOLLOW_UP_REQUIRED'),
  notes: z.string().trim().max(10000).default(''),
  nextAction: z.string().trim().max(500).optional(),
  nextFollowUpAt: z.string().datetime().optional(),
});
export type RecordLeadVisitRequest = z.infer<typeof recordLeadVisitRequestSchema>;

export const leadPerformanceStatsSchema = z.object({
  executiveId: z.string(),
  executiveName: z.string(),
  executiveEmail: z.string(),
  assignedLeads: z.number().int().nonnegative(),
  activeLeads: z.number().int().nonnegative(),
  contactedLeads: z.number().int().nonnegative(),
  visitsCount: z.number().int().nonnegative(),
  followUpsCompleted: z.number().int().nonnegative(),
  overdueFollowUps: z.number().int().nonnegative(),
  proposalsCount: z.number().int().nonnegative(),
  wonLeads: z.number().int().nonnegative(),
  lostLeads: z.number().int().nonnegative(),
  winRate: z.number(),
  estimatedWonValue: z.number(),
});
export type LeadPerformanceStats = z.infer<typeof leadPerformanceStatsSchema>;

export const leadOverviewStatsSchema = z.object({
  totalLeads: z.number().int().nonnegative(),
  unassignedLeads: z.number().int().nonnegative(),
  assignedLeads: z.number().int().nonnegative(),
  activeLeads: z.number().int().nonnegative(),
  followUpsDueToday: z.number().int().nonnegative(),
  overdueFollowUps: z.number().int().nonnegative(),
  wonLeads: z.number().int().nonnegative(),
  lostLeads: z.number().int().nonnegative(),
  leadsByStage: z.record(z.number()),
  leadsByPriority: z.record(z.number()),
});
export type LeadOverviewStats = z.infer<typeof leadOverviewStatsSchema>;

export const leadSourceSchema = z.preprocess(
  (val) => (typeof val === 'string' ? val.trim().toLowerCase() : val),
  z.enum(['manual', 'google_maps', 'field_visit', 'import', 'other', 'search']).catch('manual'),
);
export type LeadSource = z.infer<typeof leadSourceSchema>;

export const leadLocationSourceSchema = z.preprocess(
  (val) => (typeof val === 'string' ? val.trim().toLowerCase() : val),
  z.enum(['manual_pin', 'google_places', 'geocoded']).catch('manual_pin'),
);
export type LeadLocationSource = z.infer<typeof leadLocationSourceSchema>;

export const createManualLeadRequestSchema = z.object({
  businessName: z.string().trim().min(1, 'Business name is required').max(200),
  category: z.string().trim().max(120).default('Other'),
  type: z.string().trim().max(120).default('Business'),
  phoneNumber: z.string().trim().max(30).nullable().optional(),
  mobile: z.string().trim().max(30).nullable().optional(),
  email: z.string().trim().nullable().optional().or(z.literal('')),
  website: z.string().trim().max(500).nullable().optional().or(z.literal('')),
  fullAddress: z.string().trim().max(500).nullable().optional(),
  locality: z.string().trim().max(120).nullable().optional(),
  city: z.string().trim().min(1, 'City is required').max(120),
  district: z.string().trim().max(120).nullable().optional(),
  state: z.string().trim().max(120).nullable().optional(),
  pincode: z.string().trim().max(20).nullable().optional(),
  country: z.string().trim().max(120).default('India'),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  locationSource: leadLocationSourceSchema.default('manual_pin'),
  source: leadSourceSchema.default('manual'),
  status: leadStatusSchema.default('NEW'),
  stage: leadStageSchema.default('NEW'),
  priority: leadPrioritySchema.default('MEDIUM'),
  estimatedValue: z.number().nonnegative().nullable().optional(),
  notes: z.string().trim().max(5000).optional(),
  assignedToUserId: z.string().trim().optional(),
  assignedManagerId: z.string().trim().optional(),
});
export type CreateManualLeadRequest = z.infer<typeof createManualLeadRequestSchema>;

export const checkLeadDuplicateRequestSchema = z.object({
  businessName: z.string().trim().min(1).max(200),
  phoneNumber: z.string().trim().max(30).optional().nullable(),
  address: z.string().trim().max(500).optional().nullable(),
  city: z.string().trim().max(120).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
});
export type CheckLeadDuplicateRequest = z.infer<typeof checkLeadDuplicateRequestSchema>;

export const duplicateLeadMatchSchema = z.object({
  id: z.string(),
  businessName: z.string(),
  phone: z.string().nullable(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  distanceMeters: z.number().nullable(),
  matchReason: z.string(),
  similarityScore: z.number().min(0).max(100),
  status: leadStatusSchema,
  assignedToName: z.string().nullable(),
  createdAt: z.string(),
});
export type DuplicateLeadMatch = z.infer<typeof duplicateLeadMatchSchema>;

export const checkLeadDuplicateResponseSchema = z.object({
  hasDuplicate: z.boolean(),
  matches: z.array(duplicateLeadMatchSchema),
});
export type CheckLeadDuplicateResponse = z.infer<typeof checkLeadDuplicateResponseSchema>;

export const saveLeadRequestSchema = z.object({
  business: businessResultSchema,
  searchId: z.string().min(1),
});
export type SaveLeadRequest = z.infer<typeof saveLeadRequestSchema>;

export const approveLeadWorkRequestSchema = z.object({
  note: z.string().trim().max(1000).optional(),
});
export type ApproveLeadWorkRequest = z.infer<typeof approveLeadWorkRequestSchema>;

export const rejectLeadWorkRequestSchema = z.object({
  reason: z.string().trim().min(1).max(1000),
});
export type RejectLeadWorkRequest = z.infer<typeof rejectLeadWorkRequestSchema>;

export const updateLeadRequestSchema = z.object({
  status: leadStatusSchema.optional(),
  stage: leadStageSchema.optional(),
  priority: leadPrioritySchema.optional(),
  followUpAt: z.string().datetime().nullable().optional(),
  assignedPerson: z.string().trim().max(120).nullable().optional(),
  assignedToUserId: z.string().trim().nullable().optional(),
  assignedManagerId: z.string().trim().nullable().optional(),
  approvalStatus: leadApprovalStatusSchema.optional(),
  estimatedValue: z.number().nonnegative().nullable().optional(),
});
export type UpdateLeadRequest = z.infer<typeof updateLeadRequestSchema>;

export const savedLeadSchema = z.object({
  id: z.string(),
  business: businessResultSchema,
  status: leadStatusSchema.default('NEW'),
  stage: leadStageSchema.default('NEW'),
  priority: leadPrioritySchema.default('MEDIUM'),
  source: leadSourceSchema.default('manual'),
  locationSource: leadLocationSourceSchema.default('manual_pin'),
  assignedPerson: z.string().nullable().default(null),
  teamId: z.string().nullable().default(null),
  teamName: z.string().nullable().default(null),
  assignedToUserId: z.string().nullable().default(null),
  assignedToName: z.string().nullable().default(null),
  assignedToEmail: z.string().nullable().default(null),
  assignedManagerId: z.string().nullable().default(null),
  assignedManagerName: z.string().nullable().default(null),
  supportingExecutives: z
    .array(
      z.object({
        userId: z.string(),
        userName: z.string().optional(),
        teamId: z.string().nullable().optional(),
        teamName: z.string().nullable().optional(),
        role: z.string().default('MEMBER'),
        addedAt: z.string().optional(),
        addedBy: z.string().nullable().optional(),
      }),
    )
    .default([]),
  approvalStatus: leadApprovalStatusSchema.default('NONE'),
  approvedAt: z.string().nullable().default(null),
  approvedByUserId: z.string().nullable().default(null),
  approvedByName: z.string().nullable().default(null),
  managerReviewNotes: z.string().nullable().default(null),
  assignedByUserId: z.string().nullable().default(null),
  assignedByName: z.string().nullable().default(null),
  assignedAt: z.string().nullable().default(null),
  createdByUserId: z.string().nullable().default(null),
  createdByName: z.string().nullable().default(null),
  followUpAt: z.string().nullable().default(null),
  nextFollowUpAt: z.string().nullable().default(null),
  lastActivityAt: z.string().nullable().default(null),
  lastContactedAt: z.string().nullable().default(null),
  estimatedValue: z.number().nullable().default(null),
  notes: z.preprocess(
    (val) => (Array.isArray(val) ? val : []),
    z.array(z.object({ id: z.string(), body: z.string(), createdAt: z.string() })).default([]),
  ),
  tags: z.preprocess(
    (val) => (Array.isArray(val) ? val : []),
    z.array(z.object({ id: z.string(), name: z.string() })).default([]),
  ),
  createdAt: z.string().optional(),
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

export const userRoleSchema = z.enum([
  'ADMIN',
  'MANAGER',
  'MEMBER',
  'USER',
  'EXECUTIVE',
  'LEAD_EXECUTIVE_MANAGER',
  'FIELD_EXECUTIVE',
]);
export type UserRole = z.infer<typeof userRoleSchema>;

export function normalizeUserRole(role: string): 'ADMIN' | 'MANAGER' | 'MEMBER' {
  if (role === 'ADMIN') return 'ADMIN';
  if (role === 'MANAGER' || role === 'LEAD_EXECUTIVE_MANAGER') return 'MANAGER';
  return 'MEMBER';
}

export const authUserSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  displayName: z.string(),
  role: userRoleSchema,
  managerId: z.string().nullable().optional(),
  teamId: z.string().nullable().optional(),
  employeeId: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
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

export const authResponseSchema = z.object({
  user: authUserSchema,
  token: z.string().optional(),
});
export type AuthResponse = z.infer<typeof authResponseSchema>;

export const csrfResponseSchema = z.object({ csrfToken: z.string().min(32) });
export type CsrfResponse = z.infer<typeof csrfResponseSchema>;

// ─── Field Executive Login ──────────────────────────────────────────────────

export const fieldExecutiveLoginRequestSchema = z.object({
  login: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(128),
  accessCode: z.string().trim().min(1).max(128),
});
export type FieldExecutiveLoginRequest = z.infer<typeof fieldExecutiveLoginRequestSchema>;

// ─── Team ────────────────────────────────────────────────────────────────────

export const teamStatusSchema = z.enum(['ACTIVE', 'INACTIVE']);
export type TeamStatus = z.infer<typeof teamStatusSchema>;

export const teamSchema = z.object({
  id: z.string(),
  name: z.string(),
  code: z.string(),
  managerId: z.string(),
  managerName: z.string().optional(),
  managerEmail: z.string().optional(),
  description: z.string().nullable().default(null),
  status: teamStatusSchema,
  executiveCount: z.number().int().nonnegative().default(0),
  createdAt: z.string().datetime(),
});
export type Team = z.infer<typeof teamSchema>;

export const createTeamRequestSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(20),
  managerId: z.string().min(1),
  description: z.string().trim().max(500).optional(),
});
export type CreateTeamRequest = z.infer<typeof createTeamRequestSchema>;

export const updateTeamRequestSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  status: teamStatusSchema.optional(),
});
export type UpdateTeamRequest = z.infer<typeof updateTeamRequestSchema>;

// ─── Manager ─────────────────────────────────────────────────────────────────

export const fieldOpManagerSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  displayName: z.string(),
  phone: z.string().nullable().default(null),
  employeeId: z.string().nullable().default(null),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'DELETED']),
  teamCount: z.number().int().nonnegative().default(0),
  executiveCount: z.number().int().nonnegative().default(0),
  createdAt: z.string().datetime(),
});
export type FieldOpManager = z.infer<typeof fieldOpManagerSchema>;

export const createManagerRequestSchema = z.object({
  email: z.string().trim().email().max(254).toLowerCase(),
  displayName: z.string().trim().min(2).max(120),
  password: passwordSchema,
  phone: z.string().trim().max(20).optional(),
  employeeId: z.string().trim().max(50).optional(),
  accessCode: z.string().trim().min(3).max(64).optional(),
});
export type CreateManagerRequest = z.infer<typeof createManagerRequestSchema>;

export const updateManagerRequestSchema = z.object({
  displayName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(20).optional().nullable(),
  employeeId: z.string().trim().max(50).optional().nullable(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'DELETED']).optional(),
});
export type UpdateManagerRequest = z.infer<typeof updateManagerRequestSchema>;

export const createFieldExecutiveRequestSchema = z.object({
  email: z.string().trim().email().max(254).toLowerCase(),
  displayName: z.string().trim().min(2).max(120),
  password: passwordSchema,
  teamId: z.string().min(1),
  phone: z.string().trim().max(20).optional(),
  employeeId: z.string().trim().max(50).optional(),
  accessCode: z.string().trim().min(3).max(64).optional(),
});
export type CreateFieldExecutiveRequest = z.infer<typeof createFieldExecutiveRequestSchema>;
export const createTeamMemberRequestSchema = createFieldExecutiveRequestSchema;
export type CreateTeamMemberRequest = CreateFieldExecutiveRequest;

// ─── Access Code ─────────────────────────────────────────────────────────────

export const accessCodeStatusSchema = z.enum(['ACTIVE', 'REVOKED', 'EXPIRED']);
export type AccessCodeStatus = z.infer<typeof accessCodeStatusSchema>;

export const accessCodeSchema = z.object({
  id: z.string(),
  displayIdentifier: z.string(),
  assignedTo: z.string(),
  assignedToName: z.string().optional(),
  assignedToEmail: z.string().optional(),
  assignedType: z.enum(['MANAGER', 'MEMBER', 'FIELD_EXECUTIVE']),
  status: accessCodeStatusSchema,
  expiresAt: z.string().datetime().nullable().default(null),
  lastUsedAt: z.string().datetime().nullable().default(null),
  createdAt: z.string().datetime(),
});
export type AccessCode = z.infer<typeof accessCodeSchema>;

export const createAccessCodeRequestSchema = z.object({
  assignedTo: z.string().min(1),
  assignedType: z.enum(['MANAGER', 'MEMBER', 'FIELD_EXECUTIVE']),
  expiresAt: z.string().datetime().optional(),
  customCode: z.string().trim().min(3).max(64).optional(),
});
export type CreateAccessCodeRequest = z.infer<typeof createAccessCodeRequestSchema>;

export const setAccessCodeRequestSchema = z.object({
  accessCode: z.string().trim().min(3).max(64),
});
export type SetAccessCodeRequest = z.infer<typeof setAccessCodeRequestSchema>;

export const accessCodeCreatedSchema = accessCodeSchema.extend({
  rawCode: z.string(),
});
export type AccessCodeCreated = z.infer<typeof accessCodeCreatedSchema>;

// ─── Field Visit ─────────────────────────────────────────────────────────────

export const fieldVisitStatusSchema = z.enum([
  'ACTIVE',
  'COMPLETED',
  'CANCELLED',
  'SCHEDULED',
  'PENDING',
  'PENDING_APPROVAL',
]);
export type FieldVisitStatus = z.infer<typeof fieldVisitStatusSchema>;

export const loadRequirementItemSchema = z.object({
  id: z.string(),
  loadType: z.string().trim().min(1, 'Load type is required'),
  quantity: z.coerce.number().nonnegative().default(1),
  unit: z.string().trim().default('Units'),
  capacity: z.string().trim().default(''),
  specification: z.string().trim().default(''),
  details: z.string().trim().default(''),
  notes: z.string().trim().default(''),
});
export type LoadRequirementItem = z.infer<typeof loadRequirementItemSchema>;

export const visitAttachmentCategorySchema = z.enum([
  'PHOTO',
  'DOCUMENT',
  'AUDIT',
  'STRATEGY_PLAN',
]);
export type VisitAttachmentCategory = z.infer<typeof visitAttachmentCategorySchema>;

export const visitAttachmentStorageProviderSchema = z.enum([
  'CLOUDINARY',
  'CLOUDFLARE_R2',
  'LOCAL',
  'DATA_URL',
]);
export type VisitAttachmentStorageProvider = z.infer<typeof visitAttachmentStorageProviderSchema>;

export const visitAttachmentSchema = z.object({
  id: z.string(),
  visitId: z.string(),
  name: z.string(),
  category: visitAttachmentCategorySchema,
  mimeType: z.string(),
  size: z.number().int().nonnegative(),
  url: z.string().optional(),
  storageKey: z.string().optional(),
  storageProvider: visitAttachmentStorageProviderSchema.optional(),
  dataUrl: z.string().optional(),
  uploadedBy: z.string(),
  uploadedByName: z.string().optional(),
  createdAt: z.string().datetime(),
});
export type VisitAttachment = z.infer<typeof visitAttachmentSchema>;

export const followUpActionTypes = [
  'PRICE_QUOTATION',
  'FOLLOW_UP_CALL',
  'MEETING_REVISIT',
  'DEMO_PRESENTATION',
  'AUDIT_INSPECTION',
  'STRATEGY_MEETING',
  'EMAIL',
  'OTHER',
] as const;
export const followUpActionTypeSchema = z.enum(followUpActionTypes);
export type FollowUpActionType = z.infer<typeof followUpActionTypeSchema>;

export const followUpStatuses = [
  'PENDING',
  'COMPLETED',
  'RESCHEDULED',
  'CANCELLED',
  'OVERDUE',
] as const;
export const followUpStatusSchema = z.enum(followUpStatuses);
export type FollowUpStatus = z.infer<typeof followUpStatusSchema>;

export const followUpPriorities = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export const followUpPrioritySchema = z.enum(followUpPriorities);
export type FollowUpPriority = z.infer<typeof followUpPrioritySchema>;

export const actionPlanItemSchema = z.object({
  id: z.string(),
  actionType: followUpActionTypeSchema,
  title: z.string().default(''),
  dueAt: z.string(),
  priority: followUpPrioritySchema.default('MEDIUM'),
  status: followUpStatusSchema.default('PENDING'),
  notes: z.string().optional(),
  assignedToUserId: z.string().optional(),
  assignedToUserName: z.string().optional(),
  completedAt: z.string().nullable().optional(),
  completionNotes: z.string().optional(),
  rescheduledFrom: z.string().nullable().optional(),
  rescheduleReason: z.string().optional(),
  createdAt: z.string().datetime(),
});
export type ActionPlanItem = z.infer<typeof actionPlanItemSchema>;

export const fieldVisitSchema = z.object({
  id: z.string(),
  visitId: z.string().optional(),
  leadId: z.string().nullable().default(null),
  sourceLeadVisitId: z.string().nullable().optional(),
  sourceLeadFollowUpId: z.string().nullable().optional(),
  leadName: z.string().optional(),
  leadStage: z.string().optional(),
  leadStatus: z.string().optional(),
  leadPriority: z.string().optional(),
  clientName: z.string().optional(),
  clientCompany: z.string().optional(),
  clientPhone: z.string().optional(),
  clientAddress: z.string().optional(),
  executiveId: z.string(),
  executiveName: z.string().optional(),
  executiveEmail: z.string().optional(),
  teamId: z.string().nullable().default(null),
  teamName: z.string().optional(),
  managerId: z.string().nullable().default(null),
  managerName: z.string().optional(),
  scheduledDate: z.string(),
  scheduledTime: z.string().nullable().default(null),
  checkInTime: z.string().datetime().nullable().default(null),
  checkOutTime: z.string().datetime().nullable().default(null),
  durationMinutes: z.number().int().nonnegative().nullable().default(null),
  status: fieldVisitStatusSchema,
  purpose: z.string().default(''),
  notes: z.string().default(''),
  clientRequirements: z.string().default(''),
  loadRequirements: z.array(loadRequirementItemSchema).default([]),
  discussionNotes: z.string().default(''),
  clientFeedback: z.string().default(''),
  outcome: z.string().default(''),
  nextAction: z.string().default(''),
  followUpDate: z.string().nullable().default(null),
  summary: z.string().default(''),
  visitAddress: z.string().nullable().default(null),
  latitude: z.number().nullable().default(null),
  longitude: z.number().nullable().default(null),
  completedAt: z.string().datetime().nullable().default(null),
  completionNotes: z.string().default(''),
  approvedAt: z.string().datetime().nullable().default(null),
  approvedBy: z.string().nullable().default(null),
  approvedByName: z.string().optional(),
  attachmentCount: z.number().int().nonnegative().default(0),
  attachments: z.array(visitAttachmentSchema).optional().default([]),
  actionPlans: z.array(actionPlanItemSchema).optional().default([]),
  nextActionType: followUpActionTypeSchema.optional(),
  nextActionDueAt: z.string().nullable().optional(),
  nextActionPriority: followUpPrioritySchema.optional(),
  nextActionStatus: followUpStatusSchema.optional(),
  hiddenFromVisitsList: z.boolean().optional().default(false),
  createdBy: z.string(),
  createdAt: z.string().datetime(),
});
export type FieldVisit = z.infer<typeof fieldVisitSchema>;

export const startVisitRequestSchema = z.object({
  leadId: z.string().optional(),
  clientName: z.string().trim().optional(),
  clientCompany: z.string().trim().optional(),
  clientPhone: z.string().trim().optional(),
  clientAddress: z.string().trim().optional(),
  executiveId: z.string().optional(),
  purpose: z.string().trim().min(1, 'Purpose is required').max(500).default('Client Meeting'),
  notes: z.string().trim().max(5000).optional(),
});
export type StartVisitRequest = z.infer<typeof startVisitRequestSchema>;

export const updateActiveVisitRequestSchema = z.object({
  purpose: z.string().trim().max(500).optional(),
  clientRequirements: z.string().trim().max(5000).optional(),
  loadRequirements: z.array(loadRequirementItemSchema).optional(),
  discussionNotes: z.string().trim().max(5000).optional(),
  clientFeedback: z.string().trim().max(5000).optional(),
  visitAddress: z.string().trim().max(500).optional(),
});
export type UpdateActiveVisitRequest = z.infer<typeof updateActiveVisitRequestSchema>;

export const checkoutVisitRequestSchema = z.object({
  summary: z.string().trim().min(1, 'Final summary is required').max(5000),
  clientFeedback: z.string().trim().max(5000).optional(),
  outcome: z.string().trim().min(1, 'Outcome is required').max(120),
  nextAction: z.string().trim().max(500).optional(),
  followUpDate: z.string().trim().optional(),
  notes: z.string().trim().max(5000).optional(),
  actionType: followUpActionTypeSchema.optional(),
  actionTitle: z.string().trim().max(500).optional(),
  actionPriority: followUpPrioritySchema.optional(),
  actionNotes: z.string().trim().max(5000).optional(),
});
export type CheckoutVisitRequest = z.infer<typeof checkoutVisitRequestSchema>;

export const addActionPlanRequestSchema = z.object({
  actionType: followUpActionTypeSchema,
  title: z.string().trim().max(500).default(''),
  dueAt: z.string().min(1, 'Due date is required'),
  priority: followUpPrioritySchema.default('MEDIUM'),
  notes: z.string().trim().max(5000).optional(),
});
export type AddActionPlanRequest = z.infer<typeof addActionPlanRequestSchema>;

export const completeActionPlanRequestSchema = z.object({
  completionNotes: z.string().trim().max(5000).default(''),
});
export type CompleteActionPlanRequest = z.infer<typeof completeActionPlanRequestSchema>;

export const rescheduleActionPlanRequestSchema = z.object({
  newDueAt: z.string().min(1, 'New due date is required'),
  reason: z.string().trim().max(1000).default(''),
});
export type RescheduleActionPlanRequest = z.infer<typeof rescheduleActionPlanRequestSchema>;

export const presignAttachmentUploadRequestSchema = z.object({
  name: z.string().trim().min(1, 'File name is required'),
  category: visitAttachmentCategorySchema,
  mimeType: z.string().trim().min(1, 'MIME type is required'),
  size: z.number().int().nonnegative(),
});
export type PresignAttachmentUploadRequest = z.infer<
  typeof presignAttachmentUploadRequestSchema
>;

export const presignAttachmentUploadResponseSchema = z.object({
  uploadUrl: z.string(),
  storageKey: z.string(),
  publicUrl: z.string().optional(),
  storageProvider: visitAttachmentStorageProviderSchema,
  apiKey: z.string().optional(),
  timestamp: z.number().optional(),
  signature: z.string().optional(),
  folder: z.string().optional(),
  uploadPreset: z.string().optional(),
});
export type PresignAttachmentUploadResponse = z.infer<
  typeof presignAttachmentUploadResponseSchema
>;

export const uploadAttachmentRequestSchema = z.object({
  name: z.string().trim().min(1, 'File name is required'),
  category: visitAttachmentCategorySchema,
  mimeType: z.string().trim().min(1, 'MIME type is required'),
  size: z.number().int().nonnegative(),
  dataUrl: z.string().min(10, 'Data URL must be at least 10 characters').optional(),
  storageKey: z.string().trim().optional(),
  url: z.string().trim().optional(),
  storageProvider: visitAttachmentStorageProviderSchema.optional(),
});
export type UploadAttachmentRequest = z.infer<typeof uploadAttachmentRequestSchema>;

export const createFieldVisitRequestSchema = z.object({
  leadId: z.string().optional(),
  clientName: z.string().trim().optional(),
  clientCompany: z.string().trim().optional(),
  clientPhone: z.string().trim().optional(),
  executiveId: z.string().min(1),
  scheduledDate: z.string().min(1),
  scheduledTime: z.string().optional(),
  purpose: z.string().trim().max(500).default('Client Visit'),
  notes: z.string().trim().max(5000).default(''),
  visitAddress: z.string().trim().max(500).optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});
export type CreateFieldVisitRequest = z.infer<typeof createFieldVisitRequestSchema>;

export const completeFieldVisitRequestSchema = z.object({
  completionNotes: z.string().trim().max(5000).default(''),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});
export type CompleteFieldVisitRequest = z.infer<typeof completeFieldVisitRequestSchema>;

export const fieldVisitStatsSchema = z.object({
  total: z.number().int().nonnegative(),
  scheduled: z.number().int().nonnegative(),
  pending: z.number().int().nonnegative(),
  completed: z.number().int().nonnegative(),
  cancelled: z.number().int().nonnegative(),
  todayVisits: z.number().int().nonnegative(),
  thisWeekVisits: z.number().int().nonnegative(),
  completionRate: z.number(),
});
export type FieldVisitStats = z.infer<typeof fieldVisitStatsSchema>;

export const dateFieldVisitStatsSchema = z.object({
  date: z.string(),
  total: z.number().int().nonnegative(),
  scheduled: z.number().int().nonnegative(),
  pending: z.number().int().nonnegative(),
  pendingApproval: z.number().int().nonnegative(),
  completed: z.number().int().nonnegative(),
  cancelled: z.number().int().nonnegative(),
  completionRate: z.number(),
});
export type DateFieldVisitStats = z.infer<typeof dateFieldVisitStatsSchema>;

export const monthVisitSummarySchema = z.object({
  month: z.string(),
  days: z.record(
    z.string(),
    z.object({
      total: z.number().int().nonnegative(),
      scheduled: z.number().int().nonnegative(),
      pending: z.number().int().nonnegative(),
      completed: z.number().int().nonnegative(),
    }),
  ),
});
export type MonthVisitSummary = z.infer<typeof monthVisitSummarySchema>;

export const activityLogActionSchema = z.enum([
  'CREATED',
  'ASSIGNED',
  'RESCHEDULED',
  'STATUS_CHANGED',
  'COMPLETED',
  'APPROVED',
  'CANCELLED',
  'NOTES_ADDED',
  'REMOVED_FROM_VISITS_LIST',
]);
export const activityLogSchema = z.object({
  id: z.string(),
  visitId: z.string(),
  action: activityLogActionSchema,
  performedBy: z.string(),
  performedByName: z.string().optional(),
  performedByRole: z.string(),
  targetUserId: z.string().nullable().default(null),
  targetUserName: z.string().optional(),
  previousValue: z.string().nullable().default(null),
  newValue: z.string().nullable().default(null),
  notes: z.string().default(''),
  visitDate: z.string(),
  createdAt: z.string().datetime(),
});
export type ActivityLog = z.infer<typeof activityLogSchema>;

export const resetUserPasswordRequestSchema = z.object({
  newPassword: passwordSchema,
});
export type ResetUserPasswordRequest = z.infer<typeof resetUserPasswordRequestSchema>;

export const attendanceRecordSchema = z.object({
  id: z.string(),
  userId: z.string(),
  userName: z.string(),
  userRole: z.string(),
  date: z.string(),
  checkInTime: z.string().datetime(),
  checkInNotes: z.string().optional().default(''),
  checkOutTime: z.string().datetime().nullable().default(null),
  checkOutNotes: z.string().optional().default(''),
  durationMinutes: z.number().nullable().default(null),
  status: z.enum(['CHECKED_IN', 'CHECKED_OUT']),
  createdAt: z.string().datetime().optional(),
});
export type AttendanceRecord = z.infer<typeof attendanceRecordSchema>;

export const checkInRequestSchema = z.object({
  notes: z.string().trim().max(1000).optional(),
});
export type CheckInRequest = z.infer<typeof checkInRequestSchema>;

export const checkOutRequestSchema = z.object({
  notes: z.string().trim().max(1000).optional(),
});
export type CheckOutRequest = z.infer<typeof checkOutRequestSchema>;

// ============================================================================
// AI Business Audit & Strategy Intelligence Contracts (Day 2)
// ============================================================================

export const aiAuditBusinessInfoSchema = z.object({
  name: z.string().trim().min(1, 'Business name is required'),
  websiteUrl: z.string().trim().optional().default(''),
  industry: z.string().trim().optional().default(''),
  location: z.string().trim().optional().default(''),
  businessType: z.string().trim().optional().default(''),
  contactPerson: z.string().trim().optional().default(''),
  existingRequirements: z.string().trim().optional().default(''),
  additionalNotes: z.string().trim().optional().default(''),
});
export type AiAuditBusinessInfo = z.infer<typeof aiAuditBusinessInfoSchema>;

export const startAiAuditRequestSchema = z.object({
  websiteUrl: z.string().trim().optional().default(''),
  businessInformation: aiAuditBusinessInfoSchema.optional(),
  name: z.string().trim().optional(),
  industry: z.string().trim().optional(),
  location: z.string().trim().optional(),
  businessType: z.string().trim().optional(),
  contactPerson: z.string().trim().optional(),
  existingRequirements: z.string().trim().optional(),
  additionalNotes: z.string().trim().optional(),
});
export type StartAiAuditRequest = z.infer<typeof startAiAuditRequestSchema>;

export const websitePageTypeSchema = z.enum([
  'HOMEPAGE',
  'ABOUT',
  'SERVICES',
  'PRODUCTS',
  'CONTACT',
  'OTHER',
]);
export type WebsitePageType = z.infer<typeof websitePageTypeSchema>;

export const websitePageScannedSchema = z.object({
  url: z.string(),
  pageType: websitePageTypeSchema,
  title: z.string().optional().default(''),
  statusCode: z.number().default(200),
  contentSnippet: z.string().optional().default(''),
});
export type WebsitePageScanned = z.infer<typeof websitePageScannedSchema>;

export const websiteContactInfoSchema = z.object({
  emails: z.array(z.string()).default([]),
  phones: z.array(z.string()).default([]),
  addresses: z.array(z.string()).default([]),
  socialLinks: z
    .array(
      z.object({
        platform: z.string(),
        url: z.string(),
      }),
    )
    .default([]),
});
export type WebsiteContactInfo = z.infer<typeof websiteContactInfoSchema>;

export const websiteTechnicalObservationsSchema = z.object({
  cms: z.string().optional(),
  technologies: z.array(z.string()).default([]),
  sslValid: z.boolean().default(false),
  responseTimeMs: z.number().default(0),
  serverHeader: z.string().optional(),
});
export type WebsiteTechnicalObservations = z.infer<typeof websiteTechnicalObservationsSchema>;

export const websiteResearchResultSchema = z.object({
  isReachable: z.boolean().default(false),
  statusCode: z.number().optional(),
  responseTimeMs: z.number().default(0),
  title: z.string().optional().default(''),
  metaDescription: z.string().optional().default(''),
  headline: z.string().optional().default(''),
  detectedTech: z.array(z.string()).default([]),
  pagesScanned: z.number().default(1),
  pages: z.array(websitePageScannedSchema).default([]),
  services: z.array(z.string()).default([]),
  products: z.array(z.string()).default([]),
  contactInfo: websiteContactInfoSchema.default({
    emails: [],
    phones: [],
    addresses: [],
    socialLinks: [],
  }),
  navigation: z
    .array(
      z.object({
        label: z.string(),
        url: z.string(),
      }),
    )
    .default([]),
  technicalObservations: websiteTechnicalObservationsSchema.default({
    technologies: [],
    sslValid: false,
    responseTimeMs: 0,
  }),
  extractedHighlights: z.array(z.string()).default([]),
  rawSummary: z.string().default(''),
  error: z
    .object({
      code: z.string(),
      message: z.string(),
    })
    .optional(),
});
export type WebsiteResearchResult = z.infer<typeof websiteResearchResultSchema>;

// Day 3: AI Business Audit Engine Contracts
export const aiAuditOpportunityImpactSchema = z.enum(['HIGH', 'MEDIUM', 'LOW']);
export type AiAuditOpportunityImpact = z.infer<typeof aiAuditOpportunityImpactSchema>;

export const aiAuditRiskSeveritySchema = z.enum(['HIGH', 'MEDIUM', 'LOW']);
export type AiAuditRiskSeverity = z.infer<typeof aiAuditRiskSeveritySchema>;

export const aiAuditTimeframeSchema = z.enum(['IMMEDIATE', 'SHORT_TERM', 'LONG_TERM']);
export type AiAuditTimeframe = z.infer<typeof aiAuditTimeframeSchema>;

export const aiAuditFindingsSchema = z.object({
  overallScore: z.number().min(0).max(100).default(0),
  seoScore: z.number().min(0).max(100).default(0),
  uiUxScore: z.number().min(0).max(100).default(0),
  contentScore: z.number().min(0).max(100).default(0),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  seoObservations: z.array(z.string()).default([]),
  uiUxObservations: z.array(z.string()).default([]),
  contentObservations: z.array(z.string()).default([]),
});
export type AiAuditFindings = z.infer<typeof aiAuditFindingsSchema>;

export const aiAuditOpportunitySchema = z.object({
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  impact: aiAuditOpportunityImpactSchema.default('MEDIUM'),
  category: z.string().trim().default('Growth'),
});
export type AiAuditOpportunity = z.infer<typeof aiAuditOpportunitySchema>;

export const aiAuditRiskSchema = z.object({
  title: z.string().trim().min(1),
  severity: aiAuditRiskSeveritySchema.default('MEDIUM'),
  mitigation: z.string().trim().min(1),
});
export type AiAuditRisk = z.infer<typeof aiAuditRiskSchema>;

export const aiAuditRecommendationSchema = z.object({
  priority: z.number().int().min(1).default(1),
  action: z.string().trim().min(1),
  expectedOutcome: z.string().trim().min(1),
  timeframe: aiAuditTimeframeSchema.default('SHORT_TERM'),
});
export type AiAuditRecommendation = z.infer<typeof aiAuditRecommendationSchema>;

export const aiAuditAnalysisResultSchema = z.object({
  executiveSummary: z.string().default(''),
  findings: aiAuditFindingsSchema,
  opportunities: z.array(aiAuditOpportunitySchema).default([]),
  risks: z.array(aiAuditRiskSchema).default([]),
  recommendations: z.array(aiAuditRecommendationSchema).default([]),
  analyzedAt: z.string().optional(),
});
export type AiAuditAnalysisResult = z.infer<typeof aiAuditAnalysisResultSchema>;

export const aiAuditRecordSchema = z.object({
  id: z.string(),
  leadId: z.string(),
  userId: z.string(),
  websiteUrl: z.string(),
  businessInformation: aiAuditBusinessInfoSchema,
  websiteResearch: websiteResearchResultSchema,
  auditResult: aiAuditAnalysisResultSchema.optional(),
  status: z
    .enum([
      'PENDING',
      'RESEARCH_COMPLETED',
      'RESEARCH_FAILED',
      'AUDIT_COMPLETED',
      'AUDIT_FAILED',
      'FAILED',
    ])
    .default('RESEARCH_COMPLETED'),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
});
export type AiAuditRecord = z.infer<typeof aiAuditRecordSchema>;

// ============================================================================
// Day 4: AI Opportunity Analysis & Strategic Growth Intelligence Contracts
// ============================================================================

export const aiStrategyPrioritySchema = z.enum(['HIGH', 'MEDIUM', 'LOW']);
export type AiStrategyPriority = z.infer<typeof aiStrategyPrioritySchema>;

export const aiStrategyComplexitySchema = z.enum(['LOW', 'MEDIUM', 'HIGH']);
export type AiStrategyComplexity = z.infer<typeof aiStrategyComplexitySchema>;

export const aiStrategyOpportunitySchema = z.object({
  title: z.string().trim().min(1),
  marketPotential: z.string().trim().min(1),
  priority: aiStrategyPrioritySchema.default('HIGH'),
  estimatedRevenueImpact: z.string().trim().optional(),
});
export type AiStrategyOpportunity = z.infer<typeof aiStrategyOpportunitySchema>;

export const aiDigitalStrategySchema = z.object({
  corePillars: z.array(z.string()).default([]),
  targetAudience: z.string().trim().default(''),
  positioningStatement: z.string().trim().default(''),
  channelsToLeverage: z.array(z.string()).default([]),
});
export type AiDigitalStrategy = z.infer<typeof aiDigitalStrategySchema>;

export const aiRecommendedSolutionSchema = z.object({
  solutionName: z.string().trim().min(1),
  description: z.string().trim().min(1),
  businessBenefit: z.string().trim().min(1),
  estimatedRoi: z.string().trim().default(''),
  complexity: aiStrategyComplexitySchema.default('MEDIUM'),
});
export type AiRecommendedSolution = z.infer<typeof aiRecommendedSolutionSchema>;

export const aiRoadmapPhaseSchema = z.object({
  phase: z.string().trim().min(1),
  timeframe: z.string().trim().min(1),
  deliverables: z.array(z.string()).default([]),
  milestones: z.array(z.string()).default([]),
});
export type AiRoadmapPhase = z.infer<typeof aiRoadmapPhaseSchema>;

export const aiStrategyResultSchema = z.object({
  businessOverview: z.string().trim().default(''),
  businessOpportunities: z.array(aiStrategyOpportunitySchema).default([]),
  digitalStrategy: aiDigitalStrategySchema,
  recommendedSolutions: z.array(aiRecommendedSolutionSchema).default([]),
  implementationRoadmap: z.array(aiRoadmapPhaseSchema).default([]),
  generatedAt: z.string().optional(),
});
export type AiStrategyResult = z.infer<typeof aiStrategyResultSchema>;

export const aiStrategyRecordSchema = z.object({
  id: z.string(),
  leadId: z.string(),
  auditId: z.string(),
  userId: z.string(),
  businessOverview: z.string().trim().default(''),
  businessOpportunities: z.array(aiStrategyOpportunitySchema).default([]),
  digitalStrategy: aiDigitalStrategySchema,
  recommendedSolutions: z.array(aiRecommendedSolutionSchema).default([]),
  implementationRoadmap: z.array(aiRoadmapPhaseSchema).default([]),
  generatedAt: z.string(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
});
export type AiStrategyRecord = z.infer<typeof aiStrategyRecordSchema>;

export const startAiStrategyRequestSchema = z.object({
  focusArea: z.string().trim().optional(),
  targetBudget: z.string().trim().optional(),
  timelinePreference: z.string().trim().optional(),
  customGoals: z.string().trim().optional(),
});
export type StartAiStrategyRequest = z.infer<typeof startAiStrategyRequestSchema>;

