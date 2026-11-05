# MOVA Spatial Match — Google Places (New) + Zillow RealtyAPI

## v0.14.2: Bedroom-first, evidence-aware rental recommendations

**User flow:** choose Studio / 1 bed / 2 beds / 3 beds / Other (4+), select up to five lifestyle priorities and a separate rent preference, then Find matching homes. All UI controls and ranked results use the same bedroom choice: Studio and 1–3 use exact reported bedrooms; Other is 4+. A listing without bedroom metadata cannot be claimed to fit an exact size. The selection is saved with the user's MOVA plan, and older empty preference saves get editable grocery, food and work defaults.

**Inventory flow:** Zillow via RealtyAPI uses a studio-specific or N-bedroom city query, then MOVA applies the explicit bedroom choice to priced rentals, unpriced leads and address-only records. No additional city/workplace cutoff removes Zillow results. Listings without price appear in a collapsed separate section and are never assigned an invented monthly rent.

**Amenity flow:** Google Places (New) search jobs cover the selected category types in neighborhoods derived from actual Zillow rental coordinates. At most 20 Google Nearby calls per click, allocated among the distinct selected categories. Nearby returns up to 20 places per request, so the returned POI cloud is sampled, not complete; dense rentals are assigned smaller neighborhood clusters to improve local observations. Duplicated Google Place IDs are deduplicated per category. Selected map layers show observed places in distinct colors.

**Scoring:** the accessibility score for a category blends 65% distance-to-nearest observed place and 35% saturating distance-decay contribution from all observed choices. These are transparent **engineering defaults**, not a fitted prediction. A place observed close to a rental supplies positive evidence even when the nearest Google query circle doesn't cover the rental; missing/failed/capped searches cannot prove a negative. A genuinely uncapped successful search returning no places can score zero. Preference importance weights determine the average; missing criteria are conservatively shrunk toward neutral for provisional ranking, and confidence reflects *importance-weighted* coverage plus sampling quality. If grocery/food/etc. are selected but none has usable data, a commute-only value is **not** presented as a lifestyle match.

**Interface:** home-size selection first, concise preference controls, primary action, ranked rental cards, mini nearby scores, individual expanded evidence, dynamic map legend; advanced raw Zillow/Google diagnostics are collapsed. Unpriced leads are named *Neighborhood fit* only when a score exists, not the misleading *Location only* label.

**Verification:** unit tests exercise user size choices and geographic scoring; release smoke must join actual provider-returned Zillow coordinates to actual nearby Google POIs, with sanitized counts. Individual front-end visual/interaction UAT and consumer preference validation are tracked separately; a score is not a measured commute time or a supervised recommendation.



## Actual production pipeline (v0.14.1)

1. **Find My Mova** reads the user's saved city, workplace, household bedroom needs and up to five ranked preferences.
2. **Zillow via RealtyAPI** supplies rental addresses, actual search-result coordinates, bedroom and available listing price information (not guaranteed complete).
3. MOVA sends the returned **rental coordinates** and selected amenity categories via one first-party POST to `/api/spatial/places`.
4. The backend uses **Google Places API (New)** `POST https://places.googleapis.com/v1/places:searchNearby`, with the existing `GOOGLE_MAPS_SERVER_API_KEY` (or a separate `GOOGLE_PLACES_API_KEY` if explicitly configured). A server key is never included in the browser bundle.
5. Search neighborhoods are **adapted to the actual Zillow rental positions** by an efficient farthest-point selection; the app no longer searches one arbitrary 8/16km circle around workplace/city. At most 4 search areas × 5 selected categories = **20 Google Nearby Search requests per deliberate click**. The API's required circle radius covers the Zillow candidates assigned to each neighborhood plus the area in which amenities may be useful (and is capped only at Google's documented 50km per-request limit).
6. Each result returns Google Place ID, location, optional display name, category, successful search coverage and whether the 20-result cap was hit. Places are deduplicated by Google Place ID and category; results stay transient.
7. A server that has **zero** successful Google searches triggers a **browser fallback** using the already deployed Maps JavaScript browser key and `google.maps.importLibrary('places')`. It uses the same adaptive search plan with `Place.searchNearby({includedTypes: ...})`. Never make a duplicate billable browser search after a successful server response.
8. For **each rental and each selected category**, the spatial engine evaluates distance-decay accessibility using the observed Google coordinates. It does **not discard** rentals outside a fixed distance from the city or office, and it does not discard faraway places in the distance-decay calculation. Priority weights, separate price style, optional workplace straight-line proxy and evidence coverage produce an explainable score.
9. A per-rental category stays **Unknown** if Google search coverage is missing or failed. A sample that hit the 20-place Google cap cannot be used to assert there are no nearby amenities. Successful unsaturated searches with no places can yield a zero value. These distinctions are displayed, not invented.
10. The Google Map shows Zillow rental pins and color-coded Google places; expandable cards show overall score, per-category scores, nearest observed distances, counts, priority weights and confidence. Selecting a rental can request **Google Routes** for measured commute; routing is not silently substituted for straight-line distance.

## Credentials and billing

- **Existing Zillow key:** `REALTYAPI_KEY` (Cloudflare Worker runtime Secret).
- **Existing Google server key:** `GOOGLE_MAPS_SERVER_API_KEY` (or optional distinct `GOOGLE_PLACES_API_KEY`). It must have **Places API (New)** enabled in its Google Cloud project, suitable server-key API restrictions, billing/quota and permission.
- **Existing browser key:** `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, restricted to MOVA's public origin and allowed to call Maps JavaScript/Places API (New). Maps display alone does NOT confirm Places New access.
- **Zero-credit diagnostic:** `GET /api/spatial/places?status=1` returns `configured`, `enabled`, `maxCallsPerSearch` but never a secret or Google data.
- **Emergency kill switch:** optional server-side `GOOGLE_SPATIAL_DISABLED=true` disables new paid server calls.
- This initial code limits requests **per click**, NOT per account/day. Before wide public beta, add a durable per-user/IP request budget (e.g. Cloudflare rate limiting/DO) and Google Cloud budget alerts. Public Google Places calls are billable.
- Google Places Nearby returns at most 20 places per search; multi-neighborhood sampled point clouds are **not** a complete inventory of all places in a city. Do not imply statistical completeness or a supervised ML prediction.
- Respect Google Maps Platform Terms, visual attribution, session-only place details and restrictions on storing/reusing Google Places content.

## Troubleshooting exact failures

- `/api/spatial/places?status=1`: confirms **presence** of a server credential, **not** whether Google permits the endpoint.
- After Find My Mova the page explicitly displays `Google Places (New): N places · K/M requests succeeded · C rental neighborhoods` and counts per selected category. Server HTTP 403 typically indicates API restriction/enablement, 429 quota, 400 bad type/request. When zero server queries succeed, browser fallback is attempted and its errors appear.
- Per-apartment scores rely on geographic **coverage zones returned by successful Google searches**. An unsuccessful query does not become a zero score; unexamined rentals are not discarded.
- Cloudflare release verification should check exact version, Google status without paid calls and one explicitly bounded paid Google query to confirm live permission/correct response. No raw keys, rental addresses or Google Place names need to enter logs.
- UAT still needs to validate actual rental/POI maps, relevance of search coverage, cost, and category-level ranking against real user preferences.

Official Google documentation:
- https://developers.google.com/maps/documentation/places/web-service/nearby-search
- https://developers.google.com/maps/documentation/javascript/nearby-search
- https://developers.google.com/maps/documentation/places/web-service/place-types
- https://developers.google.com/maps/documentation/places/web-service/policies
