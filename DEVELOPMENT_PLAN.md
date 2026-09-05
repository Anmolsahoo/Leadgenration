# LeadSphere Development Plan

## 1. Document status

- Product: **LeadSphere**
- Architecture: **MERN modular monolith**
- Status: Approved for phase-by-phase implementation
- Implementation state: Phases 1–9 complete; Phase 10 awaiting the project owner's `continue` instruction
- Last updated: 2026-08-12

### OpenStreetMap migration addendum

The development provider has been migrated in place from the planned Google-only discovery path to an OSM-first provider architecture. The active stack is Leaflet/React-Leaflet, backend-proxied Nominatim, and a BullMQ-driven Overpass provider. Google configuration is optional and its provider boundary remains disabled/fail-closed until a future implementation is explicitly funded and enabled. MongoDB, Redis, authentication, ownership, security middleware, and the modular-monolith structure are preserved.

This document is the implementation plan for a production-oriented, location-based B2B lead generation SaaS using official Google Maps Platform APIs. It supersedes the original Next.js, NestJS, Prisma, and PostgreSQL stack requirements with the requested MERN stack while retaining the complete product scope.

### Phase progress

| Phase                                      | State                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------ |
| Phase 1 — Foundation                       | Complete                                                                 |
| Phase 2 — Authentication and authorization | Complete                                                                 |
| Phase 3 — Autocomplete and Google Map      | Complete                                                                 |
| Phase 4 — Search engine                    | Complete using the active OpenStreetMap/Overpass provider                |
| Phase 5 — Jobs, SSE, and cancellation      | Complete                                                                 |
| Phase 6 — Results dashboard                | Complete                                                                 |
| Phase 7 — Enrichment                       | Complete                                                                 |
| Phase 8 — CRM                              | Complete                                                                 |
| Phase 9 — XLSX exports                     | Complete                                                                 |
| Phases 10–11                               | Locked until their preceding phase is completed and approved to continue |

No mock business data will be used outside automated tests. LeadSphere will not scrape Google Maps HTML and will not expose protected Google API credentials to the browser.

---

## 2. Product objective

LeadSphere enables authenticated users to:

1. Select a location through Google Place Autocomplete.
2. Choose a business category or enter a keyword.
3. Select a radius or enter a supported custom radius.
4. Search for businesses through Google Places API (New).
5. Monitor a background search through live progress updates.
6. View businesses on a map and in a professional results interface.
7. Deduplicate results by Google Place ID.
8. Calculate exact distance using the Haversine formula.
9. Exclude businesses outside the requested circular radius.
10. Filter, sort, select, and enrich results.
11. Save user-created CRM information independently from provider data.
12. Generate policy-compliant XLSX exports.
13. Review search, export, and API usage history.
14. Control API usage and associated Google Maps Platform costs.

The application must prioritize API efficiency, licensing compliance, and accurate representation of search coverage. It will not claim a single Nearby Search request represents every business in a region.

---

## 3. Technology stack

### Frontend

- React
- Vite
- TypeScript in strict mode
- React Router
- Tailwind CSS
- shadcn/ui
- TanStack Query
- React Hook Form
- Zod
- Google Maps JavaScript API
- Google Place Autocomplete

### Backend

- Node.js
- Express.js
- TypeScript in strict mode
- REST API under `/api/v1`
- Server-Sent Events for search progress
- Mongoose
- Zod request and environment validation
- Pino structured logging

### Persistence and background processing

- MongoDB
- Redis
- BullMQ

### Security and authentication

- Email/password authentication
- Argon2id password hashing
- Short-lived JWT access tokens
- Rotating refresh tokens
- Hashed refresh-token storage
- HttpOnly, Secure, SameSite cookies
- CSRF-conscious cookie architecture
- Helmet, CORS allowlist, request-size limits, and rate limiting

### External services

- Google Maps JavaScript API
- Places API (New)
- Place Autocomplete
- Nearby Search (New)
- Place Details (New)
- Geocoding only where necessary

### Files and testing

- ExcelJS for XLSX generation
- Vitest for unit tests
- Supertest for HTTP integration tests
- Playwright for end-to-end tests
- Google APIs mocked only during automated tests

---

## 4. Modular monolith architecture

LeadSphere will use one cohesive backend codebase divided into explicit business modules. It is not a microservice system.

The HTTP API and BullMQ worker will run as separate Node.js processes from the same application code and module boundaries. This permits independent runtime scaling without splitting the domain into distributed services.

### Planned repository structure

```text
LeadSphere/
|-- apps/
|   |-- web/
|   |   |-- src/
|   |   |   |-- app/
|   |   |   |-- components/
|   |   |   |-- features/
|   |   |   |   |-- auth/
|   |   |   |   |-- dashboard/
|   |   |   |   |-- search/
|   |   |   |   |-- leads/
|   |   |   |   |-- exports/
|   |   |   |   |-- usage/
|   |   |   |   `-- admin/
|   |   |   |-- hooks/
|   |   |   |-- lib/
|   |   |   `-- routes/
|   |   `-- tests/
|   `-- server/
|       |-- src/
|       |   |-- modules/
|       |   |   |-- auth/
|       |   |   |-- users/
|       |   |   |-- searches/
|       |   |   |-- places/
|       |   |   |-- leads/
|       |   |   |-- exports/
|       |   |   |-- usage/
|       |   |   |-- subscriptions/
|       |   |   `-- admin/
|       |   |-- infrastructure/
|       |   |   |-- database/
|       |   |   |-- redis/
|       |   |   |-- queues/
|       |   |   |-- google/
|       |   |   `-- logging/
|       |   |-- shared/
|       |   |-- app.ts
|       |   |-- server.ts
|       |   `-- worker.ts
|       `-- tests/
|-- packages/
|   |-- contracts/
|   |-- config/
|   `-- types/
|-- docs/
|   |-- API.md
|   |-- DATA_POLICY.md
|   |-- DEPLOYMENT.md
|   `-- GOOGLE_MAPS_SETUP.md
|-- docker-compose.yml
|-- pnpm-workspace.yaml
|-- turbo.json
|-- .env.example
`-- README.md
```

### Module rules

Each backend module will own its:

- Routes
- Controllers
- Services and domain logic
- Repository layer
- Mongoose schemas and indexes
- Validation schemas
- Authorization policies
- Unit and integration tests

Modules will communicate through exported service interfaces. A module must not directly manipulate another module's collections. Cross-cutting infrastructure will be injected through composition rather than imported as global mutable state.

---

## 5. Application routes

The React application will provide:

| Route               | Purpose                            |
| ------------------- | ---------------------------------- |
| `/`                 | SaaS landing page                  |
| `/login`            | Login                              |
| `/register`         | Account registration               |
| `/dashboard`        | Usage and lead overview            |
| `/search`           | Location and business search form  |
| `/search/:searchId` | Live search and results            |
| `/leads`            | Saved/user-managed leads           |
| `/exports`          | Export history                     |
| `/history`          | Search history                     |
| `/settings`         | General settings                   |
| `/settings/google`  | Google API usage information       |
| `/account`          | Profile and active sessions        |
| `/admin`            | Protected administration dashboard |

Protected routes will be enforced by both frontend routing and backend authorization. Frontend checks are for user experience only; backend ownership and role checks are authoritative.

---

## 6. Backend modules

### Auth module

- Registration
- Login
- Access-token issuance
- Refresh-token rotation
- Token-family reuse detection
- Logout and session revocation
- Current user
- Login rate limiting
- Password and session security

### Users module

- User profile
- Preferences
- Role and account state
- Account ownership controls

### Searches module

- Search creation and validation
- Search history
- Search ownership
- Job dispatch
- State transitions
- SSE progress
- Cancellation
- Pagination and result query filters

### Places module

- Provider abstraction
- Google Places provider
- Geographic grid calculation
- Nearby Search requests
- Distance calculation
- Place ID deduplication
- Place Details enrichment
- Provider response normalization
- Transient provider-data caching

### Leads module

- Saved leads
- User-created metadata
- Notes and tags
- Pipeline status
- Assignment and follow-up
- Lead scoring

### Exports module

- Export policy enforcement
- XLSX creation
- Download authorization
- Export status and history
- Temporary artifact cleanup

### Usage module

- Google endpoint request accounting
- Daily and monthly totals
- User/search attribution
- Configurable quotas
- Estimated usage reporting

### Subscriptions module

- Subscription state
- Credit transactions
- Monthly allowance calculations
- Extension points for a future payment provider

### Admin module

- Aggregate statistics
- User and search summaries
- API usage trends
- Failure metrics
- Popular categories and locations
- Audit logging

---

## 7. MongoDB collection design

MongoDB collections will use validation, timestamps, explicit indexes, and repositories. Provider-derived content will not be treated as an unrestricted permanent replica of Google's business database.

### User

- `_id`
- `email`
- `passwordHash`
- `displayName`
- `role`
- `status`
- `lastLoginAt`
- `createdAt`
- `updatedAt`

Indexes: unique normalized email, role, created date.

### RefreshSession

- `_id`
- `userId`
- `familyId`
- `tokenHash`
- `expiresAt`
- `rotatedAt`
- `revokedAt`
- `replacedBySessionId`
- `ipHash`
- `userAgent`
- `createdAt`

Indexes: user, family, expiry TTL, token hash.

### Search

- `_id`
- `userId`
- `locationName`
- `center` as GeoJSON point
- `radiusMeters`
- `businessType`
- `keyword`
- `status`
- `placesDiscovered`
- `duplicatesRemoved`
- `uniquePlaces`
- `withinRadius`
- `requestCount`
- `progressPercent`
- `progressMessage`
- `cancelRequestedAt`
- `startedAt`
- `completedAt`
- `errorCode`
- `createdAt`
- `updatedAt`

Indexes: user, creation date, status, user plus creation date, GeoJSON center where useful.

### SearchPlace

- `_id`
- `searchId`
- `provider`
- `providerPlaceId`
- `distanceMeters`
- `leadScore`
- `providerSnapshot`
- `providerFetchedAt`
- `providerExpiresAt`
- `createdAt`
- `updatedAt`

Indexes: search, provider Place ID, unique search/provider/Place ID compound index, expiry.

`providerSnapshot` will contain only fields needed for the active workflow and will use configurable retention/refresh behavior consistent with current provider terms.

### SavedLead

- `_id`
- `userId`
- `provider`
- `providerPlaceId`
- `sourceSearchId`
- `status`
- `assignedPerson`
- `followUpAt`
- `priority`
- `estimatedValue`
- `userDisplayNameOverride`
- `createdAt`
- `updatedAt`

Indexes: user, provider Place ID, user plus provider/Place ID, status, follow-up date.

### LeadNote

- `_id`
- `savedLeadId`
- `userId`
- `body`
- `createdAt`
- `updatedAt`

Indexes: saved lead, user, creation date.

### LeadTag

- `_id`
- `savedLeadId`
- `userId`
- `name`
- `normalizedName`
- `createdAt`

Indexes: saved lead, user, unique saved-lead/normalized-name combination.

### ExportJob

- `_id`
- `userId`
- `searchId`
- `status`
- `selectionMode`
- `allowedColumns`
- `recordCount`
- `storageKey`
- `expiresAt`
- `errorCode`
- `createdAt`
- `completedAt`

Indexes: user, search, creation date, status, expiry TTL.

### ApiUsage

- `_id`
- `userId`
- `searchId`
- `provider`
- `endpoint`
- `requestCount`
- `estimatedUnits`
- `responseStatus`
- `occurredAt`

Indexes: user, search, endpoint, occurred date, user plus occurred date.

### Subscription

- `_id`
- `userId`
- `plan`
- `status`
- `periodStart`
- `periodEnd`
- `createdAt`
- `updatedAt`

### CreditTransaction

- `_id`
- `userId`
- `type`
- `amount`
- `reason`
- `referenceId`
- `createdAt`

### AdminAuditLog

- `_id`
- `actorUserId`
- `action`
- `targetType`
- `targetId`
- `metadata`
- `requestId`
- `createdAt`

Sensitive tokens, passwords, API keys, and complete authentication secrets will never be written to logs or audit metadata.

---

## 8. Provider abstraction

The application will not couple domain workflows directly to Google-specific HTTP structures.

```ts
interface BusinessDataProvider {
  searchNearby(input: SearchNearbyInput): Promise<SearchNearbyResult>;
  getPlaceDetails(input: PlaceDetailsInput): Promise<PlaceDetailsResult>;
  autocomplete(input: AutocompleteInput): Promise<AutocompleteResult>;
}
```

The initial implementation will be `GooglePlacesProvider`. Normalized contracts will allow future providers such as licensed business-data platforms, Foursquare, or OpenStreetMap-based services without rewriting search, lead, and export modules.

Browser autocomplete and maps will use a separately restricted browser key. Protected Places web-service calls will be issued only by the backend using the server key.

---

## 9. Search workflow

### Search request

```http
POST /api/v1/searches
```

```json
{
  "location": {
    "placeId": "provider-place-id",
    "name": "Bhubaneswar, Odisha, India",
    "latitude": 20.2961,
    "longitude": 85.8245
  },
  "radiusMeters": 5000,
  "businessType": "restaurant",
  "keyword": ""
}
```

Response:

```json
{
  "id": "search-id",
  "status": "QUEUED"
}
```

### Background execution

1. Validate authentication, input, quota, and monthly allowance.
2. Persist the search as `QUEUED`.
3. Add a bounded BullMQ job.
4. Worker marks it `SEARCHING`.
5. Generate geographic cells covering the requested circle.
6. Cap cells using server-side configuration.
7. Search cells with controlled concurrency.
8. Check cancellation between batches.
9. Normalize Google responses.
10. Deduplicate using `Map<placeId, Business>` semantics.
11. Calculate Haversine distance from the original center.
12. Remove places outside the requested radius.
13. Calculate the initial lead score using available fields.
14. Store the permitted transient search relationship and snapshot.
15. Finish as `COMPLETED`, `PARTIAL`, `FAILED`, or `CANCELLED`.

### Status model

- `QUEUED`
- `SEARCHING`
- `DEDUPLICATING`
- `FILTERING`
- `ENRICHING`
- `COMPLETED`
- `PARTIAL`
- `FAILED`
- `CANCELLED`

### Progress stream

```http
GET /api/v1/searches/:id/events
```

Example events will include:

- Searching area 3/18
- Businesses discovered: 42
- Duplicates removed: 8
- Valid businesses: 34
- Progress: 44%

The SSE endpoint will authenticate the user and verify search ownership before emitting any data.

---

## 10. Geographic coverage and accuracy

The grid will be calculated dynamically from:

- Requested center
- Requested circular radius
- Configured search-cell radius
- Google API constraints
- Configured maximum cells per search

Cells whose useful search circle cannot intersect the requested region will be omitted. The algorithm will seek useful coverage without excessive overlap or claims of exhaustiveness.

Every returned business coordinate will be checked against the original center with the Haversine formula. A place is retained only if its calculated distance is less than or equal to the requested radius.

Google Place ID is the primary deduplication key. Business names will not be used as the sole deduplication key.

---

## 11. Google request strategy

### Discovery

Nearby Search discovery will request only fields required to identify, locate, render, and initially qualify a business. Phone numbers, websites, and other more expensive detail fields will not be requested for every discovery result.

### Enrichment

Details will be retrieved through:

```http
GET /api/v1/places/:placeId/details
POST /api/v1/places/enrich
```

Bulk enrichment will enforce:

- Ownership
- Maximum leads per search
- User allowance
- Controlled concurrency
- Cancellation where applicable
- Per-item error reporting
- Accurate API usage records

### Retry policy

Transient Google failures will use bounded exponential backoff with jitter, approximately:

- 1 second
- 2 seconds
- 4 seconds
- 8 seconds where the configured retry count permits

The default maximum retry count will be three retries. HTTP 400, 401, and 403 responses will not be retried unless a documented error condition is explicitly retryable. HTTP 429 and retryable 5xx/network failures will use bounded retry handling and respect available retry guidance.

---

## 12. Lead scoring

Scoring rules will be configuration-driven rather than embedded throughout controllers or UI code.

Default example:

| Rule                 | Score |
| -------------------- | ----: |
| Has phone            |   +20 |
| No website           |   +30 |
| Operational          |   +10 |
| Rating at least 4.0  |   +10 |
| Reviews at least 20  |    +5 |
| Reviews at least 100 |    +5 |
| Within 2 km          |   +10 |
| Complete address     |    +5 |

Scores are capped at 100.

| Score  | Classification |
| ------ | -------------- |
| 80-100 | HOT            |
| 60-79  | WARM           |
| 40-59  | MEDIUM         |
| 0-39   | LOW            |

The score will be recalculated after enrichment if relevant fields change.

---

## 13. API endpoints

### Authentication

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`

### Searches

- `POST /api/v1/searches`
- `GET /api/v1/searches`
- `GET /api/v1/searches/:id`
- `DELETE /api/v1/searches/:id`
- `POST /api/v1/searches/:id/cancel`
- `GET /api/v1/searches/:id/events`

### Places

- `GET /api/v1/places/:placeId/details`
- `POST /api/v1/places/enrich`

### Leads

- `GET /api/v1/leads`
- `GET /api/v1/leads/:id`
- `POST /api/v1/leads`
- `PATCH /api/v1/leads/:id`
- `DELETE /api/v1/leads/:id`
- `POST /api/v1/leads/:id/notes`
- `POST /api/v1/leads/:id/tags`

### Exports

- `POST /api/v1/exports/xlsx`
- `GET /api/v1/exports`
- `GET /api/v1/exports/:id`

### Usage

- `GET /api/v1/usage`
- `GET /api/v1/usage/google`

### Admin

- `GET /api/v1/admin/users`
- `GET /api/v1/admin/searches`
- `GET /api/v1/admin/usage`
- `GET /api/v1/admin/statistics`

### Operations

- `GET /health`

List endpoints will use validated pagination. Search results will default to a practical page size and enforce a maximum limit of 100.

---

## 14. Frontend behavior

### Search form

- Google Place Autocomplete location input
- Searchable business-category dropdown
- Optional keyword input
- Radius choices: 1, 2, 3, 5, and 10 km
- Default radius: 5 km
- Validated custom radius when enabled by server configuration
- `FIND LEADS` action

### Map

- Lazy-loaded Google map
- Selected-location center marker
- Radius circle
- Automatically fitted viewport
- Business markers after results arrive
- Bidirectional marker/result highlighting

### Results

Desktop table columns:

- Checkbox
- Business
- Category
- Phone
- Website
- Rating
- Reviews
- Address
- Distance
- Business status
- Lead score
- Actions

Tablet layouts will reflow appropriately. Mobile will use lead cards instead of forcing a wide table.

### Filters

- Business name
- Category
- Maximum distance
- Minimum rating
- Minimum review count
- Has phone
- Has or lacks website
- Business status
- Lead score/classification

### Sorting

- Distance
- Rating
- Reviews
- Business name
- Lead score
- Ascending or descending direction

Application-owned API responses will use TanStack Query caching and invalidation. Text filters will be debounced. Search/result state that must be shareable will be represented in URL query parameters where practical.

---

## 15. CRM data

Users can independently create and retain:

- Pipeline status
- Notes
- Tags
- Assigned person
- Follow-up date
- Priority
- Estimated value

Supported statuses:

- `NEW`
- `CONTACTED`
- `INTERESTED`
- `FOLLOW_UP`
- `PROPOSAL`
- `WON`
- `LOST`

User-created CRM data is application-owned and stored separately from transient Google-derived business information. All nested resources will verify both user identity and parent-resource ownership.

---

## 16. XLSX export policy

Before export implementation, current official Google Maps Platform documentation and terms will be reviewed. The application will not assume unrestricted export or permanent storage rights for Google-derived fields.

`ExportPolicyService` will decide which fields can be exported for each provider and workflow. It will allow the application to restrict fields without changing workbook generation code.

Where permitted, ExcelJS output may contain:

- Business name
- Category
- Phone
- Website
- Address
- Rating
- Review count
- Distance in km
- Business status
- Google Maps URL
- Lead score
- User status
- User notes
- Tags
- Search location
- Search date

Workbook formatting will include:

- Bold header row
- Frozen first row
- Auto filter
- Suitable column widths
- Numeric/date formatting
- Safe worksheet names
- Safe filename such as `leads-bhubaneswar-restaurants-2026-08-11.xlsx`

CSV will not be generated when XLSX is requested.

---

## 17. Security design

- Argon2id password hashing with reviewed parameters
- Short-lived access tokens
- Rotating refresh tokens with hashed storage
- Refresh-family revocation on reuse
- HttpOnly and Secure production cookies
- Explicit SameSite policy
- Restricted CORS origins
- CSRF protection for cookie-authenticated state changes
- Helmet security headers
- Validated request bodies, params, and queries
- MongoDB operator-injection defenses
- No raw client filters passed to MongoDB
- Output encoding and React-safe rendering
- Request body size limits
- Per-IP and per-user rate limits
- Structured logs with sensitive-value redaction
- Generic production errors without stack traces
- Authorization on every user-scoped repository operation
- No API keys committed to source control

Example configurable rate limits:

- Login: 5 attempts per minute per IP
- Search creation: 10 per minute per user
- Export: 10 per minute per user
- Enrichment: configurable per-user and per-search limits

---

## 18. Cost controls

Configuration will include:

- `FREE_SEARCHES_PER_MONTH`
- `MAX_SEARCH_CELLS_PER_SEARCH`
- `MAX_ENRICHMENT_PER_SEARCH`
- `SEARCH_CELL_RADIUS_METERS`
- `GOOGLE_REQUEST_CONCURRENCY`
- `GOOGLE_MAX_RETRIES`
- Endpoint-specific application rate limits

Every outbound Google request will record the user, search, endpoint, count, time, and outcome. Hard limits will be checked server-side before queueing work and again during long-running jobs where appropriate.

No loop will follow unlimited results or generate unlimited grid cells.

---

## 19. Error handling

The API will map failures to stable public error codes and friendly messages. It will handle:

- Missing Google API key
- Invalid key
- Billing disabled
- API not enabled
- Quota exhausted
- HTTP 429
- Google 5xx
- Location not found
- Zero results
- Worker or job failure
- MongoDB failure
- Redis failure
- Export failure
- Network timeout

Partial searches will preserve permitted results and report why coverage stopped. Internal stack traces and credentials will never be returned to clients.

---

## 20. Observability and health

The application will produce JSON structured logs containing:

- Request ID
- User ID where appropriate
- Search ID
- BullMQ job ID
- Module and event
- Duration
- Safe Google error metadata

Secrets, cookies, authorization headers, passwords, and refresh tokens will be redacted.

`GET /health` will report application, MongoDB, and Redis state without exposing credentials. Production deployments may use separate liveness and readiness semantics while maintaining the requested public response shape.

---

## 21. Environment variables

The final `.env.example` will include at least:

```dotenv
NODE_ENV=development

WEB_PORT=3000
API_PORT=4000
APP_URL=http://localhost:3000
API_URL=http://localhost:4000
VITE_API_URL=http://localhost:4000/api/v1

MONGODB_URI=mongodb://localhost:27017/leadsphere
REDIS_URL=redis://localhost:6379

JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
JWT_ACCESS_TTL=15m
JWT_REFRESH_TTL_DAYS=30

VITE_GOOGLE_MAPS_BROWSER_KEY=
GOOGLE_MAPS_SERVER_API_KEY=

CORS_ALLOWED_ORIGINS=http://localhost:3000
COOKIE_SECURE=false
COOKIE_SAME_SITE=lax

SEARCH_CELL_RADIUS_METERS=800
MAX_SEARCH_CELLS_PER_SEARCH=30
GOOGLE_REQUEST_CONCURRENCY=3
GOOGLE_MAX_RETRIES=3
MAX_ENRICHMENT_PER_SEARCH=100
FREE_SEARCHES_PER_MONTH=10

LOGIN_RATE_LIMIT_PER_MINUTE=5
SEARCH_RATE_LIMIT_PER_MINUTE=10
EXPORT_RATE_LIMIT_PER_MINUTE=10

PROVIDER_DATA_TTL_HOURS=24
EXPORT_FILE_TTL_HOURS=24
LOG_LEVEL=info
```

Names may be refined during implementation, but browser-exposed variables will never contain the server API key.

---

## 22. Implementation phases

### Phase 1 — Foundation

Deliverables:

- pnpm workspace and task orchestration
- React/Vite web application
- Express modular monolith
- Shared contracts and configuration
- MongoDB/Mongoose connection and schemas
- MongoDB indexes
- Redis and BullMQ foundation
- Docker Compose for MongoDB and Redis
- Strict environment validation
- API versioning and central errors
- Base UI system and application layout

Exit criteria:

- Clean installation succeeds
- Web, API, and worker compile in strict mode
- MongoDB and Redis connect successfully
- Health checks work
- Invalid environment variables fail clearly

### Phase 2 — Authentication and authorization

Deliverables:

- Register, login, refresh, logout, and current user
- Argon2id hashing
- Refresh rotation and revocation
- Authentication middleware
- User/admin role policies
- Ownership helpers
- Protected frontend routes
- Authentication tests

Exit criteria:

- Complete browser authentication flow works
- Refresh reuse is rejected
- Logout revokes the active session
- Unauthorized and cross-user access is rejected

### Phase 3 — Autocomplete and map

Deliverables:

- Location autocomplete
- Selected provider Place ID and coordinates
- Category/keyword/radius form
- Lazy Google map
- Center marker and radius circle
- Viewport fitting
- Secure browser/server key split

Exit criteria:

- Bhubaneswar can be selected from Google autocomplete
- Coordinates drive map and radius correctly
- Search cannot start with incomplete location data

### Phase 4 — Search engine

Deliverables:

- Business provider interface
- Google Places provider
- Minimal field masks
- Dynamic search grid
- Haversine distance service
- Place ID deduplication
- Result normalization
- Retry/backoff and concurrency controls
- Unit tests for algorithms and transformations

Exit criteria:

- Grid stays within configured request caps
- Distance results pass known-coordinate tests
- Duplicate Place IDs are removed
- Out-of-radius businesses are excluded

### Phase 5 — Jobs, SSE, and cancellation

Deliverables:

- BullMQ search jobs
- Separately runnable worker process
- Search state machine
- SSE events
- Progress counters
- Cancellation checks
- Partial-result preservation
- Worker recovery and failure reporting

Exit criteria:

- Search creation returns immediately as queued
- Progress is visible in the browser
- Searches can be cancelled
- Temporary failures do not silently lose valid partial results

### Phase 6 — Results dashboard

Deliverables:

- Paginated result API
- Responsive table and mobile cards
- Business markers
- Marker/row synchronization
- Filtering and sorting
- Selection
- Search history
- Dashboard summaries
- Friendly error states

Exit criteria:

- Pagination never exceeds 100 records per page
- Filters and sorting are correct
- Map and list selection remain synchronized
- Mobile layout has no broken horizontal overflow

### Phase 7 — Enrichment

Deliverables:

- Individual Place Details loading
- Selected-lead bulk enrichment
- Contact details UI
- Controlled concurrency and quotas
- Provider data refresh/TTL behavior
- Endpoint-specific API accounting

Exit criteria:

- Discovery remains inexpensive
- Details load only on request
- Maximum enrichment limits are enforced

### Phase 8 — CRM (complete)

Deliverables:

- Saved leads
- Notes and tags
- Pipeline status
- Assignment, follow-up, priority, and value
- Configurable scoring
- Business-details drawer
- Complete ownership enforcement

Exit criteria:

- User-created data persists across sessions
- Users cannot access one another's CRM information
- Scoring tests pass before and after enrichment

### Phase 9 — XLSX exports (complete)

Deliverables:

- Review of current official Google data-use/export terms
- ExportPolicyService
- Policy-compliant field selection
- Selected and filtered-result exports
- ExcelJS workbook formatting
- Authorized downloads and export history
- Workbook tests

Exit criteria:

- XLSX opens successfully in Microsoft Excel
- Generated workbook contains only allowed fields
- Cross-user downloads fail
- Export errors are visible and recoverable

### Phase 10 — Usage and administration

Deliverables:

- Daily/monthly request summaries
- Endpoint usage breakdown
- Cost-control limits
- Subscription and credit foundations
- Admin user/search/usage reports
- Trends and popular searches
- Recent failure summaries
- Audit logs

Exit criteria:

- Outbound provider requests are attributable
- Limits are enforced on the server
- Admin endpoints reject ordinary users

### Phase 11 — Production hardening

Deliverables:

- Complete unit, integration, and E2E tests
- Security review
- Query/index and performance review
- Structured logging and request IDs
- Production Docker images
- Vercel-compatible frontend build
- Render/AWS-compatible server and worker
- MongoDB Atlas and managed Redis documentation
- README and operational documentation
- Clean-environment verification

Exit criteria:

- Lint, type checking, tests, and production builds pass
- Documented setup works from a clean checkout
- Definition-of-done workflow succeeds with real credentials

---

## 23. Test strategy

### Unit tests

- Haversine distance
- Search-grid generation
- Deduplication
- Lead scoring
- Google response transformation
- Retry decisions
- Auth token/session behavior
- Export policy decisions
- Excel formatting

### Integration tests

- Register
- Login and refresh rotation
- Search creation
- Search ownership
- Saved lead operations
- Notes and tags ownership
- Export creation and download authorization
- Admin role enforcement

### End-to-end tests

1. Register.
2. Log in.
3. Select a location.
4. Start a business search.
5. Observe progress.
6. View results.
7. Apply filters and sorting.
8. Select and enrich leads.
9. Save CRM information.
10. Generate an XLSX.
11. Log out.

Google responses will be mocked only inside automated tests. Development and production will use official APIs with configured credentials.

---

## 24. Documentation deliverables

### README.md

- Prerequisites
- Exact installation steps
- Environment setup
- MongoDB and Redis startup
- Development commands
- Test commands
- Production build commands
- Troubleshooting

### docs/GOOGLE_MAPS_SETUP.md

1. Create or select a Google Cloud project.
2. Enable billing.
3. Enable Maps JavaScript API.
4. Enable Places API (New).
5. Create a browser API key.
6. Restrict it by approved HTTP referrers and APIs.
7. Create a separate server API key.
8. Apply supported server and API restrictions.
9. Configure environment variables.
10. Restart the applications.
11. Test autocomplete.
12. Test Nearby Search.
13. Test Place Details.

### docs/DATA_POLICY.md

- Provider-derived data classification
- User-created data classification
- Place ID handling
- Transient provider snapshot TTL
- Refresh behavior
- Export-policy enforcement
- Deletion and retention behavior

### docs/API.md

- Authentication model
- Endpoint descriptions
- Request/response examples
- Pagination
- SSE event formats
- Public error codes
- Rate limits

### docs/DEPLOYMENT.md

- Vercel/static web deployment
- Docker server and worker deployment
- Render/AWS examples
- MongoDB Atlas configuration
- Upstash/Redis Cloud configuration
- Secrets and key restrictions
- Health checks and production readiness

---

## 25. Definition of done

With valid Google credentials, MongoDB, and Redis configured, the project is complete only when a user can:

1. Register.
2. Log in.
3. Open Find Leads.
4. Type `Bhubaneswar`.
5. Select the Google autocomplete result.
6. Choose `Restaurant`.
7. Select `5 KM`.
8. Start the search.
9. Observe search progress.
10. See real Google-listed businesses.
11. See businesses plotted on the map.
12. See accurate distance values.
13. Confirm there are no duplicate Place IDs.
14. Filter and sort the results.
15. Select businesses.
16. Retrieve phone/details where available.
17. Save lead status, notes, and tags.
18. Generate a policy-compliant XLSX.
19. Open the XLSX in Microsoft Excel.
20. Review previous searches and exports.
21. Cancel an active search.
22. Review API usage.
23. Log out.
24. Log in again.
25. Retain permitted user-created and application-owned data.

---

## 26. Phase approval gate

Implementation proceeds one phase at a time. Phases 1–9 are complete. Phase 10 begins only when the project owner writes `continue`; after completing that single phase, work stops at the next gate again.

---

## 27. Google API Integration Roadmap & Fetching Guide

For switching `BUSINESS_DATA_PROVIDER=google` or enabling Google OAuth authentication:

### Required Google APIs

1. **Maps JavaScript API** (Web Vector Maps & Advanced Markers)
2. **Places API (New)** (Place Autocomplete, Nearby Search & Place Details)
3. **Google OAuth 2.0 Identity API** (Single Sign-On Authentication)
4. **Geocoding API (Optional)** (Address String to Coordinates Fallback)

### API Key Setup Quick Guide

- **Browser API Key**: Restrict to Referrers (`http://localhost:3000/*`) + APIs (_Maps JavaScript API_, _Places API (New)_).
- **Server API Key**: Restrict to APIs (_Places API (New)_) + Backend IP.
- **Map ID**: Create Vector Map ID named `LeadSphere Map` in Google Map Management.
- **OAuth 2.0 Web Client**: Authorized Origin (`http://localhost:3000`), Authorized Redirect URI (`http://localhost:4000/api/v1/auth/google/callback`).

Refer to the complete step-by-step setup guide in [README.md](./README.md#google-api-integration--setup-guide) and [docs/GOOGLE_MAPS_SETUP.md](./docs/GOOGLE_MAPS_SETUP.md).
