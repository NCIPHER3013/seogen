// หน้ารายการเว็บ: หนึ่งการ์ด = หนึ่งเว็บ มีคะแนนของตัวเอง กดเข้าไปดู/แก้ได้เสมอ
import { useRef, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowRight, FileUp, Globe, Loader2, PenLine, RotateCcw, Sparkles, X } from 'lucide-react';
import Mascot from '@/components/Mascot';
import { panel, primary, quiet } from '@/lib/ui';
import SiteLogo from './SiteLogo';
import { hostOf, whenText, TOPICS } from './model';

export interface Card {
  id: string; name: string; url?: string; kind: 'web' | 'pdf' | 'self'; isMain: boolean; at?: string; use: boolean;
  pct: number; services: number; keywords: number; wait: number; usedBy: string[];
  scanning?: { elapsed: number }; error?: string;
}

function Switch({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onChange}
      className={`relative h-6 w-10 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${on ? 'bg-[#0B8A62]' : 'bg-slate-300'}`}>
      <span className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none ${on ? 'translate-x-4' : ''}`} />
    </button>
  );
}

function Chip({ card }: { card: Card }) {
  if (card.scanning) return <span className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full bg-sky-50 px-2.5 text-xs font-semibold text-sky-800 ring-1 ring-inset ring-sky-200"><Loader2 className="size-3 motion-safe:animate-spin" />กำลังสแกน</span>;
  if (card.error) return <span className="inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full bg-red-50 px-2.5 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-200"><AlertTriangle className="size-3" />สแกนไม่สำเร็จ</span>;
  if (card.wait > 0) return <span className="inline-flex h-6 items-center whitespace-nowrap rounded-full bg-amber-50 px-2.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">รอตรวจ {card.wait} เรื่อง</span>;
  return <span className="inline-flex h-6 items-center whitespace-nowrap rounded-full bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200">พร้อมใช้</span>;
}

export function SiteCard({ card, onOpen, onToggleUse, onCancel, onRetry, onDismiss }: {
  card: Card; onOpen: () => void; onToggleUse: () => void; onCancel: () => void; onRetry: () => void; onDismiss: () => void;
}) {
  const busy = !!card.scanning;
  return (
    <article className={`${panel} flex flex-col p-5 ${busy ? 'ring-1 ring-sky-200' : ''}`}>
      <div className="flex items-start gap-3.5">
        <SiteLogo kind={card.kind} url={card.url} name={card.name} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-bold text-[#10231B]">{card.name}</h3>
          <p className="mt-0.5 truncate text-xs text-slate-500">{card.isMain ? (card.url ? 'เว็บหลักของโปรเจ็กต์' : 'ยังไม่ได้สแกนจากเว็บ ใช้ "เพิ่มเว็บ" เพื่อสแกน') : card.kind === 'pdf' ? 'ไฟล์ PDF' : card.kind === 'self' ? 'กรอกเอง' : 'เว็บเพิ่มเติม'}{card.at ? ` · ${whenText(card.at)}` : ''}</p>
        </div>
        <Chip card={card} />
      </div>

      {busy ? (
        <div className="mt-5 flex-1" role="status" aria-live="polite">
          <p className="text-sm text-slate-700">AI กำลังอ่านและร่างคำตอบ… <b className="tabular-nums">{card.scanning!.elapsed}</b> วินาที</p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full w-1/3 rounded-full bg-[#0B8A62] motion-safe:animate-pulse" /></div>
          <p className="mt-2 text-xs text-slate-500">ไปดูเว็บอื่นระหว่างรอได้ ผลจะขึ้นที่การ์ดนี้</p>
        </div>
      ) : card.error ? (
        <p className="mt-5 flex-1 rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{card.error}</p>
      ) : (
        <div className="mt-5 flex flex-1 items-center gap-5">
          <div className="grid size-16 shrink-0 place-items-center rounded-full text-lg font-bold tabular-nums text-[#10231B]"
            style={{ background: `conic-gradient(#0B8A62 ${card.pct * 3.6}deg, #E6F4EE 0deg)` }} role="img" aria-label={`ความพร้อม ${card.pct} เปอร์เซ็นต์`}>
            <span className="grid size-12 place-items-center rounded-full bg-white">{card.pct}%</span>
          </div>
          <dl className="grid flex-1 grid-cols-2 gap-2 text-sm">
            <div className="rounded-xl bg-slate-50 px-3 py-2"><dt className="text-xs text-slate-500">บริการ</dt><dd className="font-semibold text-slate-800">{card.services}</dd></div>
            <div className="rounded-xl bg-slate-50 px-3 py-2"><dt className="text-xs text-slate-500">คีย์เวิร์ด</dt><dd className="font-semibold text-slate-800">{card.keywords}</dd></div>
          </dl>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-1.5">
        {card.usedBy.map(n => <span key={n} className="rounded-full bg-[#E6F4EE] px-2.5 py-0.5 text-xs font-medium text-[#0C2A1E]">{n}</span>)}
        {!card.usedBy.length && !busy && <span className="text-xs text-slate-400">ยังไม่ได้ใช้กับโปรเจ็กต์ไหน</span>}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        {card.isMain ? <span className="text-sm text-slate-500">ใช้เขียนบทความเสมอ</span> : (
          <label className="flex items-center gap-2.5 text-sm text-slate-700"><Switch on={card.use} onChange={onToggleUse} label={`ใช้ ${card.name} ตอนเขียนบทความ`} />ใช้ตอนเขียนบทความ</label>
        )}
        {busy ? <button type="button" onClick={onCancel} className={`${quiet} whitespace-nowrap`}><X className="size-4" />ยกเลิก</button>
          : card.error ? <span className="flex gap-2"><button type="button" onClick={onRetry} className={`${quiet} whitespace-nowrap`}><RotateCcw className="size-4" />ลองใหม่</button><button type="button" onClick={onDismiss} className={`${quiet} whitespace-nowrap`}>ปิด</button></span>
          : <button type="button" onClick={onOpen} className={`${primary} h-10 whitespace-nowrap`}>เปิดดู/แก้<ArrowRight className="size-4" /></button>}
      </div>
    </article>
  );
}

/** โปรเจ็กต์ที่ยังไม่มีเว็บเลย: ซ้ายใส่ลิงก์ ขวาบอกว่าจะได้อะไรกลับมา */
export function EmptyLanding({ onUrl, onPdf, onSelf }: { onUrl: (url: string) => void; onPdf: (file: File) => void; onSelf: () => void }) {
  const [url, setUrl] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const other = 'inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/25 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-emerald-300';
  return (
    <div className={`${panel} grid overflow-hidden !rounded-3xl fill-screen lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]`}>
      <div className="relative flex flex-col justify-center overflow-hidden bg-[#0C2A1E] p-6 text-white sm:p-10 xl:p-14">
        <span aria-hidden className="absolute -right-24 -top-24 size-72 rounded-full bg-[#0B8A62]/30" />
        <Mascot pose="laptop" className="relative mb-5 h-28 self-start sm:h-36 lg:h-48" />
        <h2 className="relative text-3xl font-bold leading-snug sm:text-4xl">วางลิงก์เว็บ<br />ที่เหลือ AI อ่านให้</h2>
        <p className="relative mt-3 max-w-md text-emerald-100/85">ใช้เวลาราว 2-3 นาที แล้วคุณตรวจและแก้ได้ทุกข้อ เราไม่แก้อะไรบนเว็บของคุณ</p>
        <p className="relative mt-7 inline-flex items-center gap-1.5 self-start rounded-full bg-[#F2A93B] px-3 py-1 text-sm font-bold text-[#10231B]"><ArrowDown className="size-4" />ใส่ลิงก์เว็บตรงนี้</p>
        <form className="look-here relative mt-3 flex max-w-xl flex-col gap-2 rounded-2xl border-2 bg-white p-2 sm:flex-row" onSubmit={e => { e.preventDefault(); if (url.trim().length > 2) onUrl(url.trim()); }}>
          <label className="sr-only" htmlFor="landing-url">ที่อยู่เว็บไซต์</label>
          <span className="flex min-w-0 flex-1 items-center gap-2 px-3 text-slate-400">
            <Globe className="size-5 shrink-0" />
            <input id="landing-url" autoFocus value={url} onChange={e => setUrl(e.target.value)} className="h-12 min-w-0 flex-1 bg-transparent text-base text-[#10231B] outline-none" placeholder="เช่น example.com" />
          </span>
          <button type="submit" disabled={url.trim().length < 3} className={`${primary} !h-12 shrink-0 whitespace-nowrap`}><Sparkles className="size-4" />สแกนเว็บนี้</button>
        </form>
        <div className="relative mt-3 grid max-w-xl grid-cols-2 gap-2">
          <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="sr-only" aria-label="เลือกไฟล์ PDF" onChange={e => { const f = e.target.files?.[0]; if (f) onPdf(f); e.target.value = ''; }} />
          <button type="button" onClick={() => fileRef.current?.click()} className={other}><FileUp className="size-4" />ไม่มีเว็บ? ใช้ PDF</button>
          <button type="button" onClick={onSelf} className={other}><PenLine className="size-4" />กรอกเอง</button>
        </div>
      </div>

      <div className="p-6 sm:p-10 xl:p-14">
        <h3 className="text-lg font-bold text-[#10231B]">AI จะสรุปให้ {TOPICS.length} เรื่อง</h3>
        <ul className="mt-4 divide-y divide-slate-100">
          {TOPICS.map(({ id, k, q, Icon }) => (
            <li key={id} className="flex items-center gap-3.5 py-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#E6F4EE] text-[#0B8A62]"><Icon className="size-5" /></span>
              <span className="min-w-0"><b className="block text-[#10231B]">{k}</b><span className="block text-sm text-slate-500">{q}</span></span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
export { hostOf };
