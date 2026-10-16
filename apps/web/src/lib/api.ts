import {
  apiErrorSchema,
  authResponseSchema,
  csrfResponseSchema,
  healthResponseSchema,
  type AuthResponse,
  type HealthResponse,
  type LoginRequest,
  type FieldExecutiveLoginRequest,
  locationSearchResponseSchema,
  searchResponseSchema,
  searchProgressEventSchema,
  createSearchResponseSchema,
  type CreateSearchRequest,
  type CreateSearchResponse,
  type LocationSearchResponse,
  type SearchResponse,
  type SearchProgressEvent,
  type BusinessResult,
  businessResultSchema,
  dashboardSummarySchema,
  type DashboardSummary,
  enrichmentResponseSchema,
  type EnrichmentResponse,
  type SavedLead,
  savedLeadSchema,
  type UpdateLeadRequest,
  type RegisterRequest,
  type ExportFilter,
  type ExportHistoryItem,
  exportHistoryItemSchema,
  type AddSupportingExecutiveRequest,
  type AssignLeadRequest,
  type CreateLeadActivityRequest,
  type RecordLeadVisitRequest,
  type LeadActivity,
  leadActivitySchema,
  type LeadVisit,
  leadVisitSchema,
  type LeadAssignment,
  leadAssignmentSchema,
  type LeadFollowUp,
  leadFollowUpSchema,
  type CreateLeadFollowUpRequest,
  type CreateManualLeadRequest,
  type CheckLeadDuplicateRequest,
  type CheckLeadDuplicateResponse,
  checkLeadDuplicateResponseSchema,
  type UpdateLeadFollowUpRequest,
  type LeadOverviewStats,
  leadOverviewStatsSchema,
  type LeadPerformanceStats,
  leadPerformanceStatsSchema,
  type FieldOpManager,
  type Team,
  type AccessCode,
  type AccessCodeCreated,
  type FieldVisit,
  type FieldVisitStats,
  type DateFieldVisitStats,
  type MonthVisitSummary,
  type ActivityLog,
  dateFieldVisitStatsSchema,
  monthVisitSummarySchema,
  activityLogSchema,
  type CreateManagerRequest,
  type UpdateManagerRequest,
  type CreateTeamRequest,
  type UpdateTeamRequest,
  type CreateFieldExecutiveRequest,
  type CreateAccessCodeRequest,
  type CreateFieldVisitRequest,
  type CompleteFieldVisitRequest,
  type StartVisitRequest,
  type UpdateActiveVisitRequest,
  type CheckoutVisitRequest,
  type AddActionPlanRequest,
  type CompleteActionPlanRequest,
  type RescheduleActionPlanRequest,
  type UploadAttachmentRequest,
  type VisitAttachment,
  type VisitAttachmentCategory,
  type PresignAttachmentUploadRequest,
  type PresignAttachmentUploadResponse,
  type CreateWorkAssignmentRequest,
  type UpdateWorkAssignmentRequest,
  type WorkAssignment,
  workAssignmentSchema,
  type AttendanceRecord,
  attendanceRecordSchema,
  type CheckInRequest,
  type CheckOutRequest,
  type StartAiAuditRequest,
  type AiAuditRecord,
  aiAuditRecordSchema,
  type StartAiStrategyRequest,
  type AiStrategyRecord,
  aiStrategyRecordSchema,
} from '@leadsphere/contracts';

const apiOrigin = import.meta.env.VITE_API_URL ?? 'http://localhost:4100/api/v1';
const healthOrigin = apiOrigin.replace(/\/api\/v1\/?$/, '');
let csrfToken: string | undefined;
let refreshPromise: Promise<AuthResponse> | undefined;

export class ApiClientError extends Error {
  public constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

async function parseError(response: Response): Promise<ApiClientError> {
  const payload: unknown = await response.json().catch(() => undefined);
  const parsed = apiErrorSchema.safeParse(payload);
  if (parsed.success) {
    return new ApiClientError(
      response.status,
      parsed.data.error.code,
      parsed.data.error.message,
      parsed.data.error.details,
    );
  }

  return new ApiClientError(
    response.status,
    'REQUEST_FAILED',
    'The request could not be completed.',
  );
}

function readCookieValue(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]!) : undefined;
}

export async function getCsrfToken(forceFresh = false): Promise<string> {
  if (!forceFresh) {
    const cookieToken = readCookieValue('ls_csrf');
    if (cookieToken) {
      csrfToken = cookieToken;
      return csrfToken;
    }
    if (csrfToken) return csrfToken;
  }

  let response: Response;
  try {
    response = await fetch(`${apiOrigin}/auth/csrf`, {
      credentials: 'include',
      cache: 'no-store',
    });
  } catch {
    const cookieToken = readCookieValue('ls_csrf');
    if (cookieToken) {
      csrfToken = cookieToken;
      return csrfToken;
    }
    throw new ApiClientError(
      503,
      'SERVER_UNAVAILABLE',
      'LeadSphere API server is currently starting up. Please wait 3-5 seconds and retry.',
    );
  }

  if (!response.ok) throw await parseError(response);
  const payload = csrfResponseSchema.parse(await response.json());
  csrfToken = payload.csrfToken;
  return csrfToken;
}

async function refreshSession(): Promise<AuthResponse> {
  refreshPromise ??= (async () => {
    const token = await getCsrfToken();
    const response = await fetch(`${apiOrigin}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
      headers: { 'x-csrf-token': token },
    });
    csrfToken = undefined;
    if (!response.ok) throw await parseError(response);
    const json: unknown = await response.json();
    if (
      typeof json === 'object' &&
      json !== null &&
      'token' in json &&
      typeof (json as { token?: unknown }).token === 'string' &&
      typeof localStorage !== 'undefined'
    ) {
      localStorage.setItem('leadsphere:access-token', (json as { token: string }).token);
    }
    return authResponseSchema.parse(json);
  })().finally(() => {
    refreshPromise = undefined;
  });

  return refreshPromise;
}

async function request(
  path: string,
  init: RequestInit = {},
  options: { refreshOnUnauthorized?: boolean; csrf?: boolean; retryCsrfOnForbidden?: boolean } = {},
): Promise<Response> {
  const retryCsrf = options.retryCsrfOnForbidden ?? true;
  const headers = new Headers(init.headers);
  if (typeof localStorage !== 'undefined') {
    const token = localStorage.getItem('leadsphere:access-token');
    if (token && !headers.has('authorization')) {
      headers.set('authorization', `Bearer ${token}`);
    }
  }
  if (options.csrf) {
    try {
      headers.set('x-csrf-token', await getCsrfToken());
    } catch {
      // Allow request to proceed if CSRF token cannot be fetched
    }
  }
  if (init.body !== undefined) headers.set('content-type', 'application/json');

  let response: Response;
  try {
    response = await fetch(`${apiOrigin}${path}`, {
      ...init,
      headers,
      credentials: 'include',
      cache: 'no-store',
    });
  } catch (err: unknown) {
    if (err instanceof ApiClientError) throw err;
    throw new ApiClientError(
      503,
      'SERVER_UNAVAILABLE',
      'LeadSphere API server is currently initializing or unreachable. Please wait a few seconds and try again.',
    );
  }

  if (response.status === 401 && options.refreshOnUnauthorized) {
    await refreshSession();
    return request(path, init, { ...options, refreshOnUnauthorized: false });
  }

  if (response.status === 403 && options.csrf && retryCsrf) {
    // If CSRF token was stale due to session rotation, fetch fresh token and retry once
    csrfToken = undefined;
    const freshToken = await getCsrfToken(true);
    const retryHeaders = new Headers(init.headers);
    retryHeaders.set('x-csrf-token', freshToken);
    if (init.body !== undefined) retryHeaders.set('content-type', 'application/json');

    return fetch(`${apiOrigin}${path}`, {
      ...init,
      headers: retryHeaders,
      credentials: 'include',
      cache: 'no-store',
    });
  }

  return response;
}

async function authMutation(
  path: string,
  body?: unknown,
  options: { csrf?: boolean } = {},
): Promise<AuthResponse> {
  const response = await request(
    path,
    {
      method: 'POST',
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    },
    { csrf: options.csrf ?? false },
  );
  csrfToken = undefined;
  if (!response.ok) throw await parseError(response);
  const json: unknown = await response.json();
  if (
    typeof json === 'object' &&
    json !== null &&
    'token' in json &&
    typeof (json as { token?: unknown }).token === 'string' &&
    typeof localStorage !== 'undefined'
  ) {
    localStorage.setItem('leadsphere:access-token', (json as { token: string }).token);
  }
  return authResponseSchema.parse(json);
}

export async function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const response = await fetch(`${healthOrigin}/health`, {
    credentials: 'include',
    cache: 'no-store',
    ...(signal === undefined ? {} : { signal }),
  });

  const payload: unknown = await response.json();
  return healthResponseSchema.parse(payload);
}

export function register(input: RegisterRequest): Promise<AuthResponse> {
  return authMutation('/auth/register', input, { csrf: true });
}

export function login(input: LoginRequest): Promise<AuthResponse> {
  return authMutation('/auth/login', input);
}

export async function getAuthProviders(signal?: AbortSignal): Promise<{ google: boolean }> {
  try {
    const response = await fetch(`${apiOrigin}/auth/providers`, {
      credentials: 'include',
      cache: 'no-store',
      ...(signal ? { signal } : {}),
    });
    if (!response.ok) return { google: false };
    const payload: unknown = await response.json().catch(() => null);
    if (
      typeof payload === 'object' &&
      payload !== null &&
      'google' in payload &&
      typeof (payload as { google?: unknown }).google === 'boolean'
    ) {
      return { google: (payload as { google: boolean }).google };
    }
    return { google: false };
  } catch {
    // If backend is still starting up or offline, smoothly fallback without crashing UI
    return { google: false };
  }
}

export function startGoogleOAuth(): void {
  window.location.assign(`${apiOrigin}/auth/google`);
}

export async function getCurrentUser(): Promise<AuthResponse> {
  const response = await request('/auth/me', {}, { refreshOnUnauthorized: true });
  if (!response.ok) throw await parseError(response);
  return authResponseSchema.parse(await response.json());
}

export async function logout(): Promise<void> {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem('leadsphere:access-token');
  }
  const response = await request('/auth/logout', { method: 'POST' }, { csrf: false });
  csrfToken = undefined;
  if (!response.ok && response.status !== 401) throw await parseError(response);
}

export async function searchLocations(
  query: string,
  signal?: AbortSignal,
): Promise<LocationSearchResponse> {
  const response = await request(
    `/locations/search?q=${encodeURIComponent(query)}`,
    { ...(signal ? { signal } : {}) },
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return locationSearchResponseSchema.parse(await response.json());
}

export async function createSearch(input: CreateSearchRequest): Promise<CreateSearchResponse> {
  const response = await request(
    '/searches',
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return createSearchResponseSchema.parse(await response.json());
}

export interface SearchResultQuery {
  page: number;
  limit: number;
  name?: string;
  category?: string;
  type?: string;
  scale?: ExportFilter['scale'];
  city?: string;
  district?: string;
  state?: string;
  pincode?: string;
  maxDistanceMeters?: number;
  minLeadScore?: number;
  minDataQuality?: number;
  contact: 'all' | 'phone' | 'noPhone' | 'email';
  website: 'all' | 'present' | 'missing';
  addressQuality: 'all' | 'full' | 'partial';
  crmStatus: 'all' | 'NEW' | 'CONTACTED' | 'INTERESTED' | 'FOLLOW_UP' | 'PROPOSAL' | 'WON' | 'LOST';
  sortBy:
    | 'distance'
    | 'leadScore'
    | 'dataQuality'
    | 'businessName'
    | 'category'
    | 'type'
    | 'scale'
    | 'city';
  sortOrder: 'asc' | 'desc';
}

export async function getSearch(
  id: string,
  query: SearchResultQuery,
  signal?: AbortSignal,
): Promise<SearchResponse> {
  const searchParameters = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') searchParameters.set(key, String(value));
  }
  const response = await request(
    `/searches/${encodeURIComponent(id)}?${searchParameters.toString()}`,
    { ...(signal ? { signal } : {}) },
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return searchResponseSchema.parse(await response.json());
}

export async function getDashboardSummary(signal?: AbortSignal): Promise<DashboardSummary> {
  const response = await request(
    '/dashboard/summary',
    { ...(signal ? { signal } : {}) },
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return dashboardSummarySchema.parse(await response.json());
}

export function subscribeToSearchProgress(
  id: string,
  onProgress: (event: SearchProgressEvent) => void,
): () => void {
  const source = new EventSource(`${apiOrigin}/searches/${encodeURIComponent(id)}/events`, {
    withCredentials: true,
  });
  const listener = (message: Event): void => {
    if (!(message instanceof MessageEvent) || typeof message.data !== 'string') return;
    try {
      const event = searchProgressEventSchema.parse(JSON.parse(message.data) as unknown);
      onProgress(event);
      if (['COMPLETED', 'PARTIAL', 'FAILED', 'CANCELLED'].includes(event.status)) source.close();
    } catch {
      // Ignore malformed stream frames; the periodic query remains a fallback.
    }
  };
  source.addEventListener('progress', listener);
  return () => {
    source.removeEventListener('progress', listener);
    source.close();
  };
}

export interface SearchHistoryItem {
  id: string;
  locationName: string;
  businessType: string;
  status: string;
  createdAt: string;
}
export async function getSearchHistory(signal?: AbortSignal): Promise<SearchHistoryItem[]> {
  const response = await request(
    '/searches',
    { ...(signal ? { signal } : {}) },
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return ((await response.json()) as { searches: SearchHistoryItem[] }).searches;
}

export async function cancelSearch(id: string): Promise<void> {
  const response = await request(
    `/searches/${encodeURIComponent(id)}/cancel`,
    { method: 'POST' },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
}

export async function enrichBusinesses(
  searchId: string,
  providerIds: string[],
): Promise<EnrichmentResponse> {
  const response = await request(
    '/places/enrich',
    { method: 'POST', body: JSON.stringify({ searchId, providerIds }) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return enrichmentResponseSchema.parse(await response.json());
}

export async function getBusinessDetails(
  searchId: string,
  providerId: string,
): Promise<BusinessResult> {
  const response = await request(
    `/places/${encodeURIComponent(providerId)}/details?searchId=${encodeURIComponent(searchId)}`,
    {},
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { business: unknown };
  return businessResultSchema.parse(payload.business);
}

export async function saveLead(searchId: string, business: BusinessResult): Promise<SavedLead> {
  const response = await request(
    '/leads',
    { method: 'POST', body: JSON.stringify({ searchId, business }) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const payload: unknown = await response.json();
  return savedLeadSchema.parse((payload as { lead: unknown }).lead);
}

export async function createManualLead(input: CreateManualLeadRequest): Promise<SavedLead> {
  const response = await request(
    '/leads/manual',
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const payload: unknown = await response.json();
  return savedLeadSchema.parse((payload as { lead: unknown }).lead);
}

export async function checkLeadDuplicate(
  input: CheckLeadDuplicateRequest,
  signal?: AbortSignal,
): Promise<CheckLeadDuplicateResponse> {
  const response = await request(
    '/leads/check-duplicate',
    {
      method: 'POST',
      body: JSON.stringify(input),
      ...(signal ? { signal } : {}),
    },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return checkLeadDuplicateResponseSchema.parse(await response.json());
}

async function downloadXlsxResponse(response: Response): Promise<void> {
  if (!response.ok) throw await parseError(response);
  const disposition = response.headers.get('content-disposition') ?? '';
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? 'leads.xlsx';
  const url = URL.createObjectURL(await response.blob());
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export async function exportSearchXlsx(
  searchId: string,
  providerIds?: string[],
  filters?: ExportFilter,
): Promise<void> {
  const response = await request(
    '/exports/xlsx',
    {
      method: 'POST',
      body: JSON.stringify({
        searchId,
        ...(providerIds?.length ? { providerIds } : {}),
        ...(!providerIds?.length && filters ? { filters } : {}),
      }),
    },
    { csrf: true, refreshOnUnauthorized: true },
  );
  await downloadXlsxResponse(response);
}

export async function getExportHistory(signal?: AbortSignal): Promise<ExportHistoryItem[]> {
  const response = await request(
    '/exports',
    { ...(signal ? { signal } : {}) },
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { exports: unknown[] };
  return payload.exports.map((item) => exportHistoryItemSchema.parse(item));
}

export async function downloadExport(id: string): Promise<void> {
  const response = await request(
    `/exports/${encodeURIComponent(id)}/download`,
    {},
    { refreshOnUnauthorized: true },
  );
  await downloadXlsxResponse(response);
}

export async function getSavedLeads(
  filters?: {
    executiveId?: string | undefined;
    status?: string | undefined;
    stage?: string | undefined;
    priority?: string | undefined;
    search?: string | undefined;
    scope?: 'all' | 'assigned' | 'unassigned' | 'mine' | undefined;
  },
  signal?: AbortSignal,
): Promise<SavedLead[]> {
  const params = new URLSearchParams();
  if (filters?.executiveId) params.set('executiveId', filters.executiveId);
  if (filters?.status && filters.status !== 'all') params.set('status', filters.status);
  if (filters?.stage && filters.stage !== 'all') params.set('stage', filters.stage);
  if (filters?.priority && filters.priority !== 'all') params.set('priority', filters.priority);
  if (filters?.search?.trim()) params.set('search', filters.search.trim());
  if (filters?.scope) params.set('scope', filters.scope);

  const qs = params.toString();
  const response = await request(
    `/leads${qs ? `?${qs}` : ''}`,
    { ...(signal ? { signal } : {}) },
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { leads: unknown[] };
  return payload.leads.map((lead) => savedLeadSchema.parse(lead));
}

export async function getSavedLead(id: string, signal?: AbortSignal): Promise<SavedLead> {
  const response = await request(
    `/leads/${encodeURIComponent(id)}`,
    { ...(signal ? { signal } : {}) },
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return savedLeadSchema.parse(((await response.json()) as { lead: unknown }).lead);
}

export async function updateSavedLead(id: string, input: UpdateLeadRequest): Promise<SavedLead> {
  const response = await request(
    `/leads/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return savedLeadSchema.parse(((await response.json()) as { lead: unknown }).lead);
}

export async function assignLead(id: string, input: AssignLeadRequest): Promise<SavedLead> {
  const response = await request(
    `/leads/${encodeURIComponent(id)}/assign`,
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return savedLeadSchema.parse(((await response.json()) as { lead: unknown }).lead);
}

export async function reassignLead(id: string, input: AssignLeadRequest): Promise<SavedLead> {
  const response = await request(
    `/leads/${encodeURIComponent(id)}/reassign`,
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return savedLeadSchema.parse(((await response.json()) as { lead: unknown }).lead);
}

export async function addSupportingExecutive(
  id: string,
  input: AddSupportingExecutiveRequest,
): Promise<SavedLead> {
  const response = await request(
    `/leads/${encodeURIComponent(id)}/supporting-executives`,
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return savedLeadSchema.parse(((await response.json()) as { lead: unknown }).lead);
}

export async function getWorkAssignments(
  options?: { leadId?: string; status?: string; assignedToUserId?: string },
  signal?: AbortSignal,
): Promise<WorkAssignment[]> {
  const params = new URLSearchParams();
  if (options?.leadId) params.set('leadId', options.leadId);
  if (options?.status) params.set('status', options.status);
  if (options?.assignedToUserId) params.set('assignedToUserId', options.assignedToUserId);
  const qs = params.toString();
  const response = await request(
    `/leads/work-assignments${qs ? `?${qs}` : ''}`,
    { ...(signal ? { signal } : {}) },
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { workAssignments: unknown[] };
  return payload.workAssignments.map((item) => workAssignmentSchema.parse(item));
}

export async function createWorkAssignment(
  input: CreateWorkAssignmentRequest,
): Promise<WorkAssignment> {
  const response = await request(
    '/leads/work-assignments',
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return workAssignmentSchema.parse(
    ((await response.json()) as { workAssignment: unknown }).workAssignment,
  );
}

export async function updateWorkAssignment(
  id: string,
  input: UpdateWorkAssignmentRequest,
): Promise<WorkAssignment> {
  const response = await request(
    `/leads/work-assignments/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return workAssignmentSchema.parse(
    ((await response.json()) as { workAssignment: unknown }).workAssignment,
  );
}

export async function approveLeadWork(id: string, note?: string): Promise<SavedLead> {
  const response = await request(
    `/leads/${encodeURIComponent(id)}/approve`,
    { method: 'POST', body: JSON.stringify({ note }) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return savedLeadSchema.parse(((await response.json()) as { lead: unknown }).lead);
}

export async function rejectLeadWork(id: string, reason: string): Promise<SavedLead> {
  const response = await request(
    `/leads/${encodeURIComponent(id)}/reject`,
    { method: 'POST', body: JSON.stringify({ reason }) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return savedLeadSchema.parse(((await response.json()) as { lead: unknown }).lead);
}

export async function getLeadActivities(
  leadId?: string,
  filters?: {
    executiveId?: string | undefined;
    type?: string | undefined;
    limit?: number | undefined;
  },
  signal?: AbortSignal,
): Promise<LeadActivity[]> {
  const params = new URLSearchParams();
  if (filters?.executiveId) params.set('executiveId', filters.executiveId);
  if (filters?.type && filters.type !== 'all') params.set('type', filters.type);
  if (filters?.limit) params.set('limit', String(filters.limit));

  const qs = params.toString();
  const url = leadId
    ? `/leads/${encodeURIComponent(leadId)}/activities${qs ? `?${qs}` : ''}`
    : `/leads/activity${qs ? `?${qs}` : ''}`;

  const response = await request(
    url,
    { ...(signal ? { signal } : {}) },
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { activities: unknown[] };
  return payload.activities.map((a) => leadActivitySchema.parse(a));
}

export async function createLeadActivity(
  leadId: string,
  input: CreateLeadActivityRequest,
): Promise<LeadActivity> {
  const response = await request(
    `/leads/${encodeURIComponent(leadId)}/activities`,
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return leadActivitySchema.parse(((await response.json()) as { activity: unknown }).activity);
}

export async function getLeadVisits(
  leadId?: string,
  filters?: { executiveId?: string | undefined; outcome?: string | undefined },
  signal?: AbortSignal,
): Promise<LeadVisit[]> {
  const params = new URLSearchParams();
  if (filters?.executiveId) params.set('executiveId', filters.executiveId);
  if (filters?.outcome && filters.outcome !== 'all') params.set('outcome', filters.outcome);

  const qs = params.toString();
  const url = leadId
    ? `/leads/${encodeURIComponent(leadId)}/visits${qs ? `?${qs}` : ''}`
    : `/leads/visits${qs ? `?${qs}` : ''}`;

  const response = await request(
    url,
    { ...(signal ? { signal } : {}) },
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { visits: unknown[] };
  return payload.visits.map((v) => leadVisitSchema.parse(v));
}

export async function recordLeadVisit(
  leadId: string,
  input: RecordLeadVisitRequest,
): Promise<LeadVisit> {
  const response = await request(
    `/leads/${encodeURIComponent(leadId)}/visits`,
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return leadVisitSchema.parse(((await response.json()) as { visit: unknown }).visit);
}

export async function getLeadAssignments(
  leadId: string,
  signal?: AbortSignal,
): Promise<LeadAssignment[]> {
  const response = await request(
    `/leads/${encodeURIComponent(leadId)}/assignments`,
    { ...(signal ? { signal } : {}) },
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { assignments: unknown[] };
  return payload.assignments.map((a) => leadAssignmentSchema.parse(a));
}

export async function getLeadFollowUps(
  options?: {
    filter?: 'today' | 'upcoming' | 'overdue' | 'completed' | 'all' | undefined;
    leadId?: string | undefined;
    executiveId?: string | undefined;
  },
  signal?: AbortSignal,
): Promise<LeadFollowUp[]> {
  const params = new URLSearchParams();
  if (options?.filter) params.set('filter', options.filter);
  if (options?.leadId) params.set('leadId', options.leadId);
  if (options?.executiveId) params.set('executiveId', options.executiveId);

  const qs = params.toString();
  const response = await request(
    `/leads/followups${qs ? `?${qs}` : ''}`,
    { ...(signal ? { signal } : {}) },
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { followUps: unknown[] };
  return payload.followUps.map((f) => leadFollowUpSchema.parse(f));
}

export async function createLeadFollowUp(input: CreateLeadFollowUpRequest): Promise<LeadFollowUp> {
  const response = await request(
    '/leads/followups',
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return leadFollowUpSchema.parse(((await response.json()) as { followUp: unknown }).followUp);
}

export async function updateLeadFollowUp(
  id: string,
  input: UpdateLeadFollowUpRequest,
): Promise<LeadFollowUp> {
  const response = await request(
    `/leads/followups/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return leadFollowUpSchema.parse(((await response.json()) as { followUp: unknown }).followUp);
}

export async function completeLeadFollowUp(id: string): Promise<void> {
  const response = await request(
    `/leads/followups/${encodeURIComponent(id)}/complete`,
    { method: 'POST' },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
}

export async function cancelLeadFollowUp(id: string): Promise<void> {
  const response = await request(
    `/leads/followups/${encodeURIComponent(id)}/cancel`,
    { method: 'POST' },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
}

export async function getLeadOverviewStats(signal?: AbortSignal): Promise<LeadOverviewStats> {
  const response = await request(
    '/leads/overview',
    { ...(signal ? { signal } : {}) },
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return leadOverviewStatsSchema.parse(await response.json());
}

export async function getLeadPerformance(signal?: AbortSignal): Promise<LeadPerformanceStats[]> {
  const response = await request(
    '/leads/performance',
    { ...(signal ? { signal } : {}) },
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { performance: unknown[] };
  return payload.performance.map((p) => leadPerformanceStatsSchema.parse(p));
}

export async function getExecutives(
  signal?: AbortSignal,
): Promise<
  Array<{ id: string; displayName: string; email: string; role: string; activeLeads: number }>
> {
  const response = await request(
    '/leads/executives',
    { ...(signal ? { signal } : {}) },
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as {
    executives: Array<{
      id: string;
      displayName: string;
      email: string;
      role: string;
      activeLeads: number;
    }>;
  };
  return payload.executives;
}

export async function addLeadNote(id: string, body: string): Promise<void> {
  const response = await request(
    `/leads/${encodeURIComponent(id)}/notes`,
    { method: 'POST', body: JSON.stringify({ body }) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
}

export async function addLeadTag(id: string, name: string): Promise<void> {
  const response = await request(
    `/leads/${encodeURIComponent(id)}/tags`,
    { method: 'POST', body: JSON.stringify({ name }) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
}

export async function deleteSavedLead(id: string): Promise<void> {
  const response = await request(
    `/leads/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
}

// ─── Field Executive Auth ─────────────────────────────────────────────────────

export function loginFieldExecutive(input: FieldExecutiveLoginRequest): Promise<AuthResponse> {
  return authMutation('/auth/login/executive', input);
}

// ─── Field Ops: Managers ──────────────────────────────────────────────────────

export async function createManager(
  input: CreateManagerRequest,
): Promise<{ manager: FieldOpManager; rawCode: string }> {
  const response = await request(
    '/field-ops/managers',
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return response.json() as Promise<{ manager: FieldOpManager; rawCode: string }>;
}

export async function listManagers(): Promise<FieldOpManager[]> {
  const response = await request('/field-ops/managers', {}, { refreshOnUnauthorized: true });
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { managers: FieldOpManager[] };
  return data.managers;
}

export async function getManager(id: string): Promise<FieldOpManager> {
  const response = await request(
    `/field-ops/managers/${encodeURIComponent(id)}`,
    {},
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { manager: FieldOpManager };
  return data.manager;
}

export async function updateManager(
  id: string,
  input: UpdateManagerRequest,
): Promise<FieldOpManager> {
  const response = await request(
    `/field-ops/managers/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { manager: FieldOpManager };
  return data.manager;
}

export async function disableManager(id: string): Promise<FieldOpManager> {
  const response = await request(
    `/field-ops/managers/${encodeURIComponent(id)}/disable`,
    { method: 'POST' },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { manager: FieldOpManager };
  return data.manager;
}

// ─── Field Ops: Teams ─────────────────────────────────────────────────────────

export async function createTeam(input: CreateTeamRequest): Promise<Team> {
  const response = await request(
    '/field-ops/teams',
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { team: Team };
  return data.team;
}

export async function listTeams(): Promise<Team[]> {
  const response = await request('/field-ops/teams', {}, { refreshOnUnauthorized: true });
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { teams: Team[] };
  return data.teams;
}

export async function updateTeam(id: string, input: UpdateTeamRequest): Promise<Team> {
  const response = await request(
    `/field-ops/teams/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { team: Team };
  return data.team;
}

export async function addExecutiveToTeam(
  teamId: string,
  input: CreateFieldExecutiveRequest,
): Promise<{ user: Record<string, unknown>; rawCode: string }> {
  const response = await request(
    `/field-ops/teams/${encodeURIComponent(teamId)}/executives`,
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return response.json() as Promise<{ user: Record<string, unknown>; rawCode: string }>;
}

export async function removeExecutiveFromTeam(teamId: string, userId: string): Promise<void> {
  const response = await request(
    `/field-ops/teams/${encodeURIComponent(teamId)}/executives/${encodeURIComponent(userId)}`,
    { method: 'DELETE' },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
}

export interface FieldExecutiveSummary {
  id: string;
  displayName: string;
  email: string;
  employeeId?: string;
  phone?: string;
  teamId?: string;
  teamName?: string;
  managerId?: string;
  managerName?: string;
}

export async function listExecutives(): Promise<FieldExecutiveSummary[]> {
  const response = await request('/field-ops/executives', {}, { refreshOnUnauthorized: true });
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { executives: FieldExecutiveSummary[] };
  return data.executives;
}

export async function resetUserPassword(userId: string, newPassword: string): Promise<void> {
  const response = await request(
    `/field-ops/users/${encodeURIComponent(userId)}/reset-password`,
    {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
}

// ─── Field Ops: Access Codes ──────────────────────────────────────────────────

export async function createAccessCode(
  input: CreateAccessCodeRequest,
): Promise<{ accessCode: AccessCodeCreated }> {
  const response = await request(
    '/field-ops/access-codes',
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return response.json() as Promise<{ accessCode: AccessCodeCreated }>;
}

export async function listAccessCodes(): Promise<AccessCode[]> {
  const response = await request('/field-ops/access-codes', {}, { refreshOnUnauthorized: true });
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { accessCodes: AccessCode[] };
  return data.accessCodes;
}

export async function regenerateAccessCode(id: string): Promise<{ accessCode: AccessCodeCreated }> {
  const response = await request(
    `/field-ops/access-codes/${encodeURIComponent(id)}/regenerate`,
    { method: 'POST' },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return response.json() as Promise<{ accessCode: AccessCodeCreated }>;
}

export async function setFixedAccessCode(
  id: string,
  accessCode: string,
): Promise<{ accessCode: AccessCodeCreated }> {
  const response = await request(
    `/field-ops/access-codes/${encodeURIComponent(id)}/set-code`,
    { method: 'PATCH', body: JSON.stringify({ accessCode }) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return response.json() as Promise<{ accessCode: AccessCodeCreated }>;
}

export async function updateAccessCodeStatus(
  id: string,
  status: 'ACTIVE' | 'REVOKED',
): Promise<AccessCode> {
  const response = await request(
    `/field-ops/access-codes/${encodeURIComponent(id)}`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { accessCode: AccessCode };
  return data.accessCode;
}

// ─── Field Ops: Field Visits ──────────────────────────────────────────────────

export async function createFieldVisit(input: CreateFieldVisitRequest): Promise<FieldVisit> {
  const response = await request(
    '/field-ops/field-visits',
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { visit: FieldVisit };
  return data.visit;
}

export async function startVisit(input: StartVisitRequest): Promise<FieldVisit> {
  const response = await request(
    '/field-ops/field-visits/start',
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { visit: FieldVisit };
  return data.visit;
}

export async function updateActiveVisit(
  id: string,
  input: UpdateActiveVisitRequest,
): Promise<FieldVisit> {
  const response = await request(
    `/field-ops/field-visits/${encodeURIComponent(id)}/active`,
    { method: 'PATCH', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { visit: FieldVisit };
  return data.visit;
}

export async function checkoutVisit(id: string, input: CheckoutVisitRequest): Promise<FieldVisit> {
  const response = await request(
    `/field-ops/field-visits/${encodeURIComponent(id)}/checkout`,
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { visit: FieldVisit };
  return data.visit;
}

export async function addVisitActionPlan(
  visitId: string,
  input: AddActionPlanRequest,
): Promise<FieldVisit> {
  const response = await request(
    `/field-ops/field-visits/${encodeURIComponent(visitId)}/actions`,
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { visit: FieldVisit };
  return data.visit;
}

export async function completeVisitActionPlan(
  visitId: string,
  actionId: string,
  input: CompleteActionPlanRequest,
): Promise<FieldVisit> {
  const response = await request(
    `/field-ops/field-visits/${encodeURIComponent(visitId)}/actions/${encodeURIComponent(actionId)}/complete`,
    { method: 'PATCH', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { visit: FieldVisit };
  return data.visit;
}

export async function rescheduleVisitActionPlan(
  visitId: string,
  actionId: string,
  input: RescheduleActionPlanRequest,
): Promise<FieldVisit> {
  const response = await request(
    `/field-ops/field-visits/${encodeURIComponent(visitId)}/actions/${encodeURIComponent(actionId)}/reschedule`,
    { method: 'PATCH', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { visit: FieldVisit };
  return data.visit;
}

export async function listVisitAttachments(visitId: string): Promise<VisitAttachment[]> {
  const response = await request(
    `/field-ops/field-visits/${encodeURIComponent(visitId)}/attachments`,
    {},
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { attachments: VisitAttachment[] };
  return data.attachments;
}

export async function getPresignedAttachmentUploadUrl(
  visitId: string,
  input: PresignAttachmentUploadRequest,
): Promise<PresignAttachmentUploadResponse> {
  const response = await request(
    `/field-ops/field-visits/${encodeURIComponent(visitId)}/attachments/presign-upload`,
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return (await response.json()) as PresignAttachmentUploadResponse;
}

export async function uploadVisitFileToStorage(
  visitId: string,
  file: File,
  category: VisitAttachmentCategory,
): Promise<VisitAttachment> {
  // Step 1: Request presigned upload URL from backend
  const presign = await getPresignedAttachmentUploadUrl(visitId, {
    name: file.name,
    category,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
  });

  // Step 2: Directly upload binary to Cloudinary / storage endpoint
  let uploadDirectlySucceeded = false;
  let resolvedStorageKey = presign.storageKey;
  let resolvedUrl = presign.publicUrl;

  try {
    if (presign.storageProvider === 'CLOUDINARY') {
      const formData = new FormData();
      formData.append('file', file);
      if (presign.apiKey) formData.append('api_key', presign.apiKey);
      if (presign.timestamp) formData.append('timestamp', String(presign.timestamp));
      if (presign.signature) formData.append('signature', presign.signature);
      if (presign.folder) formData.append('folder', presign.folder);
      if (presign.storageKey) formData.append('public_id', presign.storageKey);
      if (presign.uploadPreset) formData.append('upload_preset', presign.uploadPreset);

      const uploadRes = await fetch(presign.uploadUrl, {
        method: 'POST',
        body: formData,
      });

      if (uploadRes.ok) {
        const data = (await uploadRes.json()) as {
          public_id?: string;
          secure_url?: string;
          url?: string;
        };
        if (data.public_id) resolvedStorageKey = data.public_id;
        if (data.secure_url || data.url) resolvedUrl = data.secure_url || data.url;
        uploadDirectlySucceeded = true;
      }
    } else {
      const uploadRes = await fetch(presign.uploadUrl, {
        method: 'PUT',
        body: file,
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
        },
      });
      if (uploadRes.ok) {
        uploadDirectlySucceeded = true;
      }
    }
  } catch (err) {
    console.warn('[Storage] Direct cloud upload failed, falling back to server stream:', err);
  }

  // Step 3: If direct upload succeeded, confirm with backend to save metadata to MongoDB (no base64!)
  if (uploadDirectlySucceeded) {
    return await addVisitAttachment(visitId, {
      name: file.name,
      category,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      storageKey: resolvedStorageKey,
      url: resolvedUrl,
      storageProvider: presign.storageProvider,
    });
  }

  // Fallback: Read as dataUrl and let server stream it to Cloudinary / storage
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  return await addVisitAttachment(visitId, {
    name: file.name,
    category,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
    dataUrl,
    storageKey: presign.storageKey,
    storageProvider: presign.storageProvider,
  });
}

export async function addVisitAttachment(
  visitId: string,
  input: UploadAttachmentRequest,
): Promise<VisitAttachment> {
  const response = await request(
    `/field-ops/field-visits/${encodeURIComponent(visitId)}/attachments`,
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { attachment: VisitAttachment };
  return data.attachment;
}

export async function getVisitAttachment(
  visitId: string,
  attachmentId: string,
): Promise<VisitAttachment> {
  const response = await request(
    `/field-ops/field-visits/${encodeURIComponent(visitId)}/attachments/${encodeURIComponent(attachmentId)}`,
    {},
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { attachment: VisitAttachment };
  return data.attachment;
}

export async function deleteVisitAttachment(
  visitId: string,
  attachmentId: string,
): Promise<void> {
  const response = await request(
    `/field-ops/field-visits/${encodeURIComponent(visitId)}/attachments/${encodeURIComponent(attachmentId)}`,
    { method: 'DELETE' },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
}

export async function listFieldVisits(
  filters?: {
    status?: string | undefined;
    date?: string | undefined;
    executiveId?: string | undefined;
    managerId?: string | undefined;
    teamId?: string | undefined;
    leadId?: string | undefined;
    search?: string | undefined;
  },
  signal?: AbortSignal,
): Promise<FieldVisit[]> {
  const params = new URLSearchParams();
  if (filters?.status) params.set('status', filters.status);
  if (filters?.date) params.set('date', filters.date);
  if (filters?.executiveId) params.set('executiveId', filters.executiveId);
  if (filters?.managerId) params.set('managerId', filters.managerId);
  if (filters?.teamId) params.set('teamId', filters.teamId);
  if (filters?.leadId) params.set('leadId', filters.leadId);
  if (filters?.search) params.set('search', filters.search);
  const qs = params.toString() ? `?${params.toString()}` : '';
  const response = await request(
    `/field-ops/field-visits${qs}`,
    { ...(signal ? { signal } : {}) },
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { visits: FieldVisit[] };
  return data.visits;
}

export async function getFieldVisit(id: string): Promise<FieldVisit> {
  const response = await request(
    `/field-ops/field-visits/${encodeURIComponent(id)}`,
    {},
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { visit: FieldVisit };
  return data.visit;
}

export async function completeFieldVisit(
  id: string,
  input: CompleteFieldVisitRequest,
): Promise<FieldVisit> {
  const response = await request(
    `/field-ops/field-visits/${encodeURIComponent(id)}/complete`,
    { method: 'POST', body: JSON.stringify(input) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { visit: FieldVisit };
  return data.visit;
}

export async function approveFieldVisit(id: string): Promise<FieldVisit> {
  const response = await request(
    `/field-ops/field-visits/${encodeURIComponent(id)}/approve`,
    { method: 'POST' },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { visit: FieldVisit };
  return data.visit;
}

export async function cancelFieldVisit(id: string): Promise<FieldVisit> {
  const response = await request(
    `/field-ops/field-visits/${encodeURIComponent(id)}/cancel`,
    { method: 'POST' },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { visit: FieldVisit };
  return data.visit;
}

export async function deleteFieldVisit(
  id: string,
): Promise<{ success: boolean; message: string; visitId?: string }> {
  const response = await request(
    `/field-ops/field-visits/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return (await response.json()) as { success: boolean; message: string; visitId?: string };
}

export async function getFieldVisitStats(): Promise<FieldVisitStats> {
  const response = await request(
    '/field-ops/field-visits/stats',
    {},
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { stats: FieldVisitStats };
  return data.stats;
}

export async function getDateFieldVisitStats(params: {
  date: string;
  executiveId?: string;
  teamId?: string;
}): Promise<DateFieldVisitStats> {
  const query = new URLSearchParams({ date: params.date });
  if (params.executiveId) query.set('executiveId', params.executiveId);
  if (params.teamId) query.set('teamId', params.teamId);
  const response = await request(
    `/field-ops/field-visits/date-stats?${query}`,
    {},
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return dateFieldVisitStatsSchema.parse(await response.json());
}

export async function getMonthVisitSummary(params: {
  year: number;
  month: number;
  executiveId?: string;
  teamId?: string;
}): Promise<MonthVisitSummary> {
  const query = new URLSearchParams({ year: String(params.year), month: String(params.month) });
  if (params.executiveId) query.set('executiveId', params.executiveId);
  if (params.teamId) query.set('teamId', params.teamId);
  const response = await request(
    `/field-ops/field-visits/month-summary?${query}`,
    {},
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return monthVisitSummarySchema.parse(await response.json());
}

export async function listActivityLogs(params: {
  date: string;
  executiveId?: string;
}): Promise<ActivityLog[]> {
  const query = new URLSearchParams({ date: params.date });
  if (params.executiveId) query.set('executiveId', params.executiveId);
  const response = await request(
    `/field-ops/activity-logs?${query}`,
    {},
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { logs: unknown[] };
  return data.logs.map((log) => activityLogSchema.parse(log));
}

export async function connectVisitToLead(visitId: string, leadId: string): Promise<FieldVisit> {
  const response = await request(
    `/field-ops/field-visits/${encodeURIComponent(visitId)}/connect-lead`,
    { method: 'POST', body: JSON.stringify({ leadId }) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { visit: FieldVisit };
  return payload.visit;
}

export async function convertVisitToSavedLead(
  visitId: string,
): Promise<{ visit: FieldVisit; leadId: string }> {
  const response = await request(
    `/field-ops/field-visits/${encodeURIComponent(visitId)}/convert-to-lead`,
    { method: 'POST' },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const payload = (await response.json()) as { visit: FieldVisit; leadId: string };
  return {
    visit: payload.visit,
    leadId: payload.leadId,
  };
}

export async function getCurrentAttendance(): Promise<AttendanceRecord | null> {
  const response = await request('/field-ops/attendance/current', {}, { refreshOnUnauthorized: true });
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { attendance: unknown };
  if (!data.attendance) return null;
  return attendanceRecordSchema.parse(data.attendance);
}

export async function checkInAttendance(
  input?: CheckInRequest,
): Promise<AttendanceRecord> {
  const response = await request(
    '/field-ops/attendance/check-in',
    {
      method: 'POST',
      body: JSON.stringify(input ?? {}),
    },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { attendance: unknown };
  return attendanceRecordSchema.parse(data.attendance);
}

export async function checkOutAttendance(
  input?: CheckOutRequest,
): Promise<AttendanceRecord> {
  const response = await request(
    '/field-ops/attendance/check-out',
    {
      method: 'POST',
      body: JSON.stringify(input ?? {}),
    },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { attendance: unknown };
  return attendanceRecordSchema.parse(data.attendance);
}

export async function getAttendanceHistory(): Promise<AttendanceRecord[]> {
  const response = await request('/field-ops/attendance/history', {}, { refreshOnUnauthorized: true });
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { history: unknown[] };
  return (data.history ?? []).map((item) => attendanceRecordSchema.parse(item));
}

// ─── Notifications & Reminders ───────────────────────────────────────────────

export interface AppNotification {
  id: string;
  userId: string;
  type:
    | 'VISIT_REMINDER_1H'
    | 'VISIT_REMINDER_30M'
    | 'FOLLOWUP_REMINDER_1H'
    | 'FOLLOWUP_REMINDER_30M'
    | 'GENERAL';
  title: string;
  body: string;
  clientName?: string | null;
  clientPhone?: string | null;
  visitAddress?: string | null;
  visitId?: string | null;
  leadId?: string | null;
  followUpId?: string | null;
  scheduledAt?: string | null;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export async function getNotifications(): Promise<{
  notifications: AppNotification[];
  unreadCount: number;
}> {
  const response = await request('/notifications', {}, { refreshOnUnauthorized: true });
  if (!response.ok) throw await parseError(response);
  return (await response.json()) as { notifications: AppNotification[]; unreadCount: number };
}

export async function markNotificationRead(id: string): Promise<boolean> {
  const response = await request(
    `/notifications/${encodeURIComponent(id)}/read`,
    { method: 'PATCH' },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { success: boolean };
  return data.success;
}

export async function markAllNotificationsRead(): Promise<void> {
  const response = await request(
    '/notifications/mark-all-read',
    { method: 'POST' },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
}

export async function clearAllNotifications(): Promise<void> {
  const response = await request(
    '/notifications/clear-all',
    { method: 'DELETE' },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
}

export async function deleteNotification(id: string): Promise<boolean> {
  const response = await request(
    `/notifications/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { success: boolean };
  return data.success;
}

export async function sendTestReminder(type: '1H' | '30M' = '1H'): Promise<void> {
  const response = await request(
    '/notifications/test-reminder',
    { method: 'POST', body: JSON.stringify({ type }) },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
}

export async function getVapidPublicKey(): Promise<string> {
  const response = await request('/notifications/vapid-public-key', {}, { refreshOnUnauthorized: true });
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { publicKey: string };
  return data.publicKey;
}

export async function subscribeToPush(
  subscription: PushSubscriptionJSON,
  deviceType?: 'desktop' | 'mobile' | 'tablet',
): Promise<boolean> {
  const response = await request(
    '/notifications/push-subscribe',
    {
      method: 'POST',
      body: JSON.stringify({ subscription, deviceType }),
    },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { success: boolean };
  return data.success;
}

export async function unsubscribeFromPush(endpoint: string): Promise<boolean> {
  const response = await request(
    '/notifications/push-unsubscribe',
    {
      method: 'POST',
      body: JSON.stringify({ endpoint }),
    },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { success: boolean };
  return data.success;
}

export async function sendTestPush(type: '1H' | '30M' = '1H'): Promise<{ success: boolean; sentCount: number }> {
  const response = await request(
    '/notifications/test-push',
    {
      method: 'POST',
      body: JSON.stringify({ type }),
    },
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  return (await response.json()) as { success: boolean; sentCount: number };
}

// ============================================================================
// AI Business Audit & Strategy Intelligence API Client (Day 2)
// ============================================================================

export async function startAiAudit(
  leadId: string,
  input: StartAiAuditRequest,
  signal?: AbortSignal,
): Promise<AiAuditRecord> {
  const init: RequestInit = {
    method: 'POST',
    body: JSON.stringify(input),
    ...(signal ? { signal } : {}),
  };
  const response = await request(
    `/leads/${encodeURIComponent(leadId)}/ai-audit`,
    init,
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { success: boolean; audit: AiAuditRecord };
  return aiAuditRecordSchema.parse(data.audit);
}

export async function getLatestAiAudit(
  leadId: string,
  signal?: AbortSignal,
): Promise<AiAuditRecord | null> {
  const init: RequestInit = {
    method: 'GET',
    ...(signal ? { signal } : {}),
  };
  const response = await request(
    `/leads/${encodeURIComponent(leadId)}/ai-audit`,
    init,
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { audit: AiAuditRecord | null };
  return data.audit ? aiAuditRecordSchema.parse(data.audit) : null;
}

// ============================================================================
// AI Opportunity Analysis & Strategic Growth Intelligence API Client (Day 4)
// ============================================================================

export async function startAiStrategy(
  leadId: string,
  input?: StartAiStrategyRequest,
  signal?: AbortSignal,
): Promise<AiStrategyRecord> {
  const init: RequestInit = {
    method: 'POST',
    body: JSON.stringify(input || {}),
    ...(signal ? { signal } : {}),
  };
  const response = await request(
    `/leads/${encodeURIComponent(leadId)}/ai-strategy`,
    init,
    { csrf: true, refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { success: boolean; strategy: AiStrategyRecord };
  return aiStrategyRecordSchema.parse(data.strategy);
}

export async function getLatestAiStrategy(
  leadId: string,
  signal?: AbortSignal,
): Promise<AiStrategyRecord | null> {
  const init: RequestInit = {
    method: 'GET',
    ...(signal ? { signal } : {}),
  };
  const response = await request(
    `/leads/${encodeURIComponent(leadId)}/ai-strategy`,
    init,
    { refreshOnUnauthorized: true },
  );
  if (!response.ok) throw await parseError(response);
  const data = (await response.json()) as { strategy: AiStrategyRecord | null };
  return data.strategy ? aiStrategyRecordSchema.parse(data.strategy) : null;
}



