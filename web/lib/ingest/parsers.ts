import type { NormalizedMessage, SourceKind } from "../engine/types";

export type ParseResult = {
  kind: "whatsapp" | "messenger" | "chatgpt" | "claude" | "transcript" | "unknown";
  sourceKind: SourceKind;
  messages: NormalizedMessage[];
  participants: string[];
  error?: string;
};

const WHATSAPP_BRACKET =
  /^\[(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[AP]M)?)\]\s+([^:]+):\s*(.*)$/i;
const WHATSAPP_DASH =
  /^(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?)\s+-\s+([^:]+):\s*(.*)$/;

export function detectEncryptedWhatsApp(name: string, text: string): boolean {
  if (/\.crypt\d+$/i.test(name) || /msgstore\.db/i.test(name)) return true;
  if (/whatsapp.*google drive backup/i.test(name + text.slice(0, 400))) return true;
  if (text.startsWith("\x00") || text.includes("WhatsApp Crypt")) return true;
  return false;
}

export function parseWhatsApp(text: string, filename = "chat.txt"): ParseResult {
  if (detectEncryptedWhatsApp(filename, text)) {
    return {
      kind: "whatsapp",
      sourceKind: "private_msg",
      messages: [],
      participants: [],
      error:
        "WhatsApp Google Drive / device backups are encrypted with a key this app cannot use. Export the chat from the app as a .txt file instead.",
    };
  }
  const messages: NormalizedMessage[] = [];
  const participants = new Set<string>();
  let current: NormalizedMessage | null = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    const match = WHATSAPP_BRACKET.exec(line) || WHATSAPP_DASH.exec(line);
    if (match) {
      if (current) messages.push(current);
      const speaker = match[3].trim();
      participants.add(speaker);
      current = {
        speaker,
        role: "other",
        text: match[4] ?? "",
        timestamp: `${match[1]} ${match[2]}`,
        source: filename,
        sourceKind: "private_msg",
      };
    } else if (current && line) {
      current.text += `\n${line}`;
    }
  }
  if (current) messages.push(current);
  return {
    kind: "whatsapp",
    sourceKind: "private_msg",
    messages,
    participants: [...participants],
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function parseMessenger(json: unknown, filename = "messenger.json"): ParseResult {
  const root = asRecord(json);
  const list = Array.isArray(json)
    ? json
    : Array.isArray(root?.messages)
      ? (root?.messages as unknown[])
      : Array.isArray(root?.chats)
        ? (root?.chats as unknown[])
        : [];
  const messages: NormalizedMessage[] = [];
  const participants = new Set<string>();
  const walk = (items: unknown[]) => {
    for (const item of items) {
      const rec = asRecord(item);
      if (!rec) continue;
      if (Array.isArray(rec.messages)) {
        walk(rec.messages as unknown[]);
        continue;
      }
      const content = rec.content ?? rec.text ?? rec.body;
      if (typeof content !== "string" || !content.trim()) continue;
      const speaker = String(rec.sender_name ?? rec.sender ?? rec.author ?? "unknown");
      participants.add(speaker);
      const ts = rec.timestamp_ms ?? rec.timestamp;
      messages.push({
        speaker,
        role: "other",
        text: content,
        timestamp: typeof ts === "number" ? new Date(ts).toISOString() : undefined,
        source: filename,
        sourceKind: "private_msg",
      });
    }
  };
  walk(list);
  return { kind: "messenger", sourceKind: "private_msg", messages, participants: [...participants] };
}

function chatgptParts(content: unknown): string {
  if (typeof content === "string") return content;
  const rec = asRecord(content);
  if (!rec) return "";
  if (Array.isArray(rec.parts)) return rec.parts.map(String).join("\n");
  if (typeof rec.text === "string") return rec.text;
  return "";
}

export function parseChatGpt(json: unknown, filename = "conversations.json"): ParseResult {
  const conversations = Array.isArray(json)
    ? json
    : Array.isArray(asRecord(json)?.conversations)
      ? (asRecord(json)?.conversations as unknown[])
      : [json];
  const messages: NormalizedMessage[] = [];
  for (const convo of conversations) {
    const rec = asRecord(convo);
    if (!rec) continue;
    const mapping = asRecord(rec.mapping);
    if (mapping) {
      for (const node of Object.values(mapping)) {
        const nodeRec = asRecord(node);
        const msg = asRecord(nodeRec?.message);
        if (!msg) continue;
        const author = asRecord(msg.author);
        const role = String(author?.role ?? "user");
        const text = chatgptParts(msg.content);
        if (!text.trim()) continue;
        messages.push({
          speaker: role,
          role: role === "assistant" ? "assistant" : "uploader",
          text,
          timestamp: typeof msg.create_time === "number" ? new Date(msg.create_time * 1000).toISOString() : undefined,
          source: filename,
          sourceKind: "ai_chat",
        });
      }
      continue;
    }
    if (Array.isArray(rec.messages)) {
      for (const item of rec.messages as unknown[]) {
        const m = asRecord(item);
        if (!m) continue;
        const role = String(m.role ?? "user");
        const text = chatgptParts(m.content) || String(m.text ?? "");
        if (!text.trim()) continue;
        messages.push({
          speaker: role,
          role: role === "assistant" ? "assistant" : "uploader",
          text,
          source: filename,
          sourceKind: "ai_chat",
        });
      }
    }
  }
  return {
    kind: "chatgpt",
    sourceKind: "ai_chat",
    messages,
    participants: [...new Set(messages.map((m) => m.speaker))],
  };
}

export function parseClaude(json: unknown, filename = "claude.json"): ParseResult {
  const root = asRecord(json);
  const chats = Array.isArray(json)
    ? json
    : Array.isArray(root?.conversations)
      ? (root?.conversations as unknown[])
      : Array.isArray(root?.chats)
        ? (root?.chats as unknown[])
        : [json];
  const messages: NormalizedMessage[] = [];
  const walk = (items: unknown[]) => {
    for (const item of items) {
      const rec = asRecord(item);
      if (!rec) continue;
      const nested = rec.chat_messages ?? rec.messages;
      if (Array.isArray(nested)) {
        walk(nested as unknown[]);
        continue;
      }
      const text =
        typeof rec.text === "string"
          ? rec.text
          : typeof rec.content === "string"
            ? rec.content
            : Array.isArray(rec.content)
              ? rec.content
                  .map((c) => (typeof c === "string" ? c : String(asRecord(c)?.text ?? "")))
                  .join("\n")
              : "";
      if (!text.trim()) continue;
      const role = String(rec.role ?? rec.sender ?? "human");
      const isAssistant = /assistant|claude/i.test(role);
      messages.push({
        speaker: role,
        role: isAssistant ? "assistant" : "uploader",
        text,
        timestamp: typeof rec.created_at === "string" ? rec.created_at : undefined,
        source: filename,
        sourceKind: "ai_chat",
      });
    }
  };
  walk(chats);
  return {
    kind: "claude",
    sourceKind: "ai_chat",
    messages,
    participants: [...new Set(messages.map((m) => m.speaker))],
  };
}

export function applyUploaderConsent(
  parsed: ParseResult,
  uploaderName: string | undefined,
): ParseResult {
  if (parsed.sourceKind === "ai_chat") {
    const kept = parsed.messages.filter((m) => m.role === "uploader" || m.role === "subject");
    const contextOnly = parsed.messages.filter((m) => m.role === "assistant" || m.role === "other");
    const contextualised = kept.map((m, i) => {
      const prior = contextOnly[i];
      if (!prior) return m;
      return {
        ...m,
        text: m.text,
      };
    });
    return { ...parsed, messages: contextualised };
  }
  if (parsed.sourceKind !== "private_msg") return parsed;
  const name = (uploaderName ?? "").trim().toLowerCase();
  if (!name) {
    return {
      ...parsed,
      error:
        parsed.error ??
        "Name the speaker in this export who is you. Only that person's messages are modelled; others are used as context then discarded.",
      messages: [],
    };
  }
  const kept: NormalizedMessage[] = [];
  for (let i = 0; i < parsed.messages.length; i++) {
    const msg = parsed.messages[i];
    if (msg.speaker.toLowerCase() === name) {
      kept.push({ ...msg, role: "uploader" });
    }
  }
  return { ...parsed, messages: kept };
}

export function parseUpload(filename: string, content: string, uploaderName?: string): ParseResult {
  const lower = filename.toLowerCase();
  if (detectEncryptedWhatsApp(filename, content)) {
    return parseWhatsApp(content, filename);
  }
  if (lower.endsWith(".txt") || /whatsapp/i.test(lower)) {
    return applyUploaderConsent(parseWhatsApp(content, filename), uploaderName);
  }
  let json: unknown = null;
  try {
    json = JSON.parse(content);
  } catch {
    return applyUploaderConsent(
      {
        kind: "transcript",
        sourceKind: "public_trace",
        messages: content
          .split(/\n+/)
          .filter(Boolean)
          .map((text, i) => ({
            speaker: "subject",
            role: "subject" as const,
            text,
            source: filename,
            sourceKind: "public_trace" as const,
          })),
        participants: ["subject"],
      },
      uploaderName,
    );
  }
  if (/message|inbox|facebook|messenger/i.test(lower) || looksMessenger(json)) {
    return applyUploaderConsent(parseMessenger(json, filename), uploaderName);
  }
  if (/claude|anthropic/i.test(lower) || looksClaude(json)) {
    return applyUploaderConsent(parseClaude(json, filename), uploaderName);
  }
  return applyUploaderConsent(parseChatGpt(json, filename), uploaderName);
}

function looksMessenger(json: unknown): boolean {
  const rec = asRecord(json);
  if (Array.isArray(rec?.participants) && Array.isArray(rec?.messages)) return true;
  const first = Array.isArray(rec?.messages) ? asRecord((rec?.messages as unknown[])[0]) : null;
  return Boolean(first && "sender_name" in first);
}

function looksClaude(json: unknown): boolean {
  const rec = asRecord(json);
  return Boolean(rec?.chat_messages || rec?.uuid);
}
