// DEMO DATA — simulated academic records for the fictional demo student.
// These are NOT real University of Klagenfurt courses or records.

export function demoCourses() {
  const rows: [string, string, number, number | null, string, string, boolean?][] = [
    // [code, title, ects, grade, status, semester, recognized]
    ["DEMO-101", "Foundations of Data Science (demo)", 6, 2, "COMPLETED", "2024W"],
    ["DEMO-102", "Algorithms and Complexity (demo)", 6, 3, "COMPLETED", "2024W"],
    ["DEMO-103", "Academic Writing in English (demo)", 4, 1, "COMPLETED", "2024W"],
    ["DEMO-104", "German A2 for International Students (demo)", 4, null, "COMPLETED", "2024W"],
    ["DEMO-R01", "Statistics — recognised from previous degree (demo)", 6, null, "COMPLETED", "2024W", true],
    ["DEMO-201", "Machine Learning (demo)", 6, 2, "COMPLETED", "2025S"],
    ["DEMO-202", "Distributed Systems (demo)", 6, 4, "COMPLETED", "2025S"],
    ["DEMO-203", "Research Seminar (demo)", 4, 1, "COMPLETED", "2025S"],
    ["DEMO-204", "Information Retrieval (demo)", 6, 5, "COMPLETED", "2025S"],
    ["DEMO-301", "Deep Learning (demo)", 6, 2, "COMPLETED", "2025W"],
    ["DEMO-302", "Software Project Management (demo)", 6, 1, "COMPLETED", "2025W"],
    ["DEMO-303", "Human-Computer Interaction (demo)", 4, 2, "COMPLETED", "2025W"],
    ["DEMO-401", "Cloud Computing (demo)", 6, 3, "COMPLETED", "2026S"],
    ["DEMO-402", "Ethics in AI (demo)", 2, 1, "COMPLETED", "2026S"],
    ["DEMO-501", "Master's Seminar (demo)", 6, null, "IN_PROGRESS", "2026W"],
    ["DEMO-502", "Natural Language Processing (demo)", 6, null, "IN_PROGRESS", "2026W"],
    ["DEMO-503", "Advanced Topics in Security (demo)", 6, null, "IN_PROGRESS", "2026W"],
    ["DEMO-504", "German B1 (demo)", 4, null, "IN_PROGRESS", "2026W"],
    ["DEMO-600", "Master's Thesis (demo)", 30, null, "PLANNED", "2027S"],
  ];
  return rows.map(([code, title, ects, grade, status, semester, recognized]) => ({
    code,
    title,
    ects,
    grade,
    status,
    semester,
    recognized: Boolean(recognized),
    source: "DEMO",
    isDemo: true,
  }));
}
