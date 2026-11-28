# Test results — 2026-11-27

Environment: Windows 11, Node 24.18, Next.js 16.4.6 production build (`next start`), SQLite, Chromium (Playwright), `DEMO_MODE=true`, no `ANTHROPIC_API_KEY` (so AI paths ran in their labelled fallback modes).

| Check | Command | Result |
|---|---|---|
| TypeScript | `npx tsc --noEmit` | ✅ no errors |
| ESLint | `npx eslint src tests` | ✅ no errors |
| Production build | `npx next build` | ✅ 35 routes compiled |
| Unit tests | `npm run test:unit` | ✅ 9/9 passed |
| End-to-end, desktop + 360px mobile | `npx playwright test` | ✅ 33/33 passed (44 s) |
| Data integrity | `npx tsx scripts/check-data.ts` | ✅ all checklist guides present, no invalid deadline kinds; cross-type related links are resolved by the UI |

## End-to-end coverage

- Homepage: after-arrival positioning, no Community or Before-Arrival content, Ukrainian section present.
- Registration:
  - A non-AAU domain is rejected.
  - Entered values are kept after a validation error.
  - An unverified user is blocked from the dashboard.
  - The verification link works, onboarding builds a checklist, and a task can be marked done and reopened.
- Scenario A: dashboard DEMO banner, academic-year table, study-success panel without a verdict, guide with "How much time do you have?" and official https sources.
- Scenario B: a part-time worker sees Arbeitnehmerveranlagung as potentially relevant with the reason; no "guaranteed" or "you will receive" wording.
- Assistant: answers with cited sources (retrieval-only mode).
- Access control:
  - A student is redirected away from `/admin`.
  - Another user cannot open someone else's conversation.
  - Data export never contains another user's data.
  - An anonymous export request returns 401.
- Scenario C: reset → simulate → diff and DEMO banner → guide shows "Requires review" → approve → guide updated, banner gone → revision in history.
- Scenario D: Ukrainian section has `lang="uk"` content and a personalised notice; the checklist shows the temporary-protection task and a computed Meldezettel due date.
- Search: documents database and global search with type filter.
- Responsive: no horizontal scroll at 360px on 11 public pages and 4 student pages.

## Bugs found and fixed during testing

| ID | Severity | Bug | Fix |
|---|---|---|---|
| BUG-1 | High | At 360px every page scrolled horizontally by 58px: the "Sign in" link stayed visible because `hidden` conflicted with the button's `inline-flex` | Switched to `max-sm:hidden` and moved Search into the mobile menu |
| BUG-2 | High | The dashboard, admin and assistant pages overflowed by 432px on mobile: the grid item defaulted to `min-width: auto` around the scrolling nav | Added `min-w-0` to the sidebars |
| BUG-3 | Medium | After a registration or login validation error, all entered fields were cleared (React 19 form reset) | The server action returns non-secret values, which are restored as defaults |
| BUG-4 | Medium | The Meldezettel due date was not computed because the research text says "three days" in words | The rule now also reads the deadline label ("Register within 3 days") |
| BUG-5 | Low | Research cross-links from guides to benefits and documents were not shown | The guide page resolves related slugs across content types |

## Not covered by automated tests

- AI answers, AI change analysis and AI transcript extraction with a real `ANTHROPIC_API_KEY`. The code paths compile and are type-checked against the SDK; the fallbacks were tested.
- "Check now" against live government pages (network-dependent). It was not part of the automated run.
- A formal security review by the `security-auditor` agent is still outstanding; see `docs/WORKLOG.md`.
