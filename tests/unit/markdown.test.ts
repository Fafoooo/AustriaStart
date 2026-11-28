import { test } from "node:test";
import assert from "node:assert/strict";
import * as React from "react";
import type { ReactElement } from "react";

// tsx compiles the component with the classic JSX runtime here, which needs React in scope.
(globalThis as unknown as { React: typeof React }).React = React;

// Gemini-style answer: headings, paragraphs and several lists interleaved (the case that
// produced "two children with the same key" in the floating assistant).
const ANSWER = [
  "### Direct answer",
  "You need **16 ECTS** per study year [S1].",
  "",
  "### What you need",
  "* Passport [S1]",
  "* **Proof of study success (*Studienerfolgsnachweis*):** 16 ECTS [S1]",
  "Email `nag@klagenfurt.at` first.",
  "1. Book an appointment",
  "2. Submit the application",
  "> Information, not legal advice.",
  "- Fee: EUR 218",
  "- Deadline: before expiry",
  "### Next step",
  "Request your appointment.",
].join("\n");

test("markdown blocks get unique keys when lists, headings and paragraphs mix", async () => {
  const { Markdown } = await import("../../src/components/markdown");
  const root = Markdown({ text: ANSWER, citeHref: (id) => `#${id}` }) as ReactElement<{ children: ReactElement[] }>;
  const blocks = React.Children.toArray(root.props.children) as ReactElement[];
  const keys = blocks.map((b) => String(b.key));
  assert.equal(new Set(keys).size, keys.length, `duplicate keys: ${keys.join(", ")}`);
  const types = blocks.map((b) => b.type);
  assert.deepEqual(types, ["h3", "p", "h3", "ul", "p", "ol", "p", "ul", "h3", "p"]);
});
