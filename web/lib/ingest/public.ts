import { fetchPublicText } from "../ssrf";
import type { NormalizedMessage } from "../engine/types";

export type PublicTrace = {
  name: string;
  handle?: string;
  avatarUrl?: string;
  url: string;
  messages: NormalizedMessage[];
  note?: string;
};

function handleFromInput(raw: string): string | null {
  const trimmed = raw.trim();
  const at = trimmed.match(/^@([A-Za-z0-9_]{1,39})$/);
  if (at) return at[1];
  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, "");
    if (host === "x.com" || host === "twitter.com" || host === "github.com") {
      const part = url.pathname.split("/").filter(Boolean)[0];
      if (part) return part.replace(/^@/, "");
    }
  } catch {
    /* not a url */
  }
  return null;
}

async function githubUser(login: string): Promise<PublicTrace | null> {
  const res = await fetch(`https://api.github.com/users/${encodeURIComponent(login)}`, {
    headers: { "user-agent": "ReverseMind/1.0", accept: "application/vnd.github+json" },
  });
  if (!res.ok) return null;
  const user = (await res.json()) as {
    name?: string;
    login: string;
    bio?: string;
    blog?: string;
    avatar_url?: string;
    html_url: string;
  };
  const eventsRes = await fetch(`https://api.github.com/users/${encodeURIComponent(login)}/events/public?per_page=20`, {
    headers: { "user-agent": "ReverseMind/1.0", accept: "application/vnd.github+json" },
  });
  const events = eventsRes.ok ? ((await eventsRes.json()) as { type?: string; repo?: { name?: string } }[]) : [];
  const lines = [
    user.bio,
    user.blog ? `Site: ${user.blog}` : "",
    ...events.slice(0, 8).map((e) => `${e.type ?? "event"} on ${e.repo?.name ?? "repo"}`),
  ].filter(Boolean) as string[];
  return {
    name: user.name || user.login,
    handle: `@${user.login}`,
    avatarUrl: user.avatar_url,
    url: user.html_url,
    messages: lines.map((text, i) => ({
      speaker: user.login,
      role: "subject" as const,
      text,
      source: user.html_url,
      sourceKind: "public_trace" as const,
    })),
    note: "Public GitHub traces only. X timeline ingest is planned. Performative; low confidence for ranked values.",
  };
}

export async function ingestPublicInput(raw: string): Promise<PublicTrace> {
  const handle = handleFromInput(raw);
  if (handle) {
    const gh = await githubUser(handle);
    if (gh && gh.messages.length) return gh;
  }
  const url = raw.trim().startsWith("http")
    ? raw.trim()
    : handle
      ? `https://github.com/${handle}`
      : raw.trim();
  const page = await fetchPublicText(url);
  const messages: NormalizedMessage[] = page.text
    .split(/(?<=\.)\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 40)
    .slice(0, 40)
    .map((text) => ({
      speaker: page.title || "subject",
      role: "subject",
      text,
      source: page.url,
      sourceKind: "public_trace",
    }));
  return {
    name: page.title?.slice(0, 80) || handle || "Public trace",
    handle: handle ? `@${handle}` : undefined,
    avatarUrl: page.image,
    url: page.url,
    messages,
    note: "Public webpage traces. Stated principles only; not ranked values under pressure.",
  };
}
