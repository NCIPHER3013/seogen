import React, { useEffect, useState } from 'react';
import { CalendarClock, LayoutDashboard, Plus, FileText, User, Sparkles, LogOut, Menu, X, Users, Loader2, Map, Globe } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAdmin } from '@/hooks/useAdmin';
import { AnimatePresence, motion } from 'framer-motion';
import Waves from '@/components/Waves';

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

  const navLinks = [
    { to: "/dashboard", icon: LayoutDashboard, label: "ภาพรวม" },
    { to: "/campaign/new", icon: Plus, label: "สร้างแคมเปญ" },
    { to: "/articles", icon: FileText, label: "บทความ" },
    { to: "/autoblog", icon: CalendarClock, label: "Autoblog" },
    { to: "/topical-map", icon: Map, label: "Topical Map" },
    { to: "/knowledge", icon: FileText, label: "ข้อมูลแบรนด์" },
    { to: "/sites", icon: Globe, label: "เว็บไซต์" }
  ];

  if (isAdmin) {
    navLinks.push({ to: "/admin", icon: Users, label: "แอดมิน" });
  }

  const isActiveLink = (to: string) =>
    location.pathname.startsWith(to) && (to !== '/dashboard' || location.pathname === '/dashboard');
  const displayName = user?.email?.split('@')[0] || 'User';

  return (
    <div className="min-h-[100dvh] paper-grid font-sans text-slate-900 selection:bg-emerald-500/20 flex flex-col relative overflow-x-clip">
      {/* พื้นหลังคลื่น (ReactBits Waves) เส้นเขียวบางบนขาว */}
      <div className="fixed inset-0 z-0 pointer-events-none opacity-70 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" aria-hidden>
        <Waves rotation={90} lineColor="#d9ebe1" accentColor="#0B8A62" backgroundColor="#F7FAF8" spacing={22} amplitude={34} speed={0.35} mouseInteraction={false} clickRipple={false} dpr={1} />
      </div>
      {/* แถบนำทางหลัก: ขาวเรียบ ขอบล่างบาง */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="mx-auto max-w-7xl h-16 px-4 sm:px-6 flex items-center justify-between gap-4">
          <Link to="/dashboard" className="flex items-center gap-2.5 shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600">
            <span className="size-8 rounded-lg bg-[#0B8A62] text-white flex items-center justify-center">
              <Sparkles className="size-4" />
            </span>
            <span className="font-heading text-lg font-bold tracking-tight text-[#10231B]">CipherTheSeo</span>
          </Link>

          <nav className="hidden md:flex items-stretch gap-1 h-full" aria-label="เมนูหลัก">
            {navLinks.map(link => {
              const active = isActiveLink(link.to);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  aria-current={active ? 'page' : undefined}
                  className={`px-2 lg:px-4 whitespace-nowrap text-sm font-semibold flex items-center gap-2 border-b-2 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-600 ${
                    active ? 'border-[#0B8A62] text-[#0B6B4C]' : 'border-transparent text-slate-500 hover:text-[#10231B]'
                  }`}
                >
                  <link.icon className="size-4 hidden lg:block" /> {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            <div className="hidden lg:block text-right leading-tight max-w-[10rem]">
              <p className="text-sm font-semibold truncate text-[#10231B]">{displayName}</p>
              <p className="text-xs text-slate-500">บัญชีผู้ใช้</p>
            </div>
            <button
              onClick={handleSignOut}
              title="ออกจากระบบ"
              aria-label="ออกจากระบบ"
              className="size-10 rounded-lg border border-slate-200 text-slate-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50 flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            >
              <LogOut className="size-4" />
            </button>
          </div>

          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label={isMobileMenuOpen ? 'ปิดเมนู' : 'เปิดเมนู'}
            aria-expanded={isMobileMenuOpen}
            className="md:hidden size-10 rounded-lg border border-slate-200 text-slate-700 flex items-center justify-center"
          >
            {isMobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </header>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.15 }}
            className="md:hidden fixed top-16 left-0 right-0 z-40 bg-white border-b border-slate-200 rounded-none p-3 flex flex-col gap-1.5"
          >
            <p className="px-3 pt-1 pb-2 text-xs text-slate-500 border-b border-slate-200 mb-1">
              เข้าสู่ระบบเป็น <span className="font-semibold text-slate-700">{displayName}</span>
            </p>
            {navLinks.map(link => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`h-12 px-4 rounded-xl font-semibold flex items-center gap-3 ${
                  isActiveLink(link.to) ? 'bg-emerald-50 text-emerald-800' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <link.icon className="size-5" /> {link.label}
              </Link>
            ))}
            <div className="h-px bg-slate-200 my-1" />
            <button onClick={handleSignOut} className="h-12 px-4 rounded-xl text-red-600 font-semibold hover:bg-red-50 flex items-center gap-3">
              <LogOut className="size-5" /> ออกจากระบบ
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-8 md:pt-10 pb-24 relative z-10">
        {children}
      </main>
    </div>
  );
}
