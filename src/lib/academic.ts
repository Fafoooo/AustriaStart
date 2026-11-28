// Academic calculations. Pure functions — no legal conclusions are drawn here.

export type CourseLike = {
  id: string;
  title: string;
  code: string | null;
  ects: number;
  grade: number | null;
  status: string;
  semester: string;
  recognized: boolean;
  source: string;
  isDemo: boolean;
};

/** "2025W" → "2025/26", "2026S" → "2025/26" (Austrian academic year: winter + following summer). */
export function academicYearOf(semester: string): string {
  const m = /^(\d{4})([WS])$/.exec(semester);
  if (!m) return "Unknown";
  const year = Number(m[1]);
  const start = m[2] === "W" ? year : year - 1;
  return `${start}/${String((start + 1) % 100).padStart(2, "0")}`;
}

export function semesterLabel(semester: string): string {
  const m = /^(\d{4})([WS])$/.exec(semester);
  if (!m) return semester;
  return m[2] === "W"
    ? `Winter ${m[1]}/${String((Number(m[1]) + 1) % 100).padStart(2, "0")}`
    : `Summer ${m[1]}`;
}

/** Semester order key: 2025W < 2026S < 2026W. */
export function semesterKey(semester: string): number {
  const m = /^(\d{4})([WS])$/.exec(semester);
  if (!m) return 0;
  return Number(m[1]) * 10 + (m[2] === "S" ? 3 : 9);
}

/** Current academic year by date. Winter semester starts 1 October. */
export function currentAcademicYear(now = new Date()): string {
  const y = now.getFullYear();
  const start = now.getMonth() >= 9 ? y : y - 1;
  return `${start}/${String((start + 1) % 100).padStart(2, "0")}`;
}

export function previousAcademicYear(now = new Date()): string {
  const [start] = currentAcademicYear(now).split("/");
  const s = Number(start) - 1;
  return `${s}/${String((s + 1) % 100).padStart(2, "0")}`;
}

export function currentSemesterCode(now = new Date()): string {
  const y = now.getFullYear();
  const m = now.getMonth();
  if (m >= 9) return `${y}W`;
  if (m >= 2) return `${y}S`;
  return `${y - 1}W`;
}

export const GRADE_LABELS: Record<number, string> = {
  1: "Sehr gut (1)",
  2: "Gut (2)",
  3: "Befriedigend (3)",
  4: "Genügend (4)",
  5: "Nicht genügend (5)",
};

export type AcademicStats = {
  completedEcts: number;
  recognizedEcts: number;
  inProgressEcts: number;
  plannedEcts: number;
  completedCourses: number;
  inProgressCourses: number;
  weightedAverage: number | null;
  bySemester: { semester: string; completed: number; inProgress: number }[];
  byAcademicYear: { year: string; completed: number; recognized: number; inProgress: number }[];
  hasDemoData: boolean;
};

export function computeStats(courses: CourseLike[]): AcademicStats {
  const passed = (c: CourseLike) => c.status === "COMPLETED" && (c.grade === null || c.grade <= 4);
  const completed = courses.filter(passed);
  const inProgress = courses.filter((c) => c.status === "IN_PROGRESS");
  const planned = courses.filter((c) => c.status === "PLANNED");

  const graded = completed.filter((c) => c.grade !== null && !c.recognized);
  const gradedEcts = graded.reduce((s, c) => s + c.ects, 0);
  const weightedAverage =
    gradedEcts > 0
      ? Math.round((graded.reduce((s, c) => s + (c.grade ?? 0) * c.ects, 0) / gradedEcts) * 100) / 100
      : null;

  const semMap = new Map<string, { completed: number; inProgress: number }>();
  const yearMap = new Map<string, { completed: number; recognized: number; inProgress: number }>();
  for (const c of courses) {
    const sem = semMap.get(c.semester) ?? { completed: 0, inProgress: 0 };
    const yr = academicYearOf(c.semester);
    const year = yearMap.get(yr) ?? { completed: 0, recognized: 0, inProgress: 0 };
    if (passed(c)) {
      sem.completed += c.ects;
      year.completed += c.ects;
      if (c.recognized) year.recognized += c.ects;
    } else if (c.status === "IN_PROGRESS") {
      sem.inProgress += c.ects;
      year.inProgress += c.ects;
    }
    semMap.set(c.semester, sem);
    yearMap.set(yr, year);
  }

  return {
    completedEcts: sum(completed),
    recognizedEcts: sum(completed.filter((c) => c.recognized)),
    inProgressEcts: sum(inProgress),
    plannedEcts: sum(planned),
    completedCourses: completed.length,
    inProgressCourses: inProgress.length,
    weightedAverage,
    bySemester: [...semMap.entries()]
      .sort((a, b) => semesterKey(a[0]) - semesterKey(b[0]))
      .map(([semester, v]) => ({ semester, ...v })),
    byAcademicYear: [...yearMap.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([year, v]) => ({ year, ...v })),
    hasDemoData: courses.some((c) => c.isDemo),
  };
}

function sum(list: CourseLike[]): number {
  return Math.round(list.reduce((s, c) => s + c.ects, 0) * 10) / 10;
}
