-- Run once as the Neon project owner (docs/adr/0006). The API's role,
-- surge_api, has read_write access to tables in public and cannot run DDL.
create table if not exists sg_cases (
  id text primary key,
  doc jsonb not null,
  delete_hash bytea not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists sg_cases_expires on sg_cases (expires_at);
