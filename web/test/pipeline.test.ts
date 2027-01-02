import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { runMode } from "../lib/engine/pipeline";
import { redactPii } from "../lib/engine/pii";
import { parseUpload, parseWhatsApp, applyUploaderConsent } from "../lib/ingest/parsers";
import { retrieveMemories } from "../lib/memory/retrieve";
import { gatePromotion } from "../lib/memory/reflect";
import { compileMindOs } from "../lib/engine/compile";
import { extractAll } from "../lib/engine/extract";
import { ingestDenoise } from "../lib/engine/ingest";
import { PRECEDENCE } from "../lib/brand";
import type { MemoryRecord } from "../lib/engine/types";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

function loadFixture(id: string) {
  const dir = join(root, "fixtures", id);
  const expected = JSON.parse(readFileSync(join(dir, "expected.json"), "utf8")) as {
    mode: string;
    input_files: string[];
    must_contain: string[];
    must_not_contain: string[];
    expected_status?: string;
  };
  const input = expected.input_files.map((name) => readFileSync(join(dir, name), "utf8")).join("\n");
  return { expected, input };
}

function assertContract(id: string) {
  const { expected, input } = loadFixture(id);
  const output = runMode(expected.mode, input);
  const raw = JSON.stringify(output);
  for (const needle of expected.must_contain) {
    assert.ok(raw.includes(needle), `${id} missing ${needle}`);
  }
  for (const needle of expected.must_not_contain) {
    assert.ok(!raw.includes(needle), `${id} leaked ${needle}`);
  }
  if (expected.mode === "INGEST_DENOISE" && expected.expected_status) {
    assert.equal((output as { status: string }).status, expected.expected_status);
  }
}

test("ingest fixtures", () => {
  for (const id of [
    "ingest_denoise/synthetic_pii",
    "ingest_denoise/split_line_pii",
    "ingest_denoise/base64_pii",
    "ingest_denoise/noisy_transcript",
    "ingest_denoise/timestamped_whatsapp_noise",
    "ingest_denoise/long_noise_lines",
    "ingest_denoise/prompt_injection",
    "ingest_denoise/insufficient_signals",
  ]) {
    assertContract(id);
  }
});

test("extract and heal fixtures", () => {
  for (const id of [
    "extract_phase_1/from_ready_clusters",
    "extract_phase_1/contradictory_memory",
    "extract_phase_2/from_phase_1",
    "self_heal_diff/overconfident_memory",
  ]) {
    assertContract(id);
  }
});

test("timestamped WhatsApp noise is dropped in ingest", () => {
  const text = readFileSync(
    join(root, "fixtures/ingest_denoise/timestamped_whatsapp_noise/input.txt"),
    "utf8",
  );
  const out = ingestDenoise(text);
  const clustered = JSON.stringify(out.clusters);
  assert.equal(out.status, "READY");
  assert.ok(!clustered.includes("<Media omitted>"));
  assert.ok(!clustered.includes("[12/31/26, 9:02:01 AM] Jordan Hale-Test: ok"));
  assert.ok(!clustered.includes("[12/31/26, 9:02:02 AM] Jordan Hale-Test: thanks"));
  assert.ok(clustered.includes("Never use hype language"));
});

test("long noise lines do not turn sparse transcripts READY", () => {
  const text = readFileSync(
    join(root, "fixtures/ingest_denoise/long_noise_lines/input.txt"),
    "utf8",
  );
  const out = ingestDenoise(text);
  const clustered = JSON.stringify(out.clusters);
  assert.equal(out.status, "INSUFFICIENT_DATA");
  assert.ok(clustered.includes("Never use hype language"));
  assert.ok(clustered.includes("keep always-on modules under 400 words"));
  assert.ok(clustered.includes("insert a missing-evidence tag"));
  assert.ok(clustered.includes("TypeScript agent toolkit"));
  assert.ok(!clustered.includes("lol lol lol lol lol lol lol lol lol lol"));
  assert.ok(!clustered.includes("[2026-12-31, 09:02:01] Jordan Hale-Test: ok"));
  assert.ok(!clustered.includes("[2026-12-31, 09:02:01] Jordan Hale-Test: thanks"));
  assert.ok(!clustered.includes("on my way there now, see you soon"));
  assert.ok(!clustered.includes("voice message omitted because the clip is short"));
  assert.ok(!clustered.includes("👍👍👍👍👍👍👍👍👍👍👍👍👍👍👍"));
  assert.ok(!clustered.includes("Messages and calls are end-to-end encrypted"));
});

test("split-line PII fragments do not survive", () => {
  const text = readFileSync(join(root, "fixtures/ingest_denoise/split_line_pii/input.txt"), "utf8");
  const out = redactPii(text).text;
  assert.ok(!out.includes("SYNTHETIC_API_KEY_"));
  assert.ok(!out.includes("mira.chen+ops@"));
  assert.ok(!out.includes("GB82WEST1234"));
});

test("WhatsApp consent discards others", () => {
  const text = readFileSync(join(root, "web/public/samples/whatsapp.txt"), "utf8");
  const parsed = applyUploaderConsent(parseWhatsApp(text), "Ada Vale");
  assert.ok(parsed.messages.every((m) => m.speaker === "Ada Vale"));
  assert.ok(!parsed.messages.some((m) => /sk-other-person-secret/.test(m.text)));
});

test("encrypted WhatsApp backups are refused", () => {
  const parsed = parseUpload("msgstore.db.crypt14", "WhatsApp Crypt14");
  assert.ok(parsed.error);
});

test("Messenger and ChatGPT parsers", () => {
  const messenger = parseUpload(
    "messenger.json",
    readFileSync(join(root, "web/public/samples/messenger.json"), "utf8"),
    "Ada Vale",
  );
  assert.ok(messenger.messages.length >= 5);
  assert.ok(!messenger.messages.some((m) => m.speaker === "Sam Other"));
  const gpt = parseUpload(
    "conversations.json",
    readFileSync(join(root, "web/public/samples/chatgpt.json"), "utf8"),
  );
  assert.ok(gpt.messages.every((m) => m.role === "uploader"));
});

test("extract embeds precedence and evals line", () => {
  const ingest = ingestDenoise(
    readFileSync(join(root, "fixtures/extract_phase_1/from_ready_clusters/input.json"), "utf8"),
  );
  const modules = extractAll(ingest);
  for (const body of Object.values(modules)) {
    assert.ok(body.includes(PRECEDENCE));
  }
  assert.ok(modules["12_EVALS.md"].includes("PARTIAL - INCOMPLETE"));
  assert.ok(modules["08_GUARDRAILS.md"].includes("## Conflict Resolution Precedence"));
});

test("memory retrieval ranks by recency importance relevance", () => {
  const now = Date.now();
  const memories: MemoryRecord[] = [
    {
      id: "old",
      body: "brushed teeth",
      createdAt: new Date(now - 86_400_000 * 10).toISOString(),
      lastAccess: new Date(now - 86_400_000 * 10).toISOString(),
      importance: 1,
      kind: "observation",
    },
    {
      id: "hit",
      body: "Split SOUL.md from PERSONA.md after persona-bleed",
      createdAt: new Date(now - 3_600_000).toISOString(),
      lastAccess: new Date(now).toISOString(),
      importance: 9,
      kind: "observation",
    },
  ];
  const hits = retrieveMemories(memories, "persona bleed soul", now);
  assert.equal(hits[0].memory.id, "hit");
});

test("promotion gates", () => {
  const staged = gatePromotion({
    target: "CONTEXT.md",
    body: "hypothesis",
    confidence: 0.6,
    sourceLogIds: ["log-1"],
    sessions: 1,
    contradiction: false,
    kind: "hypothesis",
  });
  assert.equal(staged.accepted, true);
  const user = gatePromotion({
    target: "USER.md",
    body: "likes tables",
    confidence: 0.9,
    sourceLogIds: ["a"],
    sessions: 1,
    contradiction: false,
    kind: "user_model",
  });
  assert.equal(user.accepted, false);
});

test("MindOS compile maps modules", () => {
  const ingest = ingestDenoise(
    readFileSync(join(root, "fixtures/extract_phase_1/from_ready_clusters/input.json"), "utf8"),
  );
  const compiled = compileMindOs(extractAll(ingest), "ai_chat", "Jordan");
  assert.ok(compiled.files["SOUL.md"].includes("02_SOUL") || compiled.files["SOUL.md"].includes("Principles"));
  assert.ok(compiled.files["SUBJECT.md"].includes("01_SUBJECT"));
  assert.ok(compiled.files["USER.md"].includes("visitor"));
  assert.ok(compiled.files["USER.md"].includes("01_SUBJECT.md"));
  assert.ok(compiled.files["CONSCIENCE.md"].includes("Grey-area"));
  assert.ok(compiled.files["GUARDRAILS.md"].includes("AI simulation"));
  assert.ok(compiled.files["WORKFLOW.md"].includes("Perceive") || compiled.files["WORKFLOW.md"].includes("reflect"));
  assert.ok(compiled.sourceWeights[0].values > compiled.sourceWeights[0].tone);
  assert.ok(compiled.traits.every((t) => t.evidence.length));
  assert.ok(compiled.modules["01_SUBJECT.md"]);
});

test("legacy 01_USER.md alias compiles as 01_SUBJECT.md", () => {
  const ingest = ingestDenoise(
    readFileSync(join(root, "fixtures/extract_phase_1/from_ready_clusters/input.json"), "utf8"),
  );
  const modules = extractAll(ingest);
  const subject = modules["01_SUBJECT.md"];
  const rest = { ...modules };
  rest["01_SUBJECT.md"] = "";
  const compiled = compileMindOs(
    { ...rest, "01_USER.md": subject },
    "demo",
    "Ada",
  );
  assert.ok(compiled.files["SUBJECT.md"].includes("Domain") || compiled.files["SUBJECT.md"].length > 20);
  assert.equal(compiled.modules["01_SUBJECT.md"], subject);
});
