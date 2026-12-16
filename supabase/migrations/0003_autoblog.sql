-- เฟส 3: คิวงานเจนบทความ + Autoblog (ตั้งเวลาทำซ้ำ)
-- รันใน Supabase > SQL Editor หลัง 0001 และ 0002 รันซ้ำได้ ไม่ลบข้อมูลเดิม

begin;

create table if not exists public.autoblogs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete set null,
  site_id uuid references public.sites(id) on delete set null,
  name text not null,
  source text not null default 'keywords' check (source in ('keywords', 'rss')),
  keywords jsonb not null default '[]'::jsonb,   -- คิวคีย์เวิร์ดที่ยังไม่ถูกใช้
  feed_url text,
  seen jsonb not null default '[]'::jsonb,       -- ลิงก์ RSS ที่ใช้แล้ว
  days integer[] not null,                       -- 0 = อาทิตย์
  times text[] not null,                         -- 'HH:MM' เวลาไทย
  per_run integer not null default 1 check (per_run between 1 and 10),
  start_date date not null default current_date,
  mode text not null default 'review' check (mode in ('review', 'draft', 'publish')),
  paused boolean not null default false,
  last_slot timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  autoblog_id uuid references public.autoblogs(id) on delete set null,
  campaign_id uuid references public.campaigns(id) on delete set null,
  site_id uuid references public.sites(id) on delete set null,
  keyword text not null,
  title text not null default '',
  source_url text,
  mode text not null default 'review' check (mode in ('review', 'draft', 'publish')),
  run_at timestamptz,                            -- null = ยังไม่ตั้งเวลา
  status text not null default 'pending'
    check (status in ('pending', 'running', 'needs_review', 'done', 'failed')),
  article_id uuid references public.articles(id) on delete set null,
  error text,
  attempts integer not null default 0,
  locked_at timestamptz,
  usage jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists jobs_due on public.jobs (status, run_at);
create index if not exists jobs_workspace on public.jobs (workspace_id, created_at desc);

-- เบราว์เซอร์อ่านได้อย่างเดียว การเขียนทั้งหมดผ่านเซิร์ฟเวอร์
alter table public.autoblogs enable row level security;
alter table public.jobs enable row level security;
revoke all on public.autoblogs, public.jobs from anon, authenticated;
grant select on public.autoblogs, public.jobs to authenticated;

drop policy if exists "members read" on public.autoblogs;
create policy "members read" on public.autoblogs
  for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists "members read" on public.jobs;
create policy "members read" on public.jobs
  for select to authenticated using (public.is_workspace_member(workspace_id));

commit;

notify pgrst, 'reload schema';
