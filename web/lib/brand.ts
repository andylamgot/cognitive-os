/** Central product naming. ReverseMind is the product; MindOS is the cognitive engine. */
export const PRODUCT = {
  name: "ReverseMind",
  engine: "MindOS",
  slug: "reversemind",
  handle: "@andylamgot",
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

/** Mind is the frame around everything, not a peer layer. */
export const MIND_FRAME = {
  id: "mind",
  label: "Mind",
  subtitle: "Frame · perceive → act → reflect · 10_WORKFLOW",
} as const;

/** Inner layers, top to bottom: fast first, slow last, then the floor. */
export const LAYERS = [
  { id: "cognition", label: "Cognition", subtitle: "Proposes · 06_KNOWLEDGE 07_SKILL 09_TOOLS" },
  { id: "consciousness", label: "Consciousness", subtitle: "Monitors · 04_CONTEXT 11_HANDOFF 12_EVALS" },
  { id: "conscience", label: "Conscience", subtitle: "Self meets other" },
  { id: "soul", label: "Soul", subtitle: "The me · 01_SUBJECT 02_SOUL 03_PERSONA 05_MEMORY" },
  { id: "guardrails", label: "Guardrails", subtitle: "Floor · hard limits, never weighed" },
] as const;

export type LayerId = (typeof LAYERS)[number]["id"] | typeof MIND_FRAME.id;
