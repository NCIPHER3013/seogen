// ตัวกั้นหน้าและแถบขั้นตอนของการตั้งโปรเจ็กต์
import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, Loader2 } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import Mascot from '@/components/Mascot';
import { listKnowledge } from '@/lib/tools';
import { inProject, useProject } from '@/lib/project';
import { primary, quiet } from '@/lib/ui';

/** null = กำลังตรวจ */
export function useBrandReady(stamp: unknown = 0) {
  const { workspaceId, project } = useProject();
  const [ready, setReady] = useState<boolean | null>(null);
  // ข้อมูลธุรกิจมีได้หลายที่: หัวข้อที่บันทึกไว้ หรือเว็บที่สแกน/กรอกไว้ในหน้า "ข้อมูลธุรกิจ" (เว็บหลัก เว็บเพิ่มเติม)
  const st = (project.settings || {}) as Record<string, unknown>;
  const hasSite = !!st.mainScan || !!st.seoProfile || (Array.isArray(st.sites) && st.sites.length > 0) || (Array.isArray(st.sources) && st.sources.length > 0);
  useEffect(() => {
    if (hasSite) { setReady(true); return; }
    listKnowledge(workspaceId)
      .then(list => setReady(list.some(i => inProject(i.campaign_id, project))))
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
        <div className="mx-auto max-w-lg py-16 text-center">
          <Mascot pose="signboard" className="mx-auto mb-4 h-40" />
          <h1 className="font-heading text-2xl font-bold text-slate-900">ใส่ข้อมูลธุรกิจของ “{project.name}” ก่อน</h1>
          <p className="mt-2 text-sm text-slate-600">ยิ่ง AI รู้ว่าคุณขายอะไร ราคาเท่าไร และจุดแข็งคืออะไร บทความยิ่งตรงธุรกิจ ใช้เวลาไม่กี่นาที</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to={`/knowledge?next=${encodeURIComponent(pathname)}`} className={primary}>ใส่ข้อมูลธุรกิจ <ArrowRight className="size-4" /></Link>
            <button type="button" className={quiet} onClick={() => { sessionStorage.setItem(skipKey, '1'); setSkipped(true); }}>ข้ามไปก่อน</button>
          </div>
          <p className="mt-3 text-xs text-slate-500">ข้ามได้ แต่บทความจะเป็นแบบทั่วไปจนกว่าจะใส่ข้อมูลธุรกิจ</p>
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
