# MOVA v0.4.0 — AI-assisted relocation planning (candidate release)

A **real Next.js 15 + React 19 + TypeScript project**, not a standalone HTML/PDF. The app is named **Mova** throughout. Open source under the MIT license.

## Run it on Windows in 5 simple steps

1. Extract the ZIP file. Open the `mova` folder in VS Code (**File → Open Folder**).
2. In VS Code, click **Terminal → New Terminal**.
3. Install dependencies: `npm.cmd install`
4. Set up the environment: `Copy-Item .env.example .env.local`
5. Start: `npm.cmd run dev`, then visit **http://localhost:3000** in Chrome.

The `.cmd` form avoids the Windows PowerShell error *“npm.ps1 cannot be loaded because running scripts is disabled.”* If a previous app uses port 3000, Next.js may open 3001. Do not commit your `.env.local` file.

To test the source's pure logic: `npm.cmd test`. For deployment readiness: `npm.cmd run lint` and `npm.cmd run build`. On this delivery environment dependencies could not be installed, so a complete production build and browser/phone smoke test were **not performed** here; the TypeScript/TSX source was syntax-transpiled, and pure planning tests passed. Test it locally before deploying.

## Current user experience

- **Mobile-first onboarding:** destination city, workplace (suggestions appear as you type), one annual gross salary, job-start date, **adults and children moving**. No demand for a monthly net salary or a rent budget. Salary drives a provisional exploration range, not a claim about what the user can afford.
- **Household-aware planning:** adjusts suggested bedrooms, temporary room count, food/basic living expense illustrations. Does not assume a spouse's salary; household filing status and actual payroll deductions still need data before personalized tax planning.
- **Move-in timeline:** defaults to arriving seven days before work. Compare next-first-of-month **hypothetical scenario**, immediate-move-in **hypothetical scenario**, or enter a date reportedly available from a listing or confirmed by the landlord. The gap is counted in actual nights, not always zero.
- **Temporary accommodation:** shows nearby hotels/short stays and storage locations from actual OpenStreetMap data, plus links to explore flexible rental searches. The nightly hotel and monthly storage prices are **editable illustration assumptions**. Models nights × hotel rooms × nightly rate, and compares the bridge cost with a hypothetical earlier prorated lease. **Not** real quoted hotel rates, **not** live room inventory.
- **Actual interactive map:** default MapLibre + OpenFreeMap tiles. Enable **Google Maps** with a public browser API key, appropriately HTTP-referrer-restricted and with Google Cloud billing. See `.env.example`. Property pins only reflect real licensed RentCast results or homes the user adds.
- **Live rental search:** server-side RentCast adapter. Requires `RENTCAST_API_KEY`; the app clearly says if no provider is connected. In most cases an active listing does **not** publish a verified lease start date.
- **Measured commute:** Google Routes API with server-side key, requested on demand. Straight-line proximity is never represented as actual travel time.
- **Area intelligence:** groceries, cafés, fitness, parks, community venues, pharmacies, schools, childcare and playgrounds near the selected address via OpenStreetMap Overpass. School labels do not imply quality or availability; reported location and map coverage may be incomplete. No made-up safety/crime score.
- **Linked money view:** modeled monthly and upfront expenses change with the selected rent, household size, lease scenario and temporary stay costs.
- **AI assistant:** optionally connect OpenRouter's `openrouter/free` (free-model availability and quotas vary) or Ollama running on the local server. It reasons over a compact **user-requested** plan, receives explicit instructions not to invent local listings/prices, and returns structured guidance. When no LLM is configured or it fails, the app transparently switches to deterministic rules rather than pretending to be AI.
- **Local storage:** plan/custom properties saved on your device, not in an account. Geolocation queries go to external providers as necessary. Calling the AI sends a plan summary, potentially including salary, workplace and selected address, to your configured model provider. Do not put sensitive personal data in AI questions.

## Configure real data in `.env.local`

| Variable | Enables | Notes |
|---|---|---|
| `GEOAPIFY_API_KEY` | Production-oriented address autocomplete and geocoding | Recommended for any public app. Without it, public Photon autocomplete/Nominatim manual geocoding are **development-only**, fair-use and not reliable for scale. |
| `RENTCAST_API_KEY` | **Actual US rental inventory** | Requires a RentCast account and valid rights to show the returned listings. |
| `GOOGLE_ROUTES_API_KEY` | **Measured car, transit, walk, bike time** | Server-side secret. Configure Google Routes API + billing + quotas. |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Optional Google Maps background | Public browser key, strictly HTTP-referrer restricted. Enable Maps JavaScript API + billing. |
| `OPENROUTER_API_KEY` | Hosted AI advice | Server-side only, optional. `OPENROUTER_MODEL=openrouter/free` routes to currently available free models. Free quotas and availability can change. |
| `OLLAMA_MODEL` | Local AI advice instead of hosted | e.g. `qwen2.5:3b`. Install Ollama on the **same computer** running the Next.js server and pull the chosen model first. Not directly suited to Vercel-hosted serverless deployments. |
| `NOMINATIM_CONTACT_EMAIL` | Identifies local manual geocode requests | Only for low-volume development without Geoapify; never public autocomplete. |

Free MapLibre/OpenFreeMap **does not require a key**. Nearby OSM lookups use public Overpass shared servers; those can be unavailable or rate limited. Rate-limit, cache and/or use a paid provider or owned infrastructure before scaling.

## How to try the AI locally

**Easiest:** Create an OpenRouter account/key and paste it into `.env.local` as `OPENROUTER_API_KEY=...`; leave `OPENROUTER_MODEL=openrouter/free`. Restart `npm.cmd run dev`, create a plan, and click **Ask Mova AI**. Read OpenRouter privacy/data-processing terms before sending real personal addresses or income.

**Entirely local model:** Install [Ollama](https://ollama.com), run `ollama pull qwen2.5:3b` in your terminal, set `OLLAMA_MODEL=qwen2.5:3b` in `.env.local` with no OpenRouter key, and restart the Next.js app. Ollama must be running on the same machine as the Next.js server.

## GitHub repository + Cloudflare Workers deployment (one-time setup)

1. In GitHub, create a **private** repository named `mova` under your account, with an initial README. It must be accessible to the connected ChatGPT GitHub app (select the repository in the GitHub app installation settings if access is restricted).
2. Share `https://github.com/YOUR_USERNAME/mova` in ChatGPT. The developer can then commit the prepared Mova baseline on a feature branch and open a pull request for the product manager to review. Do not upload the ZIP's top folder as a nested folder: the repository root must contain `package.json`, `src/`, and `.github/`.
3. After the baseline PR is approved and merged, connect this repository under [Cloudflare Workers & Pages](https://dash.cloudflare.com/) → **Create application** → **Import from Git**. Use the **Workers** deployment path, not a static Pages export; Mova has dynamic Next.js API routes.
4. Mova currently uses Next.js 15. **Cloudflare compatibility is not yet tested**. Cloudflare's current recommended Next.js path is vinext; we will run the compatibility/setup changes as a *separate pull request* and confirm the build on the Workers Free plan before publishing a link. Do **not** claim the app is deployed yet, and do not enter secrets into GitHub or source code.
5. In GitHub Settings → Rules → Rulesets (or branch protection), protect `main` and require PR review where your GitHub plan supports enforcement. Track CI checks and let the PM approve merges.

CI on GitHub Actions and deployment with Vercel become automated once these one-time connections are configured; actual implementation still happens in explicit development sessions and accepted sprint work.

## Data quality and unresolved gaps

- **Rental availability/leases:** Active listing ≠ actual availability or a 1st-of-month start. No general U.S. city rule can be inferred. Scenarios only until owner/landlord confirms. The app currently cannot compute a scientifically sound city-level distribution of first-of-month vs flexible start dates due to limited verified lease-date data.
- **Hotels:** The map provides real locations, **not live hotel price/occupancy/inventory**. User-entered rate scenario only; full quoted date-specific rates require a contracted accommodation inventory/booking provider or user-supplied quotes. No app-only hotel rates are made up.
- **Safety:** No neighborhood scores. Integrate and normalize official city-specific crime/incident data before claiming comparable safety analysis; this would require careful recency and reporting-bias handling.
- **Financials:** Monthly after-tax income is a *single-filer federal/FICA illustrative estimate*, excluding state/local taxes, deductions, benefits, income of other household members and case-specific tax rules. All groceries, utilities, transport, storage and moving rates are editable/model assumptions, not geographic empirical rates.
- **Other:** No login, database, payment processing, booking, availability confirmation, real-time school enrollment, inventory-management or production abuse controls. Public deployments require API-side rate limits and privacy policy/consent and should not expose unnecessary employer/income data to model providers.

## External resources and provider policies

- [Geoapify address autocomplete](https://apidocs.geoapify.com/docs/geocoding/address-autocomplete/)
- [Komoot Photon public demo usage](https://github.com/komoot/photon#demo-server)
- [RentCast rental listings API](https://developers.rentcast.io/reference/rental-listings-long-term)
- [Google Maps pricing and API setup](https://developers.google.com/maps/documentation/javascript/usage-and-billing)
- [Google Routes compute route](https://developers.google.com/maps/documentation/routes/compute_route_directions)
- [OpenRouter free model router](https://openrouter.ai/openrouter/free)
- [Ollama local API](https://docs.ollama.com/api/introduction)

The MIT license covers this original code. Third-party data/tiles/AI and map services have separate terms.


## Mova development workflow (Jira → GitHub → QA → PM review)

**Roles:** Product Manager owns scope and acceptance; AI developer assists with changes on feature branches, tests, reviews, and Jira evidence. No feature is marked Done solely because source code exists.

1. Select Jira tickets for a sprint and record acceptance criteria.
2. Create a scoped branch named `feat/MOVA-XX-short-description`, `fix/MOVA-XX-short-description`, or `chore/MOVA-XX-short-description`.
3. Build against the current `main` branch, run `npm run lint`, `npm test`, and `npm run build`. Never commit `.env.local` or real API credentials.
4. Push branch and open a PR linking relevant Jira issue(s), with changes, tests, limitations, and screenshots when applicable.
5. GitHub Actions runs the same checks for PRs and main pushes. A green build verifies automation, not end-to-end API contract or production service correctness.
6. PM reviews a preview site and decides whether to approve. Merge to `main` only after review and passing checks; configure repository rules to require those checks.
7. After Cloudflare Workers integration and adapter compatibility are verified, it can build previews and deploy approved `main` updates. Preview behavior, free quotas and secrets must be verified on the actual connected project.
8. Record merged commit, test results, preview link, limitations, and acceptance decision in Jira. Prepare the next sprint based on feedback.

**Planned deployment:** Cloudflare Workers Free, after an adapter compatibility check and a successful Worker build. Keep deployment secrets in Cloudflare environment settings, and set quotas/rate limits, privacy documentation and consent before public invitations. A green Next.js build alone does not prove Cloudflare compatibility.

**MVP limitations:** Real listing coverage requires a licensed data source and live credentials. Map and geocoding availability depend on external providers. Hotel/storage prices are editable planning estimates rather than bookable supplier quotes. AI model use depends on configured model provider. See limitations above.

**Branding migration:** Returning testers who previously saved plans with the `movewise-v03` browser-local key are migrated on the next successful save to `mova-v03`. Plans still stay on that browser only.
