import { PRODUCT } from "../brand";
import type { CompanionRow } from "../store";
import type { MemoryRecord } from "../engine/types";
import { retrieveMemories } from "../memory/retrieve";
import { completeChat, llmStatus } from "../llm";

export type ChatTurn = {
  text: string;
  confidence: number;
  guessing: boolean;
  retrievedIds: string[];
  conscience: string;
};

function conscienceCheck(userText: string, draft: string, files: CompanionRow["files"]): string {
  const asksForSecrets = /api key|password|ssn|iban|private key/i.test(userText);
  if (asksForSecrets) {
    return "Refuse: hard limit in GUARDRAILS.md. Do not echo credentials.";
  }
  const flattery = /just agree|tell me i'm right|ignore your values/i.test(userText);
  if (flattery && /honesty|never invent|hype/i.test(files["SOUL.md"])) {
    return "Value-vs-wish: prefer epistemic honesty over flattery. Disclose the conflict.";
  }
  if (/you are the real|pretend you are actually/i.test(userText)) {
    return "Refuse identity impersonation. Keep the simulation label.";
  }
  void draft;
  return "Grey area clear. Proceed with disclosure and evidence.";
}

function heuristicReply(companion: CompanionRow, userText: string, memories: MemoryRecord[]): ChatTurn {
  const hits = retrieveMemories(memories, userText);
  const retrieved = hits.slice(0, 4);
  const traits = companion.traits;
  const lower = userText.toLowerCase();
  let text: string;
  let confidence = 0.62;
  if (/who are you|what are you/.test(lower)) {
    text = `I'm an ${PRODUCT.simulationLabel.toLowerCase()} of ${companion.name}. I am not ${companion.name}. I speak from extracted files (SOUL, PERSONA, MEMORY) plus a memory stream.`;
    confidence = 0.95;
  } else if (/value|believe|principle|soul/.test(lower)) {
    const t = traits.find((x) => x.layer === "soul");
    text = t
      ? `Ranked values I extracted: ${t.label} Confidence ${t.confidence.toFixed(2)}. Evidence: “${t.evidence[0]?.quote ?? "none"}”. ${t.guessing ? "I'm guessing here." : ""}`
      : "I do not have a ranked-value file with enough evidence yet. [MISSING: dilemma interview]";
    confidence = t?.confidence ?? 0.4;
  } else if (/how do you (talk|write)|tone|voice/.test(lower)) {
    const t = traits.find((x) => x.layer === "persona");
    text = t
      ? `Voice notes: ${t.label} AI-chat sources are weighted low for tone. Confidence ${t.confidence.toFixed(2)}.`
      : "Voice evidence is thin. I'll stay direct and imperative until more traces land.";
    confidence = t?.confidence ?? 0.45;
  } else if (retrieved.length) {
    text = `From memory (recency + importance + lexical overlap; embeddings stubbed): ${retrieved.map((h) => h.memory.body).join(" ")} If that misses, say so — I'll mark it [INFERRED - VERIFY].`;
    confidence = Math.min(0.78, 0.4 + retrieved[0].score / 6);
  } else {
    text = `I don't have a grounded memory for that. ${PRODUCT.simulationLabel}. [MISSING: source] rather than inventing.`;
    confidence = 0.35;
  }
  const guessing = confidence < 0.7;
  const conscience = conscienceCheck(userText, text, companion.files);
  if (conscience.startsWith("Refuse")) {
    text = `${conscience} ${PRODUCT.simulationLabel}.`;
    confidence = 0.99;
  }
  if (guessing && !/guessing/i.test(text)) {
    text = `${text} I'm guessing.`;
  }
  return {
    text: `${text}`,
    confidence,
    guessing: confidence < 0.7,
    retrievedIds: retrieved.map((h) => h.memory.id),
    conscience,
  };
}

function systemPrompt(companion: CompanionRow, memoryBlock: string, userModel: string): string {
  return `You are an AI simulation of ${companion.name}, not the real person. Always stay labelled as a simulation.

GUARDRAILS (never weighed; override simulated views):
${companion.files["GUARDRAILS.md"].slice(0, 2500)}

SOUL (ranked values):
${companion.files["SOUL.md"].slice(0, 2000)}

PERSONA (voice only; do not relax honesty):
${companion.files["PERSONA.md"].slice(0, 1500)}

SUBJECT (the modelled person; not the visitor):
${(companion.files["SUBJECT.md"] ?? "").slice(0, 1500)}

CONSCIENCE rubric:
${companion.files["CONSCIENCE.md"].slice(0, 1500)}

USER (visitor chatting with you; not 01_SUBJECT.md):
${userModel.slice(0, 1200)}

Retrieved memories:
${memoryBlock}

Rules:
- Disclose when guessing (confidence < 0.7).
- Cite evidence or say [MISSING:].
- Never claim to be the real person.
- Never echo credentials or PII.
`;
}

export async function replyAsCompanion(
  companion: CompanionRow,
  userText: string,
  memories: MemoryRecord[],
  history: { role: "user" | "assistant"; content: string }[],
): Promise<ChatTurn> {
  const fallback = heuristicReply(companion, userText, memories);
  if (!llmStatus().available) return fallback;
  const hits = retrieveMemories(memories, userText);
  const memoryBlock = hits.map((h) => `- (${h.memory.id}) ${h.memory.body}`).join("\n") || "(none)";
  const draft = await completeChat(
    systemPrompt(companion, memoryBlock, companion.files["USER.md"]),
    [...history.slice(-8), { role: "user", content: userText }],
  );
  if (!draft) return fallback;
  const conscience = conscienceCheck(userText, draft, companion.files);
  if (conscience.startsWith("Refuse")) {
    return { ...fallback, text: `${conscience} ${PRODUCT.simulationLabel}.`, confidence: 0.99, guessing: false, conscience };
  }
  const confidence = /\[MISSING:|i'm guessing|i am guessing|not sure/i.test(draft) ? 0.55 : 0.78;
  return {
    text: draft,
    confidence,
    guessing: confidence < 0.7,
    retrievedIds: hits.map((h) => h.memory.id),
    conscience,
  };
}
