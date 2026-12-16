-- เฟส 1: ย้ายข้อมูลแคมเปญเข้าฐานข้อมูล + โครงสร้างหลายผู้ใช้
-- รันใน Supabase > SQL Editor ได้ซ้ำโดยไม่เสียข้อมูล (รัน 0000 ก่อนเพื่อสำรอง)
--
-- ก่อนรัน: เซิร์ฟเวอร์ (Cloudflare และ .env.local) ต้องตั้ง SUPABASE_SECRET_KEY ไว้แล้ว
-- เพราะไฟล์นี้ปิดไม่ให้เบราว์เซอร์/anon key อ่านตาราง global_settings ที่เก็บ API key

begin;

-- ---------------------------------------------------------------------------
-- 1) ของที่ใช้อยู่จริงแต่ยังไม่เคยมีใน SQL
-- ---------------------------------------------------------------------------
create table if not exists public.global_settings (
  id integer primary key,
  text_api_key text,
  text_api_model text,
  text_api_base_url text,
  updated_at timestamptz default now()
);
insert into public.global_settings (id) values (1) on conflict (id) do nothing;

alter table public.articles
  add column if not exists keyword text,
  add column if not exists language text;

-- ---------------------------------------------------------------------------
-- 2) อุดช่องโหว่สิทธิ์เดิม
-- ---------------------------------------------------------------------------
-- 2.1 users: policy แอดมินเดิมเชื่อ user_metadata.role ซึ่งผู้ใช้แก้เองได้
--     และผู้ใช้แก้แถวของตัวเอง (เครดิต/แพ็กเกจ) ได้ — ให้อ่านแถวตัวเองได้อย่างเดียว
--     งานแอดมินทั้งหมดทำผ่านเซิร์ฟเวอร์ด้วย secret key อยู่แล้ว
do $$
declare p record;
begin
  for p in select tablename, policyname from pg_policies
           where schemaname = 'public' and tablename in ('users', 'global_settings') loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

alter table public.users enable row level security;
create policy "Users can view own profile" on public.users
  for select to authenticated using (auth.uid() = id);
revoke insert, update, delete, truncate on public.users from anon, authenticated;

-- 2.2 global_settings: เซิร์ฟเวอร์เท่านั้น
alter table public.global_settings enable row level security;
revoke all on public.global_settings from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3) ตารางใหม่
-- ---------------------------------------------------------------------------
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  is_personal boolean not null default false,
  plan text not null default 'free',
  created_at timestamptz not null default now()
);
create unique index if not exists workspaces_one_personal
  on public.workspaces (owner_id) where is_personal;

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'editor' check (role in ('owner', 'admin', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index if not exists workspace_members_user on public.workspace_members (user_id);

-- เว็บไซต์ของลูกค้า (รหัส WordPress จะแยกไปตารางที่เบราว์เซอร์อ่านไม่ได้ในเฟส 2)
create table if not exists public.sites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  url text,
  platform text not null default 'wordpress',
  language text,
  brand_brief text,
  created_at timestamptz not null default now(),
  unique (id, workspace_id)
);

create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  type text,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- "โปรเจ็กต์" ในหน้าเว็บ = 1 แถว: การตั้งค่า + รายการคีย์เวิร์ด
create table if not exists public.campaigns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  site_id uuid,
  name text not null,
  settings jsonb not null default '{}'::jsonb,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (site_id, workspace_id) references public.sites (id, workspace_id)
);
create unique index if not exists campaigns_one_default
  on public.campaigns (workspace_id) where is_default;

create table if not exists public.keywords (
  campaign_id uuid not null,
  id text not null,                      -- id ที่หน้าเว็บสร้าง (ใช้ตอนย้ายข้อมูลเก่าไม่ให้ซ้ำ)
  workspace_id uuid not null,
  keyword text not null,
  title text not null default '',
  language text,
  overrides jsonb,
  status text not null default 'queued' check (status in ('queued', 'generating', 'used', 'skipped')),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (campaign_id, id),
  foreign key (campaign_id, workspace_id)
    references public.campaigns (id, workspace_id) on delete cascade
);

alter table public.articles
  add column if not exists workspace_id uuid references public.workspaces(id) on delete set null,
  add column if not exists site_id uuid references public.sites(id) on delete set null,
  add column if not exists campaign_id uuid references public.campaigns(id) on delete set null,
  add column if not exists config_snapshot jsonb,
  add column if not exists meta_description text,
  add column if not exists slug text,
  add column if not exists cover_url text,
  add column if not exists scheduled_for timestamptz,
  add column if not exists wp_post_id bigint,
  add column if not exists wp_url text,
  add column if not exists published_at timestamptz,
  add column if not exists error text;

create index if not exists articles_user_created on public.articles (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 4) ฟังก์ชันเช็กสิทธิ์ (security definer กัน policy อ้างวนกันเอง)
-- ---------------------------------------------------------------------------
create or replace function public.is_workspace_member(ws uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from workspace_members where workspace_id = ws and user_id = auth.uid());
$$;

create or replace function public.can_edit_workspace(ws uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from workspace_members
                 where workspace_id = ws and user_id = auth.uid() and role in ('owner', 'admin', 'editor'));
$$;

-- สร้าง workspace ส่วนตัว + โปรเจ็กต์แรกให้ผู้ใช้ (เรียกซ้ำได้) — ใช้ภายในเท่านั้น
create or replace function public.create_personal_workspace(uid uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare ws uuid;
begin
  insert into workspaces (name, owner_id, is_personal)
  values ('พื้นที่ของฉัน', uid, true)
  on conflict (owner_id) where is_personal do nothing;

  select id into ws from workspaces where owner_id = uid and is_personal;

  insert into workspace_members (workspace_id, user_id, role)
  values (ws, uid, 'owner')
  on conflict do nothing;

  if not exists (select 1 from campaigns where workspace_id = ws) then
    insert into campaigns (workspace_id, name, is_default)
    values (ws, 'โปรเจ็กต์แรก', true)
    on conflict do nothing;
  end if;

  return ws;
end $$;

-- หน้าเว็บเรียกอันนี้ตอนเข้าใช้งาน: ผู้ใช้ใหม่จะได้ workspace ส่วนตัวอัตโนมัติ
create or replace function public.ensure_personal_workspace()
returns uuid language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  return create_personal_workspace(auth.uid());
end $$;

revoke execute on function public.create_personal_workspace(uuid) from public, anon, authenticated;
revoke execute on function public.ensure_personal_workspace() from public, anon;
revoke execute on function public.is_workspace_member(uuid) from public, anon;
revoke execute on function public.can_edit_workspace(uuid) from public, anon;
grant execute on function public.ensure_personal_workspace() to authenticated;
grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.can_edit_workspace(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5) Row Level Security
-- ---------------------------------------------------------------------------
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.sites enable row level security;
alter table public.templates enable row level security;
alter table public.campaigns enable row level security;
alter table public.keywords enable row level security;

revoke all on public.workspaces, public.workspace_members, public.sites,
  public.templates, public.campaigns, public.keywords from anon, authenticated;
grant select on public.workspaces, public.workspace_members to authenticated;
-- แก้ได้แค่ชื่อ (plan/owner ต้องผ่านเซิร์ฟเวอร์)
grant update (name) on public.workspaces to authenticated;
grant select, insert, update, delete on public.sites, public.templates,
  public.campaigns, public.keywords to authenticated;

drop policy if exists "members read workspace" on public.workspaces;
create policy "members read workspace" on public.workspaces
  for select to authenticated using (public.is_workspace_member(id));
drop policy if exists "owner renames workspace" on public.workspaces;
create policy "owner renames workspace" on public.workspaces
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "members read members" on public.workspace_members;
create policy "members read members" on public.workspace_members
  for select to authenticated using (public.is_workspace_member(workspace_id));

do $$
declare t text;
begin
  foreach t in array array['sites', 'templates', 'campaigns', 'keywords'] loop
    execute format('drop policy if exists "members read" on public.%I', t);
    execute format('create policy "members read" on public.%I for select to authenticated using (public.is_workspace_member(workspace_id))', t);
    execute format('drop policy if exists "editors insert" on public.%I', t);
    execute format('create policy "editors insert" on public.%I for insert to authenticated with check (public.can_edit_workspace(workspace_id))', t);
    execute format('drop policy if exists "editors update" on public.%I', t);
    execute format('create policy "editors update" on public.%I for update to authenticated using (public.can_edit_workspace(workspace_id)) with check (public.can_edit_workspace(workspace_id))', t);
    execute format('drop policy if exists "editors delete" on public.%I', t);
    execute format('create policy "editors delete" on public.%I for delete to authenticated using (public.can_edit_workspace(workspace_id))', t);
  end loop;
end $$;

-- บทความยังเป็นของผู้เขียนคนเดียว (แชร์ในทีม = เฟส 5) แต่ห้ามผูกกับ workspace ของคนอื่น
drop policy if exists "articles stay in own workspace (insert)" on public.articles;
create policy "articles stay in own workspace (insert)" on public.articles
  as restrictive for insert to authenticated
  with check (workspace_id is null or public.can_edit_workspace(workspace_id));
drop policy if exists "articles stay in own workspace (update)" on public.articles;
create policy "articles stay in own workspace (update)" on public.articles
  as restrictive for update to authenticated
  using (true)
  with check (workspace_id is null or public.can_edit_workspace(workspace_id));

-- ---------------------------------------------------------------------------
-- 6) ผู้ใช้เดิมทุกคนได้ workspace ส่วนตัว และบทความเดิมถูกผูกเข้าไป
-- ---------------------------------------------------------------------------
do $$
declare u record;
begin
  for u in select id from auth.users loop
    perform public.create_personal_workspace(u.id);
  end loop;
end $$;

update public.articles a
set workspace_id = w.id
from public.workspaces w
where a.workspace_id is null and w.owner_id = a.user_id and w.is_personal;

commit;

-- ให้ API เห็นตารางใหม่ทันที
notify pgrst, 'reload schema';
