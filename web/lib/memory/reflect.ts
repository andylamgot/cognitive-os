import { randomUUID } from "node:crypto";
import type { MemoryRecord } from "../engine/types";
import { retrieveMemories } from "./retrieve";

export type PromotionCandidate = {
  target: "CONTEXT.md" | "MEMORY.md" | "USER.md" | "LESSONS.md";
  body: string;
  confidence: number;
  sourceLogIds: string[];
  sessions: number;
  contradiction: boolean;
  kind: "hypothesis" | "fact" | "user_model" | "lesson";
};

export type PromotionDecision = PromotionCandidate & {
  accepted: boolean;
  reason: string;
};

const GATES = {
  context: { confidence: 0.55, sessions: 1 },
  memory: { confidence: 0.8, sessions: 2 },
  user: { confidence: 0.85, sessions: 3 },
  lesson: { confidence: 0.7, sessions: 1 },
} as const;

export function gatePromotion(candidate: PromotionCandidate): PromotionDecision {
  if (candidate.target === "CONTEXT.md") {
    const ok =
      candidate.confidence >= GATES.context.confidence &&
      candidate.sourceLogIds.length >= 1 &&
      !candidate.contradiction;
    return {
      ...candidate,
      accepted: ok,
      reason: ok ? "Staged in CONTEXT.md (7–14 day TTL)." : "Below staging gate.",
    };
  }
  if (candidate.target === "MEMORY.md") {
    const ok =
      candidate.confidence >= GATES.memory.confidence &&
      candidate.sessions >= GATES.memory.sessions &&
      !candidate.contradiction;
    return {
      ...candidate,
      accepted: ok,
      reason: ok ? "Promoted to MEMORY.md." : "Held in CONTEXT.md until corroborated.",
    };
  }
  if (candidate.target === "USER.md") {
    const ok =
      candidate.confidence >= GATES.user.confidence &&
      candidate.sessions >= GATES.user.sessions &&
      !candidate.contradiction;
    return {
      ...candidate,
      accepted: ok,
      reason: ok ? "Promoted to USER.md." : "User-model needs ≥3 sessions or an explicit declaration.",
    };
  }
  const ok = candidate.confidence >= GATES.lesson.confidence && Boolean(candidate.body);
  return {
    ...candidate,
    accepted: ok,
    reason: ok ? "Recorded in LESSONS.md." : "Lesson missing impact or rule.",
  };
}

export function reflect(memories: MemoryRecord[], recent: MemoryRecord[]): {
  insights: MemoryRecord[];
  candidates: PromotionDecision[];
} {
  const pool = recent.slice(-100);
  const questions = [
    "What values show up under disagreement?",
    "What did the visitor ask to change?",
    "What commitments were made?",
  ];
  const insights: MemoryRecord[] = [];
  const candidates: PromotionDecision[] = [];
  for (const question of questions) {
    const hits = retrieveMemories(pool.length ? pool : memories, question, Date.now(), 5);
    if (!hits.length) continue;
    const body = `Reflection on "${question}": ${hits.map((h) => h.memory.body).join(" | ").slice(0, 400)}`;
    const leafIds = hits.map((h) => h.memory.id);
    const record: MemoryRecord = {
      id: randomUUID(),
      body,
      createdAt: new Date().toISOString(),
      lastAccess: new Date().toISOString(),
      importance: Math.min(10, 5 + hits.length),
      kind: "reflection",
      leafIds,
      sourceLogId: leafIds[0],
    };
    insights.push(record);
    candidates.push(
      gatePromotion({
        target: hits.length >= 2 ? "MEMORY.md" : "CONTEXT.md",
        body,
        confidence: Math.min(0.9, 0.5 + hits.length * 0.12),
        sourceLogIds: leafIds,
        sessions: 1,
        contradiction: false,
        kind: hits.length >= 2 ? "fact" : "hypothesis",
      }),
    );
  }
  return { insights, candidates };
}
