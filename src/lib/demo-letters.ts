// DEMO DATA: four fictional letters for trying the document explainer without real documents.
// All names, numbers and addresses are invented; emails use the reserved ".invalid" TLD.
// No server-only imports: also used by the unit tests and scripts/make-demo-letters.ts.
import type { DocumentAnalysis } from "./documents-core";

export type DemoLetter = { key: string; label: string; filename: string; lines: string[]; analysis: DocumentAnalysis };

export const DEMO_LETTERS: DemoLetter[] = [
  {
    key: "university",
    label: "University letter",
    filename: "DEMO-university-missing-document.pdf",
    lines: [
      "DEMO DATA - fictional letter, not a real document",
      "Universitaet Klagenfurt - Studienabteilung (DEMO)",
      "studienabteilung@demo.austriastart.invalid",
      "",
      "Klagenfurt, 20 November 2026",
      "Re: Admission to the Master's programme - missing document",
      "",
      "Dear Ms Sofia Demo,",
      "",
      "your admission file is incomplete. We have not yet received a certified",
      "copy of your Bachelor's degree certificate with a German or English translation.",
      "Please submit the missing document by 15 December 2026 via the online portal",
      "or in person at the Admissions Office.",
      "If the document is not received in time, your admission may be revoked.",
      "",
      "Kind regards, Admissions Office (DEMO)",
    ],
    analysis: {
      documentType: "University letter: missing document for admission",
      sender: "University of Klagenfurt, Admissions Office (DEMO)",
      summary:
        "Your admission file is incomplete: the university is still waiting for a certified copy of your Bachelor's degree certificate with a translation. Without it your admission may be revoked.",
      requiredActions: ["Submit a certified copy of your Bachelor's degree certificate", "Add a German or English translation of the certificate"],
      deadline: { date: "2026-12-15", quote: "Please submit the missing document by 15 December 2026 via the online portal or in person at the Admissions Office." },
      nextSteps: ["Get a certified copy (Beglaubigung) of the certificate", "Order a certified translation if it is not in German or English", "Upload it in the university portal and keep the confirmation"],
      relatedGuideSlug: null,
    },
  },
  {
    key: "magistrat",
    label: "Magistrat Klagenfurt",
    filename: "DEMO-magistrat-residence-permit.pdf",
    lines: [
      "DEMO DATA - fictional letter, not a real document",
      "Magistrat der Landeshauptstadt Klagenfurt (DEMO)",
      "Niederlassung und Aufenthalt - nag@demo.austriastart.invalid",
      "",
      "Klagenfurt, 18 November 2026 - GZ: DEMO-NAG-2026-0001",
      "Verbesserungsauftrag / Request for additional documents",
      "",
      "In your application for the renewal of your residence permit",
      "(Aufenthaltsbewilligung Student) the following documents are missing:",
      "- proof of study success (Studienerfolgsnachweis) for the last academic year",
      "- proof of health insurance covering all risks",
      "Please submit these documents within two weeks, at the latest by 4 December 2026.",
      "Otherwise the application may be rejected (Zurueckweisung).",
      "",
      "Magistrat Klagenfurt (DEMO)",
    ],
    analysis: {
      documentType: "Magistrat: request for missing documents (residence permit renewal)",
      sender: "Magistrat Klagenfurt, Residence and Settlement (NAG) (DEMO)",
      summary:
        "The authority is processing your residence permit renewal and needs two more documents. If you do not send them in time, the application may be rejected.",
      requiredActions: ["Send your proof of study success (Studienerfolgsnachweis) for the last academic year", "Send proof of health insurance covering all risks"],
      deadline: { date: "2026-12-04", quote: "Please submit these documents within two weeks, at the latest by 4 December 2026." },
      nextSteps: ["Download the Studienerfolgsnachweis from the university portal", "Ask your insurer for a confirmation of cover", "Submit both and quote the file number (GZ)"],
      relatedGuideSlug: "residence-permit-renewal",
    },
  },
  {
    key: "oegk",
    label: "ÖGK insurance",
    filename: "DEMO-oegk-self-insurance.pdf",
    lines: [
      "DEMO DATA - fictional letter, not a real document",
      "Oesterreichische Gesundheitskasse - Landesstelle Kaernten (DEMO)",
      "",
      "Klagenfurt, 12 November 2026",
      "Self-insurance for students (Studentische Selbstversicherung)",
      "",
      "Dear Ms Olena Demo,",
      "",
      "we have received your application for student self-insurance.",
      "To complete it we need a confirmation of enrolment for the winter semester 2026/27",
      "(Studienbestaetigung). The monthly contribution will be collected by direct debit.",
      "Please send the confirmation of enrolment by 30 November 2026.",
      "",
      "OeGK Kaernten (DEMO)",
    ],
    analysis: {
      documentType: "Health insurance (ÖGK): document needed for student self-insurance",
      sender: "Austrian Health Insurance Fund (ÖGK), Carinthia (DEMO)",
      summary:
        "ÖGK received your application for student self-insurance and needs your confirmation of enrolment for the winter semester before it can be completed. The contribution is paid monthly by direct debit.",
      requiredActions: ["Send your confirmation of enrolment (Studienbestätigung) for winter semester 2026/27"],
      deadline: { date: "2026-11-30", quote: "Please send the confirmation of enrolment by 30 November 2026." },
      nextSteps: ["Download the Studienbestätigung from the university portal", "Send it to ÖGK and keep proof of sending"],
      relatedGuideSlug: "health-insurance",
    },
  },
  {
    key: "employer",
    label: "Work contract",
    filename: "DEMO-employment-contract.pdf",
    lines: [
      "DEMO DATA - fictional document, not a real contract",
      "Dienstvertrag / Employment contract (DEMO)",
      "Employer: Beispiel Cafe GmbH (DEMO), Klagenfurt",
      "Employee: Sofia Demo",
      "",
      "Start of employment: 1 December 2026",
      "Working time: 10 hours per week (part-time, geringfuegig)",
      "Monthly gross salary: EUR 480",
      "Notice period: 2 weeks",
      "The employee confirms that she will inform the employer about her residence title.",
      "",
      "Signatures: Employer (DEMO) / Employee (DEMO)",
    ],
    analysis: {
      documentType: "Employment contract (part-time, marginal employment)",
      sender: "Beispiel Café GmbH (DEMO)",
      summary:
        "A part-time contract for 10 hours per week starting on 1 December 2026, EUR 480 gross per month, with a two-week notice period. You must tell the employer about your residence title.",
      requiredActions: ["Tell the employer about your residence title before you start"],
      deadline: null,
      nextSteps: ["Check whether you need permission to work with your residence title", "Keep a signed copy of the contract", "Later, check if you can get a tax refund (Arbeitnehmerveranlagung)"],
      relatedGuideSlug: "working-while-studying",
    },
  },
];

export function demoLetter(key: string): DemoLetter | null {
  return DEMO_LETTERS.find((l) => l.key === key) ?? null;
}

/** Minimal one-page PDF (Helvetica, WinAnsi) with the letter's lines. */
export function demoLetterPdf(letter: DemoLetter): Buffer {
  const esc = (s: string) =>
    Array.from(s)
      .map((ch) => {
        const c = ch.charCodeAt(0);
        if (ch === "(" || ch === ")" || ch === "\\") return `\\${ch}`;
        if (c > 126 && c < 256) return `\\${c.toString(8).padStart(3, "0")}`;
        return c > 255 ? "?" : ch;
      })
      .join("");
  const body = ["BT", "/F1 11 Tf", "14 TL", "60 780 Td", ...letter.lines.map((l) => `(${esc(l)}) Tj T*`), "ET"].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(body, "latin1")} >>\nstream\n${body}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(Buffer.byteLength(pdf, "latin1"));
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf, "latin1");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}
