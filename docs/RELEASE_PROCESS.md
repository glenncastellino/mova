# MOVA release and versioning policy

Source of truth: MOVA Jira = execution/acceptance; Confluence VLAB = product validation; GitHub = tagged code and CI evidence; Cloudflare = deployed application.

## Versions
- Use Semantic Versioning, `vMAJOR.MINOR.PATCH` for immutable Git tags, package.json and visible product version.
- Existing repo baseline: 0.3.1. First versioned Sprint 2 candidate: **0.4.0** (customer-facing label MOVA v2); do not retroactively pretend the unversioned build was tagged.
- Bug-only fixes after v0.4.0 can become v0.4.1. Next approved feature sprint can target v0.5.0. A new sprint number does not automatically equal a major release.
- Create one release tag **after the founder approves the scope and acceptance**, never merely on a green PR.

## Before calling a release Done
1. Confirm exact Jira scope, PM-approved acceptance criteria, security/data-provider usage and budget gates.
2. PR is reviewed and merged, GitHub Actions typecheck/unit/Next/OpenNext/Worker smoke all pass for the exact commit.
3. Browser/mobile UAT is accepted by founder for relevant user journeys; fix defects first. No secret values in code, logs or changelog.
4. Confirm Cloudflare production build and real HTTP smoke for the exact commit, plus a known rollback to prior Worker version.
5. Update package.json, visible version text, CHANGELOG.md, PR and Jira release note to match code.
6. From GitHub **Actions → Tag approved MOVA release → Run workflow**, enter approved version exactly as in package.json. Workflow only runs on main and refuses duplicate tags.
7. Check GitHub Releases points to correct commit and links changelog. Only then mark matching Jira tickets Done and update the Confluence release record.
8. Release / sprint completion / learning-validation are different statuses.

## Scope and constraints
- **Never auto-tag on every push.** Founder authorizes release.
- **Never auto-deploy an unaccepted PR.** Production Git integration may deploy when main merges; treat merging to main as consequential release approval.
- Free-first providers and quota enforcement are required before enabling Google/Travelpayouts/RentCast charges.
- Keep historical build versions accessible; a Cloudflare Worker rollback must be verified using dashboard deployment history and smoke tests.
