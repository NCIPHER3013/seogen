// เลือกเว็บที่จะใช้ข้อมูลธุรกิจ (ดรอปดาวน์บนแถบเขียวเข้ม) แสดงเว็บจริงของโปรเจ็กต์ พร้อมความพร้อมของข้อมูล
import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import type { SiteOpt } from './model';
import { ring } from './parts';

export default function SitePicker({ sites, value, onChange }: { sites: SiteOpt[]; value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  const cur = sites.find(s => s.id === value) ?? sites[0];
  if (!cur) return null;
  return (
    <div ref={box} className="relative">
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(o => !o)} className="inline-flex h-10 max-w-full items-center gap-2 rounded-full bg-white/10 pl-3.5 pr-3 text-sm text-white ring-1 ring-white/25 transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
        <span className="text-white/65">ข้อมูลจาก:</span><b className="truncate font-semibold">{cur.name}</b><ChevronDown className={`size-4 shrink-0 text-white/70 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul role="listbox" aria-label="เลือกเว็บ" className="absolute left-0 top-12 z-30 w-72 max-w-[85vw] rounded-2xl border border-slate-200 bg-white p-1.5 text-slate-900 shadow-[0_20px_44px_-16px_rgb(16_35_27/0.45)]">
          {sites.map(s => (
            <li key={s.id} role="option" aria-selected={s.id === value}>
              <button type="button" onClick={() => { onChange(s.id); setOpen(false); }} className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-slate-50 ${ring}`}>
                <span className={`grid size-8 shrink-0 place-items-center rounded-lg text-sm font-bold ${s.id === value ? 'bg-[#0B8A62] text-white' : 'bg-slate-100 text-slate-600'}`}>{s.letter}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-[#10231B]">{s.name}</span>
                  <span className={`block text-xs ${s.ready !== null && s.ready < 50 ? 'text-amber-700' : 'text-slate-500'}`}>
                    {s.ready === null ? (s.services.length || s.keywords.length ? `${s.services.length} บริการ · ${s.keywords.length} คำเป้าหมาย` : 'ยังไม่มีข้อมูลธุรกิจ') : `ข้อมูลพร้อม ${s.ready}%${s.ready < 50 ? ' · ยังน้อย' : ''}`}
                  </span>
                </span>
                {s.id === value && <Check className="size-4 shrink-0 text-emerald-700" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
