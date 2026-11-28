# AAU integration assessment (University of Klagenfurt)

Status date: 2026-11-27. Author: university-specialist.
Machine-readable data: `docs/research/data/university.json` → `integrationOptions`.

## Verdict

**There is no approved or public integration with AAU student data.** The default for AustriaStart is:

1. **Manual entry** of programme, courses, ECTS and grades (Austrian 1–5 scale, § 72 UG).
2. **Document upload** of PDFs the student downloads themselves (enrolment confirmation is verified to exist; a self-service transcript is not verified).
3. **Demo mode** with clearly labelled **DEMO DATA** for onboarding and screenshots.
4. Optional **student e-mail check** (one-time code to `@edu.aau.at`) as a soft "AAU student" badge.

Federated SSO via ACOnet/eduGAIN is a possible later step. It requires a signed SP agreement and AAU's consent, and even then it only provides identity attributes, not grades.

AustriaStart never asks for, stores or proxies AAU passwords, and never scrapes `campus.aau.at` or the Student Cockpit.

## Verified facts

| Fact | Source |
|---|---|
| The student e-mail domain is **edu.aau.at** ("your edu.aau.at email address"). Staff addresses use **aau.at**. | https://www.aau.at/en/study/studying-at-aau/completing/certificates-of-completion/ ; International Office staff list |
| The student portal is `campus.aau.at` ("Campus System"). The new **Student Cockpit** (`student-cockpit.aau.at`, launched 26 Mar 2025) is being rolled out in stages. Both use the campus login. The portal is built by AAU's ZID; the exam book is referred to as ZEUS. There is no evidence that AAU uses CAMPUSonline. | https://www.aau.at/en/blog/new-student-cockpit/ ; examinations page |
| `campus.aau.at` now redirects to AAU's own Shibboleth login (© ZID Universität Klagenfurt). | live fetch 2026-11-27 |
| AAU IdP `https://shib.uni-klu.ac.at/idp/shibboleth` (scopes `aau.at`, `uni-klu.ac.at`) is registered in ACOnet (eduID.at) and supports the REFEDS R&S and GÉANT CoCo v1 categories. | https://eduid.at/md/aconet-registered.xml (fetched 2026-11-27) |
| ACOnet takes part in eduGAIN. External SPs can join **as SPs only**, on the basis of the signed "ACOnet Identity Federation SP-Agreement v2-1". | https://www.aco.net/services/federation/sps/ ; https://www.aco.net/services/federation/edugain/ |
| AAU's own SP `usi-sportangebot.aau.at` requests givenName, sn, mail, eduPersonScopedAffiliation and schacHomeOrganization. This shows the kind of attributes AAU releases in the federation. | ACOnet metadata |
| The portal provides printable enrolment confirmations (Studienblatt, Studienbestätigung) about 5 working days after payment. | https://www.aau.at/en/study/studying-at-aau/new-starter-checklists/ |
| Public course lists (e.g. `campus.aau.at/studien/lvliste.jsp?stpkey=685`) are reachable without login. No terms of use were found. | live fetch 2026-11-27 |
| AAU has given students free Studo PRO since 1 Oct 2022 (a contractual vendor partnership). | https://www.aau.at/blog/studo-pro-version-kostenlos-fuer-studierende-der-universitaet-klagenfurt/ |
| The public ÖH events iCal feed works. | https://www.oeh-klagenfurt.at/en/eventscalendars/?ical=1 |

## Options

| Option | Status | Data | What is needed | Privacy |
|---|---|---|---|---|
| Public student-data API | NOT_AVAILABLE | – | Agreement with ZID and the DPO, if AAU were willing | GDPR, needs a data-sharing agreement |
| SAML SSO via eduID.at / eduGAIN | UNVERIFIED | Identity and affiliation only | ACOnet SP Agreement, SP metadata, AAU attribute-release approval | Best login pattern (no passwords). Request minimal attributes. |
| `@edu.aau.at` e-mail one-time code | VERIFIED (domain) | "Controls an AAU student mailbox" | Nothing from AAU | Not proof of current enrolment |
| Upload of enrolment confirmation PDF | VERIFIED | Enrolment for the semester | Student downloads and uploads it | Encrypt at rest, allow deletion |
| Upload of transcript / proof of study success | UNVERIFIED | Grades, ECTS | Confirm the document name and availability with the Admissions and Examinations Office | Consent-based parsing, user-correctable |
| Personal iCal export | UNVERIFIED | Timetable | Ask ZID | The ICS URL would act as a secret |
| Public course catalogue | VERIFIED (access) / UNVERIFIED (terms) | Course metadata | AAU permission before automated harvesting; deep links are fine | Lecturer names are personal data |
| Contractual partnership (Studo-style) | NOT_AVAILABLE | – | Formal partnership | – |
| Credential sharing / scraping | NOT_AVAILABLE (forbidden) | – | – | – |

## Recommendation for the data model

Every academic record has a `source` field: `manual` | `upload` | `official-integration` | `demo`. Until AAU approves an integration, only `manual`, `upload` and `demo` are used. Demo records are labelled **DEMO DATA** in the UI, the seed files and the code comments.

Curriculum totals in the seed data must cite the programme page and the legally binding German curriculum (Mitteilungsblatt):

| Programme | ECTS / semesters | Binding curriculum |
|---|---|---|
| MSc AI and Cybersecurity | 120 / 4 | Mitteilungsblatt 2024/2025 No. 15, Beilage 1 |
| Master Informatics (Dipl.-Ing.) | 120 / 4 | Mitteilungsblatt 2022/2023 No. 17, Beilage 6 |
| Game Studies and Engineering | 120 / 4 | Mitteilungsblatt 2022/2023 No. 19, Beilage 2 |
| MSc International Management | 120 / 4 | Mitteilungsblatt 2018/2019 No. 18, Beilage 17 |
| MSc Management, Economics, and Data Science | 120 / 4 | Mitteilungsblatt 2022/2023 No. 8, Beilage 3 |
| BSc Robotics and AI | 180 / 6 | Mitteilungsblatt 2025/2026 No. 19, Beilage 1 |

These references come from the programme fact boxes. The PDFs themselves were not opened; open them before encoding module rules.

## UI states

- **Empty:** "Add your programme and courses manually or upload a document."
- **Demo:** a banner reading "DEMO DATA – not your real records".
- **Real:** values entered or uploaded by the user, with a source badge on each record.
- **Student badge:** "AAU e-mail verified" (optional).

## Open questions (to ask AAU)

1. ZID: is there, or will there be, an API or personal ICS feed in the Student Cockpit? What are the terms for third-party apps?
2. ZID / DPO: would AAU release attributes (e.g. `eduPersonScopedAffiliation`) to a commercial SP registered in eduID.at?
3. Admissions and Examinations Office: what is the official name of the self-downloadable proof of study success / transcript, and is it signed (Amtssignatur)?
4. Office of Academic Affairs: may public course-list data be reused, and under what conditions?

## Research caveat

The live `www.aau.at` site served a CrowdSec bot challenge to automated fetches. AAU page contents were therefore read from **Internet Archive snapshots** of the official URLs (dated March to October 2026; each guide's source title gives the snapshot date). `campus.aau.at`, `oeh-klagenfurt.at`, `klagenfurt.at` and the other authorities were fetched live on 2026-11-27.

## Handoff checklist

- [ ] fullstack-engineer: `source` enum on all academic records; PDF upload with encryption and deletion; optional e-mail OTP to `@edu.aau.at`; no credential fields anywhere.
- [ ] fullstack-engineer: seed curricula only with cited ECTS totals; label demo seeds `DEMO DATA`.
- [ ] frontend-design-specialist: empty, demo and real states; source badges; a grade scale of 1 (best) to 5 (fail) with no conversion.
- [ ] product: send the open questions above to ZID and the Admissions and Examinations Office before planning any SSO work.
