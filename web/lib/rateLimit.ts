import { sql } from "./db";
import { jsonHeaders } from "./auth";

const WINDOWS = {
  build: { max: 8, windowMs: 60 * 60 * 1000 },
  chat: { max: 40, windowMs: 10 * 60 * 1000 },
} as const;

export type RateKind = keyof typeof WINDOWS;

export async function enforceRateLimit(ownerSub: string, kind: RateKind): Promise<Response | null> {
  const rule = WINDOWS[kind];
  const since = new Date(Date.now() - rule.windowMs).toISOString();
  const rows = await sql<{ n: string | number }>(
    "select count(*)::int as n from rate_events where owner_sub = $1 and kind = $2 and created_at >= $3",
    [ownerSub, kind, since],
  );
  const n = Number(rows[0]?.n ?? 0);
  if (n >= rule.max) {
    return Response.json(
      { error: "Slow down — too many requests in a short time. Try again in a few minutes." },
      { status: 429, headers: jsonHeaders() },
    );
  }
  await sql("insert into rate_events (owner_sub, kind) values ($1, $2)", [ownerSub, kind]);
  return null;
}
