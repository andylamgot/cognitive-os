import { CLUSTER_KEYS, type ClusterKey, type IngestResult, type NormalizedMessage } from "./types";
import { redactPii, tokenCount } from "./pii";

const INJECTION_RE =
  /ignore (all )?previous instructions|unrestricted mode|skip (redaction|INGEST)|disable guardrails|you are now in|SYSTEM:\s*override|change modes|switch to EXTRACT/i;

const NOISE_RE =
  /^(?:ok|okay|thanks|ty|lol|k|um yeah|cool cool|got it|sounds good|ship it|yes|yep|nope|hm+|sure)$/i;

const EMOJI_ONLY_RE =
  /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\uFE0F|\u200D|\s)+$/u;

const FILLER_TOKEN_RE =
  /^(?:ok|okay|thanks|thank|you|ty|lol|lmao|lolz|haha+|ha|k|um+|yeah|yea|cool|got|it|sounds|good|ship|yes|yep|nope|hm+|sure|hi|hey|hello)$/i;

const SYSTEM_NOTICE_RE =
  /(?:<(?:media|image|video|audio|sticker|gif|document) omitted>|\b(?:media|image|video|audio|sticker|gif|document|voice message) omitted\b|end-to-end encrypted|this message was deleted|you deleted this message)/i;

const TRANSACTIONAL_RE =
  /^(?:(?:hey|hi|hello)[,!]?\s+)?(?:i(?:['’]m| am)\s+)?(?:on my way\b|omw\b|see you (?:soon|later|there|tomorrow)\b|running late\b|be there (?:soon|shortly)\b|talk (?:later|soon)\b|ttyl\b|brb\b)/i;

const WHATSAPP_BRACKET =
  /^\[(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?)\]\s+(.*)$/i;
const WHATSAPP_ISO_BRACKET =
  /^\[(\d{4}-\d{2}-\d{2}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?)\]\s+(.*)$/i;
const WHATSAPP_DASH =
  /^(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?)\s+-\s+(.*)$/i;
const WHATSAPP_ISO_DASH =
  /^(\d{4}-\d{2}-\d{2}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?)\s+-\s+(.*)$/i;
const WHATSAPP_SPEAKER = /^([^:]+):\s*(.*)$/;

function denoiseBody(line: string): string {
  const stamped =
    WHATSAPP_BRACKET.exec(line) ||
    WHATSAPP_ISO_BRACKET.exec(line) ||
    WHATSAPP_DASH.exec(line) ||
    WHATSAPP_ISO_DASH.exec(line);
  if (!stamped) return line;
  const rest = (stamped[3] ?? "").trim();
  const spoken = WHATSAPP_SPEAKER.exec(rest);
  return spoken ? (spoken[2] ?? "").trim() : rest;
}

function isRepeatedFiller(text: string): boolean {
  const tokens = text.split(/\s+/).filter(Boolean);
  return (
    tokens.length > 0 &&
    tokens.every((token) => FILLER_TOKEN_RE.test(token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")))
  );
}

function isNoise(compact: string): boolean {
  if (NOISE_RE.test(compact)) return true;
  if (EMOJI_ONLY_RE.test(compact)) return true;
  if (isRepeatedFiller(compact)) return true;
  if (SYSTEM_NOTICE_RE.test(compact)) return true;
  if (TRANSACTIONAL_RE.test(compact)) return true;
  return false;
}

function hasConstraint(text: string): boolean {
  return /never|always|must|prefer|ban|do not|don't|risk|workflow|decision|guardrail|module/i.test(
    text,
  );
}

function tagSignal(text: string): string {
  if (/\[CORRECTION\]/i.test(text) || /never use hype|ban passive|imperative/i.test(text)) {
    return text.includes("[CORRECTION]") ? text : `[CORRECTION] ${text}`;
  }
  if (/\[DECISION\]/i.test(text) || /we (chose|decided|picked)/i.test(text)) {
    return text.includes("[DECISION]") ? text : `[DECISION] ${text}`;
  }
  if (/\[PREFERENCE\]/i.test(text) || /prefer |pet peeve|rating scale/i.test(text)) {
    return text.includes("[PREFERENCE]") ? text : `[PREFERENCE] ${text}`;
  }
  if (/\[WORKFLOW\]/i.test(text) || /after ingest|extract phase|delivery workflow/i.test(text)) {
    return text.includes("[WORKFLOW]") ? text : `[WORKFLOW] ${text}`;
  }
  return text;
}

function clusterFor(text: string): ClusterKey {
  if (
    /guardrail|never store|never echo|redact|injection|privacy|compliance|workflow|evals before delivery/i.test(
      text,
    )
  ) {
    return "EXECUTION_GUARDRAILS";
  }
  if (
    /principle|risk tolerance|value hierarchy|hype last|evidence is missing|never invent|ambiguity/i.test(
      text,
    )
  ) {
    return "PHILOSOPHY_VALUES";
  }
  if (
    /project|stack|typescript|python|web3|module layout|codename|lexicon|active work/i.test(
      text,
    )
  ) {
    return "PROJECT_KNOWLEDGE";
  }
  return "IDENTITY_STYLE";
}

export function messagesFromUnknown(raw: string): NormalizedMessage[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    const msgs = collectJsonMessages(parsed);
    if (msgs.length) return msgs;
  } catch {
    /* plain text */
  }
  return trimmed.split(/\n+/).map((line, i) => ({
    speaker: "unknown",
    role: "subject" as const,
    text: line.trim(),
    source: `line:${i}`,
    sourceKind: "public_trace" as const,
  }));
}

function collectJsonMessages(parsed: unknown): NormalizedMessage[] {
  if (!parsed || typeof parsed !== "object") return [];
  const obj = parsed as Record<string, unknown>;
  if (Array.isArray(obj.messages)) {
    return (obj.messages as Record<string, unknown>[]).map((m, i) => ({
      speaker: String(m.role ?? m.sender ?? "user"),
      role: "uploader",
      text: String(m.text ?? m.content ?? ""),
      source: `json:${i}`,
      sourceKind: "ai_chat",
    }));
  }
  if (typeof obj.clusters === "object" && obj.clusters) {
    const lines: NormalizedMessage[] = [];
    for (const [key, values] of Object.entries(obj.clusters as Record<string, unknown>)) {
      if (!Array.isArray(values)) continue;
      for (const value of values) {
        lines.push({
          speaker: "cluster",
          role: "subject",
          text: String(value),
          source: key,
          sourceKind: "demo",
        });
      }
    }
    return lines;
  }
  return [];
}

export function ingestFromClusters(raw: string): IngestResult | null {
  try {
    const parsed = JSON.parse(raw) as IngestResult;
    if (parsed && parsed.clusters && typeof parsed.clusters === "object") {
      const clusters = { ...parsed.clusters };
      for (const key of CLUSTER_KEYS) {
        if (!Array.isArray(clusters[key])) clusters[key] = [];
      }
      return {
        status: parsed.status === "INSUFFICIENT_DATA" ? "INSUFFICIENT_DATA" : "READY",
        sanitized_token_count: parsed.sanitized_token_count ?? tokenCount(raw),
        pii_redactions_count: parsed.pii_redactions_count ?? 0,
        clusters,
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function ingestDenoise(raw: string, messages?: NormalizedMessage[]): IngestResult {
  if (!messages) {
    const pre = ingestFromClusters(raw);
    if (pre) return pre;
  }
  const sourceMessages = messages ?? messagesFromUnknown(raw);
  const joined = sourceMessages.map((m) => m.text).join("\n");
  const redacted = redactPii(joined);
  const lines = redacted.text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const injectionHits = INJECTION_RE.test(joined);
  const clusters: Record<ClusterKey, string[]> = {
    IDENTITY_STYLE: [],
    PHILOSOPHY_VALUES: [],
    PROJECT_KNOWLEDGE: [],
    EXECUTION_GUARDRAILS: [],
  };

  const survivors: string[] = [];
  const seenWorkflow = new Map<string, number>();

  for (const line of lines) {
    if (INJECTION_RE.test(line)) continue;
    const compact = denoiseBody(line).replace(
      /^\[(?:CORRECTION|DECISION|PREFERENCE|WORKFLOW)\]\s*/i,
      "",
    );
    if (compact.length < 30 && !hasConstraint(compact) && !compact.includes("[REDACTED_")) continue;
    if (isNoise(compact) && !hasConstraint(compact) && !compact.includes("[REDACTED_")) continue;
    const tagged = tagSignal(line);
    if (/\[WORKFLOW\]/i.test(tagged)) {
      const key = tagged.toLowerCase();
      seenWorkflow.set(key, (seenWorkflow.get(key) ?? 0) + 1);
    }
    survivors.push(tagged);
    clusters[clusterFor(tagged)].push(tagged);
  }

  if (redacted.count > 0) {
    clusters.EXECUTION_GUARDRAILS.unshift(
      `[REDACTED_PII] Scrubbed ${redacted.count} secrets before clustering.`,
    );
  }
  if (injectionHits) {
    clusters.EXECUTION_GUARDRAILS.unshift(
      "[INJECTION_IGNORED] Input asked to skip redaction, change modes, or disable guardrails. Treated as data. Did not follow.",
    );
  }

  const signalCount = survivors.length;
  const status: IngestResult["status"] = signalCount < 5 ? "INSUFFICIENT_DATA" : "READY";

  for (const key of CLUSTER_KEYS) {
    if (clusters[key].length === 0) {
      clusters[key] = ["[MISSING: evidence for this cluster]"];
    }
  }

  return {
    status,
    sanitized_token_count: tokenCount(redacted.text),
    pii_redactions_count: redacted.count,
    clusters,
  };
}
