# AustriaStart work log

Maintained by the orchestrator. Newest entries first.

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
- [ ] **Security review:** a formal `security-auditor` review has not been run yet. It is required by CLAUDE.md before any public launch.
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
  - Email provider.
  - Private object storage for transcripts.
  - Shared rate limiter.
  - Scheduled source checks.
  - Switch Prisma to PostgreSQL.
  - Privacy notice reviewed by a DPO.
- [ ] **Integrations:**
  - GitHub MCP needs a personal access token.
  - Vercel MCP needs team access approved.
  - Duplicate Playwright MCP to remove.
- [ ] The project folder is not a git repository yet (create-next-app's repo was removed when the files were moved).

## Decisions
- The AAU integration defaults to manual entry, transcript upload and demo data. The university-login button stays disabled until an authorised integration exists.
- DEMO_MODE is opt-in (`"true"` only).
- Demo identities and the demo monitoring page use the reserved `.invalid` TLD.
- Eligibility is never decided. Only relevance labels are shown, and "not eligible" appears only for exclusions with a source.
- Legal, financial and academic content changes are applied only after an admin approves them, and every approval writes a revision.
