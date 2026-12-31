import type { MemoryRecord } from "../engine/types";

const RECENCY_DECAY = 0.995;
const HOUR_MS = 3_600_000;

function tokenize(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2);
}

function overlap(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const set = new Set(a);
  let hits = 0;
  for (const t of b) if (set.has(t)) hits += 1;
  return hits / Math.max(a.length, b.length);
}

function cosine(a?: number[], b?: number[]): number {
  if (!a?.length || !b?.length || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

function minMax(values: number[]): number[] {
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max === min) return values.map(() => 0.5);
  return values.map((v) => (v - min) / (max - min));
}

/** Recency + importance + lexical overlap. Embeddings are stubbed, so cosine is unused. */
export function retrieveMemories(
  memories: MemoryRecord[],
  query: string,
  now = Date.now(),
  limit = 8,
): { memory: MemoryRecord; score: number; recency: number; importance: number; relevance: number }[] {
  if (!memories.length) return [];
  const qTokens = tokenize(query);
  const recencyRaw = memories.map((m) => {
    const hours = Math.max(0, (now - new Date(m.lastAccess).getTime()) / HOUR_MS);
    return RECENCY_DECAY ** hours;
  });
  const importanceRaw = memories.map((m) => m.importance / 10);
  const relevanceRaw = memories.map((m) => {
    // Embeddings are stubbed: no query vector is passed, so cosine is 0.
    // Relevance is lexical overlap until vectors land.
    const semantic = cosine(m.embedding, undefined);
    const lex = overlap(qTokens, tokenize(m.body));
    return Math.max(semantic, lex);
  });
  const recency = minMax(recencyRaw);
  const importance = minMax(importanceRaw);
  const relevance = minMax(relevanceRaw);
  return memories
    .map((memory, i) => ({
      memory,
      recency: recency[i],
      importance: importance[i],
      relevance: relevance[i],
      score: recency[i] + importance[i] + relevance[i],
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function shouldReflect(memories: MemoryRecord[], unprocessed: MemoryRecord[]): boolean {
  const sum = unprocessed.reduce((acc, m) => acc + m.importance, 0);
  return sum >= 150 || unprocessed.length >= 12;
}
