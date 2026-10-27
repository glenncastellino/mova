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
