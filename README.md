# LeadSphere

LeadSphere is a MERN modular-monolith SaaS for finding and qualifying local B2B leads. Development uses OpenStreetMap, Nominatim, Overpass API, Leaflet, MongoDB, Redis, BullMQ, and ExcelJS without Google Cloud billing.

## Current implementation status

The existing application now includes secure authentication, backend-controlled OSM location search, Leaflet maps, provider-based background business discovery, normalized results, distance and lead scoring, saved-lead CRM fields, and XLSX export. See [DEVELOPMENT_PLAN.md](./DEVELOPMENT_PLAN.md) for the longer product roadmap.

📘 **Comprehensive Master Documentation**: Read [docs/PROJECT_DOCUMENTATION.md](./docs/PROJECT_DOCUMENTATION.md) for the complete end-to-end architecture, domain models, REST API reference, field operations, and production runbook.

Authentication endpoint details are documented in [docs/API.md](./docs/API.md).

For a beginner-friendly explanation of every account, credential, and connection, read [TOTAL_SETUP_GUIDE.md](./TOTAL_SETUP_GUIDE.md).

Start with the free [OpenStreetMap setup guide](./docs/OPENSTREETMAP_SETUP.md). [Google setup](./docs/GOOGLE_MAPS_SETUP.md) is optional and retained for a future provider implementation.

Google login is also optional and independent of Maps billing. Follow the [Google OAuth setup guide](./docs/GOOGLE_OAUTH_SETUP.md) to enable **Continue with Google**.

New email/password registrations return to the login page and require a successful login before dashboard access. Authenticated browser sessions remain active while the user interacts with LeadSphere and end after 25 minutes of inactivity, including time spent with the PC asleep or powered off. Configure the browser inactivity window with `VITE_SESSION_IDLE_TIMEOUT_MINUTES`.

## Prerequisites

- Node.js 22 or newer
- pnpm 10 or newer
- Docker Desktop with Docker Compose

Google Cloud and API keys are not prerequisites in the default OSM mode.

## Local setup

1. Copy `.env.example` to `.env`.
2. Generate two different JWT secrets and place them in `.env`.
3. Install dependencies:

   ```powershell
   pnpm install
   ```

4. Start MongoDB and Redis:

   ```powershell
   pnpm docker:up
   ```

5. Start the web app, API, and worker:

   ```powershell
   pnpm dev
   ```

6. Open `http://localhost:3000`.
7. Check `http://localhost:4000/health`.

On Windows systems where PowerShell blocks npm script shims, use `pnpm.cmd` in place of `pnpm`.

## Commands

```powershell
pnpm dev
pnpm dev:web
pnpm dev:server
pnpm dev:worker
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm format:check
pnpm docker:up
pnpm docker:down
pnpm docker:logs
```

## Workspace packages

- `apps/web`: React/Vite application
- `apps/server`: Express API and BullMQ worker entry point
- `packages/contracts`: Runtime-validated shared API contracts
- `packages/config`: Shared application constants

## Security

- Never commit `.env`.
- Keep `BUSINESS_DATA_PROVIDER=osm` for free development.
- Use a real contact address in `OSM_USER_AGENT` and follow public OSM service limits.
- Google variables are optional unless the future Google provider is selected.
- Use different JWT access and refresh secrets.
- Use TLS connection strings and secure cookies in production.

## Health response

When dependencies are available:

```json
{
  "status": "ok",
  "database": "connected",
  "redis": "connected",
  "timestamp": "2026-08-11T00:00:00.000Z"
}
```

The endpoint returns HTTP 503 with `status: "degraded"` when MongoDB or Redis is unavailable.

---

## Google API Integration & Setup Guide

LeadSphere supports full enterprise integration with Google Cloud Services for location discovery, interactive map rendering, and Google authentication.

### 1. Google APIs Used in LeadSphere

| Google API Service             | Tier / Scope                  | Purpose & Usage in LeadSphere                                                                                                                        |
| :----------------------------- | :---------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Maps JavaScript API**        | Frontend (`apps/web`)         | Renders interactive vector maps, custom location markers, and 5 KM radius coverage circles.                                                          |
| **Places API (New)**           | Frontend & Backend            | Powers **Place Autocomplete** location search in the web app, and **Nearby Search & Place Details** in the background worker for B2B lead discovery. |
| **Google OAuth 2.0 API**       | Auth Endpoint (`apps/server`) | Enables **"Continue with Google"** one-click user authentication with verified email verification.                                                   |
| **Geocoding API** _(Optional)_ | Backend (`apps/server`)       | Fallback utility for converting raw location address strings into exact latitude/longitude coordinates.                                              |

---

### 2. Step-by-Step Guide to Fetch & Setup Google APIs

Follow these step-by-step instructions to create your credentials and enable Google services in LeadSphere:

#### Step 1: Create a Google Cloud Project & Enable Billing

1. Sign in to the [Google Cloud Console](https://console.cloud.google.com/).
2. Click the project dropdown at the top bar and select **New Project**.
3. Name your project **`LeadSphere`** and click **Create**.
4. Open **Billing** from the left navigation menu and link an active credit/debit card billing account. _(Google Maps Platform requires billing activation to return API responses)_.

#### Step 2: Enable Required Google APIs

1. Navigate to **APIs & Services > Library**.
2. Search for and enable each of the following APIs:
   - **Maps JavaScript API**
   - **Places API (New)**
3. Search for and enable **Google Identity / OAuth 2.0 API** if planning to use Google Login.

#### Step 3: Generate & Restrict API Keys

To protect your account against unauthorized billing, create **two distinct API keys**:

1. **Browser Key (Frontend - Maps & Autocomplete)**:
   - Go to **APIs & Services > Credentials** > **Create Credentials** > **API Key**. Name it `LeadSphere Browser Key`.
   - Under **Application restrictions**, choose **Websites (HTTP referrers)** and add `http://localhost:3000/*` (or your domain in production).
   - Under **API restrictions**, restrict to **Maps JavaScript API** and **Places API (New)**.

2. **Server Key (Backend - Lead Discovery Worker)**:
   - Click **Create Credentials** > **API Key**. Name it `LeadSphere Server Key`.
   - Under **API restrictions**, allow only **Places API (New)**.
   - _(Optional for production)_ Under **Application restrictions**, select **IP addresses** and enter your backend server's static IP.

#### Step 4: Create a Google Map ID

1. Navigate to **Google Maps Platform > Map Management**.
2. Click **Create Map ID**.
3. Set Name to `LeadSphere Map`, select Map type **JavaScript**, and select Display option **Vector**.
4. Copy the generated **Map ID** string.

#### Step 5: Configure Google OAuth 2.0 (For Google Login)

1. Go to **Google Auth Platform** > **OAuth consent screen**.
2. Set User Type to **External**, enter App name `LeadSphere`, and add your support email.
3. Select scopes `openid`, `email`, and `profile`.
4. Go to **Clients** > **Create Client** > Select **Web application**.
5. Set **Authorized JavaScript origins**: `http://localhost:3000`
6. Set **Authorized redirect URIs**: `http://localhost:4000/api/v1/auth/google/callback`
7. Save and copy your **Client ID** and **Client Secret**.

#### Step 7: Restart Application and Verify

1. Restart your local server and web client:
   ```powershell
   pnpm dev
   ```
2. Open `http://localhost:3000` in your browser.
3. Open **Find Leads**, enter a city name (e.g. `Bhubaneswar`), select a Google Places autocomplete suggestion, and verify that the interactive Google vector map and search execution load correctly!
