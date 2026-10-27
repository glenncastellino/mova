# Mova Cloudflare deployment checklist

**State:** Not connected / not deployed. Cloudflare Workers Free is the target, with no paid upgrade unless the PM approves it.

1. Merge the initial `Mova` source baseline after code review and GitHub CI checks.
2. Create a follow-up Jira task/PR to validate compatibility with the current Cloudflare Workers Next.js path (`vinext`, recommended by Cloudflare in October 2026). The application uses Next.js 15, App Router, and six dynamic API routes: do not select static export.
3. In that PR, run adapter initialization/build checks, check output bundle size and Workers Free limitations, and record any required code changes.
4. In the Cloudflare dashboard, use **Workers & Pages → Create application → Import a repository**; authorize `glenncastellino/mova` and choose an appropriate deployment build once compatibility is verified.
5. Add provider credentials only in Cloudflare environment settings, never to the repository. Defaults should work without any optional paid API keys, with clearly labeled empty states.
6. Verify the actual deployed planner and API error states. Avoid unsupported live price/booking assertions; check privacy and rate-limit protections before inviting testers.
7. Use PR previews for PM review when supported, and enable production deployment on `main` only after explicit PM acceptance.

Official Cloudflare docs:
- https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/
- https://developers.cloudflare.com/workers/framework-guides/automatic-configuration/
- https://developers.cloudflare.com/workers/ci-cd/builds/configuration/
