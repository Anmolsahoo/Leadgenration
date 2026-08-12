# LeadSphere

LeadSphere is a MERN modular-monolith SaaS for finding and qualifying local B2B leads. Development uses OpenStreetMap, Nominatim, Overpass API, Leaflet, MongoDB, Redis, BullMQ, and ExcelJS without Google Cloud billing.

## Current implementation status

The existing application now includes secure authentication, backend-controlled OSM location search, Leaflet maps, provider-based background business discovery, normalized results, distance and lead scoring, saved-lead CRM fields, and XLSX export. See [DEVELOPMENT_PLAN.md](./DEVELOPMENT_PLAN.md) for the longer product roadmap.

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
