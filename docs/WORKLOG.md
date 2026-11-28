# AustriaStart work log

Maintained by the orchestrator. Newest entries first.

## 2026-11-28: Voice input and documents in the assistant chat (branch `chat-voice-docs`)
- **Voice input:** a mic button in the chat (Web Speech API, hidden when unsupported) and an EN/DE/RU/UK picker. The mascot shows a "listening" state. `Permissions-Policy` allows `microphone=(self)`.
- **Documents in chat:**
  - A paperclip in the chat accepts a PDF, JPG or PNG, or one of 4 fictional DEMO letters (university, Magistrat, ÖGK, employment contract; PDFs also in `docs/demo-letters/`).
  - The AI explains the document as a card: what it is, the sender, what to do, the deadline (only if stated, with the quote), next steps and a matching guide.
  - "Add to my tasks" requires the student to confirm the title and date, and the task is marked "From your document". "Add to calendar" downloads an `.ics` file, and the file can be deleted.
  - Follow-up questions see the explanation, because it is part of the chat history.
  - Without an AI key, DEMO letters use prepared explanations, labelled as such.
- **Security:** self-review in `docs/security/REVIEW-2026-11-28-chat-documents.md`. One high finding was found during implementation (exported `userId` helpers in a server-action file) and fixed before the commit.
- **Open:** a full `security-auditor` review before launch; real letters need a paid AI tier or another provider (the free Gemini tier may use data).

## 2026-11-28: Floating assistant with an animated mascot (branch `floating-assistant`)
- **Request (user):** replace the Assistant tab with a mini assistant on the top layer of every page. The mascot comes from the user's sketch: the logo-red tile, a black visor band and white eyes. Emotions are shown only by the eyes. Clicking it opens a chat panel. The user sent two reference images, one for the chat panel and one for the welcome screen.
- **Built:**
  - `src/components/assistant-mascot.tsx`: SVG mascot with moods: happy (smiling squint, the greeting), idle (blinks, follows the pointer), thinking, talking (bounce when an answer arrives), confused (on errors), sleepy (after 60 s of inactivity) and surprised (on hover and open).
  - `src/components/assistant-widget.tsx`: launcher with a "How can I help?" bubble (dismissal is remembered per session).
  - Welcome screen: brand gradient, greeting, "Ask us anything" card and popular questions.
  - Chat view: "…" menu with "Back to start", "New conversation" and "Open full history"; header pill with an online dot; mascot avatars; citations with verification status; safe markdown; "Powered by" line.
  - `askWidget` server action, sharing one core with the /assistant page: same RAG, quota, ownership check and storage.
  - Anonymous visitors see a sign-in prompt, and unverified users a verify prompt.
  - The Assistant tab is removed from the main and dashboard navigation. `/assistant` stays as the full history.
  - Accessibility: Esc closes, focus moves into the panel and back to the launcher, `prefers-reduced-motion` is respected. On mobile the panel is a full-screen sheet.
- **Glow (user request):** the launcher has a soft halo in the logo colour. Until the panel has been opened once in the session, it also pulses and gives a ring ripple and a small wiggle every 9 s; after that the glow is static. With reduced motion it is static. Checked in light and dark themes and at 360 px (no overflow).
- **Evidence:** typecheck and lint clean; unit 31/31; build succeeded; e2e 41 passed, 2 skipped (opt-in screenshot captures), including 6 new widget tests. Screenshots are in `docs/qa/screenshots/assistant-*.png` (desktop and 360 px).

## 2026-11-28: Google Gemini as a free AI provider (branch `gemini-provider`)
- **Decision:** for the hackathon demo the user chose the Gemini API free tier instead of a paid Claude key. The Anthropic path stays available.
- **Implemented:**
  - Provider abstraction: `src/lib/ai-core.ts` (pure: provider selection, model defaults, JSON parsing, Gemini calls) and `src/lib/ai.ts` (server entry: `generateText`, `generateJson`, `describeAiError`).
  - Selection: `AI_PROVIDER` (explicit), else Gemini if `GEMINI_API_KEY` is set, else Anthropic, else retrieval-only/heuristic as before.
  - The assistant, change analysis and transcript extraction now go through it.
  - Gemini gets the transcript PDF inline and returns structured JSON (JSON Schema from the zod schemas). The output is validated by the same schemas, then goes through the same filtering and the same review-before-import flow.
  - Safeguards are unchanged: data-only system prompts, no tools, existing per-user quotas.
  - The admin dashboard shows the active provider. `/privacy` names the active processor (Google or Anthropic).
- **SDK:** `@google/genai` 3.6.1 (official, googleapis/js-genai), installed by the user. Default model `gemini-3.8-flash` (stable Flash on the free tier, per Google's model and pricing pages, checked 2026-11-28).
- **Evidence:** typecheck and lint clean; unit 30/30 (6 new: provider selection, model overrides, JSON parsing, Gemini request shape with a mocked client, refusals); build succeeded; e2e passes without any key (fallback paths).
- **Live check with a real key (DEMO DATA only):**
  - `gemini-3.8-flash` answered, but took 215 s: the API reported 503 "high demand", and the SDK default is 5 retries with long delays. The JSON request then failed with 503.
  - `gemini-3.5-flash-lite` answered text in about 1 s and JSON in about 0.6 s. The JSON was correct: "mit Erfolg teilgenommen" was mapped to grade null.
  - Fix: 30 s timeout, 2 attempts, then automatic fallback to `gemini-3.5-flash-lite` on 503/429/5xx/timeouts (auth and 400 errors are not retried).
  - In the browser, the demo student's assistant answered in under 10 s with the [S1] citation.
  - The markdown renderer now handles `code` spans and *italic* inside **bold**, which Gemini uses.
- **Open:** transcript extraction not yet tried through the UI with a demo PDF. The free tier may use inputs to improve Google products, so the demo uses DEMO DATA only.

## 2026-11-28: Git repository, security review and fixes
- **Git:** repository initialised on `main`; initial commit `75e2f0a` (124 files, no secrets, `.env.example` included, `.claude/settings.local.json` ignored).
- **Security review** of `75e2f0a`: 12 findings (1 critical, 1 high, 3 medium, 7 low), plus 4 high transitive advisories through Prisma 6. Report and status per finding: `docs/security/REVIEW-2026-11-28.md`.
- **Fixed on branch `security-fixes` (not merged):**
  - #1 demo accounts only in DEMO_MODE, no default demo password; demo users cannot sign in when demo mode is off.
  - #2 `requireAdmin()` on every admin page.
  - #3 rate limits keyed by IP+email and IP, counting failures; trusted client IP only (Vercel header or `TRUSTED_PROXY_HOPS`); per-email progressive delay (no hard block, so no victim lockout); synchronous check-and-reserve (no race); no global registration cap; limiter pruning.
  - #4 no dev outbox outside DEMO_MODE; loud failure without an email provider.
  - #5 SSRF-hardened fetcher (per-hop checks, pinned DNS, byte cap, extended private ranges).
  - #6 constant-time unknown-email check and neutral registration message.
  - #7 CSP (conservative) and HSTS (production).
  - #8 server-side DEMO_MODE checks on demo student actions.
  - #9 5 MB server-action body limit and per-user upload/extraction caps.
  - #10 dev-outbox rows deleted with the account.
- **Evidence:** typecheck and lint clean; unit 23/23; `next build` succeeded; e2e 35 passed, 1 skipped.
- **Decision:** `SEED_DEMO_PASSWORD` has no default. Local `.env` files must set one (at least 10 characters) before re-seeding in demo mode.

## 2026-11-27: MVP built (phases 1–7)
- **Inspection:** the AustriaStart folder had no application code, only the agent setup, so the app was built from scratch.
- **Stack:** Next.js 16.4 (App Router), React 19, TypeScript, Tailwind 4, Prisma 6 (SQLite locally, Postgres for deployment), Claude API.
- **Research run in parallel by three agents** (sources fetched 2026-11-27):
  - austrian-legal-researcher: 19 guides and 12 documents. Notes in `docs/research/legal/README.md`.
  - benefits-specialist: 14 benefits and 7 employment guides. Notes in `docs/research/benefits/README.md`.
  - university-specialist: AAU data (student domain `edu.aau.at`, 6 programmes, 2026/27 deadlines), 19 university and everyday guides, 19 places, and `docs/specs/university/integration-assessment.md`.
- **Implemented:** everything listed in README → Features.
- **Evidence:** `docs/qa/TEST_RESULTS.md`. Type check, lint and build clean; 9/9 unit tests; 33/33 end-to-end tests. Five bugs were found and fixed.

## Open issues
- [ ] **Security follow-ups** (see `docs/security/REVIEW-2026-11-28.md`):
  - Merge `security-fixes` after human review.
  - #11 per-edit approval and `sourceUrl` validation.
  - #12 processor disclosure and consent (legal review).
  - Nonce-based CSP.
  - Production must set a trusted client IP (Vercel or `TRUSTED_PROXY_HOPS`); add a CAPTCHA to registration and repeated sign-in failures.
  - Prisma 7 upgrade (`npm audit` highs).
  - Delete option for unverified accounts.
- [ ] AI paths are untested with a real `ANTHROPIC_API_KEY`: the assistant, change analysis and transcript extraction.
- [ ] **Research conflicts to resolve** (shown in the UI as CONFLICTING_SOURCES):
  - ÖGK self-insurance income limit: €15,000 (oesterreich.gv.at) vs €10,000 (migration.gv.at).
  - Ukrainian work access: BMI says no work permit is needed; an older AMS page says one is.
  - Proof of accommodation for the student permit.
  - Student ticket age limit in Carinthia (U24 vs U26).
  - AMS notice period for mandatory internships (3 vs 2 weeks).
- [ ] **Klagenfurt NAG appointment rule (from 4 Jan 2027):** does the email booking apply to student permits as well as quota permits? Re-check the klagenfurt.at wording. The guide currently says all applications need an appointment.
- [ ] **Needs verification:**
  - Whether the Ukrainian tuition-fee exemption continues after February 2026.
  - AAU emergency fund.
  - Whether students can download their AAU transcript themselves.
  - Prices for the Carinthian student ticket.
- [ ] **Production hardening:**
  - Email provider (required: verification cannot work outside DEMO_MODE until one is plugged into `src/lib/email.ts`).
  - Private object storage for transcripts.
  - Shared rate limiter.
  - Scheduled source checks.
  - Switch Prisma to PostgreSQL.
  - Privacy notice reviewed by a DPO.
- [ ] **Integrations:**
  - GitHub MCP needs a personal access token.
  - Vercel MCP needs team access approved.
  - Duplicate Playwright MCP to remove.

## Decisions
- The AAU integration defaults to manual entry, transcript upload and demo data. The university-login button stays disabled until an authorised integration exists.
- DEMO_MODE is opt-in (`"true"` only).
- Demo identities and the demo monitoring page use the reserved `.invalid` TLD.
- Eligibility is never decided. Only relevance labels are shown, and "not eligible" appears only for exclusions with a source.
- Legal, financial and academic content changes are applied only after an admin approves them, and every approval writes a revision.
