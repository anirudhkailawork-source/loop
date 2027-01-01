-- Everything lives in its own schema, so Supabase's public Data API never exposes it.
-- Row level security is also on with no policies: only the server's own connection can read these tables.
create schema if not exists loop;

create table if not exists loop.users(
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null,
  password text not null,
  created_at timestamptz not null default now()
);

create table if not exists loop.sessions(
  id text primary key,
  user_id uuid not null references loop.users on delete cascade,
  expires_at timestamptz not null
);

create table if not exists loop.workspaces(
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid not null references loop.users on delete cascade,
  invite_token text unique,
  created_at timestamptz not null default now()
);

create table if not exists loop.members(
  workspace_id uuid references loop.workspaces on delete cascade,
  user_id uuid references loop.users on delete cascade,
  role text not null check(role in('owner','admin','member')),
  created_at timestamptz not null default now(),
  primary key(workspace_id,user_id)
);

create table if not exists loop.folders(
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references loop.workspaces on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists loop.requests(
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  workspace_id uuid not null references loop.workspaces on delete cascade,
  owner_id uuid not null references loop.users on delete cascade,
  title text not null,
  message text not null default '',
  expires_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists loop.videos(
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references loop.workspaces on delete cascade,
  owner_id uuid not null references loop.users on delete cascade,
  folder_id uuid references loop.folders on delete set null,
  request_id uuid references loop.requests on delete set null,
  guest_name text,
  title text not null,
  description text not null default '',
  status text not null default 'recording' check(status in('recording','ready')),
  visibility text not null default 'private' check(visibility in('private','workspace')),
  asset_id uuid,
  duration_ms int not null default 0,
  width int not null default 0,
  height int not null default 0,
  has_poster boolean not null default false,
  transcript jsonb not null default '[]',
  quiet jsonb not null default '[]',
  version int not null default 1,
  wanted int not null default 1,
  outcome text,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists videos_ws on loop.videos(workspace_id, created_at desc);

create table if not exists loop.assets(
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references loop.videos on delete cascade,
  status text not null default 'open' check(status in('open','done')),
  created_at timestamptz not null default now(),
  last_part_at timestamptz not null default now()
);

create table if not exists loop.parts(
  asset_id uuid references loop.assets on delete cascade,
  idx int not null,
  size int not null,
  primary key(asset_id,idx)
);

create table if not exists loop.links(
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references loop.videos on delete cascade,
  token text not null unique,
  label text not null,
  password text,
  expires_at timestamptz,
  max_views int,
  ask_name boolean not null default false,
  allow_comments boolean not null default true,
  allow_download boolean not null default false,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists links_video on loop.links(video_id);

create table if not exists loop.views(
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references loop.videos on delete cascade,
  link_id uuid references loop.links on delete cascade,
  user_id uuid references loop.users on delete set null,
  viewer text not null default '',
  watched text not null default repeat('0',100),
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create index if not exists views_video on loop.views(video_id, created_at desc);

create table if not exists loop.comments(
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references loop.videos on delete cascade,
  parent_id uuid references loop.comments on delete cascade,
  user_id uuid references loop.users on delete set null,
  author text not null,
  body text not null,
  at_ms int not null default 0,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists comments_video on loop.comments(video_id, created_at);

create table if not exists loop.chapters(
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references loop.videos on delete cascade,
  at_ms int not null,
  title text not null
);
-- A question pinned to a moment. A video with questions is a loop: it stays open until people answer and the owner closes it.

create table if not exists loop.asks(
  id uuid primary key default gen_random_uuid(),
  video_id uuid not null references loop.videos on delete cascade,
  at_ms int not null,
  kind text not null check(kind in('approve','choice','text')),
  prompt text not null,
  options jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index if not exists asks_video on loop.asks(video_id, at_ms);

create table if not exists loop.answers(
  id uuid primary key default gen_random_uuid(),
  ask_id uuid not null references loop.asks on delete cascade,
  view_id uuid not null references loop.views on delete cascade,
  user_id uuid references loop.users on delete set null,
  author text not null,
  choice text,
  body text not null default '',
  created_at timestamptz not null default now(),
  unique(ask_id,view_id)
);

create table if not exists loop.trash(
  path text primary key,
  created_at timestamptz not null default now()
);

create table if not exists loop.rate(
  key text primary key,
  hits int not null,
  resets_at timestamptz not null
);
do $$ declare t text; begin for t in select tablename from pg_tables where schemaname='loop' loop execute format('alter table loop.%I enable row level security', t); end loop; end $$;
