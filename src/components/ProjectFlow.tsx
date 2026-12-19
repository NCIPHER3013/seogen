// ตัวกั้นหน้าและแถบขั้นตอนของการตั้งโปรเจ็กต์
import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, CheckCircle2, CircleDashed, Loader2 } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import Mascot from '@/components/Mascot';
import { listKnowledge } from '@/lib/tools';
import { inProject, useProject } from '@/lib/project';
import { panel, primary, quiet } from '@/lib/ui';

/** null = กำลังตรวจ */
export function useBrandReady(stamp: unknown = 0) {
  const { workspaceId, project } = useProject();
  // เคยมีข้อมูลแล้ว = เปิดหน้าได้ทันที แล้วค่อยตรวจซ้ำเบื้องหลัง
  const cacheKey = `brand_ready_${project.id}`;
  const [ready, setReady] = useState<boolean | null>(() => localStorage.getItem(cacheKey) ? true : null);
  // ข้อมูลธุรกิจมีได้หลายที่: หัวข้อที่บันทึกไว้ หรือเว็บที่สแกน/กรอกไว้ในหน้า "ข้อมูลธุรกิจ" (เว็บหลัก เว็บเพิ่มเติม)
  const st = (project.settings || {}) as Record<string, unknown>;
  const hasSite = !!st.mainScan || !!st.seoProfile || (Array.isArray(st.sites) && st.sites.length > 0) || (Array.isArray(st.sources) && st.sources.length > 0);
  useEffect(() => {
    if (hasSite) { setReady(true); return; }
    listKnowledge(workspaceId)
      .then(list => {
        const found = list.some(i => inProject(i.campaign_id, project));
        if (found) localStorage.setItem(cacheKey, '1'); else localStorage.removeItem(cacheKey);
        setReady(found);
      })
      .catch(() => setReady(true)); // ตรวจไม่ได้ ไม่ขังผู้ใช้ไว้
  }, [workspaceId, project.id, stamp, hasSite]);
  return ready;
}

/** วางแผนและเขียนต้องมีข้อมูลธุรกิจก่อน */
export function NeedBrand() {
  const ready = useBrandReady();
  const { pathname } = useLocation();
  const { project } = useProject();
  const skipKey = `skip_brand_${project.id}`;
  const [skipped, setSkipped] = useState(() => sessionStorage.getItem(skipKey) === '1');
  if (ready || skipped) return <Outlet />;
  return (
    <AppLayout>
      {ready === null ? <p className="flex justify-center py-24"><Loader2 className="size-6 animate-spin" aria-label="กำลังตรวจ" /></p> : (
        <div className={`${panel} grid min-h-[34rem] fill-screen overflow-hidden !rounded-3xl lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]`}>
          <div className="flex flex-col justify-center p-6 sm:p-10 xl:p-14">
            <Mascot pose="signboard" className="mb-5 h-32 self-start sm:h-40 lg:h-52" />
            <h1 className="font-heading text-3xl font-bold leading-snug text-[#10231B] sm:text-4xl">ให้ AI รู้จัก “{project.name}” <br className="hidden sm:block" />ก่อนเขียน</h1>
            <p className="mt-3 max-w-md text-slate-600">บอกว่าคุณขายอะไร ราคาเท่าไร และจุดแข็งคืออะไร ใช้เวลาไม่กี่นาที</p>
            <div className="mt-7 grid max-w-md gap-2.5 sm:grid-cols-2">
              <Link to={`/knowledge?next=${encodeURIComponent(pathname)}`} className={`${primary} look-here !h-12`}>ใส่ข้อมูลธุรกิจ <ArrowRight className="size-4" /></Link>
              <button type="button" className={`${quiet} !h-12 !rounded-xl`} onClick={() => { sessionStorage.setItem(skipKey, '1'); setSkipped(true); }}>ข้ามไปก่อน</button>
            </div>
            <p className="mt-3 text-sm text-slate-500">ข้ามได้ และกลับมาใส่ทีหลังได้</p>
          </div>

          <div className="flex flex-col justify-center gap-4 bg-[#0C2A1E] p-6 sm:p-10 xl:p-14">
            <h2 className="text-lg font-bold text-white">บทความต่างกันแบบนี้ <span className="text-sm font-normal text-emerald-100/70">(ตัวอย่างร้านยิงเลเซอร์)</span></h2>
            <figure className="rounded-2xl border border-white/15 p-5 text-emerald-100/70">
              <figcaption className="flex items-center gap-2 text-sm font-semibold"><CircleDashed className="size-4" />ยังไม่ใส่ข้อมูล</figcaption>
              <p className="mt-2 leading-relaxed">“การยิงเลเซอร์มีหลายประเภท ควรเลือกร้านที่มีประสบการณ์ และสอบถามราคาก่อนตัดสินใจ”</p>
            </figure>
            <figure className="rounded-2xl bg-white p-5 text-[#10231B] shadow-xl sm:-mr-2">
              <figcaption className="flex items-center gap-2 text-sm font-semibold text-[#0B8A62]"><CheckCircle2 className="size-4" />ใส่ข้อมูลแล้ว</figcaption>
              <p className="mt-2 text-lg leading-relaxed">“ยิงเลเซอร์โลโก้บนแก้วสแตนเลส เริ่มต้นชิ้นละ 35 บาท ไม่มีขั้นต่ำ ส่งงานใน 3 วัน ทักไลน์เพื่อดูแบบก่อนสั่ง”</p>
              <p className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-[#0C2A1E]">
                {['ราคาจริง', 'จุดแข็งของคุณ', 'ช่องทางติดต่อ'].map(t => <span key={t} className="rounded-full bg-[#E6F4EE] px-2.5 py-1">{t}</span>)}
              </p>
            </figure>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

const STEPS = ['โปรเจ็กต์', 'ข้อมูลธุรกิจ', 'เชื่อมเว็บ'];
export function SetupSteps({ current }: { current: number }) {
  return (
    <ol className="flex flex-wrap items-center gap-2 text-sm" aria-label="ขั้นตอนตั้งโปรเจ็กต์">
      {STEPS.map((name, i) => (
        <li key={name} aria-current={i === current ? 'step' : undefined}
          className={`flex items-center gap-2 rounded-full px-3 py-1.5 font-semibold ${i === current ? 'bg-[#0C2A1E] text-white' : i < current ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-100 text-slate-500'}`}>
          {i < current ? <Check className="size-4" /> : <span>{i + 1}</span>} {name}
        </li>
      ))}
    </ol>
  );
}

/** แถบบนหน้า "ข้อมูลธุรกิจ" และ "เว็บไซต์": บอกว่าต้องไปไหนต่อ */
export function NextStep({ page, done }: { page: 'knowledge' | 'sites'; done: boolean }) {
  const [params] = useSearchParams();
  const setup = params.get('setup') === '1';
  const next = params.get('next');
  if (!setup && !next) return null;
  const to = next?.startsWith('/') && !next.startsWith('//') ? next : page === 'knowledge' ? '/sites?setup=1' : '/dashboard';
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
      {setup ? <SetupSteps current={page === 'knowledge' ? 1 : 2} /> : <p className="text-sm font-semibold text-emerald-900">{done ? 'ครบแล้ว กลับไปทำต่อได้' : 'ทำขั้นนี้ให้เสร็จ แล้วกลับไปทำต่อ'}</p>}
      {done
        ? <Link to={to} className={primary}>ไปต่อ <ArrowRight className="size-4" /></Link>
        : page === 'sites' ? <Link to={to} className={quiet}>ข้ามไปก่อน</Link>
        : <p className="text-sm text-emerald-900">บันทึกข้อมูลอย่างน้อย 1 ชิ้นเพื่อไปต่อ</p>}
    </div>
  );
}
