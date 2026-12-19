import React, { useEffect, useState } from 'react';
import Mascot from '@/components/Mascot';
import { BarChart3, BookOpen, KeyRound, CalendarClock, FileText, Globe, LayoutDashboard, ChevronDown, LayoutGrid, LogOut, Map, Plus, X, ScanSearch, Users } from 'lucide-react';
import { supabase, currentUser } from '@/lib/supabase';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAdmin } from '@/hooks/useAdmin';
import { useProjectState } from '@/lib/project';
import { AnimatePresence, motion } from 'framer-motion';

interface AppLayoutProps {
  children: React.ReactNode;
  user?: any;
}

export default function AppLayout({ children, user: initialUser }: AppLayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState<any>(initialUser);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { isAdmin } = useAdmin();
  const projectState = useProjectState();

  useEffect(() => {
    if (!initialUser) {
      currentUser().then(({ data: { user } }) => {
        if (user) setUser(user);
      }).catch(() => {});
    }
  }, [initialUser]);


  useEffect(() => {
    try {
      if (localStorage.getItem('typo_migration_v2_done')) return;
      
      const wrongWords = [
        [/สุญญากาศ/g, 'สูญญากาศ'],
        [/สูญากาศ/g, 'สูญญากาศ'],
        [/มือาชีพ/g, 'มืออาชีพ'],
        [/อาหาร้อน/g, 'อาหารร้อน'],
        [/กรไกร/g, 'กรรไกร'],
        [/จาการปนเปื้อน/g, 'จากการปนเปื้อน'],
        [/จาการซีล/g, 'จากการซีล'],
        [/ต้องการะดับ/g, 'ต้องการระดับ'],
        [/ข้อควระวัง/g, 'ข้อควรระวัง'],
        [/ช่วยับยั้ง/g, 'ช่วยยับยั้ง'],
        [/การู้วิธี/g, 'การรู้วิธี'],
        [/ช่วยืนยัน/g, 'ช่วยยืนยัน'],
        [/พบ่อย/g, 'พบบ่อย'],
        [/ช่วยืด/g, 'ช่วยยืด'],
        [/โครงสร้างเซล์/g, 'โครงสร้างเซลล์'],
        [/ก่อนำ/g, 'ก่อนนำ'],
        [/ใน้ำเดือด/g, 'ในน้ำเดือด'],
        [/สนิทั้ง/g, 'สนิททั้ง'],
        [/การั่วไหล/g, 'การรั่วไหล'],
        [/รอย่น/g, 'รอยย่น'],
        [/เนื้อาหาร/g, 'เนื้ออาหาร'],
        [/เห็ดิบ/g, 'เห็ดดิบ'],
        [/หรือาจ/g, 'หรืออาจ'],
        [/อย่าง่าย/g, 'อย่างง่าย'],
        [/รอยซีลเดิมาซีล/g, 'รอยซีลเดิมมาซีล'],
        [/หนึ่งมื้น/g, 'หนึ่งมื้อ'],
        [/ออกจากัน/g, 'ออกจากกัน'],
        [/กระดูก่อน/g, 'กระดูกก่อน'],
        [/ความชื้นี้/g, 'ความชื้นนี้'],
        [/ระบไร้อากาศ/g, 'ระบบไร้อากาศ'],
        [/การักษา/g, 'การรักษา'],
        [/หรือุ่น/g, 'หรืออุ่น'],
        [/แบ Sous-vide/g, 'แบบ Sous-vide'],
        [/ถูกักไว้/g, 'ถูกกักไว้'],
        [/หรืออกซิเจน/g, 'หรือออกซิเจน'],
        [/เนื่องจาก๊าซ/g, 'เนื่องจากก๊าซ'],
        [/สามารถูกดึง/g, 'สามารถถูกดึง'],
        [/แบเรียบ/g, 'แบบเรียบ'],
        [/ขั้นตอนี้/g, 'ขั้นตอนนี้'],
        [/ตรวจับ/g, 'ตรวจจับ']
      ];
      
      let changedGlobal = false;
      const keys = ['campaign_config_generatedArticles', 'generatedArticles'];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.includes('campaign_config') || key.includes('generatedArticles'))) {
          const item = localStorage.getItem(key);
          if (item) {
            let str = item;
            let changed = false;
            for (const [pattern, replacement] of wrongWords) {
              const oldStr = str;
              str = str.replace(pattern, replacement as string);
              if (oldStr !== str) changed = true;
            }
            if (changed) {
              localStorage.setItem(key, str);
              changedGlobal = true;
            }
          }
        }
      }
      
      localStorage.setItem('typo_migration_v2_done', 'true');
      if (changedGlobal) {
        window.location.reload();
      }
    } catch (e) {}
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate('/');
  };

  const groups = [
    { name: '', links: [{ to: '/dashboard', icon: LayoutDashboard, label: 'ภาพรวม' }] },
    { name: 'เตรียม', links: [{ to: '/knowledge', icon: BookOpen, label: 'ข้อมูลธุรกิจ' }, { to: '/sites', icon: Globe, label: 'เว็บไซต์' }, { to: '/audit', icon: ScanSearch, label: 'ตรวจเว็บ' }] },
    { name: 'วางแผน', links: [{ to: '/topical-map', icon: Map, label: 'Topical Map' }, { to: '/keywords', icon: KeyRound, label: 'คีย์เวิร์ด' }] },
    { name: 'เขียน', links: [{ to: '/campaign/new', icon: Plus, label: 'สร้างบทความ' }, { to: '/articles', icon: FileText, label: 'บทความ' }] },
    { name: 'เผยแพร่', links: [{ to: '/autoblog', icon: CalendarClock, label: 'ปฏิทิน (Autoblog)' }, { to: '/report', icon: BarChart3, label: 'รายงาน' }] },
  ];
  if (isAdmin) groups.push({ name: 'ระบบ', links: [{ to: '/admin', icon: Users, label: 'แอดมิน' }] });

  const isActiveLink = (to: string) =>
    location.pathname.startsWith(to) && (to !== '/dashboard' || location.pathname === '/dashboard');
  const displayName = user?.email?.split('@')[0] || 'User';
  const close = () => setIsMobileMenuOpen(false);
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setIsMobileMenuOpen(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [isMobileMenuOpen]);

  const brand = (
    <Link to="/dashboard" onClick={close} className="flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400">
      <Mascot pose="face" className="size-10 rounded-xl bg-white p-0.5" />
      <span className="font-heading text-lg font-bold tracking-tight">CipherTheSeo</span>
    </Link>
  );

  const all = groups.flatMap(g => g.links);
  const SHORT: Record<string, string> = { '/knowledge': 'ธุรกิจ', '/topical-map': 'Topical', '/campaign/new': 'สร้าง', '/autoblog': 'ปฏิทิน' };
  const short = (link: { to: string; label: string }) => SHORT[link.to] || link.label;
  const find = (to: string) => all.find(l => l.to === to)!;
  const project = projectState?.project;

  const projectSwitch = (dark: boolean) => project && projectState && (
    <div className="space-y-1.5">
      <label className={`block px-1 text-xs ${dark ? 'text-emerald-100/60' : 'text-slate-500'}`} htmlFor={dark ? 'project-switch' : 'project-switch-sheet'}>โปรเจ็กต์</label>
      <select id={dark ? 'project-switch' : 'project-switch-sheet'} value={project.id} disabled={!!projectState.busy} title={projectState.busy || undefined}
        onChange={e => {
          close();
          if (e.target.value === 'new') navigate('/projects/new');
          else projectState.select(e.target.value);
        }}
        className={`h-11 w-full rounded-xl px-3 text-sm font-bold text-slate-900 focus-visible:outline-2 focus-visible:outline-emerald-500 disabled:opacity-60 ${dark ? 'border-0 bg-white' : 'border border-slate-200 bg-slate-50'}`}>
        {projectState.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        <option value="new">+ สร้างโปรเจ็กต์ใหม่</option>
      </select>
      <Link to="/project" onClick={close} className={`block px-1 text-xs underline-offset-2 hover:underline ${dark ? 'text-emerald-200' : 'font-semibold text-emerald-800'}`}>ตั้งค่าโปรเจ็กต์</Link>
    </div>
  );

  const sidebar = (
    <div className="flex h-full flex-col bg-[#0C2A1E] text-white">
      <div className="px-5 pt-5 pb-4">{brand}</div>
      <div className="px-3">{projectSwitch(true)}</div>
      <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label="เมนูหลัก">
        {groups.map(group => (
          <div key={group.name} className="pt-3">
            {group.name && <p className="px-3 pb-1.5 text-xs text-emerald-100/50">{group.name}</p>}
            {group.links.map(link => {
              const active = isActiveLink(link.to);
              return (
                <Link key={link.to} to={link.to} onClick={close} aria-current={active ? 'page' : undefined}
                  className={`mb-0.5 flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-emerald-300 ${
                    active ? 'bg-white text-[#0B6B4C]' : 'text-emerald-50/75 hover:bg-white/10 hover:text-white'
                  }`}>
                  <link.icon className="size-[18px]" /> {link.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="flex items-center gap-3 border-t border-white/10 p-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm font-bold uppercase">{displayName[0]}</span>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{displayName}</p>
        <button onClick={handleSignOut} title="ออกจากระบบ" aria-label="ออกจากระบบ"
          className="flex size-9 items-center justify-center rounded-lg text-emerald-50/70 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-emerald-300">
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] bg-[#F5F8F6] font-sans text-slate-900 selection:bg-emerald-500/20">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 lg:block print:hidden">{sidebar}</aside>

      {/* แท็บเล็ต: แถบไอคอนชิดซ้าย กดเปลี่ยนหน้าได้เลยไม่ต้องเปิดเมนู */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[5.25rem] flex-col items-center bg-[#0C2A1E] text-white md:flex lg:hidden print:hidden">
        <Link to="/dashboard" aria-label="CipherTheSeo หน้าภาพรวม" className="my-3 rounded-xl"><Mascot pose="face" className="size-11 rounded-xl bg-white p-0.5" /></Link>
        <nav aria-label="เมนูหลัก" className="[scrollbar-width:none] flex min-h-0 w-full flex-1 flex-col gap-0.5 overflow-y-auto px-1.5">
          {all.map(link => (
            <Link key={link.to} to={link.to} aria-current={isActiveLink(link.to) ? 'page' : undefined}
              className={`flex shrink-0 flex-col items-center gap-0.5 rounded-xl py-2 text-[11px] font-semibold leading-tight focus-visible:outline-2 focus-visible:outline-emerald-300 ${isActiveLink(link.to) ? 'bg-white text-[#0B6B4C]' : 'text-emerald-50/75 hover:bg-white/10 hover:text-white'}`}>
              <link.icon className="size-5" />{short(link)}
            </Link>
          ))}
        </nav>
        <button type="button" onClick={() => setIsMobileMenuOpen(true)} aria-expanded={isMobileMenuOpen}
          className="flex w-full cursor-pointer flex-col items-center gap-0.5 border-t border-white/10 py-3 text-[11px] font-semibold text-amber-200 hover:bg-white/10">
          <LayoutGrid className="size-5" />เมนู
        </button>
      </aside>

      {/* มือถือ: หัวบอกโปรเจ็กต์ และแถบเมนูล่างที่นิ้วโป้งถึง */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 bg-[#0C2A1E] px-4 text-white md:hidden print:hidden">
        {brand}
        {project && (
          <button type="button" onClick={() => setIsMobileMenuOpen(true)} aria-label={`โปรเจ็กต์ ${project.name} กดเพื่อเปลี่ยน`}
            className="flex h-9 min-w-0 cursor-pointer items-center gap-1 rounded-full bg-white/10 pl-3 pr-2 text-xs font-semibold">
            <span className="truncate">{project.name}</span><ChevronDown className="size-4 shrink-0" />
          </button>
        )}
      </header>
      <nav aria-label="เมนูด้านล่าง" className="fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_-20px_rgb(16_35_27/0.45)] md:hidden print:hidden">
        {['/dashboard', '/keywords', '/campaign/new', '/articles'].map(to => {
          const link = find(to);
          const active = isActiveLink(to);
          const main = to === '/campaign/new';
          return (
            <Link key={to} to={to} aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${active ? 'text-[#0B8A62]' : 'text-slate-500'}`}>
              {main
                ? <span className="-mt-7 grid size-13 place-items-center rounded-full bg-[#0B8A62] text-white shadow-lg ring-4 ring-white"><Plus className="size-6" /></span>
                : <span className={`grid h-7 w-12 place-items-center rounded-full ${active ? 'bg-[#E6F4EE]' : ''}`}><link.icon className="size-5" /></span>}
              {short(link)}
            </Link>
          );
        })}
        <button type="button" onClick={() => setIsMobileMenuOpen(true)} aria-expanded={isMobileMenuOpen} className="flex cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-slate-500">
          <span className="grid h-7 w-12 place-items-center"><LayoutGrid className="size-5" /></span>เมนู
        </button>
      </nav>

      {/* แผงเมนูรวม: มือถือเลื่อนขึ้นจากล่าง แท็บเล็ตออกจากข้างแถบไอคอน */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div key="sheet" className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            <button className="absolute inset-0 bg-[#0C2A1E]/60" aria-label="ปิดเมนู" onClick={close} />
            <motion.div role="dialog" aria-modal="true" aria-label="เมนูทั้งหมด" initial={{ y: 32 }} animate={{ y: 0 }} exit={{ y: 32 }} transition={{ duration: 0.18 }}
              className="absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col rounded-t-3xl bg-white md:inset-y-0 md:left-[5.25rem] md:right-auto md:max-h-none md:w-[26rem] md:rounded-none md:rounded-r-3xl">
              <div className="flex items-center justify-between px-5 pt-4">
                <b className="text-lg text-[#10231B]">เมนู</b>
                <button type="button" onClick={close} aria-label="ปิดเมนู" className="grid size-10 cursor-pointer place-items-center rounded-full bg-slate-100 text-slate-600"><X className="size-5" /></button>
              </div>
              <div className="overflow-y-auto px-4 pb-4">
                {projectSwitch(false)}
                {groups.map(group => (
                  <div key={group.name} className="mt-4">
                    {group.name && <p className="mb-1.5 px-1 text-xs font-semibold text-slate-500">{group.name}</p>}
                    <div className={`grid gap-2 ${group.links.length === 1 ? '' : 'grid-cols-3'}`}>
                      {group.links.map(link => (
                        <Link key={link.to} to={link.to} onClick={close} aria-current={isActiveLink(link.to) ? 'page' : undefined}
                          className={`flex items-center justify-center rounded-2xl border px-1 text-center text-xs font-semibold ${group.links.length === 1 ? 'min-h-12 gap-2' : 'min-h-20 flex-col gap-1.5'} ${isActiveLink(link.to) ? 'border-[#0B8A62] bg-[#E6F4EE] text-[#0C2A1E]' : 'border-slate-200 text-slate-700'}`}>
                          <link.icon className="size-5 text-[#0B8A62]" />{link.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-auto flex items-center gap-3 border-t border-slate-100 p-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#E6F4EE] text-sm font-bold uppercase text-[#0C2A1E]">{displayName[0]}</span>
                <p className="min-w-0 flex-1 truncate text-sm font-semibold">{displayName}</p>
                <button type="button" onClick={handleSignOut} className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-700"><LogOut className="size-4" />ออกจากระบบ</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="min-w-0 px-4 pt-6 pb-28 sm:px-8 md:ml-[5.25rem] md:pb-24 lg:ml-60 lg:pt-8 print:ml-0 print:p-0">
        <div className="w-full">{children}</div>
      </main>
    </div>
  );
}
