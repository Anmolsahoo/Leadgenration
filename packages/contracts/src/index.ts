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
  attribution: z.string(),
});
export type LocationSearchResponse = z.infer<typeof locationSearchResponseSchema>;

export const businessProviderSchema = z.enum(['OPENSTREETMAP', 'GOOGLE', 'MANUAL']);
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
  osmType: z.enum(['node', 'way', 'relation']).optional(),
  osmId: z.number().int().positive().optional(),
  name: z.string(),
  category: z.string(),
  type: z.string().default('Business'),
  scale: businessScaleSchema.default('Unknown'),
  reviewCount: z.number().int().nonnegative().default(0).optional(),
  rating: z.number().nonnegative().default(0).optional(),
  employeeCount: z.number().int().nonnegative().default(0).optional(),
  branchCount: z.number().int().nonnegative().default(1).optional(),
  phone: z.string().nullable().default(null),
  mobile: z.string().nullable().default(null),
  website: z.string().nullable().default(null),
  email: z.string().nullable().default(null),
  openingHours: z.string().nullable().default(null),
  address: businessAddressSchema.default({}),
  latitude: z.number(),
  longitude: z.number(),
  distanceMeters: z.number().nonnegative(),
  leadScore: z.number().int().min(0).max(100),
  dataQuality: z.number().int().min(0).max(100).default(0),
  crmStatus: z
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
    .default('NEW'),
  notes: z.string().default(''),
  tags: z.array(z.string()).default([]),
  source: z.string().default('search'),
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

export const leadStageSchema = z.enum([
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'MEETING_SCHEDULED',
  'PROPOSAL',
  'NEGOTIATION',
  'WON',
  'LOST',
  'ON_HOLD',
]);
export type LeadStage = z.infer<typeof leadStageSchema>;

export const leadStatusSchema = z.enum([
  'NEW',
  'CONTACTED',
  'INTERESTED',
  'FOLLOW_UP',
  'QUALIFIED',
  'CONVERTED',
  'PROPOSAL',
  'WON',
  'LOST',
  'OPEN',
  'ACTIVE',
  'CLOSED',
  'ARCHIVED',
]);
export type LeadStatus = z.infer<typeof leadStatusSchema>;

export const leadPrioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL', 'URGENT']);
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

export const leadSourceSchema = z.enum(['manual', 'google_maps', 'field_visit', 'import', 'other']);
export type LeadSource = z.infer<typeof leadSourceSchema>;

export const leadLocationSourceSchema = z.enum(['manual_pin', 'google_places', 'geocoded']);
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
  status: leadStatusSchema,
  stage: leadStageSchema.default('NEW'),
  priority: leadPrioritySchema,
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
  notes: z.array(z.object({ id: z.string(), body: z.string(), createdAt: z.string() })),
  tags: z.array(z.object({ id: z.string(), name: z.string() })),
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

export const authResponseSchema = z.object({ user: authUserSchema });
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
  'SCHEDULED',
  'PENDING',
  'PENDING_APPROVAL',
  'COMPLETED',
  'CANCELLED',
]);
export type FieldVisitStatus = z.infer<typeof fieldVisitStatusSchema>;

export const fieldVisitSchema = z.object({
  id: z.string(),
  leadId: z.string().nullable().default(null),
  leadName: z.string().optional(),
  executiveId: z.string(),
  executiveName: z.string().optional(),
  executiveEmail: z.string().optional(),
  teamId: z.string().nullable().default(null),
  teamName: z.string().optional(),
  managerId: z.string().nullable().default(null),
  managerName: z.string().optional(),
  scheduledDate: z.string(),
  scheduledTime: z.string().nullable().default(null),
  status: fieldVisitStatusSchema,
  purpose: z.string().default(''),
  notes: z.string().default(''),
  visitAddress: z.string().nullable().default(null),
  latitude: z.number().nullable().default(null),
  longitude: z.number().nullable().default(null),
  completedAt: z.string().datetime().nullable().default(null),
  completionNotes: z.string().default(''),
  approvedAt: z.string().datetime().nullable().default(null),
  approvedBy: z.string().nullable().default(null),
  approvedByName: z.string().optional(),
  createdBy: z.string(),
  createdAt: z.string().datetime(),
});
export type FieldVisit = z.infer<typeof fieldVisitSchema>;

export const createFieldVisitRequestSchema = z.object({
  leadId: z.string().optional(),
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
