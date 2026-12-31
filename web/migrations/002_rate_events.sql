create table if not exists rate_events (
  owner_sub text not null,
  kind text not null,
  created_at timestamptz not null default now()
);

create index if not exists rate_events_lookup on rate_events (owner_sub, kind, created_at);
