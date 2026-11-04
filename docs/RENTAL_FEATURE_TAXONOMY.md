# MOVA Rentals: location preference taxonomy (v0.13.0)

**Product decision:** Price style is separate from lifestyle ranking. A user selects Budget-friendly, Balanced price or Luxury, **and independently ranks up to five location/lifestyle priorities** by tap order. This is *preference capture*, not a deployed ML model.

## How preference data is stored

Existing plan fields remain:
- `rentTier`: `budget`, `mid_market`, `premium` (legacy `above_average` migrates to `premium`).
- `rentalPreferences`: ordered items `{key,importance}`, with ranks 1–5 reflected as 5–1 importance for compatibility. There is **no `rent` criterion** in this array.

Migration from v0.12: remove the previously ranked `rent` chip and keep its separate `rentTier`. Existing unmeasurable preferences such as `safety`, `quiet`, `space` and the ambiguous `pets` field are not mapped to misleading Google measurements. The remaining supported preferences retain tap order, with ranks compacted.

## Feature sources for later modeling

These tags correspond to supported types for **Google Places API (New)**, not an assurance each location has results. `src/lib/places-taxonomy.ts` is the single canonical place-type mapping also used by `/api/places`.

| User-facing priority | Future evidence source | Candidate features (proposals, NOT calculated now) |
|---|---|---|
| Work commute | Google Routes + user workplace | Actual travel time by selected travel mode; **skip remote workers** |
| Public transport | Places: transit_station, bus_station, train_station, subway_station | Distance to nearest station; number within radius |
| Groceries | Places: supermarket, grocery_store, farmers_market | Nearest supermarket and reachable store count |
| Healthcare | Places: hospital, pharmacy, medical_clinic | Nearest care site by type; count |
| Restaurants & cafés | Places: restaurant, cafe | Dining count and nearest place |
| Nightlife & entertainment | Places: night_club, bar, movie_theater | Entertainment count, proximity |
| Parks & outdoors | Places: park, dog_park, nature_preserve | Nearby park distances/count |
| Schools & childcare | Places: school, preschool, child_care_agency | Nearby institutions; **do not imply school quality or placement** |
| Gyms & fitness | Places: gym, fitness_center | Nearest facilities and count |
| Community & libraries | Places: community_center, library | Distance and availability of public places |
| Pet services | Places: veterinary_care, pet_store, dog_park | Distance to services; **not property pet-policy verification** |

Current supported price style affects only the deterministic displayed rental ordering. It does not label properties as actual luxury, affordability-certified, safe or recommended by AI.

## ML readiness, not ML deployment

**Future authorized work:** candidate rental coordinates/verified listing data + workplace/transport choices + the normalized `rentalPreferences` ordering. Proposed feature computation: per-priority distance and place counts within agreed radii, measurable commute minutes when eligible, freshness/provider provenance and missing-data flags. Calibrate feature weighting and validate with genuine customer feedback; evaluate bias and usefulness before fitting a model or producing an overall fit score.

**Hard boundaries:**
- No claim that Google Places supplies rent amounts, unit availability, pet rules, crime, quiet/noise scores or home floorplans.
- No fair-housing/protected-demographic targeting or inferred safety scores.
- Treat Places result absence as *unknown coverage*, not zero access without evidence.
- Check Google Maps Platform data use, caching, attribution, pricing and retention terms before storing Places data or creating ML training datasets. Do not launch bulk neighborhood searches simply because somebody selects a chip; any feature extraction must be scoped/cost-capped and approved.
- Current app does **not** call Google Places separately for all five selected priorities. The features remain metadata for a later approved scoring experiment.

Documentation: [Google Places supported place types](https://developers.google.com/maps/documentation/places/web-service/place-types), [Nearby Search (New)](https://developers.google.com/maps/documentation/places/web-service/nearby-search).
