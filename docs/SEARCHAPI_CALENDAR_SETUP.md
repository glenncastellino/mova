# SearchAPI Google Flights Calendar — MOVA setup

MOVA release v0.6.0 uses the SearchAPI Google Flights Calendar endpoint for the 14-day strip. It does not use the separate unmerged SerpApi flight code.

## Cloudflare production runtime secret

1. Sign in to the Cloudflare dashboard, then go to Workers & Pages > `mova` > **Production** > **Settings**.
2. Navigate to **Variables and Secrets** (the Worker *runtime* section; **not** Settings > Builds, which is only for builds).
3. Choose **Add** > type **Secret**.
4. Variable name: `SEARCHAPI_API_KEY`. Value: paste the SearchAPI credential. Select **Deploy** in the secret editor to apply it.
5. Do not paste API keys into chat, GitHub, screenshots or a public URL. The program reads `process.env.SEARCHAPI_API_KEY` server-side and sends it to SearchAPI in the `Authorization: Bearer` header.

[Cloudflare runtime secret instructions](https://developers.cloudflare.com/workers/configuration/secrets/) — see Dashboard section.

## Beginner verification

1. With no token, select a future date and valid airport pair in MOVA, then click **Find 14-day prices**. The API responds with `configured:false` and zero prices. This is expected.
2. After adding the runtime secret, click the same button. The API responds with `configured:true`. Some dates might have no flights / prices depending on availability.
3. Use DevTools Network, `/api/flights`, to check only the boolean `configured`, source and the `fares` dates/prices. The key is never returned.
4. Confirm prices at the provider; calendar results are not a ticket, final checkout price or guaranteed baggage allowance.

## API costs and usage

- Exactly **one** SearchAPI calendar request covers the 14 dates in the displayed strip; not 14 API calls.
- No request until the visitor clicks **Find 14-day prices**; the same search has browser-session caching (one hour) and per-Worker-instance cache (two hours).
- An explicit Refresh may still consume usage depending on provider/server caching. Cloudflare Workers isolates are independent, so this is **not a global quota guarantee**. Keep an eye on SearchAPI usage; apply a durable edge limit before broad public traffic.
- SearchAPI free signup credits are trial usage, not an assumed recurring monthly free tier. Do not enable paid upgrades without founder approval.

SearchAPI reference: https://www.searchapi.io/docs/google-flights-calendar-api

## Error handling

- No key => no fabricated price and useful setup message.
- Provider or quota error => no fabricated price, external search available.
- Round-trip => outbound prices for the 14-day window with fixed chosen return date. The chosen return date must be after departure.
