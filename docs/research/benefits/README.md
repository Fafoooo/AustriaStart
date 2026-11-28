# Benefits and employment research: open items

Last verified: 2026-11-27. Data files: `docs/research/data/benefits.json` (14 benefits) and `docs/research/data/guides-employment.json` (7 guides).

## Unverified (NEEDS_VERIFICATION)
- **AAU Klagenfurt (aau.at):** bot protection (CrowdSec) blocked every fetch, including the PDF of the AAU tuition refund call for third-country students. Nothing AAU-specific is verified: no social or emergency fund, no AAU exemption grounds, no refund deadlines, no refund amounts. This affects `university-emergency-assistance` and part of `tuition-fee-rules-and-refund`.
- **Studienbeitrag refund deadlines:** oesterreich.gv.at gives no deadlines.
- **Kärntner Linien ticket prices:** the student monthly and semester ticket prices are in a tariff annex or the webshop and were not extracted. The product pages load their content with JavaScript.
- **Kulturpass Kärnten:** it exists, issued through the Kärntner Armutsnetzwerk. The Carinthian page does not say whether students qualify. Some other Länder exclude students, but that is not confirmed for Carinthia.
- **ÖH Klagenfurt local social fund:** not found. Only the national ÖH Sozialfonds is verified, and it is a semi-official source.
- **Familienbeihilfe:** the source does not say whether the "Aufenthaltsbewilligung Student" counts as a § 8 / § 9 NAG title. No amounts were recorded.
- **Werbungskosten:** the BMF overview does not say whether students' own study or tuition costs are deductible.
- **Payslip contents:** no official page describing payslip contents or claim deadlines (Verfallsfristen) was fetched.
- **Remote work for a foreign employer:**
  - Non-EU employers fall under bilateral social security agreements, which were not checked.
  - Whether third-country students need an Austrian work permit for remote work for a foreign employer is not verified.
  - The ÖGK statement on employee self-registration (§ 35 Abs 4 lit b, § 53 Abs 3 lit b ASVG) comes from an ÖGK Ukraine FAQ dated 2025.
- **AMS UGP:** the AMS page does not cover eligibility of third-country nationals or students. It gives no amounts.
- **SV-Bonus 2026:** oesterreich.gv.at gives EUR 804. The page does not make clear whether that is the total cap or the extra amount.

## Conflicts (CONFLICTING_SOURCES)
- **Student ticket age limit:** the Kärntner Linien tariff rules (Version 2026.1, valid from 1.4.2026) say students must be **under 24** at the start of the semester. A product page published 08.09.2026 is titled **"Semesterticket U 26"**, so the limit may have been raised. Check with the Kundenbüro.
- **Mandatory internship notice to AMS:** oesterreich.gv.at (updated 01.01.2026) says **3 weeks** before the start. USP (updated 01.01.2025) says **2 weeks**.
- **Telearbeitspauschale:**
  - The oesterreich.gv.at and USP telework pages (both updated 01.01.2026) do not mention that it is abolished.
  - The USP 2027 payroll news (updated 23.10.2026) and the Budgetbegleitgesetz 2027-2028 (BGBl. I Nr. 62/2026) say it ends from 2027.
  - The data treats the allowance as valid through 2026 and abolished from 2027.
- **Studienbeihilfe amounts:** oesterreich.gv.at still shows the 2024 figure (max EUR 1,072/month). The data uses the stipendium.at components for 2026/27.

## Notes
- All amounts in the data include the year they apply to. The KlimaTicket Ö prices are recorded as listed on 2026-11-27, because the page does not state which year the price list applies to.
- ÖH sources are semi-official and labelled as such.
