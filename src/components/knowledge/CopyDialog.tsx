// คัดลอกคีย์เวิร์ด/บริการไปโปรเจ็กต์อื่น (รวมกับของเดิมของปลายทาง ซ้ำกันนับครั้งเดียว ไม่แตะโปรเจ็กต์ปัจจุบัน)
import { useEffect, useRef, useState } from 'react';
import { Copy, Loader2, X } from 'lucide-react';
import { primary, quiet } from '@/lib/ui';
import { supabase } from '@/lib/supabase';
import { updateProject, type Project } from '@/lib/campaignSync';
import type { ProfileKeyword, ProfileService, SeoProfile } from '@/lib/tools';

export interface CopyPayload { label: string; keywords: ProfileKeyword[]; services: ProfileService[]; audience?: string; area?: string }

interface Plan { merged: SeoProfile; addKw: number; addSv: number; existsKw: number; existsSv: number }

function plan(current: SeoProfile | undefined, p: CopyPayload): Plan {
  const kws = current?.keywords || []; const svs = current?.services || [];
  const terms = new Set(kws.map(k => k.term.trim().toLowerCase()));
  const names = new Set(svs.map(s => s.name.trim().toLowerCase()));
  const newKw = p.keywords.filter((k, i, a) => !terms.has(k.term.trim().toLowerCase()) && a.findIndex(x => x.term.trim().toLowerCase() === k.term.trim().toLowerCase()) === i);
  const newSv = p.services.filter((s, i, a) => !names.has(s.name.trim().toLowerCase()) && a.findIndex(x => x.name.trim().toLowerCase() === s.name.trim().toLowerCase()) === i);
  return {
    merged: {
      ...(current || {}), services: [...svs, ...newSv], keywords: [...kws, ...newKw],
      audience: current?.audience || p.audience || '', area: current?.area || p.area || '',
    },
    addKw: newKw.length, addSv: newSv.length, existsKw: p.keywords.length - newKw.length, existsSv: p.services.length - newSv.length,
  };
}

export default function CopyDialog({ payload, targets, onClose, onDone }: { payload: CopyPayload; targets: Project[]; onClose: () => void; onDone: (message: string) => void }) {
  const [targetId, setTargetId] = useState('');
  const [state, setState] = useState<{ loading: boolean; plan?: Plan; error?: string }>({ loading: false });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const target = targets.find(t => t.id === targetId);

  useEffect(() => { ref.current?.focus(); const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc); }, [onClose]);

  // อ่านค่าปัจจุบันของปลายทางสดๆ ก่อนรวม (ไม่ใช้ค่าที่อาจเก่า)
  useEffect(() => {
    if (!targetId) { setState({ loading: false }); return; }
    let live = true;
    setState({ loading: true });
    supabase.from('campaigns').select('settings').eq('id', targetId).single().then(({ data, error: err }) => {
      if (!live) return;
      if (err) setState({ loading: false, error: 'อ่านข้อมูลโปรเจ็กต์ปลายทางไม่ได้ ลองอีกครั้ง' });
      else setState({ loading: false, plan: plan(data?.settings?.seoProfile, payload) });
    });
    return () => { live = false; };
  }, [targetId, payload]);

  const confirm = async () => {
    if (!target || !state.plan) return;
    setSaving(true); setError('');
    try {
      await updateProject(target.id, target.name, { seoProfile: state.plan.merged });
      onDone(`เพิ่มไป "${target.name}" แล้ว: ${state.plan.addKw} คำ, ${state.plan.addSv} บริการ`);
    } catch {
      setError('บันทึกไม่สำเร็จ ลองกดอีกครั้ง'); setSaving(false);
    }
  };
  const pl = state.plan;
  const nothing = !!pl && pl.addKw + pl.addSv === 0;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#10231B]/50 p-4" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="copy-title" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl outline-none">
        <div className="flex items-start justify-between gap-3">
          <div><h2 id="copy-title" className="text-lg font-bold text-[#10231B]">เพิ่มไปโปรเจ็กต์อื่น</h2><p className="mt-0.5 text-sm text-slate-600">{payload.label}</p></div>
          <button type="button" onClick={onClose} aria-label="ปิด" className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><X className="size-4" /></button>
        </div>
        {targets.length === 0 ? <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">ยังไม่มีโปรเจ็กต์อื่น สร้างโปรเจ็กต์ใหม่ก่อนแล้วกลับมาเพิ่มได้</p> : (
          <fieldset className="mt-4">
            <legend className="mb-2 text-sm font-semibold text-slate-800">เลือกโปรเจ็กต์ปลายทาง</legend>
            <div className="max-h-52 space-y-1.5 overflow-auto">
              {targets.map(t => (
                <label key={t.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm ${targetId === t.id ? 'border-[#0B8A62] bg-[#E6F4EE]' : 'border-slate-200 hover:bg-slate-50'}`}>
                  <input type="radio" name="copy-target" checked={targetId === t.id} onChange={() => setTargetId(t.id)} className="size-4 accent-[#0B8A62]" />
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{t.name}</span>
                  {t.settings?.website && <span className="max-w-[40%] truncate text-xs text-slate-500">{String(t.settings.website).replace(/^https?:\/\//, '')}</span>}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {state.loading && <p className="mt-3 flex items-center gap-2 text-sm text-slate-500" role="status"><Loader2 className="size-4 motion-safe:animate-spin" />กำลังตรวจข้อมูลของปลายทาง…</p>}
        {state.error && <p className="mt-3 text-sm text-red-700" role="alert">{state.error}</p>}
        {pl && target && (
          <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700" role="status">
            จะเพิ่มเข้า <b>{target.name}</b>: <b>{pl.addKw}</b> คำ และ <b>{pl.addSv}</b> บริการ
            {(pl.existsKw + pl.existsSv > 0) && <span className="block text-xs text-slate-500">ข้าม {pl.existsKw} คำ และ {pl.existsSv} บริการที่มีอยู่แล้ว</span>}
            <span className="mt-1 block text-xs text-slate-500">รวมกับของเดิมของปลายทาง ไม่ลบอะไร และไม่เปลี่ยนโปรเจ็กต์นี้</span>
            {nothing && <span className="mt-1 block text-xs text-amber-800">ปลายทางมีครบแล้ว ไม่มีอะไรให้เพิ่ม</span>}
          </div>
        )}
        {error && <p className="mt-3 text-sm text-red-700" role="alert">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={quiet}>ยกเลิก</button>
          <button type="button" onClick={confirm} disabled={!pl || saving || pl.addKw + pl.addSv === 0} className={`${primary} h-10`}>
            {saving ? <Loader2 className="size-4 motion-safe:animate-spin" /> : <Copy className="size-4" />}ยืนยันเพิ่ม</button>
        </div>
      </div>
    </div>
  );
}
