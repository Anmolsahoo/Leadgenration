# LeadSphere API

## OpenStreetMap discovery endpoints

All endpoints below require the authenticated HttpOnly access cookie. State-changing requests also require the existing CSRF cookie/header pair.

### `GET /api/v1/locations/search?q=Bhubaneswar`

Returns at most five normalized Nominatim results and OSM attribution. Public-service calls are globally throttled through Redis and successful results are cached.

### `POST /api/v1/searches`

Queues a BullMQ search and returns HTTP 202:

```json
{
  "location": {
    "placeId": "123",
    "name": "Bhubaneswar",
    "formattedAddress": "Bhubaneswar, Odisha, India",
    "latitude": 20.2961,
    "longitude": 85.8245
  },
  "businessType": "restaurant",
  "keyword": "",
  "radiusMeters": 5000
}
```

### `GET /api/v1/searches/:id?page=1&limit=100`

Returns owned search progress and normalized results. Limits are capped at 100. Cross-user identifiers return 404.

### `POST /api/v1/searches/:id/cancel`

Requests cancellation. The worker checks the persisted cancellation state around the external search operation.

### Leads and export

- `GET /api/v1/leads`
- `POST /api/v1/leads`
- `PATCH /api/v1/leads/:id`
- `POST /api/v1/leads/:id/notes`
- `POST /api/v1/leads/:id/tags`
- `POST /api/v1/exports/xlsx`
- `GET /api/v1/exports`
- `GET /api/v1/exports/:id`
- `GET /api/v1/exports/:id/download`

The XLSX endpoint accepts a search ID plus either optional provider IDs or current result filters. It enforces search ownership, provider export policy, a 100-record maximum, and returns an ExcelJS workbook with OSM source attribution. Completed files appear in the authenticated user's temporary export history.

Example filtered export body:

```json
{
  "searchId": "owned-search-id",
  "filters": {
    "name": "restaurant",
    "maxDistanceMeters": 2000,
    "minLeadScore": 60,
    "contact": "phone",
    "website": "missing",
    "sortBy": "leadScore",
    "sortOrder": "desc"
  }
}
```

Example selected export body:

```json
{
  "searchId": "owned-search-id",
  "providerIds": ["node/123", "way/456"]
}
```

Google-derived business-field export is denied by policy until a separate current-terms review explicitly enables a compliant workflow.

## Base URLs

- Local API: `http://localhost:4000`
- Versioned API: `http://localhost:4000/api/v1`
- Health endpoint: `GET /health`

All request and response bodies use JSON unless documented otherwise.

## Authentication model

LeadSphere web authentication uses three cookies:

| Cookie       | JavaScript access | Purpose                       | Path           |
| ------------ | ----------------- | ----------------------------- | -------------- |
| `ls_access`  | HttpOnly          | Short-lived signed access JWT | `/`            |
| `ls_refresh` | HttpOnly          | Rotating refresh JWT          | `/api/v1/auth` |
| `ls_csrf`    | Readable          | Double-submit CSRF token      | `/`            |

The raw refresh token is never stored in MongoDB. MongoDB stores its SHA-256 hash, token-family ID, expiry, rotation state, and revocation state. Passwords are stored using Argon2id.

State-changing browser requests must:

1. Request `GET /api/v1/auth/csrf` using credentials.
2. Retain the returned cookies.
3. Send the response's `csrfToken` in the `x-csrf-token` header.
4. Continue sending cookies with `credentials: include`.

The React API client performs this automatically.

## Public error format

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The submitted information is invalid.",
    "requestId": "request-identifier",
    "details": { "fields": {} }
  }
}
```

Production responses do not contain internal stack traces.

## Authentication endpoints

### Get CSRF token

```http
GET /api/v1/auth/csrf
```

Response:

```json
{ "csrfToken": "random-token" }
```

### Register

```http
POST /api/v1/auth/register
x-csrf-token: token-from-csrf-endpoint
```

```json
{
  "displayName": "Lead Owner",
  "email": "owner@example.com",
  "password": "StrongPassword123"
}
```

Passwords must contain 12–128 characters, an uppercase letter, a lowercase letter, and a number. A successful response is HTTP 201 with a safe user object and authentication cookies.

### Login

```http
POST /api/v1/auth/login
x-csrf-token: token-from-csrf-endpoint
```

```json
{
  "email": "owner@example.com",
  "password": "StrongPassword123"
}
```

Invalid email and password cases intentionally return the same public error.

### Refresh

```http
POST /api/v1/auth/refresh
x-csrf-token: token-from-csrf-endpoint
```

The refresh token comes only from the HttpOnly cookie. Success consumes the current session record and creates a replacement. Reuse of a consumed token revokes its entire token family.

### Current user

```http
GET /api/v1/auth/me
```

Requires a valid access cookie and active user account.

### Logout

```http
POST /api/v1/auth/logout
x-csrf-token: token-from-csrf-endpoint
```

Logout revokes the refresh-token family and clears authentication cookies. It remains idempotent for missing or expired cookies.

## Rate limits

- Login: `LOGIN_RATE_LIMIT_PER_MINUTE` per IP
- Registration: `REGISTER_RATE_LIMIT_PER_MINUTE` per IP
- XLSX generation: `EXPORT_RATE_LIMIT_PER_MINUTE` per user session/IP boundary

HTTP 429 responses use the public error shape and include the request ID.

## Authorization utilities

- `createRequireAuth` authenticates the access cookie and reloads the active user from MongoDB.
- `requireRole` enforces `USER` or `ADMIN` roles after authentication.
- `assertOwnership` prevents cross-user access while returning a non-enumerating 404 response.

Future modules will compose these server-side controls rather than relying on frontend route protection.
