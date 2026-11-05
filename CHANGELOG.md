## v0.14.8 — Premium map proportions, apartment pins and Nearby simplification

- Scale the Rentals map to a balanced desktop map-and-results split; use a compact map with an explicit Expand/Compact control on narrow screens.
- Replace generic Google pins with local SVG apartment price badges, distinct selected/shortlisted states and a workplace marker. Maintain accessible popup listing and shortlist actions.
- Nearby apartment selection is now a row of buttons showing shortlisted apartments only, not ranked cards.
- Nearby place cards show category, name, distance and Google Maps listing links; display stylized initials as honest brand placeholders rather than unverified official logos.
- Preserve Apartments.com, Google Places and the existing spatial ranking algorithm. Add unit and Chromium browser coverage for map and Nearby interactions.

## v0.14.7 — Map popup controls stay open when selecting a rental

- Keep Google Maps apartment InfoWindows open when the map selection changes so the user can click Open listing and Shortlist directly from the map.
- Add a browser regression test that opens a map marker, verifies its popup remains after React state updates, then shortlists the apartment directly from the popup.
- v0.14.6 shortlist, Nearby apartment chooser and map recovery features remain unchanged.

## v0.14.6 — Interactive apartment map, shortlists and apartment-centered Nearby

- Rental map now shows only saved workplace (where relevant) and top ranked Apartments.com rental options; hides grocery, café and other POI pins from Rentals.
- Larger, calmer, draggable map with direct scroll/pinch zoom, numbered suggestions, highlighted saved homes, polished Google Maps popups and provider handoffs.
- Apartment shortlist with removable heart buttons, local/browser persistence, scoped to destination city, and a prominent shortcut to Nearby.
- Nearby shows the saved shortlist and requires choosing an apartment before searching food, cafés, groceries, gyms or essentials around that apartment's coordinates. Switching apartments refreshes the location context.
- Google Maps script loader now handles retries and recovered browser tabs; map also refreshes when its container becomes visible or is resized, and preserves manual panning on unrelated component updates.
- Real provider data and map locations remain unchanged; images to be addressed in a later iteration. No extra Places queries triggered before the user chooses a saved apartment in Nearby.
- Founder-authorized release through main and Cloudflare production, followed by live and browser smoke.

## v0.14.5 — Apartments.com neighborhood matches and simplified rental discovery

- Apartments.com via RealtyAPI is now MOVA's sole rental discovery source; removed Zillow and alternative search controls from the experience.
- Households receive a recommended bedroom size based on existing mover counts, without another input.
- Removed the rent-style selector and opt-in paid driving-time comparison. Retained Google Places spatial ranking and user-selected lifestyle priorities.
- Apartment communities, advertised rent ranges, neighborhood match evidence, map actions, and provider links now appear as prominent first-class results.
- Redesigned housing UI with responsive property cards, refined typography, clearer hierarchy and approachable empty photo placeholders. Actual apartment image integration remains next iteration.
- Reduced repetitive price uncertainty language without presenting community ranges as unit-specific guaranteed rents.
- Released through main to Cloudflare production, subject to CI, live-provider smoke and founder UAT.

## v0.14.4 — Rich RealtyAPI rental cards and evidence-based recommendations

- Production-ready source-backed property cards with genuine photos when present, amenity details, transparent prices and original provider links.
- Zillow verified default, Apartments.com experimental selectable provider pending live data-field validation.
- Corrected premium price score so higher/unaffordable rents are not favored simply for being expensive.
- Optional (off by default) Google driving time matrix for up to 12 rental candidates, with API-cost disclosure and straight-line fallback.
- 151 automated tests, Cloudflare build dry-run, controlled Chromium housing flow and real Zillow-to-Google geographical join in production smoke.
- No fabricated rental availability, listing photos, fees, or safety scores.

# MOVA release notes

## v0.14.3 — Bedroom accuracy and single Rentals recommendation flow

- The live Rentals UI uses one spatial recommendation engine for both map pins and priced results, rather than exposing an inconsistent legacy ranking path.
- Corrected the rental API parsing of unpriced Zillow building bedroom counts, with the same Studio / 1 / 2 / 3 / 4+ matching rules as priced listings; unknown or ambiguous bedroom ranges are not asserted as exact matches.
- Clearer distinction between scored priced homes and unpriced area-access leads, including original Zillow links when supplied; fewer cluttered priority controls and better mobile card spacing.
- Updated regressions and production deployment smoke to validate exact bedroom filters for priced and unpriced results and at least one live Zillow-to-Google-Places geographical join.
- Rankings are evidence-weighted proximity estimates, not landlord-confirmed availability, travel times or an empirically calibrated recommendation model.

---

## v0.14.2 — Rental match reliability, home-size filter, and cleaner UI

- Bedroom size is now the first choice in Rentals: Studio, 1 bed, 2 beds, 3 beds, Other (4+). Explicit sizes match the reported listing bedroom count; 4+ is minimum. Saved with the user's plan. Studio and 4+ use tailored Zillow AI prompts. Unknown-bedroom leads are not misrepresented as exact matches.
- All three parts (Zillow search, spatial scored homes, and map/leads) honor the bedroom choice, rather than using a silent household-derived minimum. City-radius exclusion removed from the Zillow API.
- Addressed misleading **Location only / Price fit only** labels. Unpriced rental leads are separated into a collapsible group with an *area match* only when evidence exists, not a fabricated unit price. Homes with only a work-distance signal are not presented as a full lifestyle recommendation if chosen place categories are unverified.
- Improved Google Places coverage in dense rental clusters by sampling distinct neighborhoods around actual rentals. Observed POIs near a home count as positive evidence even if the query coverage zone did not include it; capped/failed Google results cannot prove a negative. Weighted evidence coverage and neutral shrinkage prevent one isolated positive score from dominating the ranking.
- Clean Rentals page: minimalist bedroom chips, straightforward price and priority selection, polished property cards, relevant map legend, expandable per-parameter scores, and an optional collapsed diagnostics view instead of the previous technical wall.
- New regression tests cover exact bedroom sizes, studio and 4+ semantics, no fake full match with missing amenity evidence, priority-sensitive rankings, provider parsing and the information hierarchy. Google Places remains primary and Zillow via RealtyAPI remains sole rental inventory.

---

## v0.14.1 — Google Places-only recommendation source

- Remove OpenStreetMap/Overpass from MOVA Match and other Nearby Places lookup; Google Places (New) is now the source for grocery, food, shopping, healthcare and other selected priorities.
- Search Google around adaptive centers derived from the actual Zillow rental point cloud, not just one workplace/destination circle. At most 20 Google Nearby Search requests per user click (up to five selected categories), with per-category rental coverage and no rental-radius cutoffs.
- Use the existing server Google Maps key (Places API New) first; only if ZERO server queries succeed, retry using the existing browser Google Maps/Places library. Display specific HTTP/permissions error when neither works. Never invent place data.
- Calculate category distance-decay from actual Google POI coordinates, no hard distance cutoff. Google 20-result limit is surfaced as sampled evidence; unobserved categories remain Unknown, not zero.
- Property map, scorecard, evidence coverage and query counts now refer to Google Places (New), not OSM. No new key required if existing Google key has Places API (New) enabled; optional GOOGLE_PLACES_API_KEY may be used if server key cannot access Places.
- Keep Google Routes measured commute, Zillow via RealtyAPI inventory, previous plan state, and Cloudflare deployment.

---

## v0.14.0 — MOVA Spatial Match v1

- Rental recommendations use actual spatial coordinates for Zillow rental homes, workplace and mapped amenities. Distance-decay gravity accessibility values multiple close choices, with diminishing returns.
- New shopping/malls category; user priority weights drive item-level lifestyle scores and separate price fit. Each result displays numeric component scores, weights, nearest distance, mapped place counts, data sources, and evidence coverage; location-only Zillow leads have separate scores.
- Combines an on-demand bounded OpenStreetMap POI point cloud (with attribution, availability/coverage caveats) with Maps JavaScript Google Places when enabled; no per-apartment Places requests and duplicate observations are suppressed.
- Google Maps shows dark rental pins and colored POI pins by category, with toggles and a legend; rich responsive rental cards with expandable scorecards.
- Stores no external POIs long term and makes no POI search before deliberate Find My Mova. Commute is a straight-line ranking proxy; measured Routes is available for selected homes. No trained supervised ML is claimed.
- Keeps existing MOVA plan, salary guidance, Zillow/RealtyAPI, Google Maps/Routes, other relocation sections and production Cloudflare hosting.

---

## v0.13.4 — Zillow results and map viewport reliability

- Removed the AI search prompt's automatically generated rent ceiling; sends the concise user-friendly Zillow query “N bedroom homes for rent in CITY”, with salary budget applied in MOVA ranking rather than limiting provider discovery.
- Searches Zillow for the destination city, not a 22-km circle around the workplace. Ranking keeps destination-wide homes; Google Places scoring uses its own workplace-area coverage.
- Preserves Zillow results with addresses but no map coordinates as separate cards instead of silently dropping them. Adds sanitized source counts and filtering diagnostics, plus the exact AI prompt shown to the user.
- Adds a deliberate Zillow search selector (AI city / nearby map); only one provider query is made per search, no automatic paid fallback.
- Google Maps fits available rental pins plus workplace and otherwise shows destination and workplace, rather than forcing a static list-dependent zoom.
- Corrects failed-search retry and geographic-scoring radius handling, with regression coverage for empty provider results, map bounds, and diagnostics.

---

## v0.13.2 — RealtyAPI rentals + Google Places matching

- Remove RentCast entirely from the live Rentals API. RealtyAPI is the only inventory source; when its Worker Secret is absent, show RealtyAPI configuration status instead of misleading "RentCast" fallback.
- Use the existing Google Maps JavaScript browser key's Places (New) library for on-demand amenity lookup during Find My Mova. No Overpass match queries, no separate backend Google key required for Rentals matching.
- Keep Google Routes only for deliberate measured commute queries. Preserve source-backed building ranges and separated exact unit prices.
- Add zero-provider-credit rental credential status endpoint, explicit missing-key errors and a retry for failed rental searches.
- Bound paid Google Places calls to selected criteria, maximum five per deliberate click, minimal returned fields, and ephemeral session-only data. Accurate ranking remains limited by query caps and source coverage.
- Add regression tests for browser Places calls and no RentCast path.

---

## v0.13.1 — Rental building discovery reliability hotfix

- RealtyAPI building search records now appear as real, source-backed community cards and blue map pins instead of an unexplained zero-result count. Advertised building rent and bedroom ranges remain distinct from verified unit-level offers.
- Community discovery supports cautious area-only scoring where location evidence exists, retaining explicit unknowns when geographic coverage is unavailable.
- Match POI lookup requests only the selected categories in a bounded area; missing source data does not prevent apartment exploration.
- Automatic RealtyAPI unit-detail calls are disabled unless a separate server flag is explicitly enabled, conserving API credits while the unit-schema and durable quotas remain unverified.
- Cloudflare production build marker advanced to v0.13.1 for exact-release verification.

---

## v0.13.0 — Price style separate from five location priorities

- Price style (Budget-friendly / Balanced price / Luxury) is an **unranked preference**, independent of the five ranked lifestyle/location chips. It continues to affect deterministic rent ordering, never a claimed luxury classification.
- Preserve the existing compact rank-by-click interaction for all **five** lifestyle priorities, persisted in selection order, with rank compaction on removal.
- Replace ambiguous, unmeasurable place claims (quiet neighborhood, safety score, house layout, landlord pet policies) with truthful Google Places (New) categories. Work commute uses Routes, not Places. No new paid searches are triggered by clicking preference chips.
- One canonical taxonomy now links each supported UI chip to a valid Google Places nearby-search kind. Added documentation for future feature engineering and its evidence, data-licensing, privacy, and cost boundaries.
- Migrate old saves: separate previously ranked rent into the saved rentTier and keep the ordered supported lifestyle choices; unsupported old chips are dropped rather than mapped to misleading metrics. Actual ML scoring remains deferred.

---

## v0.12.1 — Google Maps browser key build refresh

- Trigger a complete Cloudflare Git build after the founder configured the browser key in Build settings; dashboard `Add secret` deployments alone do not recompile the Next.js browser bundle.
- Preserve the separated server-only Google Maps/Places secret and all existing rental functionality. No API key values are stored in source control.
- Show a distinct build version so the Cloudflare production smoke workflow can verify that the newly compiled bundle is actually live.

---

## v0.12.0 — Compact rental ranking and Google-first maps

- Replace the enormous checkbox/importance form with compact ranked chips. Tap order assigns priority #1–#5, removing a chip closes the gap, and selections persist in the saved plan. Budget-friendly, Balanced price and Luxury are selectable price-style chips.
- Remove Add a listing, the manual-entry form, and the old rental sorting/map-provider dropdown from the customer-facing page. Previously saved manual entries are preserved, not deleted. A budget-first/luxury-first list order is a simple rule, **not a trained ML model**.
- Use the Google Maps renderer in Rentals, Nearby and Bridge stay. Location autocomplete/geocoding and opt-in reverse city lookup use Google Places/Geocoding when server credentials are connected; nearby places use Google Places (New), and optional measured commutes use Google Routes.
- Google map/browser credentials and private server credentials remain separate and must be configured in Cloudflare; absent/misconfigured credentials produce clear fallbacks. Added `docs/GOOGLE_MAPS_SETUP.md`.
- Google provides geographic map/POI data, **not verified rental listings, prices, lease start dates or neighborhood safety claims**. RentCast inventory remains an independent optional credential.
- ML scoring is deferred. Selection rank is captured for a future evidence-backed scoring approach; no invented suitability rating is displayed.

---

## v0.11.0 — Shipment-first moving guide and pricing references

- Redesign Moving with shipment size as the first decision: checked bags, boxes, studio, 1 bedroom, 2 bedrooms, or larger homes. MOVA suggests a method while allowing the user to choose an alternative.
- Add flying with checked bags and parcel shipping as alternatives to truck rentals, with links to the existing Flights experience for bag-heavy relocations.
- Improve visual hierarchy, responsive cards, provider logos/links, a highlighted recommendation, and a 6-second one-way truck animation with reduced-motion support.
- Show publicly sourced 2026 cross-country *method-level* cost ranges and an airline baggage fee example. These are benchmarks only, not provider or route quotes; paid price feeds remain unconnected.
- For longer cross-country household moves, Money may use a transparently labeled category benchmark midpoint as a planning allowance when no manual quote is entered. A user-entered amount always takes precedence.
- Preserve pickup date, saved selections, departure-city selling/donation/recycling discovery and existing rental navigation.

---

## v0.10.1 — Moving method cards and directional route

- Replace the three confusing moving-service buttons with two large, switchable methods: Professional Transport or DIY Truck Rental. Professional Transport expands to either self-pack/company-transports (U-Pack, U-Box, PODS examples) or paid/full-service packing and transport. DIY expands to rental trucks (U-Haul, Penske, Budget examples) and loading-help context.
- Route card positions origin and destination at opposite ends. A truck travels **only from the origin toward the destination**, faces forward, pauses and resets invisibly rather than reversing. Respects reduced-motion settings and mobile layouts.
- Add optional shipment-size and pickup-date inputs retained in the existing local saved plan. Search links incorporate the chosen method, route, size and pickup date. Example providers are clearly labeled as examples, not live quotes.
- Add an optional Move less, save more section for local selling, donation and recycling discovery near the **departure** city. No unsupported pickup/acceptance claims.
- Retain the existing manual budget override, current flights, rentals, bridge, nearby and money sections. Real live mover rates still require a verified provider integration.

---

## v0.10.0 — Moving → rentals → availability-first bridge workflow (design release)

- Results tabs now follow Flights, Moving, Rentals, Bridge stay, Nearby and Money. Existing tabs, calculators, maps and flight controls remain available.
- New Moving design section uses origin/destination and household from the saved plan, supports service-type selection and a real quote-search handoff, and optionally accepts a user-entered moving cost for the existing budget. No fake mover vendors or quoted rates.
- Rental tab adds top-five user priorities with 1–5 importance, plus an optional budget/mid-market/above-average/luxury rent-style preference. Preferences persist locally but **do not affect rental sorting yet**. XGBoost model is explicitly deferred until features/training labels are available.
- Rental cards reveal listing-reported available-from date or explicitly indicate it is missing. Selecting a rental explains the potential gap and links to the existing bridge planner. The bridge planner distinguishes a listing-reported later date from hypothetical scenarios and reminds users to confirm dates.
- Scenario hotel, storage and moving costs are not provider quotes. Existing flight functionality, Unsplash hero, local amenities and money calculators are preserved. Future design and data-science architecture: docs/JOURNEY_AND_RENTAL_RANKING_DESIGN.md.

---

## v0.9.1 — Destination hero photo framing

- Reframe landscape images vertically to keep destination scenery and skyline closer to the center of the hero, without cropping or modifying the Unsplash file itself.
- Reduce the Unsplash photographer credit size and switch to a subtle translucent backing, while retaining visible, legible attribution and working links.
- No changes to photo API, key handling, selected image, plan details, or other sections.

---

## v0.9.0 — Unsplash destination hero and move details

- The results-page hero now fetches a relevant destination-city landscape photo through the server-side Unsplash search API; the public browser never receives an access or secret key.
- Uses the image URL straight from Unsplash (mandatory hotlinking), displays visible photographer and Unsplash photo-page attribution with `utm_source=mova`, and sends the documented download-like event when selecting a new header image.
- Missing keys, unsuitable photos, quota responses and image-loading errors retain the existing readable dark-green gradient; no placeholder city photo is falsely presented as real.
- Removes the Explore homes and Ask Mova AI banner buttons, replacing them with workplace/remote arrangement, annual gross income, number of movers (adults/children), and first workday while preserving Let’s get you settled in [city].
- Search results cached for 24 hours per Worker instance and edge-cacheable responses reduce calls to the 50 requests/hour Unsplash demo quota; not a global per-account cap and not evidence of Unsplash production approval.
- Activation requires only `UNSPLASH_ACCESS_KEY` as a Cloudflare Worker runtime Secret; Application ID and Secret Key are not used. See docs/UNSPLASH_HERO_SETUP.md.
- Photo content, layout on devices, and download tracking must be checked after the founder configures their key.

---

## v0.8.0 — Cabin class, flight sorting and selected itinerary booking handoff

- SearchAPI cabin filter (Economy, Premium Economy, Business, First Class) on calendar and individual flight requests, with class-aware caching; price always per single adult ticket.
- Local flight sorting: lowest price, earliest departure, earliest arrival, shortest duration and fewest stops. Sorting existing results consumes no extra provider searches.
- Flight cards now open a selected-itinerary panel, not a generic Google search. For one-way flights, SearchAPI booking_token returns actual booking partners and Google-provided secure POST handoff; for round trips, departure_token selects the return flight first. Only provider-supplied links are used; no fabricated Google Flights /booking URLs.
- Booking partner handoffs are sanitized to https://www.google.com/travel/clk/f, posted by an explicit Continue action. Missing tokens, seller prices or expired offers have honest fallback; no automatic purchase or user payment data stored.
- Opening a previously unseen itinerary may consume an additional SearchAPI request. Cached tokens/results reduce repeat usage; check the plan's search allowance before broader public exposure.
- Real provider token lookup and full browser booking redirect need founder validation; test/Worker build checks do not prove third-party booking success.

---

## v0.7.2 — Flight tab persistence and suggested-date fix

- Suggested flight hint hides when either the selected tile or departure date is already the recommended arrival date; waits for saved form preferences to hydrate.
- After one Show flight options click, selected-date flights load automatically alongside calendar fares; clicking a different calendar tile automatically loads that day's flights when not already cached.
- Previously loaded airlines, prices and logos remain keyed to airport pair, trip, return date and departure day. Switching back instantly restores the saved date's choices, including after results-tab remount within the browser session.
- Each new day can consume one extra SearchAPI detail search (up to four dates in development window); previously fetched days use browser and Worker caching. Errors are marked retryable rather than cached for an hour.
- All results remain per one adult ticket. Provider errors still require actual SearchAPI validation; no invented flight cards.

---

## v0.7.1 — Simplified flight discovery (development experiment)

- Four-day fare strip replaces the 14-day window temporarily during development. Four date cells fit without scrolling on desktop; mobile uses a 2-by-2 grid.
- Single **Show flight options** action requests the four-day calendar plus selected date itinerary options, at most two SearchAPI provider requests before cache. Neither request happens automatically on date selection.
- The suggested-date prompt hides when the selected day matches the suggestion. Removed redundant selected-price box, duplicate descriptions and separate flight-options action. Kept per-adult price label and honest fallback.
- Cached calendar/session and provider results remain in place; selected-day options are invalidated when the date changes.

---

## v0.7.0 — Detailed flight choices and per-ticket pricing

- SearchAPI calendar and selected-day itinerary calls now explicitly request one adult only. Each displayed amount is per adult ticket (not multiplied by adults); child/baggage fares and final booking cost may vary.
- New on-demand flight option cards with real airline logos when provided, flight numbers, departure/arrival time, duration, stops and baggage notes. These use the same SEARCHAPI_API_KEY runtime secret; no new accounts required.
- Improved arrival recommendation: previous Friday if work begins Monday/Tuesday/Wednesday; otherwise three days before, without recommending a past date. This aligns the flight-date default with initial arrival and temporary-stay scenarios. Existing seven-day auto-defaults are migrated, custom dates retained.
- Keeps the 14-day calendar and flight options manual to conserve trial search credits. No invented options or automatic new search for each date click.
- Real provider response and screenshot/browser UAT pending the founder's Cloudflare runtime secret and testing.

---

## v0.6.0 — SearchAPI Google Flights Calendar

- Replaced the Travelpayouts fare calendar backend with SearchAPI Google Flights Calendar using the provided OpenAPI parameter/response schema.
- One on-demand request returns the 14-day date range. Caches successful results in browser session (1 hour) and per Worker instance (2 hours); no automatic lookup on tab entry or date click.
- Sends adults and children separately; maintains source, date and explicit price uncertainties. Never invents missing prices or adds flight cost automatically to relocation budget.
- Round trips request a fixed return date; other sections and landing stay unchanged. Uses Authorization Bearer secret, never a frontend key or source-controlled credential.
- To activate provider: set Cloudflare Worker runtime secret SEARCHAPI_API_KEY. Without it the fallback external search still works.
- Automated schema/normalization tests added. Real-provider fare coverage cannot be verified until the founder configures the secret and authorizes a live test.

---

## v0.5.1 — Flight results refinement

- Removed manual total flight budget input, confirmation button, and any stored flight budget adjustment from relocation cash calculations.
- Moving-cash estimate explicitly excludes flights until real fare data is supported; remaining planning calculations unchanged.
- Missing flight provider shows actionable date-selection fallback rather than implying a price exists.
- Added the optional Travelpayouts API key to the developer configuration example. Real cached fare prices still require a correctly configured server secret and independent source validation.

---

## v0.5.0 — Sprint 3 results UX

- Replaced continuous results scrolling with desktop sidebar and one active section, plus a compact mobile section selector.
- Added bottom-left Ask Mova chat panel with conversation state preserved while moving between sections; continues to use existing advice endpoint and honest fallback.
- Delayed fetching rental listings, temporary-stay options and nearby locations until their sections are opened; persisted flight-form selections across section changes.
- Existing landing/onboarding, budget calculations, provider contracts and local saved plans remain unchanged.

**Verification:** GitHub CI and Worker smoke for the release commit, followed by production-build verification. Founder browser/device feedback tracked separately; no claims of real provider availability or customer validation.

---

## v0.4.0 — Sprint 2 review build (pending PM UAT and approved release)

**User-facing release name:** MOVA v2. This version number is prepared for the next approved release; changes committed to a development branch must NOT be described as production until merged and verified.

**Sprint 2 changes already deployed to the original Worker:**
- Optional origin city, location permission and remote-work profile
- Flight-airport/date options, 14-day fare calendar, honest no-source/price fallback, manual flight cost
- 2026 tax planning estimate, with state-model limitations and manual overrides
- Google Places/map adapters that require authorized provider configuration
- AI advice source provenance; updated loading experience

**Corrections awaiting review in this release branch:**
- Homepage always shows the onboarding/landing experience to returning users and offers an explicit saved-plan resume
- Flight options moved to the first results section, immediately before arrival and bridge planning
- Plan-building transition uses a visible full-screen overlay and an approximately 850 ms minimum on successful setup, with reduced-motion support
- Consistent footer/release version

**Known constraints:** Google browser/Places keys and server-side Travelpayouts are not verified as configured in production. Rental, lodging and storage live price coverage remains dependent on data providers. Full browser/UAT and PM release approval pending.

**Source:** Jira MOVA Sprint 2, v2 UAT feedback dated 2026-10-27. Release commit and production smoke URL must be added once verified.

---

# Mova v0.3.1 — repository baseline and naming consistency

- Consolidated the product name to **Mova** across UI/API/docs/license.
- Preserved pre-existing browser-local plans by migrating the old `movewise-v03` key to `mova-v03`.
- Added a Jira → GitHub PR → CI → PM review process and guarded deployment guidance.
- Updated CI to run TypeScript checks, unit tests and Next.js build on branches and pull requests.
- No claims of new live rental/hotel inventory or completed browser/API QA.

## v0.3 changes


- Redesigned from a document-like dashboard to a warm, branded, card-led UI with mobile bottom navigation, responsive onboarding and map/list split view.
- Added adult and child counts and household-aware room, grocery and bedroom assumptions.
- Added an autocomplete dropdown as you type using Geoapify, with development-only Photon fallback.
- Added optional Google Maps tile/marker UI, retaining OpenFreeMap as the no-key default.
- Changed temporary housing from an always-zero calculation to date-aware first-of-month-vs-immediate **scenarios**, editable real lease/arrival dates, and night-by-night bridge planning.
- Added mapped hotel, extended-stay, and storage records from OpenStreetMap, plus links for date/occupancy price research. No fabricated live nightly prices.
- Added a hypothetical earlier-keys pro-ration comparison to make the lease/timing tradeoff clearer.
- Added childcare, schools and playgrounds to surrounding amenities.
- Added AI explanation endpoint supporting free models via OpenRouter or local Ollama with rules fallback and transparent privacy copy.
- Added four focused tests for household calculations and lease scenarios (10 test cases total).

**Still missing:** Licensed real hotel price quotes and booking inventory, automatic verified city-wide lease-start statistics, true safety scoring from city incident data, production billing/monitoring, and a completed Next.js browser/build smoke test in this environment. See README.
