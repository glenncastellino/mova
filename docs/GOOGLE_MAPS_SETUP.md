# MOVA Google Maps setup — founder checklist (November 2026)

MOVA uses **Google Maps Platform for geographic context** and a **separate licensed rental-inventory feed (RentCast) for actual listings**. Google Maps does **not** supply active rental prices or lease availability. All non-secret code is already deployed once the release is merged; these credentials complete the external integrations.

## 1. In Google Cloud

1. Open [Google Cloud Console](https://console.cloud.google.com/) → choose the Maps-enabled project with your trial credits and billing account.
2. In **APIs & Services → Library**, enable **Maps JavaScript API**, **Places API (New)**, **Geocoding API** and **Routes API**.
3. In **APIs & Services → Credentials**, create **two different API keys**, not one unrestricted key:
   - **MOVA browser map key** — *Application restrictions → Websites (HTTP referrers)*: add `https://mova.glenncastellino54.workers.dev` and `https://mova.glenncastellino54.workers.dev/*`. *API restrictions*: **Maps JavaScript API** only.
   - **MOVA server location key** — *API restrictions*: **Places API (New)**, **Geocoding API**, **Routes API**. Store only as a Cloudflare runtime secret. Cloudflare Workers' outgoing IP can vary, so do not guess an IP allowlist that could break requests. This server key is necessarily higher risk than a fully IP-restricted credential; tightly restrict APIs, set quotas, add monitoring, and move to stronger proxy/OAuth controls as usage grows.
4. Set conservative daily quotas for Maps/Places/Geocoding/Routes and a billing budget with alerts. **Budget alerts are not a hard spending cap**. Your Google trial credits are not permanent free usage. Turn off unnecessary APIs and watch billing before inviting external users.

## 2. In Cloudflare

Open [Cloudflare dashboard](https://dash.cloudflare.com/) → **Workers & Pages → mova**.

**Build-time (public browser) configuration:** Open **Settings → Builds → Build configuration / Environment variables** (wording varies by Cloudflare UI). Add the variable

`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` = your **browser map key**, not your server key.

This is intentionally published in the browser JavaScript bundle; its protection comes from **website referrer + Maps JavaScript API restrictions**. It must be present **during the Next.js build**, not only as a Worker runtime secret. **Important:** Clicking Save or adding a dashboard secret creates a Worker deployment with the previously compiled JavaScript; it does NOT rebuild the Next.js browser bundle. After adding the key in **Settings → Builds → Variables and secrets** (Secret type is allowed), trigger a **fresh Git-connected Build** from the latest `main` commit. A dashboard entry labelled `Add secret` is not the same as a Git Build. Confirm a later Cloudflare deployment row includes `Build` and `main`, then check the Rentals map. Keep server credentials in runtime secrets.

**Runtime (private server) configuration:** Under **Settings → Variables and Secrets → Add → Secret**, create

`GOOGLE_MAPS_SERVER_API_KEY` = your **server location key**.

This is used by Google Places Autocomplete, geocoding, reverse-city lookup, nearby amenities, and Google Routes. It must never be `NEXT_PUBLIC_` or committed to GitHub. Deploy the new Worker version to attach the secret.

**Optional:** You can set `GOOGLE_ROUTES_API_KEY` as a separate runtime secret if you want tighter per-service controls. Otherwise MOVA uses `GOOGLE_MAPS_SERVER_API_KEY` for Routes.

**Rental listings:** If you want property pins, configure `RENTCAST_API_KEY` as a separate Worker **runtime Secret** after verifying the provider's plan and data/display rights. Google Maps cannot replace RentCast.

## 3. Verify the site

1. Open [MOVA](https://mova.glenncastellino54.workers.dev/) in a new/private browser window and create or open a move plan.
2. In **Rentals**, select **Budget-friendly** as priority #1, then **Commute** as priority #2. Check that chips show 1 and 2 and that tapping the first chip removes it and promotes the second to rank 1.
3. See a Google map with branded map attribution. If you have no RentCast key, an honest *rental inventory not connected* state appears, and there are no invented property pins.
4. In onboarding, search an origin/destination/workplace. Google suggestions should appear, with normalized location selection.
5. In **Nearby**, choose Groceries, Parks, etc. POIs should come from Google Places. If Google returns an error or quota denial, the app should show an error, not fake places.
6. For selected listings, click **Measure commute**. Google Routes returns measured time only when a valid route is available.
7. In **Bridge stay**, inspect hotels and storage on Google Maps; prices are separate illustrative planning assumptions, **not Google hotel quotes**.

## Provider / security boundaries

- The browser key can be seen in the browser by design. It must be HTTP-referrer restricted; never paste a server credential into it.
- Server API endpoints call Google only when their runtime secret is configured. Without the key, legacy location search is a development-friendly fallback, not Google-verified.
- Maps/Places data must respect Google's terms, attribution, use, retention and privacy requirements.
- This release does not train an ML model, invent property listings, or claim verified safety/crime ratings.
- Need troubleshooting? Open the browser devtools console for map load errors and Cloudflare Worker logs for server provider errors. Do **not** post credentials in issues, screenshots or chat.

Sources:
- Google Maps pricing: https://developers.google.com/maps/billing-and-pricing/pricing
- Key security: https://developers.google.com/maps/api-security-best-practices
- Cloudflare Worker secrets: https://developers.cloudflare.com/workers/configuration/secrets/
- Cloudflare Worker build environment: https://developers.cloudflare.com/workers/ci-cd/builds/configuration/
