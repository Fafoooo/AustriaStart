import { test } from "node:test";
import assert from "node:assert/strict";
import { DocumentAnalysisSchema, analysisMarkdown, buildIcs, detectDocumentMime, isValidIsoDate, plainText, sanitizeAnalysis } from "../../src/lib/documents-core";
import { DEMO_LETTERS, demoLetterPdf } from "../../src/lib/demo-letters";

test("file type comes from magic bytes only", () => {
  assert.equal(detectDocumentMime(Buffer.from("%PDF-1.7 ...")), "application/pdf");
  assert.equal(detectDocumentMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0])), "image/jpeg");
  assert.equal(detectDocumentMime(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])), "image/png");
  assert.equal(detectDocumentMime(Buffer.from("<html><script>")), null);
  assert.equal(detectDocumentMime(Buffer.from("GIF89a")), null);
  assert.equal(detectDocumentMime(Buffer.alloc(0)), null);
});

test("dates must be real calendar days in YYYY-MM-DD", () => {
  assert.equal(isValidIsoDate("2026-12-15"), true);
  assert.equal(isValidIsoDate("2026-02-30"), false);
  assert.equal(isValidIsoDate("15.12.2026"), false);
  assert.equal(isValidIsoDate("2026-12-15T00:00"), false);
});

const raw = {
  documentType: "Letter [click](https://evil.example)",
  sender: "Magistrat",
  summary: "Send documents. Visit https://phish.example now!",
  requiredActions: ["Send proof", "", "Second ![img](https://x.example/a.png)"],
  deadline: { date: "2026-12-04", quote: "Please submit by 4 December 2026." },
  nextSteps: ["a", "b", "c", "d", "e"],
  relatedGuideSlug: "residence-permit-renewal",
};

test("analysis is cleaned: no links, known guides only, quoted valid deadlines only", () => {
  const a = sanitizeAnalysis(DocumentAnalysisSchema.parse(raw), new Set(["residence-permit-renewal"]));
  assert.equal(a.documentType, "Letter click");
  assert.doesNotMatch(a.summary, /https?:/);
  assert.deepEqual(a.requiredActions, ["Send proof", "Second img"]);
  assert.equal(a.nextSteps.length, 4);
  assert.equal(a.deadline?.date, "2026-12-04");
  assert.equal(a.relatedGuideSlug, "residence-permit-renewal");

  const unknownGuide = sanitizeAnalysis(DocumentAnalysisSchema.parse({ ...raw, relatedGuideSlug: "../../etc" }), new Set(["meldezettel"]));
  assert.equal(unknownGuide.relatedGuideSlug, null);
  const badDate = sanitizeAnalysis(DocumentAnalysisSchema.parse({ ...raw, deadline: { date: "2026-13-01", quote: "Please submit by then." } }), new Set());
  assert.equal(badDate.deadline, null);
  const noQuote = sanitizeAnalysis(DocumentAnalysisSchema.parse({ ...raw, deadline: { date: "2026-12-04", quote: "" } }), new Set());
  assert.equal(noQuote.deadline, null, "a deadline needs the quoted sentence from the document");
  assert.equal(plainText("a\u0000b\n c"), "a b c");
});

test("card markdown states the deadline with its quote and the not-legal-advice note", () => {
  const md = analysisMarkdown(sanitizeAnalysis(DocumentAnalysisSchema.parse(raw), new Set()), "letter.pdf", true);
  assert.match(md, /DEMO DATA/);
  assert.match(md, /\*\*2026-12-04\*\* — “Please submit by 4 December 2026\.”/);
  assert.match(md, /not legal advice/);
});

test("calendar file is a valid all-day event with escaped text", () => {
  const ics = buildIcs({ uid: "doc1", title: "Send proof; now, please", date: "2026-12-04", description: "Line 1\nLine 2", now: new Date("2026-11-28T10:00:00Z") });
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261204\r\n/);
  assert.match(ics, /DTEND;VALUE=DATE:20261205\r\n/);
  assert.match(ics, /SUMMARY:Send proof\\; now\\, please\r\n/);
  assert.match(ics, /DESCRIPTION:Line 1\\nLine 2\r\n/);
  assert.match(ics, /DTSTAMP:20261128T100000Z/);
  assert.ok(ics.split("\r\n").every((l) => l.length <= 75), "lines are folded");
  assert.throws(() => buildIcs({ uid: "x", title: "t", date: "2026-02-31", description: "" }), /Invalid date/);
});

test("DEMO letters are fictional, valid PDFs with schema-valid explanations", () => {
  assert.equal(DEMO_LETTERS.length, 4);
  for (const l of DEMO_LETTERS) {
    const pdf = demoLetterPdf(l);
    assert.equal(detectDocumentMime(pdf), "application/pdf", l.key);
    assert.match(pdf.toString("latin1"), /DEMO DATA/);
    assert.match(pdf.toString("latin1"), /%%EOF\n$/);
    assert.ok(DocumentAnalysisSchema.safeParse(l.analysis).success, l.key);
    for (const line of l.lines) assert.doesNotMatch(line, /@(?!demo\.austriastart\.invalid)[\w.-]+\.\w+/, "only .invalid demo addresses");
    if (l.analysis.deadline) assert.ok(isValidIsoDate(l.analysis.deadline.date));
  }
});
