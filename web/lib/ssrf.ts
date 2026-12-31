import { lookup as dnsLookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";

const BLOCKED_HOSTS = new Set([
  "localhost",
  "localhost.",
  "metadata.google.internal",
  "metadata.internal",
  "kubernetes.default.svc",
]);

const V4_RANGES: { prefix: number; bits: number }[] = [
  { prefix: 0x00000000, bits: 8 },
  { prefix: 0x0a000000, bits: 8 },
  { prefix: 0x7f000000, bits: 8 },
  { prefix: 0xa9fe0000, bits: 16 },
  { prefix: 0xac100000, bits: 12 },
  { prefix: 0xc0a80000, bits: 16 },
  { prefix: 0x64400000, bits: 10 },
  { prefix: 0xc0000000, bits: 24 },
  { prefix: 0xc0000200, bits: 24 },
  { prefix: 0xc6120000, bits: 15 },
  { prefix: 0xc6336400, bits: 24 },
  { prefix: 0xcb007100, bits: 24 },
  { prefix: 0xe0000000, bits: 4 },
  { prefix: 0xf0000000, bits: 4 },
];

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return (((nums[0] << 24) >>> 0) + (nums[1] << 16) + (nums[2] << 8) + nums[3]) >>> 0;
}

function inCidr(ip: number, prefix: number, bits: number): boolean {
  if (bits <= 0) return true;
  const mask = bits >= 32 ? 0xffffffff : (~0 << (32 - bits)) >>> 0;
  return (ip & mask) === (prefix & mask);
}

function expandIpv4Shorthand(host: string): string | null {
  if (/^\d+$/.test(host)) {
    const n = Number(host);
    if (!Number.isInteger(n) || n < 0 || n > 0xffffffff) return null;
    return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
  }
  const parts = host.split(".");
  if (parts.length >= 2 && parts.length < 4 && parts.every((p) => /^\d+$/.test(p))) {
    const nums = parts.map(Number);
    if (nums.some((n) => n < 0 || n > 255)) return null;
    if (parts.length === 2) return `${nums[0]}.0.0.${nums[1]}`;
    return `${nums[0]}.${nums[1]}.0.${nums[2]}`;
  }
  return null;
}

function parseIpv6(ip: string): bigint | null {
  let raw = ip.toLowerCase();
  if (raw.startsWith("[") && raw.endsWith("]")) raw = raw.slice(1, -1);
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(raw);
  if (mapped) return null;
  if (raw.includes(".")) {
    const idx = raw.lastIndexOf(":");
    const v4 = raw.slice(idx + 1);
    const v4int = ipv4ToInt(v4);
    if (v4int == null) return null;
    raw = `${raw.slice(0, idx)}:0:0`;
  }
  const halves = raw.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  if (left.concat(right).some((h) => !/^[0-9a-f]{1,4}$/.test(h))) return null;
  const missing = 8 - (left.length + right.length);
  if (missing < 0 || (halves.length === 1 && missing !== 0)) return null;
  const groups = [...left, ...Array(Math.max(0, missing)).fill("0"), ...right];
  if (groups.length !== 8) return null;
  return groups.reduce((acc, g) => (acc << 16n) + BigInt(parseInt(g, 16)), 0n);
}

function ipv6In(ip: bigint, prefix: bigint, bits: number): boolean {
  if (bits <= 0) return true;
  const mask = bits >= 128 ? (1n << 128n) - 1n : ((1n << BigInt(bits)) - 1n) << BigInt(128 - bits);
  return (ip & mask) === (prefix & mask);
}

export function isPrivateIp(ip: string): boolean {
  const trimmed = ip.replace(/^\[|\]$/g, "").toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(trimmed);
  if (mapped) return isPrivateIp(mapped[1]);
  const mappedHex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(trimmed);
  if (mappedHex) {
    const hi = parseInt(mappedHex[1], 16);
    const lo = parseInt(mappedHex[2], 16);
    return isPrivateIp(`${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`);
  }
  const v4 = ipv4ToInt(trimmed) ?? ipv4ToInt(expandIpv4Shorthand(trimmed) ?? "");
  if (v4 != null) {
    return V4_RANGES.some((r) => inCidr(v4, r.prefix, r.bits));
  }
  const v6 = parseIpv6(trimmed);
  if (v6 == null) return true;
  if (v6 === 0n || v6 === 1n) return true;
  if (ipv6In(v6, 0xfc00n << 112n, 7)) return true;
  if (ipv6In(v6, 0xfe80n << 112n, 10)) return true;
  if (ipv6In(v6, 0xff00n << 112n, 8)) return true;
  if (ipv6In(v6, 0x2001db8n << 96n, 32)) return true;
  return false;
}

function hostAllowedName(host: string): boolean {
  const h = host.replace(/\.$/, "").toLowerCase();
  if (BLOCKED_HOSTS.has(h) || BLOCKED_HOSTS.has(`${h}.`)) return false;
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) {
    return false;
  }
  if (h.endsWith(".arpa")) return false;
  return true;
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
  if (url.username || url.password) {
    throw new Error("That host is not allowed.");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!hostAllowedName(host)) {
    throw new Error("That host is not allowed.");
  }
  const literal = isIP(host) ? host : expandIpv4Shorthand(host);
  if (literal && isIP(literal)) {
    if (isPrivateIp(literal)) throw new Error("That host is not a public address.");
    return url;
  }
  const records = await dnsLookup(host, { all: true, verbatim: true });
  const ips = records.map((r) => r.address);
  if (!ips.length || ips.some((ip) => isPrivateIp(ip))) {
    throw new Error("That host is not a public address.");
  }
  return url;
}

function requestOnce(url: URL, timeoutMs: number): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }> {
  const lib = url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const req = lib.request(
      url,
      {
        method: "GET",
        timeout: timeoutMs,
        headers: { "user-agent": "CognitiveOSCompanion/1.0", accept: "text/html,application/json,text/plain" },
        lookup: (hostname, _options, callback) => {
          void dnsLookup(hostname, { all: true, verbatim: true })
            .then((rows) => {
              if (!rows.length || rows.some((r) => isPrivateIp(r.address))) {
                const err = new Error("That host is not a public address.") as NodeJS.ErrnoException;
                err.code = "ENOTFOUND";
                callback(err, "", 4);
                return;
              }
              callback(null, rows[0].address, rows[0].family);
            })
            .catch((cause: unknown) => {
              const err = (cause instanceof Error ? cause : new Error(String(cause))) as NodeJS.ErrnoException;
              callback(err, "", 4);
            });
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > 750_000) {
            req.destroy();
            reject(new Error("Page too large."));
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks),
          });
        });
      },
    );
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("Fetch timed out."));
    });
    req.on("error", reject);
    req.end();
  });
}

export async function fetchPublicText(
  raw: string,
  maxBytes = 750_000,
  hops = 0,
): Promise<{ url: string; text: string; title?: string; image?: string }> {
  if (hops > 3) throw new Error("Too many redirects.");
  const url = await assertPublicUrl(raw);
  const res = await requestOnce(url, 10_000);
  if (res.status >= 300 && res.status < 400) {
    const loc = Array.isArray(res.headers.location) ? res.headers.location[0] : res.headers.location;
    if (!loc) throw new Error("Redirect missing location.");
    const next = new URL(loc, url);
    await assertPublicUrl(next.toString());
    return fetchPublicText(next.toString(), maxBytes, hops + 1);
  }
  if (res.status < 200 || res.status >= 300) throw new Error(`Fetch failed (${res.status}).`);
  if (res.body.length > maxBytes) throw new Error("Page too large.");
  const html = res.body.toString("utf8");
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
}
