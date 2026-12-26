create sequence if not exists workspace_version_seq start 1000000;

create table if not exists workspace (
  user_id text not null references "user"(id) on delete cascade,
  id text not null,
  version integer not null default 1,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists usage_count (
  bucket text not null,
  starts timestamptz not null,
  used integer not null default 0,
  primary key (bucket, starts)
);
create index if not exists usage_count_starts on usage_count (starts);
