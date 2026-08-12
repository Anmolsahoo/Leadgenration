# Google Maps Platform setup for LeadSphere

> **Optional future provider:** LeadSphere development now defaults to OpenStreetMap and does not require Google billing or keys. This document is retained for a future `BUSINESS_DATA_PROVIDER=google` implementation. The Google provider boundary currently fails closed rather than making incomplete billable requests.

This guide configures real Google Place Autocomplete and maps without exposing the protected Places web-service key.

## 1. Create the Google Cloud project

1. Sign in to [Google Cloud Console](https://console.cloud.google.com/).
2. Use the project selector, choose **New Project**, name it `LeadSphere`, and select it.
3. Open **Billing** and link an active billing account. Google Maps Platform requests require billing.

## 2. Enable the APIs

Open **APIs & Services > Library** and enable:

- **Maps JavaScript API** for the interactive browser map.
- **Places API (New)** for Place Autocomplete, Nearby Search, and Place Details.

Geocoding API is optional. LeadSphere obtains coordinates from the selected autocomplete place.

## 3. Create and restrict the browser key

1. Open **APIs & Services > Credentials**.
2. Choose **Create credentials > API key** and name it `LeadSphere Browser Development`.
3. Under **Application restrictions**, choose **Websites**.
4. Add `http://localhost:3000/*` for local development.
5. Under **API restrictions**, allow only **Maps JavaScript API** and **Places API (New)**.
6. Save the key.

The browser key is visible in downloaded JavaScript by design. Referrer and API restrictions protect it. Never reuse the server key here.

## 4. Create a Map ID

1. Open **Google Maps Platform > Map Management**.
2. Select **Create map ID**.
3. Name it `LeadSphere Web`, choose **JavaScript** and **Vector**, then save.
4. Copy the Map ID. It is an identifier, not a secret.

`DEMO_MAP_ID` can render Advanced Markers during local evaluation, but create your own Map ID before production.

## 5. Create and restrict the server key

1. Create a second API key named `LeadSphere Server`.
2. Restrict its APIs to **Places API (New)**.
3. In production, apply an IP-address restriction when the backend host provides stable outbound IP addresses.
4. Never put this value in any variable beginning with `VITE_`.

Nearby Search and Place Details will use this key from the Express server beginning in Phase 4.

## 6. Configure LeadSphere

Copy `.env.example` to `.env`, then set:

```dotenv
VITE_GOOGLE_MAPS_BROWSER_KEY=your_browser_key
VITE_GOOGLE_MAPS_MAP_ID=your_map_id
GOOGLE_MAPS_SERVER_API_KEY=your_server_key
```

Restart the web application after changing a `VITE_` value because Vite reads these values at startup/build time.

## 7. Test Phase 3

1. Run `pnpm dev` and sign in.
2. Open **Find Leads** and type `Bhubaneswar`.
3. Select a Google suggestion rather than leaving free text.
4. Confirm the map centers, a center marker appears, and the 5 KM circle is visible.
5. Change the radius and confirm the circle changes and remains fitted in the viewport.

If the map says it is not configured, check the browser key name and restart Vite. For `RefererNotAllowedMapError`, add the exact current URL to the browser key. For authorization errors, confirm billing and enabled APIs, then allow several minutes for settings to propagate.

## 8. Production checklist

- Create separate production keys.
- Add only deliberate production domains to browser-key referrers.
- Use the backend host's stable outbound IP restriction when supported.
- Keep `GOOGLE_MAPS_SERVER_API_KEY` only in backend/worker secret storage.
- Set production `VITE_` variables before building the frontend.
- Configure Google Cloud quotas and billing alerts.
- Rotate a key immediately if a server key is exposed.

Official references: [Place Autocomplete Widget](https://developers.google.com/maps/documentation/javascript/place-autocomplete-new), [Advanced Markers](https://developers.google.com/maps/documentation/javascript/advanced-markers/start), and [API security best practices](https://developers.google.com/maps/api-security-best-practices).
