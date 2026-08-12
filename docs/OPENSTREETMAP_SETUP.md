# OpenStreetMap development setup

LeadSphere's default development provider uses open data and needs no Google Cloud account, API key, or billing account.

## Components

- **Leaflet and React-Leaflet** render the interactive map.
- **OpenStreetMap standard raster tiles** provide the visible base map.
- **Nominatim** finds selectable locations through the LeadSphere backend.
- **Overpass API** finds mapped businesses by server-approved OSM tags.
- **MongoDB** stores searches, transient provider snapshots, and user CRM data.
- **Redis** caches public-service responses and runs BullMQ jobs.

## Environment

Create `D:\LeadSphere\.env` from `.env.example`. Keep these defaults for free development:

```dotenv
BUSINESS_DATA_PROVIDER=osm
NOMINATIM_BASE_URL=https://nominatim.openstreetmap.org
OVERPASS_API_URL=https://overpass-api.de/api/interpreter
OVERPASS_API_URLS=https://overpass-api.de/api/interpreter,https://overpass.kumi.systems/api/interpreter
OSM_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png
VITE_OSM_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png
OSM_USER_AGENT=LeadSphere/1.0 your-real-email@example.com
NOMINATIM_MIN_REQUEST_INTERVAL_MS=1100
OVERPASS_TIMEOUT_MS=30000
OVERPASS_MAX_RETRIES=2
OSM_SEARCH_CACHE_TTL_SECONDS=1800
```

Replace the example email in `OSM_USER_AGENT` with a monitored contact address. Google variables may remain empty.

## Start

```powershell
cd D:\LeadSphere
pnpm.cmd install
pnpm.cmd docker:up
pnpm.cmd dev
```

The API and BullMQ worker are separate processes in the workspace `dev` command. Open `http://localhost:3000`, register or log in, and choose **Find Leads**.

## Location search behavior

Enter a location and press Enter or select the search button. LeadSphere deliberately does not issue a request on every keystroke. The backend validates the query, caches normalized results, identifies the app with its User-Agent, and enforces at least 1.1 seconds between uncached requests to the public Nominatim service.

## Business search behavior

The browser never submits raw OSM tags. It submits a category identifier such as `restaurant`; the backend maps that identifier to a trusted tag such as `amenity=restaurant`. One Overpass query requests nodes, ways, and relations inside the chosen radius. Temporary 429/502/503/504 responses use bounded sequential retries and configured fallback endpoints. Successful normalized searches are cached for 30 minutes by default.

## Attribution and licensing

The map keeps visible `© OpenStreetMap contributors` attribution. OSM data is available under the Open Database License (ODbL). Exports retain `Source: OpenStreetMap`; deployments must review the [OSM attribution guidelines](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) for their use and distribution context.

Do not remove Leaflet's attribution control, bulk-download standard tiles, prefetch maps for offline use, or submit personal/confidential text to public OSM services.

## Public service limitations

This configuration is for development and light use. Public Nominatim, Overpass, and tile services are community-funded, best-effort services with no availability SLA. OpenStreetMap coverage and contact tags vary by location, and the results do not represent every real-world business.

For a high-volume production SaaS, use one of:

- self-hosted Nominatim, Overpass, and tiles;
- a commercial OSM provider whose plan permits the workload;
- another licensed provider behind `BusinessDataProvider`.

Never horizontally scale public Nominatim requests as a way to bypass its application-wide limit.

## Manual test

1. Start MongoDB, Redis, API, worker, and web app.
2. Register and log in.
3. Open **Find Leads**.
4. Enter `Bhubaneswar, Odisha, India` and press Enter.
5. Select the appropriate suggestion.
6. Choose `restaurant` and `5 KM`.
7. Start the search and watch its real BullMQ status.
8. Confirm real OSM businesses, distances, markers, contact fields, and attribution.
9. Filter results, save a lead, add a status/note/tag, and download XLSX.
10. Repeat for `pharmacy`, `hospital`, `cafe`, `hotel`, and `supermarket`, allowing cached and rate-controlled requests to behave normally.

Official service policies: [Nominatim](https://operations.osmfoundation.org/policies/nominatim/), [standard tiles](https://operations.osmfoundation.org/policies/tiles/), and [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API).
