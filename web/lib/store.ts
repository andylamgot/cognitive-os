import { randomUUID } from "node:crypto";
import { sql } from "./db";
import type { CompanionCompile, MemoryRecord, Trait } from "./engine/types";

export type CompanionRow = {
  id: string;
  owner_sub: string;
  name: string;
  handle: string | null;
  avatar_url: string | null;
  source_kind: string;
  disclosure: string;
  modules: CompanionCompile["modules"];
  files: CompanionCompile["files"];
  traits: Trait[];
  ingest_meta: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

function asIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

export async function listCompanions(ownerSub: string): Promise<CompanionRow[]> {
  const rows = await sql<CompanionRow>(
    "select * from companions where owner_sub = $1 order by created_at desc",
    [ownerSub],
  );
  return rows.map(normalizeCompanion);
}

export async function getCompanion(id: string, ownerSub: string): Promise<CompanionRow | null> {
  const rows = await sql<CompanionRow>(
    "select * from companions where id = $1 and owner_sub = $2",
    [id, ownerSub],
  );
  return rows[0] ? normalizeCompanion(rows[0]) : null;
}

function normalizeCompanion(row: CompanionRow): CompanionRow {
  return {
    ...row,
    created_at: asIso(row.created_at),
    updated_at: asIso(row.updated_at),
  };
}

export async function insertCompanion(input: {
  ownerSub: string;
  name: string;
  handle?: string;
  avatarUrl?: string;
  sourceKind: string;
  compiled: CompanionCompile;
  ingestMeta?: Record<string, unknown>;
}): Promise<CompanionRow> {
  const id = randomUUID();
  const now = new Date().toISOString();
  await sql(
    `insert into companions (
      id, owner_sub, name, handle, avatar_url, source_kind, disclosure, modules, files, traits, ingest_meta, created_at, updated_at
    ) values ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10::jsonb,$11::jsonb,$12,$12)`,
    [
      id,
      input.ownerSub,
      input.name,
      input.handle ?? null,
      input.avatarUrl ?? null,
      input.sourceKind,
      input.compiled.disclosure,
      JSON.stringify(input.compiled.modules),
      JSON.stringify(input.compiled.files),
      JSON.stringify(input.compiled.traits),
      JSON.stringify(input.ingestMeta ?? {}),
      now,
    ],
  );
  const row = await getCompanion(id, input.ownerSub);
  if (!row) throw new Error("Failed to load companion after insert");
  return row;
}

export async function deleteCompanion(id: string, ownerSub: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(
    "delete from companions where id = $1 and owner_sub = $2 returning id",
    [id, ownerSub],
  );
  return rows.length > 0;
}

export async function addMemories(companionId: string, records: MemoryRecord[]): Promise<void> {
  for (const rec of records) {
    await sql(
      `insert into memories (id, companion_id, body, created_at, last_access, importance, kind, source_log_id, leaf_ids)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)`,
      [
        rec.id,
        companionId,
        rec.body,
        rec.createdAt,
        rec.lastAccess,
        rec.importance,
        rec.kind,
        rec.sourceLogId ?? null,
        JSON.stringify(rec.leafIds ?? []),
      ],
    );
  }
}

export async function listMemories(companionId: string): Promise<MemoryRecord[]> {
  const rows = await sql<{
    id: string;
    body: string;
    created_at: string;
    last_access: string;
    importance: number;
    kind: "observation" | "reflection";
    source_log_id: string | null;
    leaf_ids: string[];
  }>("select * from memories where companion_id = $1 order by created_at asc", [companionId]);
  return rows.map((r) => ({
    id: r.id,
    body: r.body,
    createdAt: asIso(r.created_at),
    lastAccess: asIso(r.last_access),
    importance: r.importance,
    kind: r.kind,
    sourceLogId: r.source_log_id ?? undefined,
    leafIds: r.leaf_ids,
  }));
}

export async function touchMemories(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const now = new Date().toISOString();
  for (const id of ids) {
    await sql("update memories set last_access = $1 where id = $2", [now, id]);
  }
}

export async function addMessage(input: {
  companionId: string;
  role: string;
  body: string;
  confidence?: number;
  guessing?: boolean;
}): Promise<void> {
  await sql(
    `insert into messages (id, companion_id, role, body, confidence, guessing)
     values ($1,$2,$3,$4,$5,$6)`,
    [
      randomUUID(),
      input.companionId,
      input.role,
      input.body,
      input.confidence ?? null,
      input.guessing ?? false,
    ],
  );
}

export async function listMessages(companionId: string) {
  return sql<{
    id: string;
    role: string;
    body: string;
    confidence: number | null;
    guessing: boolean;
    created_at: string;
  }>(
    "select id, role, body, confidence, guessing, created_at from messages where companion_id = $1 order by created_at asc",
    [companionId],
  );
}

export async function addLog(companionId: string, kind: string, payload: Record<string, unknown>) {
  await sql("insert into logs (id, companion_id, kind, payload) values ($1,$2,$3,$4::jsonb)", [
    randomUUID(),
    companionId,
    kind,
    JSON.stringify(payload),
  ]);
}

export async function appendFile(companionId: string, ownerSub: string, filename: string, extra: string) {
  const row = await getCompanion(companionId, ownerSub);
  if (!row) return;
  const files = { ...row.files, [filename]: `${row.files[filename as keyof typeof row.files] ?? ""}\n${extra}` };
  await sql("update companions set files = $1::jsonb, updated_at = now() where id = $2 and owner_sub = $3", [
    JSON.stringify(files),
    companionId,
    ownerSub,
  ]);
}
