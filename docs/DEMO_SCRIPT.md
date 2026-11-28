# Hackathon demo script (about 7 minutes)

**Setup:** `npm run setup` (or `npm run db:reset` for a clean state), then `npm run dev` with `DEMO_MODE="true"`. Optionally set `ANTHROPIC_API_KEY` for AI answers; without it the assistant runs in labelled retrieval-only mode.

Opening line: *"Universities and agencies help students get to Austria. After arrival, students are on their own: permits, Meldezettel, insurance, ECTS rules, taxes. AustriaStart brings it together, with every rule traced to an official source."*

## Scenario A — International student at the University of Klagenfurt (3 min)

1. **Homepage** (`/`). Point out the headline, "already living in Austria", and the verification section ("0 auto-published legal changes").
2. **Register** (`/register`).
   - Enter a `@gmail.com` address to show it is rejected and only `@edu.aau.at` is accepted.
   - Say: *"A verified email confirms the address, not enrolment, and we never ask for the university password."*
   - Optionally finish with a test `@edu.aau.at` address: open `/dev-mailbox`, click the link, go through onboarding.
3. Switch to the prepared account: `/login` → **Enter as demo student** (Sofia, fictional, DEMO DATA banner).
4. **Dashboard**:
   - 66 of 120 ECTS.
   - Permit expires in 80 days, shown in red.
   - Next steps: the renewal task is labelled "Legal deadline".
   - Opportunities.
5. **Academic & ECTS** (`/dashboard/academic`):
   - Show the per-academic-year table: completed, recognised and in-progress credits are kept separate.
   - Show the study-success panel. It cites the rule (16 ECTS, § 64 NAG via OeAD), shows her numbers and explicitly does not decide.
6. **University account** (`/dashboard/connect`): no authorised AAU integration, so the button is disabled. Transcript upload with AI extraction and human review, or manual entry.
7. **Checklist**: point out the deadline types, then mark a task as done.
8. **Residence permit renewal guide**:
   - "How much time do you have?": legal deadline (apply no earlier than 3 months before expiry, in person) versus processing time.
   - Sources with the date they were last checked.
9. **Assistant**: ask *"How can I renew my student residence permit?"*. The answer comes first, with [S1] citations, verification status and a "Report a problem" button.
10. **Benefits**: covered in Scenario B.

## Scenario B — Financial opportunities (1 min)

- Sofia works part-time. `/benefits` shows **Potentially relevant for you**:
  - Arbeitnehmerveranlagung (five-year window)
  - SV-Rückerstattung, kept separate from the wage-tax refund
  - Werbungskosten
  - Telearbeitspauschale: point out the line *"abolished from 2027"*, sourced
- Open Arbeitnehmerveranlagung: conditions, deadlines, official links, and "AustriaStart does not decide eligibility".

## Scenario C — AI monitoring (2 min)

1. `/login` → **Enter as demo admin** → **Demo data** → **Run scenario C**. Point out the DEMO banner: *"simulated page, not a real government site"*.
2. The review screen shows:
   - The previous and new versions side by side.
   - The diff ("30 November" → "15 November").
   - The analysis: categories, confidence, verification status.
   - The proposed edit.
3. Open the affected DEMO guide in another tab. It shows a red **"Requires review"** banner.
4. Add a review note and click **Approve & publish**. The guide updates and the banner disappears. **Update history** shows the revision with before and after.
5. Under **Official sources**, show the 25 real registered pages and **Check now** on one. It fetches the real page and stores a baseline snapshot.

## Scenario D — Ukrainian newcomer (1 min)

- `/login` → **Enter as demo Ukrainian student** (Olena, fictional).
- `/ukraine`:
  - The bilingual header.
  - Personalised notice.
  - Guides with Ukrainian titles (temporary protection valid to 4 March 2028).
  - Official resources and Carinthian help points.
- Her checklist:
  - **Register your address**, with her own due date from the verified 3-day rule.
  - The temporary-protection check.

Closing line: *"Academic data, administrative guidance, financial opportunities and verified official information in one place, and honest about what is simulated."*

## Reset between runs

Admin → **Demo data** → **Reset all demo data**, or `npm run db:reset`.
