# MOVA Match — integrated Rentals architecture (MOVA-76)

**Scope:** production bugfix candidate, not a new app and not a validated supervised ML release.

## Correct data flow (no RentCast, no Overpass for Rentals matching)

1. MOVA reuses saved city, workplace/remote mode, annual salary, household/bedroom guidance, dates, rent style and 0–5 user-ranked location criteria.
2. The existing **Google Maps JavaScript API** displays the map and workplace.
3. Clicking **Find My Mova** triggers:
   - **RealtyAPI** `/search/bycoordinates`: source of apartment buildings, advertised building rent ranges and any directly verified unit-level records. A single uncached search; no automatic detail lookups unless a separate disabled-by-default flag is enabled.
   - **Google Places (New), browser JavaScript Place.searchNearby**: up to 5 user-selected *amenity categories* around the workplace/selected city using the **already configured browser Google Maps key**. No Overpass calls in Rentals matching. A maximum of 20 results/category; actual local geographic coverage is incomplete and is never called complete.
4. Weighted score or unsupervised nearest-neighbor *area similarity* is computed in the user's current browser session using these transient POIs. No trained LightGBM model is deployed. Missing signals remain unknown. Only verified unit-rent rows can be treated as rental prices for relocation calculations; building headline ranges are not unit quotes.
5. Actual commute time for a *selected, priced rental unit* uses MOVA's existing Google Routes backend, when configured. Distance-based listing ranking is only a straight-line proxy and is clearly labeled.
6. The current Google Map displays verified unit pins separately from unverified RealtyAPI community pins.

## Keys and how they differ

- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`: browser key already used to display Google Maps; must additionally be permitted to access **Places API (New)** for Match, or the browser will show a clear Google Places error. Enable Places API (New) on the Google Cloud project and ensure the key's API restrictions include the required Maps JS/Places API. Existing map display **does not prove** this is configured.
- `REALTYAPI_KEY`: **server-side Cloudflare Worker runtime Secret**. Its presence activates user-clicked RealtyAPI searches. There is **no RentCast path and no redundant REALTYAPI_ENABLED flag**. If missing, the Rentals page will explicitly say RealtyAPI is not connected.
- `REALTYAPI_DISABLED=true`: optional server-side emergency kill switch (defaults off). `REALTYAPI_DETAILS_ENABLED=true` is a separate experimental option, **keep false** to avoid consuming extra credits.
- `GOOGLE_ROUTES_API_KEY` (or `GOOGLE_MAPS_SERVER_API_KEY`) is needed **only** for measured Google Routes and other server-side Places/Geocoding features. Rental matching itself uses the browser Places library.

A zero-credit public diagnostic is available at `/api/rentals?status=1`, returning only `source`, `configured` and `unitDetailsEnabled` booleans. It never returns credentials or contacts RealtyAPI.

## Cost and licensing safeguards

- RealtyAPI trial budget is small (previously 250 calls). Only a deliberate search should consume one call on a cache miss, and automatic unit-detail calls are OFF. The in-memory cache is not a durable monthly quota. Implement durable rate limiting before public scaling.
- Google Nearby Search (New) is a **billable** operation: no automatic searches on page load. At most one Nearby Search call per selected place criterion (up to five) on a deliberate click, not per apartment. Use a minimal field set (`id`, `location`). The browser holds the signals only during the session; do not persist Place content or use it for ML training. Check Google Places API policies/attribution, restrictions and spend caps before broad traffic.
- Places results are capped at 20 per criterion and one geographic circle; user-facing scores are **illustrative proximity estimates** rather than exhaustive neighborhood audits.
- Browser Maps cannot supply rental prices; those remain exclusively with RealtyAPI.

## Release acceptance checklist

- TypeScript typecheck, unit tests, Next.js build, OpenNext Worker build/dry-run/smoke green.
- Verify exact production build version via public Cloudflare smoke test.
- Zero-credit diagnostic reports the real Worker `REALTYAPI_KEY` status.
- In MOVA Rentals, click Find My Mova; confirm building pins/ranges from RealtyAPI (if key is configured). Check unknown unit availability.
- With browser Places enabled, confirm Google Places signal availability for selected priorities. Otherwise, show specific permissions/quota error, no fake POI values.
- Founder UAT on a real city and workplace; do not mark MOVA-76 Done based only on CI or production deployment.

## Official sources

- https://developers.google.com/maps/documentation/javascript/nearby-search
- https://developers.google.com/maps/documentation/places/web-service/policies
- https://www.realtyapi.io/api/apartments
