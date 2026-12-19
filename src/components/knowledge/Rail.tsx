// แถบขวา: ความพร้อมของโปรไฟล์ · แหล่งข้อมูล · ไปต่อ · สแกนคู่แข่ง
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, Globe, Loader2, PenLine, Search } from 'lucide-react';
import { field, panel, primary, quiet } from '@/lib/ui';
import { IDS, TOPICS, type Score, type Status, type TopicId } from './model';

export interface Rival { domain: string; summary: string }

function Card({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className={`${panel} p-4`}>
      <div className="mb-3 flex items-center justify-between gap-2"><h3 className="text-sm font-bold text-[#10231B]">{title}</h3>{aside}</div>
      {children}
    </section>
  );
}

function Ring({ pct }: { pct: number }) {
  const r = 30; const c = 2 * Math.PI * r;
  return (
    <div className="relative size-20 shrink-0" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="ความพร้อมของโปรไฟล์">
      <svg viewBox="0 0 80 80" className="size-full -rotate-90">
        <circle cx="40" cy="40" r={r} fill="none" stroke="#E6F4EE" strokeWidth="8" />
        <circle cx="40" cy="40" r={r} fill="none" stroke="#0B8A62" strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} className="transition-[stroke-dashoffset] motion-reduce:transition-none" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center"><span className="inline-flex items-baseline gap-px"><b className="text-xl font-bold leading-none tabular-nums text-[#10231B]">{pct}</b><span className="text-xs font-semibold text-slate-500">%</span></span></span>
    </div>
  );
}

interface RailProps {
  pct: number; status: Record<TopicId, Status>; scores: Record<TopicId, Score>; onJump: (id: TopicId) => void;
  scanning: boolean;
  selectedCount: number; onWrite: () => void; writeBusy: boolean; links: [string, string, string][];
  rivals: Rival[]; rivalUrl: string; setRivalUrl: (v: string) => void; rivalBusy: boolean; onScanRival: (e: FormEvent) => void;
}

export default function Rail(p: RailProps) {
  const [rivalOpen, setRivalOpen] = useState(false);
  return (
    <aside className="space-y-4 2xl:sticky 2xl:top-4">
      {p.scanning ? (
        <Card title="ความพร้อมของโปรไฟล์">
          <div className="flex items-center gap-4" role="status" aria-live="polite">
            <span className="grid size-20 shrink-0 place-items-center rounded-full border-8 border-slate-100"><Loader2 className="size-6 text-[#0B8A62] motion-safe:animate-spin" /></span>
            <p className="text-sm leading-relaxed text-slate-600">กำลังสแกน… ผลจะขึ้นเมื่ออ่านเสร็จ คะแนนเดิมถูกซ่อนไว้ระหว่างนี้</p>
          </div>
          <ul className="mt-3 space-y-3" aria-hidden>{IDS.map(id => <li key={id} className="space-y-1.5"><span className="block h-3 w-2/3 rounded bg-slate-100 motion-safe:animate-pulse" /><span className="block h-1.5 rounded-full bg-slate-100 motion-safe:animate-pulse" /></li>)}</ul>
        </Card>
      ) : (
      <Card title="ความพร้อมของโปรไฟล์">
        <div className="flex items-center gap-4">
          <Ring pct={p.pct} />
          <p className="text-sm leading-relaxed text-slate-600">{p.pct >= 90 ? 'ข้อมูลละเอียดพอ AI เขียนได้ตรงธุรกิจ' : p.pct >= 60 ? 'ใช้งานได้แล้ว เติมที่ขาดให้บทความตรงขึ้น' : 'ยังขาดข้อมูล บทความจะเป็นแบบกว้างๆ'}</p>
        </div>
        <ul className="mt-3 divide-y divide-slate-100">
          {IDS.map(id => {
            const t = TOPICS.find(x => x.id === id)!; const sc = p.scores[id]; const full = sc.value >= 0.999;
            return (
              <li key={id}>
                <button type="button" onClick={() => p.onJump(id)} className="group flex w-full items-center gap-2.5 rounded-lg px-1.5 py-2 text-left hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald-600">
                  <span className={`grid size-6 shrink-0 place-items-center rounded-full ${full ? 'bg-[#0B8A62] text-white' : 'bg-slate-100 text-slate-500'}`}>{full ? <Check className="size-3.5" /> : <t.Icon className="size-3.5" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2 text-sm font-medium text-slate-800"><span className="truncate">{t.k}</span><span className="text-xs tabular-nums text-slate-500">{Math.round(sc.value * 100)}%</span></span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-100"><span className={`block h-full rounded-full ${full ? 'bg-[#0B8A62]' : 'bg-amber-400'}`} style={{ width: `${Math.round(sc.value * 100)}%` }} /></span>
                    {sc.hint && <span className="mt-1 block text-xs text-slate-500">{sc.hint}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>
      )}

      <Card title="ใช้ข้อมูลนี้ต่อ">
        <button type="button" onClick={p.onWrite} disabled={p.selectedCount === 0 || p.writeBusy} className={`${primary} w-full`}>
          {p.writeBusy ? <Loader2 className="size-4 motion-safe:animate-spin" /> : <PenLine className="size-4" />}เขียนบทความด้วยคำที่เลือก{p.selectedCount > 0 ? ` (${p.selectedCount})` : ''}</button>
        {p.selectedCount === 0 && <p className="mt-1.5 text-xs text-slate-500">ติ๊กคำในหัวข้อ "คีย์เวิร์ดเป้าหมาย" ก่อน</p>}
        <ul className="mt-2 space-y-0.5">
          {p.links.map(([to, title, text]) => (
            <li key={to}><Link to={to} className="group flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald-600">
              <span className="min-w-0"><b className="block font-semibold text-slate-800">{title}</b><span className="block truncate text-xs text-slate-500">{text}</span></span>
              <ArrowRight className="size-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0B8A62]" /></Link></li>
          ))}
        </ul>
      </Card>

      <section className={`${panel}`}>
        <button type="button" onClick={() => setRivalOpen(o => !o)} aria-expanded={rivalOpen} className="flex w-full items-center justify-between gap-2 rounded-2xl p-4 text-left focus-visible:outline-2 focus-visible:outline-emerald-600">
          <span><b className="block text-sm text-[#10231B]">สแกนคู่แข่ง <span className="font-normal text-slate-500">(ไม่บังคับ)</span></b>{!rivalOpen && p.rivals.length > 0 && <span className="text-xs text-slate-500">สแกนแล้ว {p.rivals.length} เว็บ</span>}</span>
          <ChevronDown className={`size-4 text-slate-400 transition-transform motion-reduce:transition-none ${rivalOpen ? 'rotate-180' : ''}`} />
        </button>
        {rivalOpen && (
          <div className="border-t border-slate-100 p-4 pt-3">
            <p className="mb-2 text-xs text-slate-500">AI บอกว่าคู่แข่งเขียนเรื่องอะไรที่คุณยังไม่มี ใช้ดูประกอบ ไม่ถูกบันทึกเป็นข้อมูลของคุณ</p>
            <form className="flex gap-2" onSubmit={p.onScanRival}>
              <label className="sr-only" htmlFor="comp-domain">เว็บคู่แข่ง</label>
              <input id="comp-domain" type="url" required value={p.rivalUrl} onChange={e => p.setRivalUrl(e.target.value)} placeholder="https://เว็บคู่แข่ง.com" className={`${field} !h-9`} />
              <button type="submit" disabled={p.rivalBusy} className={`${quiet} shrink-0`}>{p.rivalBusy ? <Loader2 className="size-4 motion-safe:animate-spin" /> : <Search className="size-4" />}สแกน</button>
            </form>
            {p.rivalBusy && <p className="mt-2 text-xs text-slate-500" role="status">กำลังอ่านเว็บคู่แข่ง…</p>}
            <div className="mt-3 space-y-3">
              {p.rivals.map(r => (
                <div key={r.domain} className="rounded-xl border border-slate-200 p-3">
                  <p className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Globe className="size-4 text-slate-400" />{r.domain}</p>
                  <p className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">{r.summary}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </aside>
  );
}
