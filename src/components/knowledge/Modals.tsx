// หน้าต่างเลือก: เพิ่มเว็บ (URL / PDF / กรอกเอง + เลือกโปรเจ็กต์) และทำสำเนาเว็บไปโปรเจ็กต์อื่น
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Copy, FileUp, Globe, Loader2, PenLine, Plus, Sparkles, X } from 'lucide-react';
import { field, primary, quiet, segment, segmentItem } from '@/lib/ui';
import type { Project } from '@/lib/campaignSync';

function Shell({ title, sub, onClose, children }: { title: string; sub?: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.focus(); const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc); }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#10231B]/50 p-4" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl outline-none">
        <div className="flex items-start justify-between gap-3">
          <div><h2 className="text-lg font-bold text-[#10231B]">{title}</h2>{sub && <p className="mt-0.5 text-sm text-slate-600">{sub}</p>}</div>
          <button type="button" onClick={onClose} aria-label="ปิด" className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"><X className="size-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ProjectChecklist({ current, others, chosen, onToggle, tags }: { current?: Project; others: Project[]; chosen: Set<string>; onToggle: (id: string) => void; tags?: Record<string, string> }) {
  const list = [...(current ? [current] : []), ...others];
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {list.map(p => (
        <label key={p.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm ${chosen.has(p.id) ? 'border-[#0B8A62] bg-[#E6F4EE]/60' : 'border-slate-200 hover:bg-slate-50'}`}>
          <input type="checkbox" checked={chosen.has(p.id)} onChange={() => onToggle(p.id)} className="size-4 shrink-0 accent-[#0B8A62]" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-slate-800">{p.id === current?.id ? 'โปรเจ็กต์นี้' : p.name}</span>
            {p.id === current?.id && <span className="block truncate text-xs text-slate-500">{p.name}</span>}
            {tags?.[p.id] && <span className="block text-xs text-amber-800">{tags[p.id]}</span>}
          </span>
        </label>
      ))}
    </div>
  );
}

const toggleIn = (s: Set<string>, id: string) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; };

export interface AddRequest { mode: 'web' | 'pdf' | 'self'; url?: string; file?: File; name?: string; projectIds: string[] }

export function AddSiteModal({ current, others, onClose, onSubmit }: { current: Project; others: Project[]; onClose: () => void; onSubmit: (r: AddRequest) => void }) {
  const [mode, setMode] = useState<'web' | 'pdf' | 'self'>('web');
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set([current.id]));
  const fileRef = useRef<HTMLInputElement>(null);
  const ready = chosen.size > 0 && (mode === 'web' ? url.trim().length > 2 : mode === 'pdf' ? !!file : name.trim().length > 0);
  const submit = (e: React.FormEvent) => { e.preventDefault(); if (ready) onSubmit({ mode, url: url.trim(), file: file || undefined, name: name.trim(), projectIds: [...chosen] }); };
  return (
    <Shell title="เพิ่มเว็บ" sub="หนึ่งเว็บ = หนึ่งไฟล์ข้อมูล มีคะแนนของตัวเอง กลับมาดูและแก้ได้เสมอ" onClose={onClose}>
      <form className="mt-5 space-y-5" onSubmit={submit}>
        <div className={segment} role="tablist">
          {([['web', 'เว็บไซต์', Globe], ['pdf', 'PDF', FileUp], ['self', 'กรอกเอง', PenLine]] as const).map(([id, label, Icon]) => (
            <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => setMode(id)} className={`${segmentItem(mode === id)} inline-flex items-center gap-1.5 whitespace-nowrap`}><Icon className="size-4" />{label}</button>
          ))}
        </div>
        {mode === 'web' && <div><label htmlFor="add-url" className="mb-1.5 block text-sm font-semibold text-slate-800">ลิงก์เว็บไซต์</label>
          <input id="add-url" autoFocus value={url} onChange={e => setUrl(e.target.value)} className={field} placeholder="เช่น example.com" /></div>}
        {mode === 'pdf' && <div><span className="mb-1.5 block text-sm font-semibold text-slate-800">ไฟล์ PDF</span>
          <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="sr-only" aria-label="เลือกไฟล์ PDF" onChange={e => setFile(e.target.files?.[0] || null)} />
          <button type="button" onClick={() => fileRef.current?.click()} className={`${quiet} h-11 w-full justify-start border-dashed`}><FileUp className="size-4 shrink-0" /><span className="truncate">{file ? file.name : 'เลือกโบรชัวร์ แคตตาล็อก หรือใบเสนอราคา'}</span></button></div>}
        {mode === 'self' && <div><label htmlFor="add-name" className="mb-1.5 block text-sm font-semibold text-slate-800">ตั้งชื่อ</label>
          <input id="add-name" autoFocus value={name} maxLength={60} onChange={e => setName(e.target.value)} className={field} placeholder="เช่น ร้านสาขาเชียงใหม่" /></div>}
        <div>
          <p className="mb-2 text-sm font-semibold text-slate-800">ใช้กับ <span className="font-normal text-slate-500">(โปรเจ็กต์อื่นจะได้สำเนาแยก แก้คนละไฟล์)</span></p>
          <ProjectChecklist current={current} others={others} chosen={chosen} onToggle={id => setChosen(s => toggleIn(s, id))} />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={quiet}>ยกเลิก</button>
          <button type="submit" disabled={!ready} className={`${primary} h-10 whitespace-nowrap`}>{mode === 'self' ? <Plus className="size-4" /> : <Sparkles className="size-4" />}{mode === 'self' ? 'สร้าง' : 'สแกน'}</button>
        </div>
        {mode !== 'self' && <p className="-mt-2 text-xs text-slate-500">กดแล้วหน้าต่างนี้จะปิด การ์ดจะขึ้น "กำลังสแกน" (ราว 2-3 นาที) ระหว่างนั้นไปดูเว็บอื่นได้</p>}
      </form>
    </Shell>
  );
}

export function CopySiteModal({ siteName, others, existing, onClose, onConfirm }: { siteName: string; others: Project[]; existing: Record<string, string>; onClose: () => void; onConfirm: (ids: string[]) => Promise<void> }) {
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async () => { setBusy(true); setErr(''); try { await onConfirm([...chosen]); } catch { setErr('บันทึกไม่สำเร็จ ลองอีกครั้ง'); setBusy(false); } };
  return (
    <Shell title="ทำสำเนาไปยังโปรเจ็กต์…" sub={`"${siteName}" จะถูกคัดลอกไปเป็นไฟล์แยกในโปรเจ็กต์ที่เลือก แก้ที่นี่ไม่กระทบสำเนา และแก้สำเนาไม่กระทบที่นี่`} onClose={onClose}>
      <div className="mt-5 space-y-4">
        {others.length === 0 ? <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">ยังไม่มีโปรเจ็กต์อื่น</p>
          : <ProjectChecklist others={others} chosen={chosen} onToggle={id => setChosen(s => toggleIn(s, id))} tags={existing} />}
        {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={quiet}>ยกเลิก</button>
          <button type="button" onClick={go} disabled={busy || chosen.size === 0} className={`${primary} h-10 whitespace-nowrap`}>{busy ? <Loader2 className="size-4 motion-safe:animate-spin" /> : <Copy className="size-4" />}ทำสำเนา {chosen.size > 0 ? `(${chosen.size})` : ''}</button>
        </div>
      </div>
    </Shell>
  );
}
