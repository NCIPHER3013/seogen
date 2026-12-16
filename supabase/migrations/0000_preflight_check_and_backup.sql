-- ขั้นที่ 0: รันก่อน 0001 ใน Supabase > SQL Editor
-- สำรองข้อมูลไว้ใน schema "backup_phase1" (API เข้าถึงไม่ได้) และแสดงสิทธิ์ปัจจุบันเก็บไว้ดูย้อนหลัง
-- ไม่แก้ไขหรือลบข้อมูลเดิม

create schema if not exists backup_phase1;
revoke all on schema backup_phase1 from public;

do $$
declare t text;
begin
  foreach t in array array['users', 'articles', 'images', 'topical_maps', 'global_settings'] loop
    if to_regclass('public.' || t) is not null and to_regclass('backup_phase1.' || t) is null then
      execute format('create table backup_phase1.%I as table public.%I', t, t);
    end if;
  end loop;
end $$;

create table if not exists backup_phase1.policies as
  select * from pg_policies where schemaname = 'public';

-- ดูผลลัพธ์: สิทธิ์ (policy) ที่ใช้อยู่ตอนนี้ — ดาวน์โหลดเป็น CSV เก็บไว้ได้
select tablename, policyname, cmd, qual, with_check
from backup_phase1.policies
order by tablename, policyname;
