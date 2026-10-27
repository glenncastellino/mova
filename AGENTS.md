# Mova Codex guidance

Mova is the existing relocation-planning prototype. Preserve its implemented v0.3 behavior unless a scoped Jira issue and product decision authorize a change. The source of truth for product discovery is Jira LAB-7 and the Venture Lab Confluence space; the MOVA project owns delivery work.

## Before changing code
- Read the relevant MOVA issue, its acceptance criteria, linked Confluence PRD or QA record, and the current repository state.
- Search for existing implementations and tests. Do not recreate issues, epics, features, or project structure.
- Identify the smallest change, dependencies, data-provider assumptions and failure cases. Ask for a decision only when scope or external behavior is genuinely ambiguous.
- Keep secrets and personal data out of source, logs, examples and pull requests.

## Implementation and verification
- Use a Jira-keyed branch and PR. Keep changes limited to the selected issue.
- Run the checks relevant to the change: `npm run lint`, `npm test`, `npm run build`, and Worker compatibility checks when deployment behavior is affected. Report commands actually run and results; never claim a test ran when it did not.
- Validate calculation edge cases, missing/stale provider data, mobile/accessibility behavior and full journeys when affected.
- Do not invent rental listings, hotel prices, lease availability, commute measurements, safety scores or AI certainty. Show source dates and transparent fallbacks.
- Update the Jira issue with PR, test evidence, limitations and remaining QA. A green CI run does not establish live-provider correctness or release readiness.

## Research and release boundaries
- Current discovery uses secondary research. Reddit/forum/blog posts and app reviews are qualitative, self-selected user accounts; independent sources are needed for broad market claims. No interviews are required for the current research gate.
- Do not silently expand the MVP, implement flight features before MOVA-60 provider feasibility, or alter the existing v0.3 scope as a byproduct of process work.
- Do not deploy or publish a production release without a separate explicit readiness decision. Keep PR review and release approval distinct from code completion.

Venture Lab runbook: https://glenncastellino54-1792687067763.atlassian.net/wiki/spaces/VLAB/pages/425985
Mova handoff: https://glenncastellino54-1792687067763.atlassian.net/wiki/spaces/VLAB/pages/524289
