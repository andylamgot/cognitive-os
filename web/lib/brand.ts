/** Central product naming. ReverseMind is the product; MindOS is the cognitive engine. */
export const PRODUCT = {
  name: "ReverseMind",
  engine: "MindOS",
  slug: "reversemind",
  handle: "@reverseMind",
  liveUrl: "https://reversemind.apps.grok.bot",
  tagline: "Drop an @. Meet their mind.",
  poweredBy: "ReverseMind, powered by MindOS",
  simulationLabel: "AI simulation — not the real person",
  ownerLine: "Build, ship, train.",
} as const;

export const PRECEDENCE =
  "`08_GUARDRAILS.md (P0) > 02_SOUL.md (P1) > 04_CONTEXT.md (P2) > 07_SKILL.md (P3) > 03_PERSONA.md (P4)`";

export const EVALS_LINE =
  "[ ] Memory entries that claim completion are either [VERIFIED] or explicitly tagged [PARTIAL - INCOMPLETE].";

export const ALWAYS_ON_WORD_LIMIT = 400;

export const LAYERS = [
  { id: "mind", label: "Mind", subtitle: "Runtime loop" },
  { id: "cognition", label: "Cognition", subtitle: "Reasoning & tools" },
  { id: "consciousness", label: "Consciousness", subtitle: "Workspace & critique" },
  { id: "soul", label: "Soul", subtitle: "Identity & voice" },
  { id: "conscience", label: "Conscience", subtitle: "Me / you / limits" },
] as const;

export type LayerId = (typeof LAYERS)[number]["id"];
