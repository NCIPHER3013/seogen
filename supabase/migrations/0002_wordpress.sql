-- เฟส 2: เชื่อม WordPress และเผยแพร่
-- รันหลัง 0001 · รันซ้ำได้ · ไม่ลบข้อมูลเดิม

begin;

alter table public.sites
  add column if not exists wp_username text,
  add column if not exists default_status text not null default 'draft',
  add column if not exists default_category_ids bigint[] not null default '{}',
  add column if not exists last_checked_at timestamptz;

-- รหัสผ่านเข้ารหัสด้วย WP_CRED_KEY · เบราว์เซอร์อ่านไม่ได้เลย (เปิด RLS โดยไม่มี policy)
create table if not exists public.site_credentials (
  site_id uuid primary key references public.sites(id) on delete cascade,
  password_enc text not null,
  updated_at timestamptz not null default now()
);
alter table public.site_credentials enable row level security;
revoke all on public.site_credentials from anon, authenticated;

-- เว็บไซต์แก้ผ่านเซิร์ฟเวอร์เท่านั้น: ถ้าเบราว์เซอร์แก้ URL ได้ รหัสผ่านจะถูกส่งไปเครื่องอื่นได้
revoke insert, update, delete on public.sites from authenticated;

-- 1 แถว = บทความ 1 ชิ้นบนเว็บ 1 เว็บ (ใช้กันโพสต์ซ้ำ)
create table if not exists public.article_publications (
  article_id uuid not null references public.articles(id) on delete cascade,
  site_id uuid not null,
  workspace_id uuid not null,
  wp_post_id bigint,
  wp_url text,
  status text,                                  -- draft | publish | future
  scheduled_for timestamptz,
  published_at timestamptz,
  media jsonb not null default '{}'::jsonb,     -- รูปที่อัปโหลดแล้ว ไม่ต้องอัปซ้ำ
  create_attempted_at timestamptz,
  locked_at timestamptz,
  error text,
  updated_at timestamptz not null default now(),
  primary key (article_id, site_id),
  foreign key (site_id, workspace_id) references public.sites (id, workspace_id) on delete cascade
);
create index if not exists article_publications_workspace
  on public.article_publications (workspace_id, updated_at desc);

alter table public.article_publications enable row level security;
revoke all on public.article_publications from anon, authenticated;
grant select on public.article_publications to authenticated;
drop policy if exists "members read" on public.article_publications;
create policy "members read" on public.article_publications
  for select to authenticated using (public.is_workspace_member(workspace_id));

commit;

notify pgrst, 'reload schema';
