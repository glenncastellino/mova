# Mova Codex guidance

Mova is the existing relocation-planning app. Preserve its implemented v0.3 behavior and Next.js 15 / OpenNext Cloudflare Workers setup unless a scoped Jira issue and product decision authorize a change. Production is already working; process and documentation work must not change application functionality or production configuration.

## Ownership and sources of truth

- The founder is the Product Manager (PM) and owns scope, acceptance and release decisions.
- Jira MOVA owns delivery: selected issues, acceptance criteria, implementation status and verification evidence.
- Jira LAB-7 owns product discovery. Confluence VLAB owns requirements, including the linked PRD, runbook and QA records.
- GitHub owns code, automated tests and pull-request review. Keep it linked to the relevant Jira delivery issue rather than duplicating requirements.
- Cloudflare production is protected. Code completion, a green build or PR approval does not independently authorize a production deployment.

## Before changing code

- For every coding task, read the relevant MOVA issue, its acceptance criteria, linked Confluence PRD or QA record, and the current repository state. Use the acceptance criteria to define the implementation and verification scope. If a required issue or requirement is inaccessible or missing, report the gap and obtain the needed criteria before implementing; do not invent them.
- Search for existing implementations and tests. Do not recreate issues, epics, features, or project structure.
- Identify the smallest change, dependencies, data-provider assumptions and failure cases. Ask for a decision only when scope or external behavior is genuinely ambiguous.
- Keep secrets and personal data out of source, logs, examples and pull requests.

## Implementation and verification

- Each coding task requires a separate Jira-keyed branch and a PR targeting `main`, for example `feat/MOVA-XX-description`, `fix/MOVA-XX-description` or `chore/MOVA-XX-description`. Do not commit directly to `main`. Keep changes limited to the selected issue and leave merging to authorized review.
- Add or update automated tests for changed behavior and relevant failure cases. Run the verification commands below, report commands actually run and their results, and distinguish passed, failed, skipped and unrun checks. Never claim a test ran when it did not.
- Validate calculation edge cases, missing/stale provider data, mobile/accessibility behavior and full journeys when affected.
- Do not invent rental listings, hotel prices, lease availability, commute measurements, safety scores or AI certainty. Show source dates and transparent fallbacks.
- Update the Jira issue with PR, test evidence, limitations and remaining QA. A green CI run does not establish live-provider correctness or release readiness.
- Every PR must link the relevant MOVA issue and acceptance criteria, explain the change, and report verification evidence, known limitations and remaining QA. Include screenshots or a walkthrough when behavior or UI changes. PM acceptance remains pending until the founder reviews the evidence; do not mark delivery Done solely because code exists.

## Local setup and verification commands

Use Node.js 22 and npm from the repository root. Use the existing checkout in a Codex Cloud task; it is already isolated, so do not create a Git worktree unless explicitly requested. Reuse the existing scripts and configuration rather than scaffolding another app or changing hosting providers.

```sh
npm install --no-audit --no-fund
npm run lint
npm test
npm run build
npm run build:worker
npx wrangler deploy --dry-run --outdir ./worker-dry-run
```

`lint` is the TypeScript check. `.github/workflows/ci.yml` runs installation, type checking, unit tests and the Next.js production build with Node.js 22. `.github/workflows/cloudflare-check.yml` runs the OpenNext build and Wrangler dry-run with Node.js 22. Both workflows run for PRs targeting `main`; inspect their actual results for each PR. Report an external Cloudflare Workers Builds result separately from GitHub Actions and local checks, and investigate failures without changing production settings as a workaround.

For a documentation-only change, verify the documentation diff and command names; report which application checks were not rerun and why. For coding tasks, run the checks above and acceptance-criteria-specific tests. Preserve existing manifests and lockfiles; no lockfile is currently committed, so environment preparation may disable lockfile generation rather than introduce an incidental dependency change.

For local development, use `npm run dev -- --hostname 127.0.0.1`. After a successful Worker build, use `npx opennextjs-cloudflare preview -- --local --ip 127.0.0.1` for local Worker testing. Verify an actual page or API response, not only an open port. Keep local services private and do not use remote preview or publish a public URL without authorization. Restore only unintended generated tracked-file changes caused by verification, preserving pre-existing user changes.

## Research and release boundaries

- Current discovery uses secondary research. Reddit/forum/blog posts and app reviews are qualitative, self-selected user accounts; independent sources are needed for broad market claims. No interviews are required for the current research gate.
- Do not silently expand the MVP, implement flight features before MOVA-60 provider feasibility, or alter the existing v0.3 scope as a byproduct of process work.
- Do not start Sprint 2 implementation solely because this guidance or an environment is prepared. Work must be explicitly scoped and authorized.
- Do not deploy or publish a production release without a separate explicit readiness decision and deployment authorization from the founder/PM. Do not run live `wrangler deploy`, `npm run deploy:worker`, merge to the production branch, or change Cloudflare production configuration as part of routine engineering verification. The Wrangler command above is a dry-run only. Keep PR review and release approval distinct from code completion.
- Do not purchase, subscribe to, enable billing for, or require a paid service without explicit founder/PM authorization. Reuse existing supported tools and available free/local fallbacks; report any limitation instead of silently adding a service. Do not create replacement app, repository, hosting or Jira projects.

Venture Lab runbook: https://glenncastellino54-1792687067763.atlassian.net/wiki/spaces/VLAB/pages/425985
Mova handoff: https://glenncastellino54-1792687067763.atlassian.net/wiki/spaces/VLAB/pages/524289
