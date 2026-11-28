import { test } from "node:test";
import assert from "node:assert/strict";
import { academicYearOf, computeStats, semesterKey, type CourseLike } from "../../src/lib/academic";
import { evaluateBenefit, type ProfileFacts } from "../../src/lib/benefits";
import { normalizeHtml, computeDiff, classifySignificance, isAllowedHost } from "../../src/lib/monitor-core";
import { demoCourses } from "../../src/lib/demo-data";
import { DEMO_ACCOUNTS } from "../../src/lib/demo-accounts";
import { DEMO_SOURCE_URL } from "../../src/lib/demo-setup";

const course = (o: Partial<CourseLike>): CourseLike => ({
  id: Math.random().toString(36),
  title: "c",
  code: null,
  ects: 6,
  grade: 2,
  status: "COMPLETED",
  semester: "2025W",
  recognized: false,
  source: "MANUAL",
  isDemo: false,
  ...o,
});

test("academic year mapping: winter + following summer", () => {
  assert.equal(academicYearOf("2025W"), "2025/26");
  assert.equal(academicYearOf("2026S"), "2025/26");
  assert.equal(academicYearOf("2026W"), "2026/27");
  assert.ok(semesterKey("2025W") < semesterKey("2026S"));
  assert.ok(semesterKey("2026S") < semesterKey("2026W"));
});

test("ECTS stats exclude failed courses and keep academic years separate", () => {
  const s = computeStats([
    course({ ects: 6, grade: 1, semester: "2024W" }),
    course({ ects: 6, grade: 5, semester: "2025S" }), // failed: not counted
    course({ ects: 4, grade: null, semester: "2025W", recognized: true }),
    course({ ects: 6, grade: null, status: "IN_PROGRESS", semester: "2026W" }),
  ]);
  assert.equal(s.completedEcts, 10);
  assert.equal(s.recognizedEcts, 4);
  assert.equal(s.inProgressEcts, 6);
  const y2425 = s.byAcademicYear.find((y) => y.year === "2024/25");
  const y2526 = s.byAcademicYear.find((y) => y.year === "2025/26");
  assert.equal(y2425?.completed, 6); // 2025S fail does not count for 2024/25
  assert.equal(y2526?.completed, 4);
  assert.equal(s.weightedAverage, 1); // recognised + ungraded courses excluded from average
});

const profile = (o: Partial<ProfileFacts> = {}): ProfileFacts => ({
  citizenshipGroup: "THIRD_COUNTRY",
  employment: "PART_TIME",
  financialDifficulty: false,
  consideringFreelance: false,
  residenceStatus: "STUDENT_PERMIT",
  ...o,
});

test("benefits: part-time worker sees tax refund as potentially relevant, never 'eligible'", () => {
  const r = evaluateBenefit({ slug: "arbeitnehmerveranlagung", verificationStatus: "VERIFIED", triggers: JSON.stringify({ employment: ["PART_TIME"] }), exclusions: "[]" }, profile());
  assert.equal(r.label, "POTENTIALLY_RELEVANT");
  assert.ok(r.reasons.some((x) => /part-time/.test(x)));
});

test("benefits: unverified items are always labelled needs verification", () => {
  const r = evaluateBenefit({ slug: "x", verificationStatus: "NEEDS_VERIFICATION", triggers: JSON.stringify({ financialDifficulty: true }), exclusions: "[]" }, profile({ financialDifficulty: true }));
  assert.equal(r.label, "NEEDS_VERIFICATION");
});

test("benefits: only sourced exclusions produce 'not eligible'", () => {
  const sourced = evaluateBenefit(
    { slug: "x", verificationStatus: "VERIFIED", triggers: "{}", exclusions: JSON.stringify([{ field: "citizenshipGroup", values: ["THIRD_COUNTRY"], reason: "r", sourceUrl: "https://www.stipendium.at" }]) },
    profile(),
  );
  assert.equal(sourced.label, "NOT_ELIGIBLE_CONFIRMED");
  const unsourced = evaluateBenefit(
    { slug: "x", verificationStatus: "VERIFIED", triggers: "{}", exclusions: JSON.stringify([{ field: "citizenshipGroup", values: ["THIRD_COUNTRY"], reason: "r" }]) },
    profile(),
  );
  assert.equal(unsourced.label, "CHECK_ELIGIBILITY");
});

test("monitor: HTML normalisation drops scripts, navigation and 'last updated' lines", () => {
  const html = `<html><nav>Menu Home</nav><main><h1>Meldezettel</h1><p>Within 3 days&nbsp;of moving in.</p><script>track()</script><p>Stand: 01.01.2026</p></main><footer>Impressum</footer></html>`;
  const text = normalizeHtml(html);
  assert.match(text, /Meldezettel/);
  assert.match(text, /Within 3 days of moving in\./);
  assert.doesNotMatch(text, /track|Menu|Impressum|Stand:/);
});

test("monitor: diff + significance", () => {
  const d = computeDiff("Fee: EUR 120\nIntro", "Fee: EUR 160\nIntro");
  assert.deepEqual(d.map((x) => x.type), ["removed", "added"]);
  assert.equal(classifySignificance(d), "MATERIAL");
  assert.equal(classifySignificance(computeDiff("Welcome to our page", "Welcome to this page")), "MINOR");
});

test("monitor: SSRF allow-list matches official domains only", () => {
  assert.ok(isAllowedHost("www.oesterreich.gv.at"));
  assert.ok(isAllowedHost("www.aau.at"));
  assert.ok(!isAllowedHost("gv.at.evil.example"));
  assert.ok(!isAllowedHost("evilgv.at"));
  assert.ok(!isAllowedHost("localhost"));
});

test("demo data is always flagged and uses non-routable identities", () => {
  assert.ok(demoCourses().every((c) => c.isDemo && c.source === "DEMO" && /demo/i.test(c.title)));
  assert.ok(Object.values(DEMO_ACCOUNTS).every((a) => a.email.endsWith(".invalid")));
  assert.ok(new URL(DEMO_SOURCE_URL).hostname.endsWith(".invalid"));
});
