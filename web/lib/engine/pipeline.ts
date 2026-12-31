import { ingestDenoise } from "./ingest";
import { extractAll } from "./extract";
import { compileMindOs } from "./compile";
import { selfHealDiff } from "./heal";
import type { CompanionCompile, NormalizedMessage, SourceKind } from "./types";
import { parseUpload } from "../ingest/parsers";

export type PipelineProgress = {
  stage: string;
  progress: number;
  detail: string;
};

export async function runPipeline(opts: {
  rawText?: string;
  messages?: NormalizedMessage[];
  sourceKind?: SourceKind;
  subjectName?: string;
  onProgress?: (p: PipelineProgress) => void;
}): Promise<CompanionCompile> {
  const emit = opts.onProgress ?? (() => undefined);
  emit({ stage: "ingest", progress: 15, detail: "Scrubbing PII and clustering signals" });
  const raw = opts.rawText ?? (opts.messages ?? []).map((m) => m.text).join("\n");
  const ingest = ingestDenoise(raw, opts.messages);
  emit({ stage: "extract-1", progress: 45, detail: "Extracting subject, soul, persona, memory" });
  const modules = extractAll(ingest);
  emit({ stage: "extract-2", progress: 70, detail: "Extracting skills, guardrails, evals" });
  emit({ stage: "compile", progress: 88, detail: "Compiling MindOS layers" });
  const compiled = compileMindOs(modules, opts.sourceKind ?? "public_trace", opts.subjectName ?? "Companion");
  emit({ stage: "done", progress: 100, detail: ingest.status === "READY" ? "Companion ready" : "Sparse signals — guessing more" });
  return compiled;
}

export function runMode(mode: string, input: string) {
  if (mode === "INGEST_DENOISE") return ingestDenoise(input);
  if (mode === "EXTRACT_PHASE_1" || mode === "EXTRACT_PHASE_2") {
    let ingestInput = input;
    try {
      const parsed = JSON.parse(input) as { clusters?: unknown };
      if (parsed.clusters) ingestInput = JSON.stringify(parsed);
    } catch {
      /* text */
    }
    const ingest = ingestDenoise(ingestInput);
    const modules = extractAll(ingest);
    if (mode === "EXTRACT_PHASE_1") {
      const { "01_SUBJECT.md": a, "02_SOUL.md": b, "03_PERSONA.md": c, "04_CONTEXT.md": d, "05_MEMORY.md": e, "06_KNOWLEDGE.md": f } = modules;
      return { "01_SUBJECT.md": a, "02_SOUL.md": b, "03_PERSONA.md": c, "04_CONTEXT.md": d, "05_MEMORY.md": e, "06_KNOWLEDGE.md": f };
    }
    const { "07_SKILL.md": a, "08_GUARDRAILS.md": b, "09_TOOLS.md": c, "10_WORKFLOW.md": d, "11_HANDOFF.md": e, "12_EVALS.md": f } = modules;
    return { "07_SKILL.md": a, "08_GUARDRAILS.md": b, "09_TOOLS.md": c, "10_WORKFLOW.md": d, "11_HANDOFF.md": e, "12_EVALS.md": f };
  }
  if (mode === "SELF_HEAL_DIFF") return selfHealDiff(input);
  throw new Error(`Unknown mode ${mode}`);
}

export function pipelineFromUpload(filename: string, content: string, uploaderName?: string) {
  const parsed = parseUpload(filename, content, uploaderName);
  return parsed;
}
