// Writes the four fictional DEMO letters as PDFs (for uploading by hand in a demo).
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DEMO_LETTERS, demoLetterPdf } from "../src/lib/demo-letters";

const dir = path.join("docs", "demo-letters");
mkdirSync(dir, { recursive: true });
for (const l of DEMO_LETTERS) writeFileSync(path.join(dir, l.filename), demoLetterPdf(l));
console.log(`Wrote ${DEMO_LETTERS.length} DEMO letters to ${dir}`);
