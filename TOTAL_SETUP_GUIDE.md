# LeadSphere Total Setup Guide for Beginners

This guide explains every external account, API key, database, cache, environment variable, and local-development step required by LeadSphere. Follow it in order. You do not need prior cloud or API experience.

> **Free development mode is the default.** You do not need a Google Cloud project, Google billing, or Google API keys. LeadSphere uses OpenStreetMap tiles, Nominatim location search, and Overpass business search when `BUSINESS_DATA_PROVIDER=osm`. Google instructions later in this document are optional future-provider information only.

### Free development mode requirements

- Node.js and pnpm
- Docker Desktop
- MongoDB and Redis (started by Docker Compose)
- A real contact email in `OSM_USER_AGENT`

See [docs/OPENSTREETMAP_SETUP.md](docs/OPENSTREETMAP_SETUP.md) for the focused OSM guide.

## 1. Concepts in plain language

### Frontend

The frontend is the website running in the visitor's browser. LeadSphere uses React and Vite. Anything whose environment-variable name begins with `VITE_` can be included in downloaded browser code, so it must not contain a private secret.

### Backend/API

The backend is the trusted Node.js/Express application. It validates users, accesses MongoDB, rate-controls and caches Nominatim/Overpass requests, and returns normalized data to the frontend.

### Worker

The worker is another running Node.js process from the same modular monolith. It performs slow searches and exports outside normal HTTP requests. It uses BullMQ to receive jobs from Redis.

### MongoDB

MongoDB stores application-owned records such as users, sessions, searches, usage, and CRM notes. Local development uses a Docker container. Production should use a managed service such as MongoDB Atlas.

### Redis and BullMQ

Redis is a fast in-memory data store. BullMQ uses Redis as a durable job queue. The API adds a search job; the worker takes and processes it. Local Redis runs in Docker. Production can use Redis Cloud or a BullMQ-compatible Upstash TCP connection.

### OSM public services

Nominatim finds locations and Overpass finds mapped businesses. They do not require API keys, but their community-funded public servers have strict fair-use limits. LeadSphere identifies itself, caches responses, rate-controls location requests, and uses bounded business-search retries.

### Optional Google API key

An API key identifies a Google Cloud project for API access and billing. These keys are not used in free OSM mode. A future Google provider would use two different keys:

- Browser key: used only by the Google Maps JavaScript library in the browser. It is visible by design but protected by website-referrer and API restrictions.
- Server key: used only by the Express server for Places API web-service requests. It is secret and should be restricted to the server's public outbound IP address where the hosting platform supports a stable IP.

### Environment variable

An environment variable is configuration supplied outside source code. The local `.env` file contains these values. `.env` is ignored by Git so credentials are not committed.

---

## 2. Install local tools

Install:

1. Node.js 22 LTS or newer from <https://nodejs.org/>.
2. pnpm 10 or newer with:

   ```powershell
   corepack enable
   corepack prepare pnpm@10.13.1 --activate
   ```

3. Docker Desktop from <https://www.docker.com/products/docker-desktop/>.
4. Git from <https://git-scm.com/downloads>.
5. An editor such as Visual Studio Code from <https://code.visualstudio.com/>.

Confirm the tools:

```powershell
node --version
pnpm --version
docker --version
docker compose version
```

If PowerShell says scripts are disabled when running `pnpm`, use `pnpm.cmd` instead. You do not need to weaken the machine's execution policy.

---

## 3. Create the local environment file

From the project root:

```powershell
Copy-Item .env.example .env
```

Never rename `.env.example` away; it is the safe template. Never commit `.env`.

Generate the access-token secret:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Run the same command again to generate a different refresh-token secret. Place the first value after `JWT_ACCESS_SECRET=` and the second after `JWT_REFRESH_SECRET=`. LeadSphere refuses to start if these secrets are identical.

For free local development, the important values are:

```dotenv
MONGODB_URI=mongodb://localhost:27017/leadsphere
REDIS_URL=redis://localhost:6379
JWT_ACCESS_SECRET=your-first-random-value
JWT_REFRESH_SECRET=your-second-different-random-value
BUSINESS_DATA_PROVIDER=osm
NOMINATIM_BASE_URL=https://nominatim.openstreetmap.org
OVERPASS_API_URL=https://overpass-api.de/api/interpreter
OSM_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png
VITE_OSM_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png
OSM_USER_AGENT=LeadSphere/1.0 your-real-email@example.com
```

For local HTTP development, use:

```dotenv
COOKIE_SECURE=false
COOKIE_SAME_SITE=lax
COOKIE_DOMAIN=
```

For production HTTPS, use `COOKIE_SECURE=true`. If a truly cross-site frontend/API arrangement requires `COOKIE_SAME_SITE=none`, Secure cookies are mandatory and LeadSphere enforces that relationship during startup.

Google key values should remain empty in OSM mode. Replace the example OSM User-Agent email with a real monitored address.

---

## 4. Start local MongoDB and Redis

Make sure Docker Desktop is running, then execute:

```powershell
pnpm docker:up
```

The Compose file starts:

- MongoDB on `127.0.0.1:27017`
- Redis on `127.0.0.1:6379`

The ports bind only to the local machine. Docker volumes keep data after container restarts.

Check service status:

```powershell
docker compose ps
```

Both services should eventually display `healthy`.

If either port is already used by another project, choose unused host ports in `.env` and update the matching connection URLs. For example:

```dotenv
MONGODB_HOST_PORT=27018
REDIS_HOST_PORT=6380
MONGODB_URI=mongodb://localhost:27018/leadsphere
REDIS_URL=redis://localhost:6380
```

Container ports remain standard; only the ports used from your Windows/macOS/Linux host change.

View logs:

```powershell
pnpm docker:logs
```

Stop containers while retaining data:

```powershell
pnpm docker:down
```

Do not add `-v` unless you intentionally want to delete the local MongoDB and Redis volumes.

---

## 5. Install and start LeadSphere

Install workspace dependencies:

```powershell
pnpm install
```

Start all application processes:

```powershell
pnpm dev
```

Open:

- Web application: <http://localhost:3000>
- API health: <http://localhost:4000/health>

The healthy API response should identify both MongoDB and Redis as connected. If it returns HTTP 503, inspect which dependency says `disconnected`, confirm `docker compose ps`, and then inspect Docker logs.

---

## 6. Optional Google mode: create a Google Cloud project

Skip sections 6–12 when using the default free OSM development mode. The current Google provider intentionally remains disabled until its future implementation is completed, even if credentials are supplied.

Google Maps Platform is a paid cloud service with usage-based billing. Google may offer credits or free usage depending on the current pricing program, but you must review current pricing instead of assuming calls are free.

1. Open <https://console.cloud.google.com/>.
2. Sign in with a Google account.
3. Use the project selector in the top navigation.
4. Select **New Project**.
5. Enter a clear name such as `LeadSphere Development`.
6. Select your organization or leave it as **No organization** for a personal account.
7. Select **Create**.
8. Wait for creation, then ensure the new project is selected.

Use separate Google Cloud projects for development and production when possible. This separates credentials, quotas, and billing diagnostics.

Official setup reference: [Set up Maps JavaScript API](https://developers.google.com/maps/documentation/javascript/get-api-key).

---

## 7. Enable Google Cloud billing

1. In Google Cloud Console, open **Billing**.
2. Create or select a billing account.
3. Add the requested payment method.
4. Link the billing account to the LeadSphere project.
5. Confirm the project shows an active billing account.

Billing alerts notify you; they do not necessarily stop usage. Configure both billing alerts and API quotas.

Suggested beginner safeguards:

1. Open **Billing > Budgets & alerts**.
2. Create a small development budget.
3. Add alert thresholds such as 50%, 75%, 90%, and 100%.
4. Add an email you actively monitor.
5. Open **APIs & Services > Quotas & System Limits** and review request quotas for enabled Maps services.
6. Keep LeadSphere's own `MAX_SEARCH_CELLS_PER_SEARCH`, enrichment limit, and monthly limits conservative.

---

## 8. Enable required Google APIs

In the selected LeadSphere project:

1. Open **APIs & Services > Library**.
2. Search for **Maps JavaScript API**.
3. Open it and select **Enable**.
4. Return to the library.
5. Search for **Places API (New)**.
6. Open it and select **Enable**.

Do not enable the legacy Places API as a substitute. LeadSphere is designed for Places API (New).

Geocoding API will be enabled only if a later implemented workflow actually requires it. Unused APIs should stay disabled.

---

## 9. Create the browser API key

The browser key loads Google Maps and Place Autocomplete. Users can see this key in browser network requests; security comes from strict restrictions.

1. Open **Google Maps Platform > Credentials**, or **APIs & Services > Credentials**.
2. Select **Create credentials > API key**.
3. Rename it to `LeadSphere Browser Development`.
4. Under application restrictions, select **Websites** or **HTTP referrers**.
5. Add the local entries supported by the console, such as:

   ```text
   http://localhost:3000/*
   http://127.0.0.1:3000/*
   ```

6. Under API restrictions, select **Restrict key**.
7. Allow only:

   - Maps JavaScript API
   - Places API (New), where required for the browser Places library

8. Save.
9. Copy the key into local `.env`:

   ```dotenv
   VITE_GOOGLE_MAPS_BROWSER_KEY=your-browser-key
   ```

When a production frontend domain exists, create a separate production browser key and restrict it to exact production and preview domains that you intentionally support. Avoid broad patterns such as `*`.

Google recommends separate keys and both application and API restrictions in its [Maps Platform security guidance](https://developers.google.com/maps/api-security-best-practices).

---

## 10. Create the server Places API key

This key authorizes Nearby Search and Place Details requests from Express. It must never be sent to the frontend.

1. In **APIs & Services > Credentials**, create another API key.
2. Rename it to `LeadSphere Server Development`.
3. Under API restrictions, select **Restrict key**.
4. Allow only **Places API (New)**.
5. For a production server with stable outbound IP addresses, select the IP-address application restriction and add only those outbound IPs.
6. For local development, an IP restriction may be difficult because a home public IP can change. Keep the key limited to the API, use a separate low-quota development project/key, monitor it closely, and apply supported restrictions as soon as possible.
7. Save.
8. Put it only in the server variable:

   ```dotenv
   GOOGLE_MAPS_SERVER_API_KEY=your-secret-server-key
   ```

Never use:

```dotenv
VITE_GOOGLE_MAPS_SERVER_API_KEY=...
```

Anything beginning with `VITE_` can be bundled into public JavaScript.

Google's current security guidance recommends IP-address restrictions for server-side Places web-service keys where practical. If your host uses changing outbound IPs, choose a host/static-egress configuration that supports restriction or follow Google's supported server authentication guidance.

---

## 11. Test the Google keys safely

### Browser key

The browser key will be tested through LeadSphere's autocomplete/map screen after Phase 3. A working test means:

- The map loads without a development watermark or authorization error.
- Typing `Bhubaneswar` returns suggestions.
- Selecting the suggestion provides a Place ID, formatted label, latitude, and longitude.

### Create the Map ID used by the center marker

1. Open **Google Maps Platform > Map Management**.
2. Click **Create map ID**.
3. Name it `LeadSphere Web`, select **JavaScript** and **Vector**, and save it.
4. Copy it into `.env` as `VITE_GOOGLE_MAPS_MAP_ID`.

A Map ID is not a secret. Google Advanced Markers require it. `DEMO_MAP_ID` is suitable only for local evaluation; use your own Map ID for production. See [docs/GOOGLE_MAPS_SETUP.md](docs/GOOGLE_MAPS_SETUP.md) for the focused walkthrough.

The new autocomplete widget is documented in Google's [Place Autocomplete Widget guide](https://developers.google.com/maps/documentation/javascript/place-autocomplete-new).

### Server key

The server provider will be tested after Phase 4. Do not paste the key into screenshots, chat messages, source files, or browser JavaScript.

Nearby Search (New) is a POST request to:

```text
https://places.googleapis.com/v1/places:searchNearby
```

It requires an API key and an explicit `X-Goog-FieldMask`. LeadSphere will send this request from Express, not from the browser. See Google's [Nearby Search (New) documentation](https://developers.google.com/maps/documentation/places/web-service/nearby-search).

Place Details (New) likewise requires an explicit field mask. Google discourages wildcard field masks in production because they may return and bill for unnecessary data. See [Place Details (New)](https://developers.google.com/maps/documentation/places/web-service/place-details).

---

## 12. Understand field masks and Google cost

A field mask is a list of exactly which properties Google should return. Different fields can trigger different billing categories.

For discovery, LeadSphere will request only the identity, location, display, and classification fields needed by the initial results experience. It will not automatically request phone and website details for every discovered business.

When a user selects **Load Contact Details** or **Enrich Selected Leads**, the backend will request only the additional fields required for that action.

Never change a production field mask to `*`. Review Google's [Place data fields](https://developers.google.com/maps/documentation/places/web-service/data-fields) and current pricing before adding fields.

---

## 13. MongoDB Atlas production setup

Local Docker MongoDB is appropriate for development. For production, MongoDB Atlas is a common managed option.

1. Open <https://www.mongodb.com/cloud/atlas/register> and create an account.
2. Create an organization and project, for example `LeadSphere Production`.
3. Create a database deployment in a region near the API server.
4. In **Security > Database Access**, create an application database user.
5. Give it only the database permissions LeadSphere needs. Do not use your Atlas website login as the database credential.
6. Generate a long random password and store it in a password manager.
7. In **Security > Network Access**, add the API/worker server's outbound IP address.
8. Do not use `0.0.0.0/0` in production merely to make connection errors disappear.
9. Select **Connect > Drivers > Node.js** and copy the connection string.
10. Replace username, password, and database name.

Example shape only:

```dotenv
MONGODB_URI=mongodb+srv://app_user:URL_ENCODED_PASSWORD@cluster.example.mongodb.net/leadsphere?retryWrites=true&w=majority
```

If the password includes characters such as `@`, `:`, `/`, `?`, or `#`, URL-encode it. Atlas requires a database user and permits connections only from its IP access list. See the official [Atlas security quickstart](https://www.mongodb.com/docs/atlas/security/quick-start/) and [IP access-list guide](https://www.mongodb.com/docs/atlas/security/add-ip-address-to-list/).

Use different Atlas users and databases for development, staging, and production.

---

## 14. Managed Redis production setup

LeadSphere needs a normal Redis TCP/TLS connection because BullMQ uses Redis commands and long-running worker connections.

### Upstash

1. Create an account at <https://console.upstash.com/>.
2. Create a Redis database close to the API/worker region.
3. Open the database connection details.
4. Use its TLS Redis connection information, not only the REST URL/token.
5. Configure the resulting `rediss://` connection string as `REDIS_URL`.
6. Review plan behavior: BullMQ regularly polls Redis, so request-priced serverless plans can incur commands even while lightly used. Upstash's [BullMQ integration guide](https://upstash.com/docs/redis/integrations/bullmq) recommends considering fixed plans for BullMQ workloads.

### Redis Cloud

Alternatively, create a managed database at <https://redis.io/cloud/> and use its TLS connection string. Redis connection URLs use this general form:

```text
redis[s]://[[username]:[password]@]host:port/database-number
```

The `rediss://` form indicates TLS. See Redis's [Node.js connection guide](https://redis.io/docs/latest/develop/clients/nodejs/connect/).

Never expose `REDIS_URL` to the React application.

---

## 15. Frontend deployment on Vercel

This section will be finalized during Phase 11, but the expected setup is:

1. Push the repository to a private or controlled Git provider.
2. Import it into Vercel.
3. Set the project root or build settings for `apps/web` while keeping the pnpm workspace available.
4. Use the repository install command `pnpm install --frozen-lockfile`.
5. Use the web build command `pnpm --filter @leadsphere/web build`.
6. Publish `apps/web/dist`.
7. Add these frontend environment variables to Preview and Production:

   ```dotenv
   VITE_API_URL=https://api.your-domain.example/api/v1
   VITE_GOOGLE_MAPS_BROWSER_KEY=your-production-browser-key
   ```

8. Add the final Vercel domains to the Google browser key's website restrictions.
9. Configure SPA fallback routing so React Router paths load `index.html`.

Vite exposes build-time browser variables only when they use the `VITE_` prefix. See [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite).

Never add MongoDB, Redis, JWT, or Google server secrets to the frontend Vercel project.

---

## 16. API and worker deployment

The Express API and BullMQ worker must be deployed from the same repository and release version but run different commands.

Typical production commands:

```text
API: pnpm --filter @leadsphere/server start
Worker: pnpm --filter @leadsphere/server start:worker
```

Typical build command:

```text
pnpm install --frozen-lockfile && pnpm build
```

Configure the same MongoDB, Redis, JWT, Google server, quota, and retention variables on both processes. The API and worker must use the same database and Redis instance.

For Render:

1. Create a Web Service for the API.
2. Create a Background Worker for the worker entry point.
3. Add secrets through each service's **Environment** page or a shared environment group.
4. Set `API_PORT` to the platform-provided port value when required.
5. Set `NODE_ENV=production`.
6. Configure `APP_URL` and `CORS_ALLOWED_ORIGINS` with the actual HTTPS frontend URL.
7. Set `COOKIE_SECURE=true`.
8. Use `COOKIE_SAME_SITE=lax` when frontend and API are same-site. A genuinely cross-site deployment may require `none`, Secure cookies, and stronger explicit CSRF handling.
9. Set the health-check path to `/health`.

Render documents secret configuration in its [environment-variable guide](https://render.com/docs/configure-environment-variables).

If a deployment provider does not offer a stable outbound IP for Google server-key restriction, consider a paid static-egress option or another deployment topology rather than leaving a valuable production key unrestricted.

---

## 17. Production environment checklist

Backend and worker:

```dotenv
NODE_ENV=production
API_PORT=4000
APP_URL=https://app.example.com
API_URL=https://api.example.com
MONGODB_URI=mongodb+srv://...
REDIS_URL=rediss://...
JWT_ACCESS_SECRET=a-production-only-random-secret
JWT_REFRESH_SECRET=a-different-production-only-random-secret
GOOGLE_MAPS_SERVER_API_KEY=restricted-server-key
CORS_ALLOWED_ORIGINS=https://app.example.com
COOKIE_SECURE=true
COOKIE_SAME_SITE=lax
```

Frontend build:

```dotenv
VITE_API_URL=https://api.example.com/api/v1
VITE_GOOGLE_MAPS_BROWSER_KEY=restricted-production-browser-key
```

Use unique secrets for each environment. Never copy development credentials into production.

---

## 18. Common errors

### `Invalid environment configuration`

The API validates configuration before opening a port. Read every listed field, compare `.env` with `.env.example`, and ensure both JWT secrets contain at least 32 characters.

### MongoDB is disconnected

Check:

```powershell
docker compose ps
docker compose logs mongodb
```

For Atlas, confirm the database username/password, URL encoding, database name, and the server IP access-list entry.

### Redis is disconnected

Check:

```powershell
docker compose ps
docker compose logs redis
```

For managed Redis, confirm whether the connection requires `rediss://`, username, password, and TLS.

### Google map says it cannot load correctly

Check that:

- Billing is active.
- Maps JavaScript API is enabled.
- The browser key has the exact current website referrer.
- The browser key allows Maps JavaScript API and the required Places library.
- The value is in `VITE_GOOGLE_MAPS_BROWSER_KEY`.
- The Vite application was restarted after changing `.env`.

### Google returns `REQUEST_DENIED` or HTTP 403

Check the project, billing, API enablement, API restrictions, application restrictions, server outbound IP, and whether the correct browser/server key was used.

### Google returns HTTP 429

The quota or rate limit was reached. Do not repeatedly retry manually. Inspect Google Cloud quota metrics and LeadSphere usage. The application will use bounded retry for retryable 429 responses and preserve partial search results.

### CORS error in the browser

Ensure `CORS_ALLOWED_ORIGINS` contains the exact frontend origin, including scheme and port but no route path. Multiple origins are comma-separated.

### Cookie works locally but not in production

Ensure production uses HTTPS and `COOKIE_SECURE=true`. Confirm frontend/API domain relationships, SameSite policy, CORS credentials, proxy trust, and browser cookie diagnostics.

---

## 19. Secret-handling rules

Never:

- Commit `.env`.
- Paste keys into issues, screenshots, or chat messages.
- Put the server Google key in a `VITE_` variable.
- Put JWT, MongoDB, or Redis credentials in the frontend.
- Reuse production secrets in development.
- Use an unrestricted Google production key.
- Grant public MongoDB access as a permanent fix.

If a secret is exposed:

1. Revoke or rotate it immediately at the provider.
2. Update the trusted environment-variable store.
3. Redeploy/restart affected services.
4. Review provider usage and audit logs.
5. Do not merely remove it from the latest Git commit; assume Git history retains it.

---

## 20. Setup completion checklist

- [ ] Node.js, pnpm, Docker, and Git installed
- [ ] `.env` copied from `.env.example`
- [ ] Two different JWT secrets generated
- [ ] Local MongoDB healthy
- [ ] Local Redis healthy
- [ ] Dependencies installed
- [ ] Web app opens on port 3000
- [ ] API health is `ok` on port 4000
- [ ] Google Cloud project created
- [ ] Billing linked and budget alerts configured
- [ ] Maps JavaScript API enabled
- [ ] Places API (New) enabled
- [ ] Separate browser and server keys created
- [ ] Browser key restricted by websites and APIs
- [ ] Server key restricted by API and production IP where supported
- [ ] Google keys stored in the correct variables
- [ ] Production MongoDB plan understood
- [ ] Production Redis TCP/TLS plan understood
- [ ] No secrets committed to Git

After this checklist is complete, external infrastructure is ready for the later Google integration phases.
