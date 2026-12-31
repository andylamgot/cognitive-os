import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const BLOCKED_HOSTS = new Set(["localhost", "metadata.google.internal"]);

function isPrivateIp(ip: string): boolean {
  if (ip === "127.0.0.1" || ip === "::1" || ip === "0.0.0.0") return true;
  if (ip.startsWith("10.") || ip.startsWith("192.168.") || ip.startsWith("169.254.")) return true;
  const m = /^172\.(\d+)\./.exec(ip);
  if (m) {
    const n = Number(m[1]);
    if (n >= 16 && n <= 31) return true;
  }
  if (ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80")) return true;
  return false;
}

export async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid URL.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Only http(s) URLs are allowed.");
  }
  const host = url.hostname.toLowerCase();
  if (BLOCKED_HOSTS.has(host) || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("That host is not allowed.");
  }
  const ips = isIP(host) ? [host] : (await lookup(host, { all: true })).map((r) => r.address);
  if (!ips.length || ips.some(isPrivateIp)) {
    throw new Error("That host is not a public address.");
  }
  return url;
}

export async function fetchPublicText(raw: string, maxBytes = 750_000): Promise<{ url: string; text: string; title?: string; image?: string }> {
  const url = await assertPublicUrl(raw);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(url, {
      redirect: "manual",
      signal: controller.signal,
      headers: { "user-agent": "CognitiveOSCompanion/1.0" },
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) throw new Error("Redirect missing location.");
      const next = new URL(loc, url);
      await assertPublicUrl(next.toString());
      return fetchPublicText(next.toString(), maxBytes);
    }
    if (!res.ok) throw new Error(`Fetch failed (${res.status}).`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > maxBytes) throw new Error("Page too large.");
    const html = buf.toString("utf8");
    const title = /<title[^>]*>([^<]+)<\/title>/i.exec(html)?.[1]?.trim();
    const image =
      /property=["']og:image["'][^>]*content=["']([^"']+)/i.exec(html)?.[1] ||
      /content=["']([^"']+)["'][^>]*property=["']og:image["']/i.exec(html)?.[1];
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 40_000);
    return { url: url.toString(), text, title, image };
  } finally {
    clearTimeout(timer);
  }
}
