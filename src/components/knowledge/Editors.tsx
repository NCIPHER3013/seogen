// ตัวแก้ไขและมุมมองรายละเอียดของข้อมูลธุรกิจแต่ละเรื่อง
import { Paged } from '@/components/Pager';
import { useMemo, useState, type ReactNode } from 'react';
import { Copy, Loader2, PenLine, Plus, Search, Sparkles, X } from 'lucide-react';
import { field, primary, quiet } from '@/lib/ui';
import type { ProfileService } from '@/lib/tools';
import { INTENTS, KEYWORD_CAP, PRIOS, PRIO_VALUE, SOURCE_TEXT, lines, prioOf, tinfo, type Draft, type KW, type Prio, type TopicId } from './model';

export function ChipList({ title, hint, items, onChange }: { title: string; hint: string; items: string[]; onChange: (v: string[]) => void }) {
  const [v, setV] = useState('');
  const add = () => { const t = v.trim(); if (t && !items.includes(t)) onChange([...items, t]); setV(''); };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5">
      <p className="text-sm font-semibold text-slate-800">{title}</p><p className="text-xs text-slate-500">{hint}</p>
      <div className="mt-2.5 flex min-h-8 flex-wrap gap-1.5">
        {items.map(it => (
          <span key={it} className="inline-flex h-8 items-center gap-1 rounded-full bg-[#E6F4EE] pl-3 pr-1.5 text-sm font-medium text-[#0C2A1E]">{it}
            <button type="button" onClick={() => onChange(items.filter(x => x !== it))} aria-label={`ลบ ${it}`} className="grid size-5 place-items-center rounded-full hover:bg-white focus-visible:outline-2 focus-visible:outline-emerald-600"><X className="size-3" /></button>
          </span>
        ))}
        {!items.length && <span className="text-sm text-slate-400">ยังไม่มี</span>}
      </div>
      <div className="mt-2.5 flex gap-2">
        <input value={v} maxLength={80} onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} className={`${field} !h-9`} placeholder="พิมพ์แล้วกด Enter" aria-label={`เพิ่ม${title}`} />
        <button type="button" onClick={add} className={quiet}><Plus className="size-4" />เพิ่ม</button>
      </div>
    </div>
  );
}

interface KwProps {
  list: KW[]; editing: boolean; onChange: (v: KW[]) => void;
  onWrite: (terms: string[]) => void; onCopy: (kws: KW[]) => void;
  onMore: () => void; moreBusy: boolean; writeBusy: boolean;
}

export function KeywordTable({ list, editing, onChange, onWrite, onCopy, onMore, moreBusy, writeBusy }: KwProps) {
  const [v, setV] = useState('');
  const [q, setQ] = useState('');
  const [intent, setIntent] = useState<string>('all');
  const shown = useMemo(() => list.map((w, i) => ({ w, i })).filter(({ w }) =>
    (intent === 'all' || w.intent === intent) && (!q.trim() || w.term.toLowerCase().includes(q.trim().toLowerCase()))), [list, q, intent]);
  const picked = list.filter(k => k.on);
  const allShownOn = shown.length > 0 && shown.every(({ w }) => w.on);
  const upd = (i: number, p: Partial<KW>) => onChange(list.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const setShown = (on: boolean) => { const ids = new Set(shown.map(s => s.i)); onChange(list.map((x, j) => (ids.has(j) ? { ...x, on } : x))); };
  const add = () => {
    const t = v.trim();
    if (t.length >= 2 && list.length < KEYWORD_CAP && !list.some(x => x.term.toLowerCase() === t.toLowerCase())) onChange([...list, { term: t, intent: 'หาข้อมูล', source: 'เพิ่มเอง', priority: 50, on: true }]);
    setV('');
  };
  const countOf = (name: string) => list.filter(k => k.intent === name).length;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="ค้นหาคำ" aria-label="ค้นหาคีย์เวิร์ด" className={`${field} !h-9 pl-9`} /></div>
        <button type="button" onClick={onMore} disabled={moreBusy} className={quiet} title="ให้ AI คิดคำเพิ่มจากบริการหลักของคุณ">
          {moreBusy ? <Loader2 className="size-4 motion-safe:animate-spin" /> : <Sparkles className="size-4" />}ให้ AI เสนอคำเพิ่ม</button>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="กรองตามเจตนาค้นหา">
        {(['all', ...INTENTS] as string[]).map(n => (
          <button key={n} type="button" aria-pressed={intent === n} onClick={() => setIntent(n)}
            className={`h-8 rounded-full px-3 text-xs font-semibold ring-1 ring-inset transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 ${intent === n ? 'bg-[#0C2A1E] text-white ring-[#0C2A1E]' : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'}`}>
            {n === 'all' ? 'ทั้งหมด' : n} <span className="opacity-70">{n === 'all' ? list.length : countOf(n)}</span></button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#E6F4EE] px-3 py-2">
        <span className="text-sm font-semibold text-[#0C2A1E]">เลือกแล้ว {picked.length} จาก {list.length} คำ</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <button type="button" disabled={!picked.length || writeBusy} onClick={() => onWrite(picked.map(k => k.term))} className={`${primary} !h-9 px-3.5`}>
            {writeBusy ? <Loader2 className="size-4 motion-safe:animate-spin" /> : <PenLine className="size-4" />}ใช้เขียนบทความ</button>
          <button type="button" disabled={!picked.length} onClick={() => onCopy(picked)} className={quiet}><Copy className="size-4" />เพิ่มไปโปรเจ็กต์อื่น</button>
        </div>
      </div>

      <Paged items={shown} resetKey={`${q}|${intent}`}>{rows => (
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold text-slate-500">
            <tr>
              <th className="w-12 px-3 py-2"><input type="checkbox" checked={allShownOn} onChange={e => setShown(e.target.checked)} className="size-4 accent-[#0B8A62]" aria-label="เลือกทั้งหมดที่แสดงอยู่" /></th>
              <th className="px-3 py-2">คำ</th><th className="px-3 py-2">เจตนาค้นหา</th><th className="px-3 py-2">มาจาก</th><th className="px-3 py-2">ความสำคัญ</th>
              {editing && <th className="w-10 px-2 py-2"><span className="sr-only">ลบ</span></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(({ w, i }) => (
              <tr key={w.term} className={w.on ? '' : 'text-slate-500'}>
                <td className="px-3 py-2"><input type="checkbox" checked={w.on} onChange={e => upd(i, { on: e.target.checked })} className="size-4 accent-[#0B8A62]" aria-label={`เลือกคำ ${w.term}`} /></td>
                <td className="px-3 py-2 font-medium">{w.term}</td>
                <td className="px-3 py-2"><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{w.intent}</span></td>
                <td className="px-3 py-2 text-xs">{SOURCE_TEXT[w.source] || w.source}</td>
                <td className="px-3 py-2">
                  {editing ? (
                    <div className="flex items-center gap-2">
                      <select value={prioOf(w.priority)} onChange={e => upd(i, { priority: PRIO_VALUE[e.target.value as Prio] })} aria-label={`ความสำคัญของ ${w.term}`} className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-sm focus-visible:outline-2 focus-visible:outline-emerald-600">
                        {PRIOS.map(p => <option key={p}>{p}</option>)}
                      </select>
                      <span className="w-6 text-xs tabular-nums text-slate-500" title="คะแนนความสำคัญ 0-100">{w.priority}</span>
                    </div>
                  ) : <span className="text-xs">{prioOf(w.priority)} <span className="tabular-nums text-slate-400">({w.priority})</span></span>}
                </td>
                {editing && <td className="px-2 py-2"><button type="button" onClick={() => onChange(list.filter((_, j) => j !== i))} aria-label={`ลบ ${w.term}`} className="grid size-7 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-emerald-600"><X className="size-4" /></button></td>}
              </tr>
            ))}
            {!shown.length && <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">{list.length ? 'ไม่มีคำที่ตรงกับตัวกรอง' : 'ยังไม่มีคำ กด "ให้ AI เสนอคำเพิ่ม" หรือสแกนเว็บ'}</td></tr>}
          </tbody>
        </table>
      </div>
      )}</Paged>
      {editing && (
        <div className="flex gap-2">
          <input value={v} maxLength={80} onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} className={`${field} !h-9`} placeholder="เพิ่มคำใหม่ แล้วกด Enter" aria-label="เพิ่มคีย์เวิร์ด" />
          <button type="button" onClick={add} className={quiet}><Plus className="size-4" />เพิ่มคำ</button>
        </div>
      )}
      <details className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
        <summary className="cursor-pointer font-semibold text-slate-700">คะแนนความสำคัญคิดอย่างไร</summary>
        <p className="mt-1.5">ความสำคัญ = ความเกี่ยวข้องกับธุรกิจ (นับจากตำแหน่งและจำนวนที่คำนั้นปรากฏบนเว็บของคุณ) × น้ำหนักเจตนาของคำ (พร้อมซื้อและท้องถิ่น 1.0, เปรียบเทียบ 0.85, หาข้อมูล 0.7) ไม่ใช่ปริมาณการค้นหา ใช้เรียงว่าควรเริ่มเขียนคำไหนก่อน</p>
      </details>
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-3.5"><p className="mb-2 text-xs font-semibold text-slate-500">{title}</p>{children}</div>;
}
const Empty = () => <span className="text-sm text-slate-400">ยังไม่มี</span>;

interface BodyProps {
  id: TopicId; d: Draft; editing: boolean; onEdit: (id: TopicId, patch: Partial<Draft>) => void;
  onWrite: (terms: string[]) => void; onCopyKeywords: (kws: KW[]) => void; onCopyServices: (s: ProfileService[]) => void;
  onMore: () => void; moreBusy: boolean; writeBusy: boolean;
}

/** ดูรายละเอียดแบบอ่านอย่างเดียวก่อน กด "แก้ไข" แล้วจึงเป็นช่องกรอก */
export function DetailBody({ id, d, editing, onEdit, onWrite, onCopyKeywords, onCopyServices, onMore, moreBusy, writeBusy }: BodyProps) {
  if (id === 'keywords') {
    return <KeywordTable list={d.keywords} editing={editing} onChange={keywords => onEdit('keywords', { keywords })} onWrite={onWrite} onCopy={onCopyKeywords} onMore={onMore} moreBusy={moreBusy} writeBusy={writeBusy} />;
  }
  if (id === 'services') {
    const names = (kind: 'main' | 'extra') => d.services.filter(x => x.kind === kind).map(x => x.name);
    if (!editing) {
      const chips = (list: string[], cls: string) => list.length ? <div className="flex flex-wrap gap-1.5">{list.map(n => <span key={n} className={`rounded-full px-3 py-1 text-sm font-medium ${cls}`}>{n}</span>)}</div> : <Empty />;
      return (
        <div className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <Block title={`บริการ/สินค้าหลัก (${names('main').length})`}>{chips(names('main'), 'bg-[#E6F4EE] text-[#0C2A1E]')}</Block>
            <Block title={`บริการ/สินค้าเสริม (${names('extra').length})`}>{chips(names('extra'), 'bg-slate-100 text-slate-700')}</Block>
          </div>
          <button type="button" disabled={!d.services.length} onClick={() => onCopyServices(d.services)} className={quiet}><Copy className="size-4" />เพิ่มบริการไปโปรเจ็กต์อื่น</button>
        </div>
      );
    }
    const set = (kind: 'main' | 'extra', list: string[]) => {
      const old = new Map(d.services.map(x => [`${x.kind}:${x.name}`, x]));
      const next: ProfileService[] = list.map(name => old.get(`${kind}:${name}`) || { name, kind });
      onEdit('services', { services: kind === 'main' ? [...next, ...d.services.filter(x => x.kind === 'extra')] : [...d.services.filter(x => x.kind === 'main'), ...next] });
    };
    return (
      <div className="grid gap-3 md:grid-cols-2">
        <ChipList title="บริการ/สินค้าหลัก" hint="ตัวที่อยากขายที่สุด 3 รายการแรกใช้เป็นคำตั้งต้น" items={names('main')} onChange={v => set('main', v)} />
        <ChipList title="บริการ/สินค้าเสริม" hint="ทำเพิ่มได้ หรือช่วยปิดการขาย" items={names('extra')} onChange={v => set('extra', v)} />
      </div>
    );
  }
  if (id === 'audience') {
    if (!editing) {
      return (
        <div className="grid gap-3 md:grid-cols-2">
          <Block title="ลูกค้าคือใคร">{d.who.trim() ? <p className="whitespace-pre-wrap text-sm text-slate-800">{d.who}</p> : <Empty />}</Block>
          <Block title="ให้บริการที่ไหน">{d.where.trim() ? <p className="whitespace-pre-wrap text-sm text-slate-800">{d.where}</p> : <Empty />}</Block>
        </div>
      );
    }
    return (
      <div className="grid gap-3 md:grid-cols-2">
        <div><label className="mb-1.5 block text-sm font-semibold text-slate-800" htmlFor="f-who">ลูกค้าคือใคร</label>
          <textarea id="f-who" rows={3} maxLength={500} value={d.who} placeholder="เช่น โรงงานผลิตชิ้นส่วน ร้านของที่ระลึก ผู้ประกอบการ SME" onChange={e => onEdit('audience', { who: e.target.value })} className={`${field} h-auto py-2.5`} /></div>
        <div><label className="mb-1.5 block text-sm font-semibold text-slate-800" htmlFor="f-where">ให้บริการที่ไหน</label>
          <textarea id="f-where" rows={3} maxLength={100} value={d.where} placeholder="เช่น เชียงใหม่ หรือ ส่งทั่วประเทศ" onChange={e => onEdit('audience', { where: e.target.value })} className={`${field} h-auto py-2.5`} /></div>
      </div>
    );
  }
  const key = id as 'business' | 'price' | 'strengths' | 'contact';
  if (!editing) {
    if (!d[key].trim()) return <Block title={tinfo(id).k}><Empty /></Block>;
    return key === 'strengths'
      ? <Block title={`จุดแข็ง (${lines(d.strengths).length} ข้อ)`}><ul className="list-disc space-y-1 pl-5 text-sm text-slate-800">{lines(d.strengths).map(s => <li key={s}>{s}</li>)}</ul></Block>
      : <Block title={tinfo(id).k}><p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{d[key]}</p></Block>;
  }
  return (
    <div>
      <label className="sr-only" htmlFor={`f-${id}`}>{tinfo(id).q}</label>
      <textarea id={`f-${id}`} rows={id === 'business' ? 4 : 3} maxLength={3000} value={d[key]} onChange={e => onEdit(id, { [key]: e.target.value } as Partial<Draft>)} className={`${field} h-auto py-2.5`} placeholder="พิมพ์คำตอบของคุณ" />
    </div>
  );
}
