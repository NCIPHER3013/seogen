import React, { useEffect, useState } from 'react';
import Mascot from '@/components/Mascot';
import { DESIGNS } from '@/pages/design/registry';
import { BarChart3, BookOpen, KeyRound, CalendarClock, FileText, Globe, LayoutDashboard, LogOut, Map, Menu, Plus, ScanSearch, Users } from 'lucide-react';
import { supabase } from '@/lib/supabase';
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
      supabase.auth.getUser().then(({ data: { user } }) => {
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

  const brand = (
    <Link to="/dashboard" onClick={close} className="flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400">
      <Mascot pose="face" className="size-10 rounded-xl bg-white p-0.5" />
      <span className="font-heading text-lg font-bold tracking-tight">CipherTheSeo</span>
    </Link>
  );

  const sidebar = (
    <div className="flex h-full flex-col bg-[#0C2A1E] text-white">
      <div className="px-5 pt-5 pb-4">{brand}</div>
      {projectState?.project && (
        <div className="space-y-1.5 px-3">
          <label className="block px-1 text-xs text-emerald-100/60" htmlFor="project-switch">โปรเจ็กต์</label>
          <select id="project-switch" value={projectState.project.id} disabled={!!projectState.busy} title={projectState.busy || undefined}
            onChange={e => {
              close();
              if (e.target.value === 'new') navigate('/projects/new');
              else projectState.select(e.target.value);
            }}
            className="h-11 w-full rounded-xl border-0 bg-white px-3 text-sm font-bold text-slate-900 focus-visible:outline-2 focus-visible:outline-emerald-300 disabled:opacity-60">
            {projectState.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            <option value="new">+ สร้างโปรเจ็กต์ใหม่</option>
          </select>
          <Link to="/project" onClick={close} className="block px-1 text-xs text-emerald-200 underline-offset-2 hover:underline">ตั้งค่าโปรเจ็กต์</Link>
        </div>
      )}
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
        {DESIGNS.length > 0 && <details className="mt-4 rounded-xl bg-white/5 p-1" open={location.pathname.startsWith('/design/')}>
          <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-amber-200">ตัวอย่างดีไซน์ใหม่ (เลือกดู)</summary>
          {DESIGNS.map(d => {
            const at = location.pathname.startsWith(`/design/${d.id}/`) ? Number(location.pathname.split('/').pop()) : 0;
            return (
              <div key={d.id} className="flex items-center gap-1.5 px-3 py-1 text-sm text-emerald-50/85">
                <span className="min-w-0 flex-1 truncate">ดีไซน์หน้า{d.label}</span>
                {d.variants.map((_, i) => (
                  <Link key={i} to={`/design/${d.id}/${i + 1}`} onClick={close} aria-label={`ดีไซน์หน้า${d.label} ${i + 1}`}
                    className={`flex size-6 items-center justify-center rounded-md text-xs font-bold ${at === i + 1 ? 'bg-amber-300 text-[#0C2A1E]' : 'bg-white/10 hover:bg-white/20'}`}>{i + 1}</Link>
                ))}
              </div>
            );
          })}
        </details>}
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

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-[#0C2A1E] px-4 text-white lg:hidden print:hidden">
        {brand}
        <button onClick={() => setIsMobileMenuOpen(true)} aria-label="เปิดเมนู" aria-expanded={isMobileMenuOpen}
          className="flex size-10 items-center justify-center rounded-lg hover:bg-white/10"><Menu className="size-5" /></button>
      </header>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div key="drawer" className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            <button className="absolute inset-0 bg-black/50" aria-label="ปิดเมนู" onClick={close} />
            <motion.div className="absolute inset-y-0 left-0 w-64 max-w-[85vw]" initial={{ x: -32 }} animate={{ x: 0 }} exit={{ x: -32 }} transition={{ duration: 0.15 }}>
              {sidebar}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="min-w-0 px-4 pt-6 pb-24 sm:px-8 lg:ml-60 lg:pt-8 print:ml-0 print:p-0">
        <div className="w-full">{children}</div>
      </main>
    </div>
  );
}
