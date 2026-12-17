// หัวหน้าเพจพร้อมตัวสลับโปรเจ็กต์ และหน้าต่างสร้าง/ตั้งค่าโปรเจ็กต์ (ใช้ร่วมกันระหว่างหน้าแคมเปญและ Topical Map)
import React, { useEffect, useRef, useState } from 'react';
import Mascot from '@/components/Mascot';
import type { MascotPose } from '@/components/Mascot';
import { Building2, Check, ChevronDown, Cloud, CloudOff, Loader2, PenLine, Plus, Settings2, X } from 'lucide-react';
import type { Project } from '@/lib/campaignSync';
import { field, label, primary, quiet } from '@/lib/ui';

export type ProjectSettings = Record<string, any>;

interface ProjectBarProps {
  projects: Project[];
  activeId: string;
  title?: string;
  mascot?: MascotPose;
  hint?: string;
  busy?: boolean;
  busyNote?: string;
  syncFailed?: boolean;
  onSelect: (id: string) => void;
  onCreate: (name: string, settings: ProjectSettings) => Promise<void>;
  onUpdate: (name: string, settings: ProjectSettings) => Promise<void>;
}

const LANGUAGES = [['thai', 'ไทย'], ['english', 'English']] as const;
const TONES = [['professional', 'ทางการ', 'น่าเชื่อถือ เหมาะกับธุรกิจบริการ'], ['conversational', 'เป็นกันเอง', 'อ่านง่ายเหมือนคุยกัน'], ['persuasive', 'เพื่อการขาย', 'ชวนให้ติดต่อหรือซื้อ']] as const;
const initial = (name: string) => Array.from(name.trim())[0] || '?';
const summary = (p?: Project) => [p?.settings?.businessType, p?.settings?.brand].filter(Boolean).join(' · ');

export default function ProjectBar({ projects, activeId, title = 'โปรเจ็กต์', mascot, hint = '', busy = false, busyNote = 'กำลังสร้างบทความอยู่ สลับโปรเจ็กต์ได้เมื่อสร้างเสร็จ', syncFailed = false, onSelect, onCreate, onUpdate }: ProjectBarProps) {
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<'create' | 'edit' | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const active = projects.find(p => p.id === activeId);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);

  return (
    <header className="rounded-3xl bg-[#0C2A1E] p-5 text-white sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-5">
        <div className="flex min-w-0 items-center gap-4">
          {mascot && <Mascot pose={mascot} className="hidden h-24 w-24 shrink-0 sm:block" />}
          <div className="min-w-0">
            <h1 className="font-heading text-3xl font-bold tracking-tight">{title}</h1>
            {hint && <p className="mt-1 text-sm text-emerald-100/80">{hint}</p>}
          </div>
        </div>

        <div ref={menuRef} className="relative w-full sm:w-auto">
          <button type="button" aria-expanded={open} disabled={busy} onClick={() => setOpen(!open)}
            className="flex w-full items-center gap-3 rounded-2xl bg-white p-2.5 pr-4 text-left text-slate-900 shadow-lg focus-visible:outline-3 focus-visible:outline-emerald-400 disabled:opacity-60 sm:w-80">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#F2A93B] text-lg font-bold text-[#3b2503]" aria-hidden>{initial(active?.name || '')}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-slate-500">โปรเจ็กต์ที่กำลังทำ</span>
              <span className="block truncate font-bold">{active?.name}</span>
            </span>
            <ChevronDown className={`size-5 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>

          {open && (
            <div className="absolute right-0 z-40 mt-2 w-full overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl sm:w-96">
              <ul className="max-h-72 overflow-y-auto p-2">
                {projects.map(p => (
                  <li key={p.id}>
                    <button type="button" onClick={() => { setOpen(false); if (p.id !== activeId) onSelect(p.id); }}
                      className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left ${p.id === activeId ? 'bg-emerald-50' : 'hover:bg-slate-50'}`}>
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 font-bold text-slate-600" aria-hidden>{initial(p.name)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{p.name}</span>
                        <span className="block truncate text-xs text-slate-500">{summary(p) || 'ยังไม่ได้ใส่ข้อมูลธุรกิจ'}</span>
                      </span>
                      {p.id === activeId && <Check className="size-4 shrink-0 text-emerald-700" />}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="border-t border-slate-100 p-2">
                <button type="button" onClick={() => { setOpen(false); setDialog('create'); }} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B8A62] py-2.5 text-sm font-semibold text-white hover:bg-[#097552]">
                  <Plus className="size-4" /> สร้างโปรเจ็กต์ใหม่
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4 text-xs">
        {[['ธุรกิจ', active?.settings?.businessType], ['แบรนด์', active?.settings?.brand], ['สินค้าหลัก', active?.settings?.mainProduct], ['ภาษา', LANGUAGES.find(l => l[0] === active?.settings?.language)?.[1]]]
          .filter(([, value]) => value).map(([name, value]) => <span key={name} className="max-w-full truncate rounded-full bg-white/10 px-3 py-1.5">{name}: <b>{value}</b></span>)}
        <button type="button" disabled={busy || !active} onClick={() => setDialog('edit')} className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3 py-1.5 font-semibold hover:bg-white/10 disabled:opacity-50">
          {summary(active) ? <Settings2 className="size-3.5" /> : <PenLine className="size-3.5" />} {summary(active) ? 'ตั้งค่าโปรเจ็กต์' : 'ใส่ข้อมูลธุรกิจของโปรเจ็กต์'}
        </button>
        <span className={`ml-auto flex items-center gap-1.5 ${syncFailed ? 'text-amber-300' : 'text-emerald-100/70'}`} role="status">
          {syncFailed ? <CloudOff className="size-4" /> : <Cloud className="size-4" />}
          {syncFailed ? 'บันทึกขึ้นคลาวด์ไม่สำเร็จ ข้อมูลยังอยู่ในเครื่องนี้' : 'บันทึกลงบัญชีอัตโนมัติ'}
        </span>
        {busy && <p className="w-full text-amber-200">{busyNote}</p>}
      </div>

      {dialog && <ProjectDialog project={dialog === 'edit' ? active : undefined} onClose={() => setDialog(null)} onSave={dialog === 'edit' ? onUpdate : onCreate} />}
    </header>
  );
}

function ProjectDialog({ project, onClose, onSave }: { project?: Project; onClose: () => void; onSave: (name: string, settings: ProjectSettings) => Promise<void> }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [form, setForm] = useState(() => {
    const s = project?.settings || {};
    return {
      name: project?.name || '', brand: s.brand || '', businessType: s.businessType || '', mainProduct: s.mainProduct || '',
      audience: s.audience || '', language: s.language || 'thai', tone: s.tone || 'professional',
    };
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { ref.current?.showModal(); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || saving) return;
    setSaving(true);
    setError('');
    const { name, ...settings } = form;
    try {
      await onSave(name.trim(), settings);
      onClose();
    } catch (err) {
      console.error('[Project] save failed', err);
      setError('บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง');
      setSaving(false);
    }
  };

  const text = (key: 'name' | 'brand' | 'businessType' | 'mainProduct' | 'audience', title: string, placeholder: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className={`${label} !mb-0`}>{title}
      <input className={`${field} mt-1.5 font-normal`} placeholder={placeholder} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} {...extra} />
    </label>
  );

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="project-dialog-title"
      className="m-auto w-[min(920px,calc(100vw-24px))] overflow-hidden rounded-3xl bg-white p-0 text-slate-800 shadow-2xl backdrop:bg-[#06231A]/60">
      <form onSubmit={submit} className="grid max-h-[90vh] md:grid-cols-[280px_1fr]">
        {/* การ์ดตัวอย่าง เปลี่ยนตามที่พิมพ์ */}
        <aside className="hidden flex-col bg-[#0C2A1E] p-6 text-white md:flex">
          <p className="text-sm text-emerald-100/70">หน้าตาโปรเจ็กต์ของคุณ</p>
          <div className="mt-4 rounded-2xl bg-white p-4 text-slate-900">
            <span className="flex size-12 items-center justify-center rounded-xl bg-[#F2A93B] text-xl font-bold text-[#3b2503]" aria-hidden>{initial(form.name)}</span>
            <p className="mt-3 break-words text-lg font-bold">{form.name || 'ชื่อโปรเจ็กต์'}</p>
            <p className="break-words text-sm text-slate-500">{[form.businessType, form.brand].filter(Boolean).join(' · ') || 'ประเภทธุรกิจและแบรนด์'}</p>
            {form.mainProduct && <p className="mt-2 break-words text-sm text-slate-700">ขาย {form.mainProduct}</p>}
            {form.audience && <p className="break-words text-sm text-slate-700">ให้ {form.audience}</p>}
          </div>
          <p className="mt-auto pt-6 text-xs leading-relaxed text-emerald-100/70">ข้อมูลธุรกิจจะเติมลงฟอร์ม Topical Map ให้ ส่วนภาษา น้ำเสียง และกลุ่มลูกค้าใช้ตอนเขียนบทความ</p>
        </aside>

        <div className="flex min-h-0 flex-col">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h2 id="project-dialog-title" className="text-xl font-bold text-slate-900">{project ? 'ตั้งค่าโปรเจ็กต์' : 'สร้างโปรเจ็กต์ใหม่'}</h2>
            <button type="button" onClick={onClose} aria-label="ปิด" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="size-5" /></button>
          </div>

          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {text('name', 'ชื่อโปรเจ็กต์', 'เช่น เว็บร้านเลเซอร์ หรือชื่อลูกค้า', { required: true, maxLength: 80, autoFocus: true })}

            <fieldset className="space-y-3">
              <legend className="mb-3 flex items-center gap-2 font-semibold text-slate-900"><Building2 className="size-4 text-emerald-700" /> ธุรกิจ <span className="text-xs font-normal text-slate-500">ไม่บังคับ แต่ใส่แล้วไม่ต้องกรอกซ้ำ</span></legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {text('brand', 'ชื่อแบรนด์ / บริษัท', 'เช่น Thailasercoating', { maxLength: 120 })}
                {text('businessType', 'ประเภทธุรกิจ', 'เช่น ร้านยิงเลเซอร์', { maxLength: 120 })}
                {text('mainProduct', 'สินค้า / บริการหลัก', 'เช่น ยิงเลเซอร์โลโก้', { maxLength: 200 })}
                {text('audience', 'กลุ่มลูกค้า', 'เช่น โรงงาน ร้านของที่ระลึก', { maxLength: 200 })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-2 font-semibold text-slate-900">ภาษาของบทความ</legend>
              <div className="flex gap-2">
                {LANGUAGES.map(([value, name]) => (
                  <label key={value} className={`cursor-pointer rounded-xl border-2 px-5 py-2 text-sm font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-emerald-600 ${form.language === value ? 'border-emerald-600 bg-emerald-50 text-emerald-900' : 'border-slate-200 text-slate-600'}`}>
                    <input type="radio" name="language" className="sr-only" checked={form.language === value} onChange={() => setForm({ ...form, language: value })} /> {name}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-2 font-semibold text-slate-900">น้ำเสียง</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {TONES.map(([value, name, note]) => (
                  <label key={value} className={`cursor-pointer rounded-xl border-2 p-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-emerald-600 ${form.tone === value ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200'}`}>
                    <input type="radio" name="tone" className="sr-only" checked={form.tone === value} onChange={() => setForm({ ...form, tone: value })} />
                    <span className="block text-sm font-semibold text-slate-900">{name}</span>
                    <span className="block text-xs text-slate-500">{note}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-6 py-4">
            {error && <p className="mr-auto text-sm text-red-600" role="alert">{error}</p>}
            <button type="button" onClick={onClose} className={`${quiet} !h-11`}>ยกเลิก</button>
            <button type="submit" className={primary} disabled={saving || !form.name.trim()}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} {project ? 'บันทึก' : 'สร้างโปรเจ็กต์'}
            </button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
