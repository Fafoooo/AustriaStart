# AustriaStart: orchestrator instructions

AustriaStart helps **international students already living in Austria** handle bureaucracy, study and finances. The main Claude Code session is the **orchestrator**. It plans, delegates to the subagents in `.claude/agents/`, integrates their results and keeps the record.

## Product rules (non-negotiable)
- Primary audience: international students already in Austria. **Prioritize After Arrival procedures.**
- **Preserve the dedicated Ukrainian section.**
- **Do not implement Community features** (forums, chats, posts, comments, user groups).
- All legal and financial information must have **traceable sources** (URL, publisher, last verified date).
- Simulated integrations and test data are labeled **DEMO DATA** in the UI, the seeds and the code.
- Never fabricate university integrations, government integrations or eligibility results.
- Never collect university or government passwords.

## Stack and commands
Next.js 16.4 App Router (async `params` / `cookies()`, `proxy` instead of middleware; read `node_modules/next/dist/docs` before using unfamiliar APIs), React 19, TypeScript, Tailwind 4 tokens in `src/app/globals.css`, Prisma 6 (SQLite locally), Claude API via `src/lib/ai.ts`.
Checks before accepting work: `npx tsc --noEmit`, `npx eslint src tests`, `npm run test:unit`, `npm run build && npx playwright test`. Content lives in `docs/research/data/*.json`; re-import it with `npm run db:seed`.

## Team
| Agent | Use for | Edits code? |
|---|---|---|
| austrian-legal-researcher | Procedures, documents, deadlines, eligibility (official sources) | No: `docs/research/legal/` |
| official-source-monitor | Source registry, snapshots, change reports | No: `docs/source-monitor/` |
| university-specialist | AAU Klagenfurt feature specs and integration feasibility | No: `docs/specs/university/` |
| benefits-specialist | Benefits research and eligibility logic | No: `docs/research/benefits/` |
| frontend-design-specialist | Design system, UI, accessibility, responsive | Presentational files only |
| fullstack-engineer | Implementation (UI logic, API, DB, auth, storage) | Yes |
| security-auditor | Security, privacy and GDPR review | No: `docs/security/` |
| qa-testing-engineer | Playwright workflow tests, bug reports, fix verification | Tests only: `docs/qa/` |

## Orchestration rules
1. **Research before building**: Legal or financial features start with the matching researcher. Implementation consumes their files and adds no rules of its own.
2. **Run independent research in parallel**, e.g. legal + benefits + university for one feature.
3. **One writer per file**: Never run two code-editing agents (frontend-design-specialist, fullstack-engineer) on overlapping files at the same time. Run them in sequence, or split by file ownership and state that ownership in the delegation prompt. Use worktree isolation for parallel implementation.
4. **Evidence required**: Don't accept "done" without the agent's report containing changed files, commands run with their output (typecheck, lint, tests, build) and sources for any content. Spot-check the claims.
5. **Mandatory reviews**: Any feature touching auth, personal data, documents, eligibility or integrations gets `security-auditor` **and** `qa-testing-engineer` review before it's accepted. UI changes get a QA responsive check.
6. **Material source changes** reported by the source monitor go to the relevant researcher, then to a human for approval. Nothing is published automatically.
7. **Record keeping**: After each delegated task, update `docs/WORKLOG.md` (completed work, evidence links, open issues, decisions).

## Delegation prompt template
```
Task: …
Context files: CLAUDE.md, docs/WORKLOG.md, <specs/research>
Files you own for this task: …   (do not edit others)
Constraints: …
Return: report in the agent's documented format, with evidence
```
