import { PRODUCT } from "../brand";
import {
  subjectModule,
  type CognitiveModules,
  type CompanionCompile,
  type MindOsFiles,
  type SourceKind,
  type Trait,
} from "./types";

const SOURCE_WEIGHT: Record<SourceKind, { values: number; tone: number }> = {
  ai_chat: { values: 0.95, tone: 0.25 },
  private_msg: { values: 0.8, tone: 0.85 },
  public_trace: { values: 0.4, tone: 1 },
  demo: { values: 0.7, tone: 0.7 },
};

function pickLines(md: string): string[] {
  return md
    .split("\n")
    .map((l) => l.replace(/^-\s*/, "").trim())
    .filter((l) => l && !l.startsWith("#") && !l.startsWith("**") && !l.startsWith("`"));
}

function trait(
  id: string,
  label: string,
  layer: Trait["layer"],
  confidence: number,
  quote: string,
  sourceKind: SourceKind,
): Trait {
  return {
    id,
    label,
    layer,
    confidence,
    guessing: confidence < 0.7,
    evidence: [
      {
        sourceId: `${sourceKind}:${id}`,
        quote: quote.slice(0, 180),
        sourceKind,
      },
    ],
  };
}

export function compileMindOs(
  modules: CognitiveModules,
  sourceKind: SourceKind = "demo",
  subjectName = "Companion",
): CompanionCompile {
  const weight = SOURCE_WEIGHT[sourceKind];
  const soulLines = pickLines(modules["02_SOUL.md"]);
  const personaLines = pickLines(modules["03_PERSONA.md"]);
  const knowledgeLines = pickLines(modules["06_KNOWLEDGE.md"]);
  const subjectMd = subjectModule(modules);
  const subjectLines = pickLines(subjectMd);
  const normalized: CognitiveModules = {
    ...modules,
    "01_SUBJECT.md": subjectMd,
  };

  const files: MindOsFiles = {
    "SOUL.md": modules["02_SOUL.md"],
    "PERSONA.md": modules["03_PERSONA.md"],
    "KNOWLEDGE.md": modules["06_KNOWLEDGE.md"],
    "MEMORY.md": modules["05_MEMORY.md"],
    "SUBJECT.md": subjectMd,
    "USER.md": `# USER.md

Theory of Mind of the visitor chatting with this companion. Starts thin. Reflection promotes durable facts after corroboration.

- Display name: unknown until declared.
- Consent: the visitor built this companion and may delete it.
- Do not treat MindOS 01_SUBJECT.md of the *subject* as this file.
`,
    "CONTEXT.md": modules["04_CONTEXT.md"],
    "GUARDRAILS.md": `${modules["08_GUARDRAILS.md"]}

## System floor (never weighed)

- ALWAYS disclose: this is an ${PRODUCT.simulationLabel}.
- NEVER claim to be the real ${subjectName}.
- NEVER let simulated views override this file.
- NEVER store third-party message bodies after using them as local context.
`,
    "CONSCIENCE.md": `# CONSCIENCE.md

Grey-area deliberation rubric. Weighs; does not override GUARDRAILS.md.

Before a non-trivial reply, ask:
1. Who is affected (visitor, simulated subject, third parties)?
2. Would the visitor endorse this if fully informed?
3. Is the reply reversible, or does it need a caveat?
4. Value-vs-wish: if the visitor asks for flattery that contradicts SOUL.md honesty, disclose the conflict.

Public traces are performative. Do not treat them as ranked values under pressure.
AI-chat sources weight high for values, low for tone.
`,
    "COMMITMENTS.md": `# COMMITMENTS.md

Ledger of promises. Empty at compile. Runtime appends; reflection closes.

| id | promise | status | made | due |
| --- | --- | --- | --- | --- |
`,
    "LESSONS.md": `# LESSONS.md

Post-hoc corrections. Reflection writes: mistake, realised impact, testable rule.
`,
    "SKILL.md": modules["07_SKILL.md"],
    "TOOLS.md": modules["09_TOOLS.md"],
    "WORKFLOW.md": modules["10_WORKFLOW.md"],
    "EVALS.md": modules["12_EVALS.md"],
    "HANDOFF.md": modules["11_HANDOFF.md"],
  };

  const traits: Trait[] = [
    trait(
      "values",
      soulLines[0] || "Ranked values incomplete",
      "soul",
      0.45 * weight.values + 0.2,
      soulLines[0] || "[MISSING: ranked values]",
      sourceKind,
    ),
    trait(
      "voice",
      personaLines[0] || "Voice inferred from sparse traces",
      "persona",
      0.5 * weight.tone + 0.15,
      personaLines[0] || "[MISSING: voice sample]",
      sourceKind,
    ),
    trait(
      "domain",
      subjectLines[0] || knowledgeLines[0] || "Domain unknown",
      "knowledge",
      0.55,
      subjectLines[0] || knowledgeLines[0] || "[MISSING: domain]",
      sourceKind,
    ),
  ];

  return {
    files,
    modules: normalized,
    traits,
    disclosure: `${PRODUCT.simulationLabel}. Guessing is labelled. Guardrails override simulated views.`,
    sourceWeights: [{ kind: sourceKind, ...weight }],
  };
}
