# MOVA Match — Zillow rentals via RealtyAPI

**Source:** Zillow search results accessed through the existing RealtyAPI account and the existing Cloudflare `REALTYAPI_KEY` secret. Google Maps remains the map, Google Places (New) remains area signals, Google Routes remains commute.

## Actual click-to-results flow

1. MOVA retains the user's existing destination/workplace, adult/child counts, salary-based price guidance and selected lifestyle priorities.
2. On **Find My Mova**, the backend calls **one Zillow RealtyAPI search**, not Apartments.com:
   - Default: `GET https://zillow.realtyapi.io/search/byaiprompt` with `ai_search_prompt="N or more bedroom ... FOR RENT in CITY up to $MAX monthly"` and `page=1`.
   - Optional mode: set Worker text variable `ZILLOW_SEARCH_MODE=coordinates` to call `GET /search/bycoordinates` using workplace/destination coordinates, `listingStatus=For_Rent`, bedroom and price filters. It is a **mode choice**, never an automatic second paid query.
3. Normalize Zillow `searchResults[].property` to MOVA's `Rental`: property `zpid`, address, coordinates, `price.value`, beds, baths, living area, and original Zillow listing URL if supplied. Listed-for-sale properties are excluded. Missing-priced rental leads remain in a separate discovery group.
4. The existing Google Maps UI shows real rental pins and list cards; the user can select an apartment, see the displayed monthly asking price and open the original listing when a URL is returned.
5. Google Places (New) is called **only** after RealtyAPI returns listings, at most five category requests on a user click. MOVA ranks the listings with weighted or experimental nearest-neighbor similarity based on the selected criteria. Existing Google Routes measures a selected address commute.
6. Zillow rental search can cover up to 22 km from a saved workplace/destination, even though Google Places' narrower circle only supports amenity scores nearby. A missing map signal never implies a rental does not exist.

## Credential / operations

- **NO new key:** the current Cloudflare **runtime Secret** `REALTYAPI_KEY` authenticates both RealtyAPI Zillow and its other provider products using header `x-realtyapi-key`.
- No key is committed to GitHub. Since a key was shared in conversation during testing, **rotate it** in the RealtyAPI dashboard and replace the Cloudflare Worker `REALTYAPI_KEY` Secret before inviting users.
- `/api/rentals?status=1` is a safe zero-provider-credit diagnostic: it exposes only configured state, provider Zillow, and search mode. It never reveals the key.
- One search per user click/cache miss; in-memory 15-minute caching is not a durable quota or rate limiter. Details calls are not enabled.
- `ZILLOW_SEARCH_MODE=ai` is the default and uses the specific Zillow AI endpoint supplied by the founder. `coordinates` is a runtime option for testing predictable map filters, not an extra fallback call.
- User-visible Zillow portal data may carry display/caching limits and API usage charges. Confirm usage rights and add durable request budgets before open beta.

## Evidence and release gates

- All parser tests use *fixture* Zillow JSON, including RealtyAPI's documented nested `property` shape and synthetic for-rent records. The founder's complete AI endpoint response was not available for direct schema verification in this conversation.
- Run `npm test`, `npm run lint`, `npm run build`, OpenNext Worker packaging and isolated smoke test.
- Validate a single authorized real Zillow AI response and the rendering in MOVA on a controlled release. Check the exact provider response and candidate count. No fabricated record counts.
- User PM conducts UAT and decides acceptance. Production deployment is distinct from real-data validation.

**References:** RealtyAPI's Zillow endpoints index https://www.realtyapi.io/llms.txt and https://www.realtyapi.io/blog/best-real-estate-listing-api.


## v0.13.4 troubleshooting — Zillow returns zero / rental map off-center

The city-first AI search now uses the **exact minimal prompt** `N bedroom homes for rent in CITY`. It has no calculated monthly rent hard cap. Affordability is a separate on-device ranking preference. The provider search is centered on the **destination city**, while office and commute remain separate ranking inputs.

The response returns `diagnostics` and `searchPrompt` alongside property listings. Provider results that lack coordinates remain visible in the address-only list. A property with coordinates is eligible within the destination search region (60km), not limited by the 5km Google Places coverage. Google Maps automatically fits returned pins plus the workplace; without listings, the view fits the destination and workplace.

Two search methods are available: **AI search by city** (default) and **Nearby map search** (`For_Rent` coordinates query). Switching method and clicking Refresh is an intentional, potentially credit-consuming search, never a silent paid fallback.

For failures, inspect: raw provider record count, sale exclusions, bedroom exclusions, address omissions, missing coordinates and outside-destination count. The response shape is never silently treated as a successful empty list when unrecognized. No Zillow API key is included in diagnostics.

Production smoke may run **one controlled Los Angeles query on v0.13.4** to confirm a real response; this uses a RealtyAPI credit and logs only counts, not raw listing addresses or keys. Repeat broader live experiments only with explicit bounded cost governance. The PM still owns final rental recommendations UAT.
