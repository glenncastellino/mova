# MOVA Match: rental-page integration (MOVA-76 / MOVA-77)

**Status:** Implementation on feature branch, not a production release.

## Product behavior

1. MOVA onboarding remains unchanged: destination city, work arrangement/office, annual salary, date, adults and children. Existing local plan and tax settings are reused.
2. Housing/Rentals first shows the Google city map and workplace marker only. Rental and amenity searches DO NOT run just because a user opens the tab.
3. User selects Budget-friendly / Balanced price / Luxury (separate from the 5 independently ranked lifestyle priorities).
4. **Find My Mova** triggers the rental-provider search and **one** combined OpenStreetMap Overpass POI search for the city center. Missing data remains "unknown"; no fabricated results.
5. Ranked cards show a transparent match score and explanation, coverage evidence, source-reported price, bedrooms and available-from date if provided. Click one to use existing Google Routes "Measure commute" and existing lease-gap/budget calculations.
6. Model selector compares explainable weighted scoring vs **unsupervised ideal-point/nearest-neighbor matching** against the same observed features. Changes to preferences or model after search recalculate locally without new API requests.
7. No safety, crime, school quality, confirmed move-in, or property luxury certification claims.

## Model and scoring contract

`src/lib/mova-match.ts` accepts existing MOVA `Rental` and `RankedPreference` objects, `housingGuidance`, work mode, geographic POIs and housing tier. It never silently imputes missing POI coverage as zero. Commute is shown as **straight-line workplace proximity** in the ranker; the existing per-selected-home Routes API remains the only source of *measured* commute time.

The weighted algorithm prioritizes user-ranked location factors (70% of total) and price-style suitability (30%); if there are no selected priorities, price style alone drives sorting. The experimental nearest-neighbor algorithm computes distance from the user's ideal vector. It is not the separately researched LightGBM ranker trained on **simulated relevance labels** — that model is not accepted for user-facing claims.

## Data provenance and API calls

- **RentCast** remains a supported provider. If `RENTCAST_API_KEY` is configured and RealtyAPI is not enabled, the existing RentCast route operates.
- **RealtyAPI** requires server environment secrets `REALTYAPI_ENABLED=true` AND `REALTYAPI_KEY`. Search uses `/search/bycoordinates` around the saved workplace or destination city with a bedroom minimum and a price guard when relevant. Exactly 1 building search per uncached location/filters, followed by **0** automatic unit-availability lookups by default (up to 3 only with the separate server-side \`REALTYAPI_DETAILS_ENABLED=true\` flag) (`/details/availabilities`; hard upper limit 4). Server in-memory cache is 15 minutes and process-local, not a globally guaranteed quota; before enabling public traffic, implement account-level rate limiting/budget enforcement, review data retention rights, and test real response schemas. A reload/worker restart can consume more calls.
- Searches return **building price ranges** separate from unit rental records. Building rent ranges are shown as discovery leads only, never as confirmed price/availability or model inputs. Unit-level rent and bedroom count must both be present to enter scored recommendations. The unit response parser is currently fixture-tested; live detail responses and downstream usage rights remain to be verified.
- **Open location data:** `/api/match/places` makes one combined category request through public Overpass (OSM under ODbL), cache TTL 6h in-process, with a bounded radius of 18 km around the city coordinate. The score is restricted to the 14km interior buffer. This is an MVP search region, not entire metro-wide coverage. Overpass is shared infrastructure and can be slow or unavailable; no paid Google Places data are used to derive training features. In absence of open POI data, ranker returns missing location data and price-only/no-score caveats instead of inventing POIs.
- **Google Maps:** only maps/selected-home directions through the already existing Maps and Routes integration, subject to Google's service terms.

## Setup for testing (on branch preview, not production)

1. Deploy this branch to a non-production preview or run a local Next.js development environment.
2. With neither rental credential present, open a saved MOVA plan, enter the Rentals section, choose priorities and click Find My Mova. Confirm explicit "not connected" state and no fabricated listings.
3. With RentCast credentials, perform a limited test query; confirm real source labels, errors, school/accessibility safeguards, unit price and date fields.
4. For RealtyAPI, after authorizing third-party display/caching and confirming API quota, configure runtime secret `REALTYAPI_KEY` and runtime flag `REALTYAPI_ENABLED=true`. Never expose them as `NEXT_PUBLIC_` variables. The free-tier request allowance is small. Check the observed request count.
5. Toggle model preference and chosen priorities; verify results change **without new provider calls**. Remote workers must have no asserted commute.
6. Pick a rental and test existing commute measurement, lease timing and linked money estimate.
7. Run `npm test`, `npm run lint`, `npm run build` and preview UAT. A successful branch check does not imply real-provider results, correct coverage for other cities or user-validated ML.
8. Do not merge or deploy until the founder accepts UAT, verified listing permissions/credit controls and known POI coverage limitations.

## Not yet complete / quality gates for GA

- Validate RealtyAPI's actual unit-detail payload against live authorized API responses (only search-level output has been verified in the prior experiment).
- Validate ranking against actual renters' choices (simulated-label LightGBM results cannot select a winning model).
- Implement a durable, provider-approved city-level POI store and durable RealtyAPI usage budget if scaling beyond a controlled preview; public Overpass is not production-scale.
- Measure travel time for many homes with appropriate licensed route service if the product requires time-based commute ranks instead of a disclosed straight-line proximity proxy.
- Complete privacy, fair-housing, accessibility, and quote-rights review.

## Sources

- [RealtyAPI Apartments search](https://www.realtyapi.io/api/apartments/searchbylocation)
- [RealtyAPI unit availabilities](https://www.realtyapi.io/api/apartments/detailsavailabilities)
- [Overture 2026 Places schema](https://docs.overturemaps.org/guides/places/)
- [OpenStreetMap copyright](https://www.openstreetmap.org/copyright)

No external API credentials or third-party raw rental datasets are included in the repository.
## 2026-11-04 post-release hotfix: visible building discovery

The initial release counted only confirmed unit-level rent rows, making RealtyAPI search responses with dozens of actual buildings appear as "0 homes". A search result now retains source-backed building name, address, coordinates, bed range and advertised rent range, clearly **not a unit quote**. Blue map pins and compact cards reveal these buildings, even if the unit-price feed or POI provider is unavailable. Area match scores are computed separately from apartment prices and are withheld if there is insufficient local evidence.

To conserve the founder's free-tier allowance, **automatic detail calls are disabled by default**. The normal on-demand search uses one RealtyAPI search request per cache miss. `REALTYAPI_DETAILS_ENABLED=true` must not be enabled on a public site before durable rate limits and real unit-schema verification. Search results may be incomplete or stale; never imply guaranteed availability. Local-category Overpass searches are now bounded to user-selected categories and a smaller map region to reduce shared-provider timeouts, but live availability remains unverified.
