# Unsplash destination-city photo — MOVA v0.9.0

This feature uses the official Unsplash API to retrieve a landscape image for the relocation destination and show it in the results-page hero. The fallback is the current dark-green hero, not an unrelated placeholder image.

## Your key: use only the Access Key

- Unsplash Application ID: **1121964** identifies the registered app; it is **not** an API credential.
- Unsplash **Access Key**: required by MOVA for public photo search.
- Unsplash **Secret Key**: **not** needed for this flow. Never put either key into code, screenshots, public URLs or chat.

### Set the key on Cloudflare

1. Open https://dash.cloudflare.com/ > **Workers & Pages** > **mova** > **Production** > **Settings**.
2. Find the Worker's runtime **Variables and Secrets / Bindings** section. **Not** Settings > Builds > Variables and secrets.
3. **Add** > Type **Secret**. Name: `UNSPLASH_ACCESS_KEY`. Value: paste your Unsplash **Access Key**.
4. **Deploy** the secret update in that editor. If your UI differs, consult [Cloudflare Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/).
5. You do not need to edit code, rerun a GitHub workflow, or enter the Unsplash Secret Key.

## How to test

1. Visit your published MOVA site, open a saved relocation plan with a destination like **Phoenix**.
2. The results header should show a landscape photo relevant to Phoenix behind a dark gradient. The full text **Let's get you settled in Phoenix** should remain readable.
3. The banner should show workplace / remote work, annual **gross** salary, movers and work start date. There are no Explore homes / Ask Mova buttons in the hero.
4. At the bottom-right of the photo, check **Photo by [name] on Unsplash**. Both links must work. Move to another city and ensure the photo changes.
5. For a simple smoke check, open `/api/city-photo?city=Phoenix&region=Arizona` on the MOVA domain. You should see `photo.url` (an `images.unsplash.com` URL), photographer data, and Unsplash links with `utm_source=mova`. **No key** must appear in the response.
6. A missing key, zero results or provider quota should return `photo: null`. The site should retain its gradient banner.

## Compliance and efficiency

- `GET https://api.unsplash.com/search/photos` using `Authorization: Client-ID [access key]`, `orientation=landscape` and `content_filter=high`.
- MOVA directly uses the unmodified API image URL from `photo.urls.regular` in a browser `img`. **Never** proxy the image, download it to GitHub, or host a copy.
- Shows photographer + Unsplash source-photo links with referral UTM parameters. On choosing a header photo, the server also triggers `links.download_location` as required for setting an image as a header.
- Server caches selection for one day per Cloudflare Worker instance; responses are edge-cacheable. This is **not a globally durable cache**, so monitor requests before large-scale launches.
- Unsplash demo apps start at **50 API requests/hour**, and the selection event is another call for each new uncached city selection. For a broadly public app apply for **Production status**, rather than assume the demo tier is intended for unlimited usage.
- City-photo images are best-effort keyword matches, not geolocation-verified documentary evidence of a city. Unknown/unsupported locations show the gradient fallback. No cost commitment or paid service is activated.

Official docs:
- https://unsplash.com/documentation
- https://help.unsplash.com/en/articles/2511245-unsplash-api-guidelines
- https://help.unsplash.com/en/articles/2511258-guideline-triggering-a-download
- https://help.unsplash.com/en/articles/2511315-guideline-attribution
