# Legal research: conflicts, unverified items, open questions

Last verified: 2026-11-27. Data files: `docs/research/data/guides-legal.json` (19 guides: 11 VERIFIED, 6 NEEDS_VERIFICATION, 2 CONFLICTING_SOURCES) and `docs/research/data/documents.json` (12 documents: 8 VERIFIED, 3 NEEDS_VERIFICATION, 1 CONFLICTING_SOURCES).
This is information, not legal advice. Individual cases should go to the competent authority or an advisory service.

## Conflicts between sources
1. **Ukrainian displaced persons: work access.** BMI "Sonstige Fragen" (updated 06.08.2026), BBU and oesterreich.gv.at say no Beschäftigungsbewilligung is needed. The AMS "Blaue Karte" page (updated 09.10.2025) still says access is "durch eine Beschäftigungsbewilligung" and gives validity to 4.3.2027. The AMS page looks outdated. Guide `ua-employment` is marked CONFLICTING_SOURCES.
2. **Ukraine: validity date.** BFA (Aug 2026), BMI (Oct 2026) and oesterreich.gv.at (Oct 2026) give 4 March 2028. The AMS page says 4.3.2027, and a search snippet of an older oesterreich.gv.at version says 4.3.2026. The BMI RWR-Karte-plus page shows both "4.3.2027" and "3.4.2027". 4 March 2028 is used.
3. **Student self-insurance income limit.** oesterreich.gv.at (30.03.2026) says EUR 15,000 per calendar year. The ÖGK leaflet only refers to StudFG § 49(3) without a number. migration.gv.at gives EUR 10,000 (older text). Guide `health-insurance` is marked CONFLICTING_SOURCES.
4. **Proof of accommodation for the student permit.** oesterreich.gv.at says ortsübliche Unterkunft is not required. OeAD lists "accommodation for at least 3 months" for first applications. The Klagenfurt NAG page lists proof of accommodation in its general document list. Document `rental-contract-proof-of-accommodation` is marked CONFLICTING_SOURCES.
5. **Fine amounts.** oesterreich.gv.at gives up to EUR 726 (EUR 2,180 for repeat offences) for Meldegesetz violations. OeAD's Anmeldebescheinigung page mentions "up to EUR 250". This probably refers to the NAG registration-certificate duty, but that is not confirmed.
6. **Carinthia Grundversorgung contacts.** BBU lists Abteilung 3, Hasnerstraße 8, tel. 050 536 13199 / 13197. A search snippet of the ktn.gv.at organisation page shows 050 536-33002, and 2022 Land press releases name Abteilung 13 (abt13.flw@ktn.gv.at). The BBU contact is used.
7. **ÖIF hotlines.** BMI lists +43 1 715 10 51-120 (Ukrainian-speaking). integration.at lists 050 46 80 and +43 1 440 78 25 10. These may be different lines.

## Unverified (NEEDS_VERIFICATION) items
- **residence-permit-card-collection / residence-permit-card:** No card or personalisation fee was found. How renewed cards are handed over in Klagenfurt, and whether collection needs an appointment, is unknown.
- **bank-account:** The FMA Basiskonto pages returned 403, and the VZKG text could not be fetched from RIS. The fee cap and refusal grounds are not verified. Search snippets gave EUR 83.45 vs EUR 80 per year, which also conflict.
- **finanzonline-tax-id:** How a student gets a Steuernummer was not confirmed. Whether foreigners can get ID Austria (the BMF page mentions pre-registration with an Austrian passport or ID) was not confirmed either. The Klagenfurt Finanzamt address was not verified.
- **ua-accommodation-assistance:** The current Grundversorgung amounts for private accommodation (rent and food) were not found. A 2022 BMI FAQ (EUR 165 rent / EUR 260 food) is outdated and was not used. The current Carinthian document list is unknown.
- **ua-education:** The Ukrainian tuition-fee exemption is stated "until end of February 2026", and no extension was found. The BMFWF FAQ is partly from 2023. The University of Klagenfurt page (aau.at) was blocked by a bot check.
- **ua-family:** Where and how to apply for Familienbeihilfe and Kinderbetreuungsgeld was not verified. Only the 1 July 2026 entitlement is confirmed, from oesterreich.gv.at.
- **aufenthaltsbewilligung-application-form:** The exact form title and BMI download URL were not fetched.
- **enrolment-confirmation:** How to obtain it at AAU was not verified.
- **Klagenfurt-specific:** The AMS Klagenfurt and ÖGK Kärnten customer-service addresses were not verified.

## Outdated-looking official content
- klagenfurt.at Meldeservice names "Handysignatur oder Bürgerkarte" for online registration. The federal page names ID Austria / EU Login.
- The bmfwf.gv.at Ukraine FAQ has scholarship deadlines from 2023/24.
- The migration.gv.at 2015 student guide (found in search, not used) gives older work-hour limits (10 h for bachelor's students), an older fee and an older timing.

## Open questions for the orchestrator / authorities
- Does the Klagenfurt NAG appointment rule (from 4 Jan 2027) also apply to card collection?
- Which study year does the Magistrat Klagenfurt assess for the 16 ECTS (case law points to the last completed study year before expiry)?
- Was the Ukrainian Studienbeitrag exemption extended beyond February 2026? Ask BMFWF or AAU.
- What is the "EUR 42 for foreign documents such as a passport" mentioned by OeAD (likely a federal fee for first use of foreign documents)? It is not on the Klagenfurt Meldeservice page and needs a GebG source.
- What exactly is the military-obligation requirement (BMI, Oct 2026) for Ukrainians first registered after 4 Aug 2026? Which proof is accepted?

## Note on new 2026 rules found
- § 21 NAG has been in force in a new version since 07.08.2026 (BGBl. I Nr. 81/2026). § 21 Abs 2 Z 6 still allows in-country student applications.
- BMI: protection only for persons who fulfilled Ukrainian military obligations. Existing holders as of 4 Aug 2026 are exempt.
