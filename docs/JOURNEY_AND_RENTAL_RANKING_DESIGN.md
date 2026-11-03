# MOVA journey — moving, rentals, bridge, and future ML ranking

**Status:** Founder-approved UX/design experiment. Placeholder capabilities are not connected live integrations.

## Product flow
1. **Flights:** Existing fare calendar, airline options, class and sorting unchanged.
2. **Moving:** Saved origin and destination, service type and optional user-entered mover cost. Link to search external providers; no actual moving-quote API is connected.
3. **Rentals:** Existing source-backed listings and manual entries; ask users for up to five housing criteria, each with 1–5 importance and an optional preferred rent tier.
4. **Bridge stay:** From selected rental's source-reported availability date and landing date, check gap. If availability occurs after arrival, suggest evaluating existing hotel/storage scenarios. If availability is missing, clearly show hypothetical scenarios. Confirm all dates with landlord.
5. **Nearby:** Existing amenities search unchanged.
6. **Money:** Existing tax/budget model preserved; a user-supplied moving-cost estimate replaces the default allowance with a clear source label.

## What exists vs. what's future
- Current preference selector is captured and stored in existing browser plan storage. It does **not** change the current deterministic rental ordering (affordability + distance).
- Relative rent tier categories are preferences, not yet calculated local-market percentiles.
- No neighborhood "safety score" is fabricated.
- Hotel/storage and default mover costs remain clearly labeled scenario assumptions, not vendor quotes.
- Unavailable rental dates are explicitly unknown, never silently represented as confirmed first-of-month vacancies.

## Future ML data science integration
**Inputs:** Five criterion keys and importance values, desired rent tier, remote/work mode, household requirements, and listing attributes.

**Feature table per listing:** Rent vs observed local distribution; verified listing availability plus source/timestamp; measured commute if applicable; proximity to grocery, hospital, food, transit, parks, schools, pet amenities; property policies and size; missing-data masks; confidence and geographic coverage.

**Labels:** Consented user choices, pairwise comparisons, actual shortlist/tour outcomes and feedback. Do not fabricate training labels.

**Model experiment:** Compare transparent weighted ranking as the baseline against a future XGBoost ranker that can learn non-linear conditions and interactions. Validate out of sample by city and time, with NDCG/choice agreement, calibration, fairness checks and understandable reason codes. XGBoost cannot learn good preferences from an unlabelled catalog alone.

**Backend:** Plan a versioned rental-ranking API behind existing MOVA Worker services. Only choose an inference host (lightweight Worker-compatible model or free-quota serverless Python container) when trained model size/runtime and demand are known; never provision billable infrastructure without approval.

**Data ethics:** Safety/location risk features require official incident data feasibility, geography/recency and bias assessment, fair-housing scrutiny and a clear user explanation. Missing data should never silently imply an area is safe or unsafe.

## Moving quote integrations later
Research provider permissions, quote schemas, geographic coverage, pricing and rate limits. Genuine moving quotes depend on origin/destination addresses, move inventory/volume, dates, building access, service level, insurance and other requirements. No live provider names, prices or acceptance are invented in the MVP placeholder.

## Existing traceability
MOVA-76 personalized preferences, MOVA-77 feature/ML evaluation, MOVA-79 available-date evidence, MOVA-78 hotel/storage evidence. Link the new moving work to these; do not duplicate existing tickets.

**Product release:** Founder controls production authorization; build/test success doesn't prove provider integrations or validate an ML model.
