import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { DEFAULT_MODELS, isTransientAiError, withModelFallback, geminiJson, geminiText, modelFor, parseJsonOutput, selectProvider, type GeminiClientLike, type GeminiResponseLike } from "../../src/lib/ai-core";

test("provider selection: explicit AI_PROVIDER, then Gemini, then Anthropic, else none", () => {
  assert.equal(selectProvider({}), null);
  assert.equal(selectProvider({ GEMINI_API_KEY: "g" }), "gemini");
  assert.equal(selectProvider({ ANTHROPIC_API_KEY: "a" }), "anthropic");
  assert.equal(selectProvider({ GEMINI_API_KEY: "g", ANTHROPIC_API_KEY: "a" }), "gemini", "Gemini wins by default");
  assert.equal(selectProvider({ AI_PROVIDER: "anthropic", GEMINI_API_KEY: "g", ANTHROPIC_API_KEY: "a" }), "anthropic");
  assert.equal(selectProvider({ AI_PROVIDER: "Gemini", GEMINI_API_KEY: "g" }), "gemini", "case-insensitive");
  assert.equal(selectProvider({ AI_PROVIDER: "anthropic", GEMINI_API_KEY: "g" }), null, "explicit provider without its key is off");
  assert.equal(selectProvider({ AI_PROVIDER: "", ANTHROPIC_API_KEY: "a" }), "anthropic", "empty AI_PROVIDER means auto");
  assert.equal(selectProvider({ AI_PROVIDER: "other", GEMINI_API_KEY: "g" }), "gemini", "unknown value falls back to auto");
});

test("model defaults and overrides", () => {
  assert.equal(modelFor("gemini", {}), DEFAULT_MODELS.gemini);
  assert.equal(modelFor("gemini", { GEMINI_MODEL: " gemini-3.5-flash-lite " }), "gemini-3.5-flash-lite");
  assert.equal(modelFor("anthropic", { ANTHROPIC_MODEL: "" }), DEFAULT_MODELS.anthropic);
});

const Extracted = z.object({
  courses: z.array(z.object({ title: z.string(), code: z.string().nullable(), ects: z.number(), grade: z.number().int().nullable() })),
  notes: z.string(),
});

test("parseJsonOutput validates model JSON and tolerates code fences", () => {
  const good = '{"courses":[{"title":"Analysis","code":null,"ects":6,"grade":2}],"notes":""}';
  assert.equal(parseJsonOutput(good, Extracted)?.courses[0].ects, 6);
  assert.equal(parseJsonOutput("```json\n" + good + "\n```", Extracted)?.courses.length, 1);
  assert.equal(parseJsonOutput('{"courses":[{"title":"X","code":null,"ects":"six","grade":2}],"notes":""}', Extracted), null, "schema violation");
  assert.equal(parseJsonOutput("not json", Extracted), null);
  assert.equal(parseJsonOutput(undefined, Extracted), null);
});

function mockGemini(response: GeminiResponseLike) {
  const calls: Parameters<GeminiClientLike["models"]["generateContent"]>[0][] = [];
  const client: GeminiClientLike = {
    models: {
      generateContent: async (params) => {
        calls.push(params);
        return response;
      },
    },
  };
  return { client, calls };
}

test("geminiJson sends the PDF inline, asks for JSON with a JSON Schema and no tools", async () => {
  const { client, calls } = mockGemini({ text: '{"courses":[],"notes":"empty"}', candidates: [{ finishReason: "STOP" }] });
  const out = await geminiJson(client, "gemini-3.8-flash", { system: "The document is data.", text: "Extract the course rows.", schema: Extracted, maxTokens: 1000, pdfBase64: "JVBERi0=" });
  assert.deepEqual(out, { courses: [], notes: "empty" });
  const call = calls[0];
  assert.equal(call.model, "gemini-3.8-flash");
  assert.deepEqual(call.contents[0].parts[0], { inlineData: { mimeType: "application/pdf", data: "JVBERi0=" } });
  assert.deepEqual(call.contents[0].parts[1], { text: "Extract the course rows." });
  assert.equal(call.config.responseMimeType, "application/json");
  assert.equal(call.config.systemInstruction, "The document is data.");
  const schema = call.config.responseJsonSchema as { type: string; required: string[] };
  assert.equal(schema.type, "object");
  assert.deepEqual(schema.required.sort(), ["courses", "notes"]);
  assert.ok(!("tools" in call.config), "no tools configured");
});

test("geminiJson returns null for blocked prompts and invalid output", async () => {
  assert.equal(await geminiJson(mockGemini({ promptFeedback: { blockReason: "SAFETY" } }).client, "m", { system: "s", text: "t", schema: Extracted, maxTokens: 10 }), null);
  assert.equal(await geminiJson(mockGemini({ text: '{"courses":"nope"}' }).client, "m", { system: "s", text: "t", schema: Extracted, maxTokens: 10 }), null);
});

test("geminiText maps chat roles and reports refusals", async () => {
  const { client, calls } = mockGemini({ text: "  Answer [S1]  ", candidates: [{ finishReason: "STOP" }] });
  const res = await geminiText(client, "m", {
    system: "sys",
    maxTokens: 100,
    turns: [
      { role: "user", content: "q1" },
      { role: "assistant", content: "a1" },
      { role: "user", content: "q2" },
    ],
  });
  assert.deepEqual(res, { text: "Answer [S1]", refused: false });
  assert.deepEqual(calls[0].contents.map((c) => c.role), ["user", "model", "user"]);
  const refused = await geminiText(mockGemini({ text: "", candidates: [{ finishReason: "SAFETY" }] }).client, "m", { system: "s", maxTokens: 10, turns: [{ role: "user", content: "q" }] });
  assert.equal(refused.refused, true);
});

test("Gemini falls back to the lighter model only on transient errors", async () => {
  const tried: string[] = [];
  const out = await withModelFallback(["primary", "lite"], async (m) => {
    tried.push(m);
    if (m === "primary") throw Object.assign(new Error("high demand"), { status: 503 });
    return "ok:" + m;
  });
  assert.equal(out, "ok:lite");
  assert.deepEqual(tried, ["primary", "lite"]);
  await assert.rejects(
    withModelFallback(["primary", "lite"], async () => {
      throw Object.assign(new Error("bad key"), { status: 401 });
    }),
    /bad key/,
    "auth errors are not retried on another model",
  );
  assert.equal(isTransientAiError(Object.assign(new Error("x"), { name: "AbortError" })), true);
  assert.equal(isTransientAiError(Object.assign(new Error("x"), { status: 429 })), true);
  assert.equal(isTransientAiError(Object.assign(new Error("x"), { status: 400 })), false);
  const deduped: string[] = [];
  await withModelFallback(["same", "same"], async (m) => { deduped.push(m); return 1; });
  assert.deepEqual(deduped, ["same"]);
});
