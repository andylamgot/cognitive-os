export const CLUSTER_KEYS = [
  "IDENTITY_STYLE",
  "PHILOSOPHY_VALUES",
  "PROJECT_KNOWLEDGE",
  "EXECUTION_GUARDRAILS",
] as const;

export type ClusterKey = (typeof CLUSTER_KEYS)[number];

export type IngestStatus = "READY" | "INSUFFICIENT_DATA";

export type IngestResult = {
  status: IngestStatus;
  sanitized_token_count: number;
  pii_redactions_count: number;
  clusters: Record<ClusterKey, string[]>;
};

export type SourceKind = "ai_chat" | "private_msg" | "public_trace" | "demo";

export type SpeakerRole = "uploader" | "other" | "assistant" | "system" | "subject";

export type NormalizedMessage = {
  speaker: string;
  role: SpeakerRole;
  text: string;
  timestamp?: string;
  source: string;
  sourceKind: SourceKind;
};

export type TraitEvidence = {
  sourceId: string;
  quote: string;
  sourceKind: SourceKind;
};

export type Trait = {
  id: string;
  label: string;
  layer: "soul" | "persona" | "knowledge" | "conscience";
  confidence: number;
  guessing: boolean;
  evidence: TraitEvidence[];
};

export type MindOsFiles = {
  "SOUL.md": string;
  "PERSONA.md": string;
  "KNOWLEDGE.md": string;
  "MEMORY.md": string;
  "SUBJECT.md": string;
  "USER.md": string;
  "CONTEXT.md": string;
  "GUARDRAILS.md": string;
  "CONSCIENCE.md": string;
  "COMMITMENTS.md": string;
  "LESSONS.md": string;
  "SKILL.md": string;
  "TOOLS.md": string;
  "WORKFLOW.md": string;
  "EVALS.md": string;
  "HANDOFF.md": string;
};

export type CognitiveModules = {
  "01_SUBJECT.md": string;
  /** Legacy alias for 01_SUBJECT.md. Compile still accepts this key. */
  "01_USER.md"?: string;
  "02_SOUL.md": string;
  "03_PERSONA.md": string;
  "04_CONTEXT.md": string;
  "05_MEMORY.md": string;
  "06_KNOWLEDGE.md": string;
  "07_SKILL.md": string;
  "08_GUARDRAILS.md": string;
  "09_TOOLS.md": string;
  "10_WORKFLOW.md": string;
  "11_HANDOFF.md": string;
  "12_EVALS.md": string;
};

/** Prefer 01_SUBJECT.md; fall back to the legacy 01_USER.md key. */
export function subjectModule(modules: {
  "01_SUBJECT.md"?: string;
  "01_USER.md"?: string;
}): string {
  return modules["01_SUBJECT.md"] || modules["01_USER.md"] || "";
}

export type SelfHealResult = {
  target_module: string;
  diagnosis_summary: string;
  unified_diff: string;
  evals_check_diff: string | null;
  new_word_count: number;
};

export type CompanionCompile = {
  files: MindOsFiles;
  modules: CognitiveModules;
  traits: Trait[];
  disclosure: string;
  sourceWeights: { values: number; tone: number; kind: SourceKind }[];
};

export type MemoryRecord = {
  id: string;
  body: string;
  createdAt: string;
  lastAccess: string;
  importance: number;
  kind: "observation" | "reflection";
  sourceLogId?: string;
  leafIds?: string[];
  embedding?: number[];
};
