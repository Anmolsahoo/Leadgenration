import {
  apiErrorSchema,
  authResponseSchema,
  csrfResponseSchema,
  healthResponseSchema,
  type AuthResponse,
  type HealthResponse,
  type LoginRequest,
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
} from '@leadsphere/contracts';

const apiOrigin = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api/v1';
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

async function getCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken;

  const response = await fetch(`${apiOrigin}/auth/csrf`, { credentials: 'include' });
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
      headers: { 'x-csrf-token': token },
    });
    csrfToken = undefined;
    if (!response.ok) throw await parseError(response);
    return authResponseSchema.parse(await response.json());
  })().finally(() => {
    refreshPromise = undefined;
  });

  return refreshPromise;
}

async function request(
  path: string,
  init: RequestInit = {},
  options: { refreshOnUnauthorized?: boolean; csrf?: boolean } = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (options.csrf) headers.set('x-csrf-token', await getCsrfToken());
  if (init.body !== undefined) headers.set('content-type', 'application/json');

  const response = await fetch(`${apiOrigin}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (response.status === 401 && options.refreshOnUnauthorized) {
    await refreshSession();
    return request(path, init, { ...options, refreshOnUnauthorized: false });
  }

  return response;
}

async function authMutation(path: string, body?: unknown): Promise<AuthResponse> {
  const response = await request(
    path,
    {
      method: 'POST',
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    },
    { csrf: true },
  );
  csrfToken = undefined;
  if (!response.ok) throw await parseError(response);
  return authResponseSchema.parse(await response.json());
}

export async function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const response = await fetch(`${healthOrigin}/health`, {
    credentials: 'include',
    ...(signal === undefined ? {} : { signal }),
  });

  const payload: unknown = await response.json();
  return healthResponseSchema.parse(payload);
}

export function register(input: RegisterRequest): Promise<AuthResponse> {
  return authMutation('/auth/register', input);
}

export function login(input: LoginRequest): Promise<AuthResponse> {
  return authMutation('/auth/login', input);
}

export async function getAuthProviders(signal?: AbortSignal): Promise<{ google: boolean }> {
  const response = await fetch(`${apiOrigin}/auth/providers`, {
    credentials: 'include',
    ...(signal ? { signal } : {}),
  });
  if (!response.ok) throw await parseError(response);
  const payload: unknown = await response.json();
  if (
    typeof payload !== 'object' ||
    payload === null ||
    !('google' in payload) ||
    typeof payload.google !== 'boolean'
  ) {
    throw new ApiClientError(500, 'INVALID_RESPONSE', 'Authentication configuration is invalid.');
  }
  return { google: payload.google };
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
  const response = await request('/auth/logout', { method: 'POST' }, { csrf: true });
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

export async function getSavedLeads(signal?: AbortSignal): Promise<SavedLead[]> {
  const response = await request(
    '/leads',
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
