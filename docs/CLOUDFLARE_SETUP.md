# Mova — Cloudflare Workers Free deployment

**Jira:** MOVA-66 · **Deployment state:** not connected; no live URL until verified.

This is the deployment guide for Mova's existing **Next.js 15** full-stack application. It uses Cloudflare's OpenNext adapter, so the six backend API routes are included. Do **not** select a static export/Pages-only build.

## Phase A — engineering check

1. Review and merge the Cloudflare configuration PR **only after** GitHub Actions' `Cloudflare Workers compatibility` check is green.
2. Keep `main` as the production branch. Do not merge an unreviewed change or add credentials to GitHub.
3. The GitHub check runs `npm run build:worker` then `npx wrangler deploy --dry-run`. A green check means *packaging passed*, **not** that real HTTP routes or free-tier CPU usage passed.

## Phase B — one-time Cloudflare dashboard connection

1. Keep Cloudflare **Workers Free** selected; no billing upgrade is required just to attempt this deployment.
2. Go to **Workers & Pages → Create application** and connect **GitHub** when prompted.
3. Authorize private repository `glenncastellino/mova` for Cloudflare access. Choose `mova`.
4. Set application/Worker name to **mova**. Set **Production branch** to **main**, root directory to the repository root.
5. When Cloudflare asks for build and deployment commands, select:
   - **Build command:** `npm run build:worker`
   - **Deploy command:** `npx wrangler deploy`
   - **Node.js:** 22 (if Cloudflare provides a version option).
6. Save and deploy. Do not manually enter `NEXT_PUBLIC_*` values or server API keys before validating the no-credential fallback path.
7. Cloudflare should issue a `*.workers.dev` URL. Record it in Jira MOVA-66 after a real browser test.

Cloudflare's import UI and options can change; prefer the build/deploy commands above rather than accepting an automatic vinext migration of the Next.js 15 code.

## Phase C — QA before sending the app to testers

- Open the live URL on desktop and mobile.
- Complete basic onboarding and edit adults/children, dates, and budget.
- Confirm correct source/assumption labels for unknown rental/hotel data.
- Test that the map loads (or presents an honest fallback).
- Check all six API routes for graceful missing-key behavior.
- Confirm browser-local data persistence after refresh.
- Record any failures as Jira bugs. Mark MOVA-66 Done only when smoke tests and a live URL are documented.

## Cost and technical safeguards

- Free Workers have request/CPU and other resource limits; an adapter build may work while real requests exceed limits. Observe real request behavior before relying on the service.
- Cloudflare integration may publish each merge automatically; your PM acceptance gate remains **PR review before merge**.
- API keys, if later needed, belong only in Cloudflare encrypted secrets/configuration. Never commit `.env` or `.dev.vars`.
- Provider fallback modes are not equivalent to verified live property quotes or LLM responses.

## Official references

- [Cloudflare OpenNext adapter](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/)
- [Cloudflare Git integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/)
- [Workers Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [Workers Free limits](https://developers.cloudflare.com/workers/platform/limits/)
