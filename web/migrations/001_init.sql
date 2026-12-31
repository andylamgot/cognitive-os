create table if not exists companions (
  id uuid primary key,
  owner_sub text not null,
  name text not null,
  handle text,
  avatar_url text,
  source_kind text not null,
  disclosure text not null,
  modules jsonb not null,
  files jsonb not null,
  traits jsonb not null,
  ingest_meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists companions_owner_idx on companions (owner_sub);

create table if not exists memories (
  id uuid primary key,
  companion_id uuid not null references companions (id) on delete cascade,
  body text not null,
  created_at timestamptz not null,
  last_access timestamptz not null,
  importance int not null,
  kind text not null,
  source_log_id text,
  leaf_ids jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb
);

create index if not exists memories_companion_idx on memories (companion_id);

create table if not exists messages (
  id uuid primary key,
  companion_id uuid not null references companions (id) on delete cascade,
  role text not null,
  body text not null,
  confidence double precision,
  guessing boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists messages_companion_idx on messages (companion_id, created_at);

create table if not exists logs (
  id uuid primary key,
  companion_id uuid not null references companions (id) on delete cascade,
  created_at timestamptz not null default now(),
  kind text not null,
  payload jsonb not null
);
