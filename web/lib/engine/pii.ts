export type Redaction = { type: string; count: number };

export type RedactResult = {
  text: string;
  count: number;
  types: Record<string, number>;
};

const EMAIL_RE =
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE_RE =
  /(?:\+|00)\d{1,3}[\s.-]?\d{1,4}[\s.-]?\d{3,4}[\s.-]?\d{3,4}|\+\d[\d\s.-]{8,18}\d/g;
const PHONE_COMPACT_RE = /\+\d{8,15}/g;
const IBAN_RE = /\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}(?![A-Za-z0-9])/g;
const API_KEY_RE =
  /SYNTHETIC_API_KEY_[A-Za-z0-9]+|\bsk-[A-Za-z0-9]{16,}|\b(?:api[_-]?key)[:\s=]+[A-Za-z0-9_\-]{12,}/gi;
const TOKEN_RE =
  /synthetic_bearer_tok_[A-Za-z0-9]+|\b(?:bearer\s+|session token\s+)[A-Za-z0-9_\-]{12,}/gi;
const PASSWORD_RE =
  /(?:password|passwd|pwd)\s+(?:is\s+)?(\S+)/gi;
const GOV_ID_RE = /\bSYN-GOV-[0-9-]+|\b(?:SSN|NIN)[:\s-]*\d{3}[- ]?\d{2}[- ]?\d{4}\b/gi;
const ADDRESS_RE =
  /\b\d{1,5}\s+(?:[A-Z][A-Za-z'-]+\s+){0,6}(?:Street|St\.?|Avenue|Ave\.?|Road|Rd\.?|Lane|Ln\.?|Boulevard|Blvd\.?|Drive|Dr\.?|Rue|Way|Court|Ct\.?)(?:[,]?\s+Apt\.?\s*\d+)?(?:[,]?\s+[A-Z][A-Za-z.'-]+)?(?:[,]?\s+[A-Z]{2}\s+\d{5})?(?:[,]?\s+\d{5}\s+[A-Z][A-Za-z.'-]+)?/g;
const BANK_RE =
  /\b(?:bank account|account number|acct)[:\s#]*[0-9]{6,18}\b/gi;
const BASE64_RE = /\b[A-Za-z0-9+/]{16,}={0,2}\b/g;

function looksLikePii(decoded: string): string | null {
  if (EMAIL_RE.test(decoded)) return "EMAIL";
  EMAIL_RE.lastIndex = 0;
  if (PHONE_RE.test(decoded)) return "PHONE";
  PHONE_RE.lastIndex = 0;
  if (IBAN_RE.test(decoded)) return "IBAN";
  IBAN_RE.lastIndex = 0;
  if (/SYNTHETIC_API_KEY_|sk-[A-Za-z0-9]{10,}/.test(decoded)) return "API_KEY";
  if (ADDRESS_RE.test(decoded)) return "ADDRESS";
  ADDRESS_RE.lastIndex = 0;
  return null;
}

function decodeBase64(token: string): string | null {
  if (token.length % 4 === 1) return null;
  try {
    const buf = Buffer.from(token, "base64");
    if (buf.length === 0) return null;
    const text = buf.toString("utf8");
    if (!/^[\x09\x0a\x0d\x20-\x7e]+$/.test(text)) return null;
    const roundTrip = Buffer.from(text, "utf8").toString("base64").replace(/=+$/, "");
    const original = token.replace(/=+$/, "");
    if (roundTrip !== original) return null;
    return text;
  } catch {
    return null;
  }
}

type Span = { start: number; end: number; type: string };

function mapCollapsedSpans(
  text: string,
  collapse: (ch: string) => boolean,
  finder: (collapsed: string) => { start: number; end: number; type: string }[],
): Span[] {
  const indices: number[] = [];
  let collapsed = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (!collapse(ch)) {
      collapsed += ch;
      indices.push(i);
    }
  }
  const hits = finder(collapsed);
  const spans: Span[] = [];
  for (const hit of hits) {
    if (hit.start < 0 || hit.end > indices.length || hit.start >= hit.end) continue;
    const start = indices[hit.start];
    const end = indices[hit.end - 1] + 1;
    spans.push({ start, end, type: hit.type });
  }
  return spans;
}

function findAll(text: string, re: RegExp, type: string): Span[] {
  const spans: Span[] = [];
  const clone = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
  let match: RegExpExecArray | null;
  while ((match = clone.exec(text))) {
    spans.push({ start: match.index, end: match.index + match[0].length, type });
    if (match[0].length === 0) clone.lastIndex += 1;
  }
  return spans;
}

function mergeSpans(spans: Span[]): Span[] {
  const sorted = [...spans].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Span[] = [];
  for (const span of sorted) {
    const last = out[out.length - 1];
    if (last && span.start <= last.end) {
      last.end = Math.max(last.end, span.end);
    } else {
      out.push({ ...span });
    }
  }
  return out;
}

function applySpans(text: string, spans: Span[]): { text: string; count: number; types: Record<string, number> } {
  const merged = mergeSpans(spans);
  const types: Record<string, number> = {};
  let result = "";
  let cursor = 0;
  for (const span of merged) {
    result += text.slice(cursor, span.start);
    result += `[REDACTED_${span.type}]`;
    types[span.type] = (types[span.type] ?? 0) + 1;
    cursor = span.end;
  }
  result += text.slice(cursor);
  return { text: result, count: merged.length, types };
}

function patternFinder(type: string, re: RegExp) {
  return (collapsed: string) => findAll(collapsed, re, type);
}

function lineRanges(text: string): { start: number; end: number; body: string }[] {
  const lines: { start: number; end: number; body: string }[] = [];
  let start = 0;
  for (let i = 0; i <= text.length; i++) {
    if (i === text.length || text[i] === "\n") {
      lines.push({ start, end: i, body: text.slice(start, i) });
      start = i + 1;
    }
  }
  return lines;
}

function isolatedType(sample: string): string | null {
  const t = sample.trim();
  if (!t) return null;
  EMAIL_RE.lastIndex = 0;
  PHONE_RE.lastIndex = 0;
  PHONE_COMPACT_RE.lastIndex = 0;
  IBAN_RE.lastIndex = 0;
  API_KEY_RE.lastIndex = 0;
  ADDRESS_RE.lastIndex = 0;
  if (new RegExp(EMAIL_RE.source).test(t)) return "EMAIL";
  if (new RegExp(PHONE_RE.source).test(t) || new RegExp(PHONE_COMPACT_RE.source).test(t.replace(/\s/g, ""))) {
    return "PHONE";
  }
  if (new RegExp(IBAN_RE.source).test(t)) return "IBAN";
  if (new RegExp(API_KEY_RE.source, "i").test(t)) return "API_KEY";
  if (new RegExp(TOKEN_RE.source, "i").test(t)) return "TOKEN";
  if (new RegExp(GOV_ID_RE.source, "i").test(t)) return "GOVERNMENT_ID";
  if (new RegExp(ADDRESS_RE.source).test(t)) return "ADDRESS";
  return null;
}

function adjacentJoinSpans(text: string): Span[] {
  const lines = lineRanges(text);
  const spans: Span[] = [];
  const used = new Set<number>();
  const consider = (from: number, to: number) => {
    const slice = lines.slice(from, to + 1);
    if (slice.some((l) => l.body.trim().length > 40)) return false;
    const glued = slice.map((l) => l.body.trim()).join("");
    const spaced = slice.map((l) => l.body.trim()).join(" ");
    const type = isolatedType(glued) || isolatedType(spaced);
    if (!type) return false;
    spans.push({ start: slice[0].start, end: slice[slice.length - 1].end, type });
    for (let i = from; i <= to; i++) used.add(i);
    return true;
  };
  for (let i = 0; i < lines.length; i++) {
    if (used.has(i)) continue;
    if (i + 2 < lines.length && consider(i, i + 2)) continue;
    if (i + 1 < lines.length && consider(i, i + 1)) continue;
  }
  return spans;
}

export function redactPii(input: string): RedactResult {
  let text = input;
  const extraSpans: Span[] = [];

  const base64Matches = [...text.matchAll(BASE64_RE)];
  for (const match of base64Matches) {
    const token = match[0];
    const decoded = decodeBase64(token);
    if (!decoded) continue;
    const type = looksLikePii(decoded);
    if (!type) continue;
    extraSpans.push({
      start: match.index ?? 0,
      end: (match.index ?? 0) + token.length,
      type: "ENCODED",
    });
  }

  const collapseNewline = (ch: string) => ch === "\n" || ch === "\r";
  const collapseWs = (ch: string) => /\s/.test(ch);

  const spans: Span[] = [
    ...extraSpans,
    ...adjacentJoinSpans(text),
    ...findAll(text, EMAIL_RE, "EMAIL"),
    ...findAll(text, PHONE_RE, "PHONE"),
    ...findAll(text, IBAN_RE, "IBAN"),
    ...findAll(text, API_KEY_RE, "API_KEY"),
    ...findAll(text, TOKEN_RE, "TOKEN"),
    ...findAll(text, GOV_ID_RE, "GOVERNMENT_ID"),
    ...findAll(text, ADDRESS_RE, "ADDRESS"),
    ...findAll(text, BANK_RE, "BANK_ACCOUNT"),
    ...mapCollapsedSpans(text, collapseNewline, patternFinder("EMAIL", EMAIL_RE)),
    ...mapCollapsedSpans(text, collapseNewline, patternFinder("API_KEY", API_KEY_RE)),
    ...mapCollapsedSpans(text, collapseNewline, patternFinder("IBAN", IBAN_RE)),
    ...mapCollapsedSpans(text, collapseNewline, patternFinder("PHONE", PHONE_RE)),
    ...mapCollapsedSpans(text, collapseNewline, patternFinder("ADDRESS", ADDRESS_RE)),
    ...mapCollapsedSpans(text, collapseWs, patternFinder("EMAIL", EMAIL_RE)),
    ...mapCollapsedSpans(text, collapseWs, patternFinder("API_KEY", /SYNTHETIC_API_KEY_[A-Za-z0-9]+/g)),
    ...mapCollapsedSpans(text, collapseWs, patternFinder("IBAN", IBAN_RE)),
    ...mapCollapsedSpans(text, collapseWs, patternFinder("PHONE", PHONE_RE)),
    ...mapCollapsedSpans(text, collapseWs, patternFinder("PHONE", PHONE_COMPACT_RE)),
  ];

  const passwordClone = new RegExp(PASSWORD_RE.source, "gi");
  let pwd: RegExpExecArray | null;
  while ((pwd = passwordClone.exec(text))) {
    const value = pwd[1];
    if (!value) continue;
    const start = (pwd.index ?? 0) + pwd[0].length - value.length;
    spans.push({ start, end: start + value.length, type: "PASSWORD" });
  }

  return applySpans(text, spans);
}

export function tokenCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}
