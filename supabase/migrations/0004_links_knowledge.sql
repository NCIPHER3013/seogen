-- เฟส 4: ดัชนีหน้าเว็บ (ลิงก์ภายใน), ข้อมูลแบรนด์, เวอร์ชันบทความ
-- รันหลัง 0003 รันซ้ำได้ ไม่ลบข้อมูลเดิม

begin;

alter table public.sites add column if not exists indexed_at timestamptz;

create table if not exists public.site_pages (
  site_id uuid not null references public.sites(id) on delete cascade,
  url text not null,
  title text not null default '',
  primary key (site_id, url)
);

create table if not exists public.knowledge_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete cascade,  -- null = ใช้ทุกโปรเจ็กต์
  title text not null,
  content text not null check (char_length(content) <= 20000),
  created_at timestamptz not null default now()
);

create table if not exists public.article_revisions (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.articles(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists article_revisions_article on public.article_revisions (article_id, created_at desc);

-- ดัชนีเว็บ: เซิร์ฟเวอร์เขียนฝ่ายเดียว
alter table public.site_pages enable row level security;
alter table public.knowledge_items enable row level security;
alter table public.article_revisions enable row level security;
revoke all on public.site_pages, public.knowledge_items, public.article_revisions from anon, authenticated;
grant select, insert, update, delete on public.knowledge_items to authenticated;
grant select, insert, delete on public.article_revisions to authenticated;

drop policy if exists "members read" on public.knowledge_items;
create policy "members read" on public.knowledge_items
  for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists "editors write" on public.knowledge_items;
create policy "editors write" on public.knowledge_items
  for all to authenticated using (public.can_edit_workspace(workspace_id))
  with check (public.can_edit_workspace(workspace_id));

drop policy if exists "own revisions" on public.article_revisions;
create policy "own revisions" on public.article_revisions
  for all to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid()
    and exists (select 1 from public.articles a where a.id = article_id and a.user_id = auth.uid()));

commit;

notify pgrst, 'reload schema';
