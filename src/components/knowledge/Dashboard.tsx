// แดชบอร์ดของ 1 เว็บ: ตารางข้อมูล 7 เรื่อง + รายละเอียด/แก้ไข + แถบขวา ทุกอย่างใช้ข้อมูลและคะแนนของเว็บนี้เท่านั้น
import Mascot from '@/components/Mascot';
import { Paged } from '@/components/Pager';
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, ChevronDown, Copy, Loader2, Pencil, RotateCcw, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { DetailBody } from './Editors';
import CopyDialog, { type CopyPayload } from './CopyDialog';
import Rail, { type Rival } from './Rail';
import SiteLogo from './SiteLogo';
import {
  EMPTY, IDS, KEYWORD_CAP, STATUS_CLS, STATUS_TEXT, TOPICS, hostOf, isEmpty, pick, pctOf, proposalOf, scoreOf, summary, whenText,
  type Draft, type KW, type Previous, type Status, type TopicId, type Work,
} from './model';
import { apiFetch } from '@/lib/api';
import type { Project } from '@/lib/campaignSync';
import { field, panel, primary, quiet, segment, segmentItem } from '@/lib/ui';
import { keywordIdeas, summarizeCompetitor, type Intent, type Knowledge as Item, type ProfileKeyword, type ProfileService } from '@/lib/tools';

export interface SiteInfo { id: string; name: string; url?: string; kind: 'web' | 'pdf' | 'self'; isMain: boolean; use: boolean; at?: string; canRescan: boolean; pages?: { url: string; title: string }[] }

interface Props {
  site: SiteInfo; siteOptions: { id: string; name: string }[]; work: Work; setWork: (fn: (w: Work) => Work) => void;
  scan?: { elapsed: number }; others: Item[]; onRemoveOther: (item: Item) => void; otherProjects: Project[]; nextUrl: string;
  onBack: () => void; onSwitch: (id: string) => void; onRescan: () => void; onCancelScan: () => void;
  onSave: (ids: TopicId[], draft: Draft, status: Record<TopicId, Status>) => void;
  onToggleUse: () => void; onDelete: () => void; onCopySite: () => void; onWrite: (terms: string[]) => Promise<void>; onChanged: (msg: string) => void;
}

const strip = (list: KW[]): ProfileKeyword[] => list.map(({ on, ...k }) => k);

function StatusChip({ s }: { s: Status }) {
  return <span className={`inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold ring-1 ring-inset ${STATUS_CLS[s]}`}>{s === 'ok' || s === 'edited' ? <Check className="size-3" /> : null}{STATUS_TEXT[s]}</span>;
}

export default function Dashboard(p: Props) {
  const { site, work, setWork } = p;
  const { draft, status, dirty, prev } = work;
  const [filter, setFilter] = useState<'all' | Status>('all');
  const [open, setOpen] = useState<TopicId | null>(null);
  const [editing, setEditing] = useState<Set<TopicId>>(new Set());
  const [q, setQ] = useState('');
  const [copy, setCopy] = useState<CopyPayload | null>(null);
  const [moreBusy, setMoreBusy] = useState(false);
  const [writeBusy, setWriteBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [rivals, setRivals] = useState<Rival[]>([]);
  const [rivalUrl, setRivalUrl] = useState('');
  const [rivalBusy, setRivalBusy] = useState(false);
  const scanning = !!p.scan;

  const edit = (id: TopicId, patch: Partial<Draft>) => setWork(w => ({ ...w, draft: { ...w.draft, ...patch }, status: { ...w.status, [id]: 'edited' }, dirty: new Set(w.dirty).add(id) }));
  const settle = (ids: TopicId[], next: Record<TopicId, Status>) => setWork(w => {
    const d = new Set(w.dirty); const pv = { ...w.prev }; ids.forEach(id => { d.delete(id); delete pv[id]; });
    return { ...w, status: next, dirty: d, prev: pv };
  });
  const confirm = (id: TopicId) => {
    if (isEmpty(id, draft)) return;
    const next = { ...status, [id]: dirty.has(id) || status[id] === 'edited' ? 'edited' as const : 'ok' as const };
    settle([id], next); p.onSave([id], draft, next);
  };
  const setOne = (id: TopicId, s: Status) => { const next = { ...status, [id]: s }; setWork(w => ({ ...w, status: next })); p.onSave([], draft, next); };
  const acceptAll = () => {
    const next = { ...status };
    IDS.forEach(id => { if (next[id] === 'wait') next[id] = isEmpty(id, draft) ? 'skip' : 'ok'; });
    const ids = IDS.filter(id => (status[id] === 'wait' || dirty.has(id)) && !isEmpty(id, draft));
    settle(ids, next); p.onSave(ids, draft, next);
  };
  const undo = (id: TopicId) => {
    const pv = prev[id]; if (!pv) return;
    setWork(w => {
      const d = new Set(w.dirty); if (pv.dirty) d.add(id); else d.delete(id);
      const n = { ...w.prev }; delete n[id];
      return { ...w, draft: { ...w.draft, ...pv.values }, status: { ...w.status, [id]: pv.status }, dirty: d, prev: n };
    });
  };

  const moreKeywords = async () => {
    const svs = draft.services.filter(s => s.name.trim());
    const seeds = [...svs.filter(s => s.kind === 'main'), ...svs.filter(s => s.kind !== 'main')].slice(0, 3).map(s => s.name);
    if (!seeds.length) { setError('ใส่บริการหลักก่อน AI จะได้รู้ว่าให้คิดคำจากอะไร'); return; }
    setMoreBusy(true); setError('');
    const res = await Promise.allSettled(seeds.map(s => keywordIdeas(s)));
    const good = res.flatMap(r => (r.status === 'fulfilled' ? r.value.ideas || [] : []));
    if (!good.length) { setError('AI ยังคิดคำเพิ่มให้ไม่ได้ ลองอีกครั้ง'); setMoreBusy(false); return; }
    const known = new Set(draft.keywords.map(k => k.term.toLowerCase()));
    const intents = new Set(['พร้อมซื้อ', 'เปรียบเทียบ', 'หาข้อมูล', 'ท้องถิ่น', 'แบรนด์']);
    const fresh: KW[] = [];
    for (const i of good) {
      const term = String(i.keyword || '').trim();
      if (term.length < 3 || known.has(term.toLowerCase())) continue;
      known.add(term.toLowerCase());
      fresh.push({ term, intent: (intents.has(i.intent) ? i.intent : 'หาข้อมูล') as Intent, priority: 35, source: 'AI เสนอ', on: false });
    }
    const room = Math.max(0, KEYWORD_CAP - draft.keywords.length);
    if (fresh.length) edit('keywords', { keywords: [...draft.keywords, ...fresh.slice(0, room)] });
    setNotice(fresh.length ? `AI เสนอคำเพิ่ม ${Math.min(fresh.length, room)} คำ (ยังไม่ติ๊ก ดูแล้วเลือกเอง)` : 'AI ไม่มีคำใหม่นอกจากที่มีอยู่แล้ว');
    setMoreBusy(false);
  };
  const write = async (terms: string[]) => { setWriteBusy(true); setError(''); try { await p.onWrite(terms); } catch { setError('ส่งคำไปหน้าเขียนบทความไม่สำเร็จ ลองอีกครั้ง'); setWriteBusy(false); } };
  const scanRival = async (e: React.FormEvent) => {
    e.preventDefault(); setRivalBusy(true); setError('');
    try {
      const res = await apiFetch('/api/fetch-url', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: rivalUrl }) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.text) throw new Error(data?.error || 'อ่านหน้านี้ไม่ได้');
      const { summary: text } = await summarizeCompetitor(data.text, IDS.map(id => summary(id, draft)).join('\n'));
      const domain = hostOf(rivalUrl);
      setRivals(list => [{ domain, summary: text }, ...list.filter(x => x.domain !== domain)]); setRivalUrl('');
    } catch (err: any) { setError(err.message); }
    setRivalBusy(false);
  };
  const jump = (id: TopicId) => {
    setFilter('all'); setQ(''); setOpen(id);
    window.setTimeout(() => document.getElementById(`topic-${id}`)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }), 30);
  };
  const toggleEdit = (id: TopicId, on: boolean) => setEditing(s => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });

  const counts = { wait: 0, ok: 0, edited: 0, skip: 0 };
  IDS.forEach(id => { counts[status[id]]++; });
  const scores = Object.fromEntries(IDS.map(id => [id, scoreOf(id, draft, status[id])])) as Record<TopicId, ReturnType<typeof scoreOf>>;
  const pct = pctOf(draft, status);
  const selectedCount = draft.keywords.filter(k => k.on).length;
  const done = counts.wait === 0 && !scanning;
  const rows = TOPICS.filter(t => (filter === 'all' || status[t.id] === filter) && (!q.trim() || (t.k + t.q + summary(t.id, draft)).includes(q.trim())));
  const tabs: ['all' | Status, string, number][] = [['all', 'ทั้งหมด', 7], ['wait', 'รอตรวจ', counts.wait], ['ok', 'ถูกต้อง', counts.ok], ['edited', 'แก้แล้ว', counts.edited], ['skip', 'ข้ามไว้', counts.skip]];
  const links: [string, string, string][] = [
    ['/topical-map', 'วางแผน Topical Map', 'ให้ AI วางหัวข้อทั้งเว็บ'], ['/keywords', 'หาคีย์เวิร์ด', 'เลือกคำที่ลูกค้าค้นหา'], ['/sites', 'เชื่อมเว็บไซต์', 'ส่งบทความขึ้นเว็บเอง'],
  ];
  const bodyProps = {
    d: draft, onEdit: edit, onWrite: write,
    onCopyKeywords: (kws: KW[]) => setCopy({ label: `คีย์เวิร์ดที่เลือก ${kws.length} คำ`, keywords: strip(kws), services: [] }),
    onCopyServices: (s: ProfileService[]) => setCopy({ label: `บริการ ${s.length} รายการ`, keywords: [], services: s }), onMore: moreKeywords, moreBusy, writeBusy,
  };

  return (
    <div className="space-y-5">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={p.onBack} className={`${quiet} whitespace-nowrap`}><ArrowLeft className="size-4" />เว็บทั้งหมด</button>
          <label className="sr-only" htmlFor="site-switch">สลับไปเว็บอื่น</label>
          <select id="site-switch" value={site.id} onChange={e => p.onSwitch(e.target.value)} className="h-9 max-w-[16rem] truncate rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-medium text-slate-700 focus-visible:outline-2 focus-visible:outline-emerald-600">
            {p.siteOptions.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <Mascot pose="shades" className="hidden size-24 shrink-0 sm:block" />
            <SiteLogo kind={site.kind} url={site.url} name={site.name} size={52} />
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-bold text-[#10231B]">{site.name}</h1>
              <p className="mt-0.5 text-sm text-slate-500">{site.isMain ? (site.url ? 'เว็บหลักของโปรเจ็กต์ (หน้าอื่นใช้ข้อมูลนี้)' : 'ข้อมูลที่กรอกไว้ในโปรเจ็กต์ ยังไม่ได้สแกนจากเว็บ (หน้าอื่นใช้ข้อมูลนี้)') : 'เว็บเพิ่มเติม (ไฟล์แยก)'}{site.at ? ` · สแกนล่าสุด ${whenText(site.at)}` : ''}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!site.isMain && (
              <label className="mr-1 flex items-center gap-2 text-sm text-slate-700">
                <button type="button" role="switch" aria-checked={site.use} onClick={p.onToggleUse} aria-label="ใช้ตอนเขียนบทความ"
                  className={`relative h-6 w-10 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${site.use ? 'bg-[#0B8A62]' : 'bg-slate-300'}`}>
                  <span className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none ${site.use ? 'translate-x-4' : ''}`} /></button>ใช้ตอนเขียนบทความ</label>
            )}
            {site.canRescan && <button type="button" onClick={p.onRescan} disabled={scanning} className={`${quiet} h-11 whitespace-nowrap px-4`}><RefreshCw className="size-4" />สแกนใหม่</button>}
            <button type="button" onClick={p.onCopySite} className={`${quiet} h-11 whitespace-nowrap px-4`}><Copy className="size-4" />ทำสำเนาไปยังโปรเจ็กต์…</button>
            {!site.isMain && <button type="button" onClick={p.onDelete} className={`${quiet} h-11 whitespace-nowrap px-4 text-red-700`}><Trash2 className="size-4" />ลบเว็บนี้</button>}
            <button type="button" onClick={acceptAll} disabled={scanning || (counts.wait === 0 && dirty.size === 0)} className={`${primary} whitespace-nowrap`}><Check className="size-4" />ยอมรับทั้งหมดที่รอตรวจ</button>
          </div>
        </div>
      </header>

      {error && <p className="flex items-start justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert"><span>{error}</span><button type="button" onClick={() => setError('')} aria-label="ปิดข้อความ" className="shrink-0"><X className="size-4" /></button></p>}
      {notice && <p className="flex items-start justify-between gap-3 rounded-xl bg-[#E6F4EE] px-4 py-3 text-sm text-[#0C2A1E]" role="status"><span>{notice}</span><button type="button" onClick={() => setNotice('')} aria-label="ปิดข้อความ" className="shrink-0"><X className="size-4" /></button></p>}

      {scanning && (
        <div className={`${panel} flex flex-wrap items-center gap-3 px-5 py-4`} role="status" aria-live="polite">
          <Loader2 className="size-5 text-[#0B8A62] motion-safe:animate-spin" />
          <div><b className="block text-sm text-[#10231B]">กำลังสแกนเว็บนี้ใหม่… {p.scan!.elapsed} วินาที</b><span className="text-xs text-slate-500">ผลจะเป็นข้อเสนอให้เทียบกับของเดิม ยังไม่ทับอะไรจนกว่าคุณกดถูกต้อง</span></div>
          <button type="button" onClick={p.onCancelScan} className={`${quiet} ml-auto whitespace-nowrap`}><X className="size-4" />ยกเลิกการสแกน</button>
        </div>
      )}

      {!!site.pages?.length && (
        <details className={`${panel} group`}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-sm font-semibold text-[#10231B] focus-visible:outline-2 focus-visible:outline-emerald-600">
            <span>หน้าที่ AI อ่านจากเว็บนี้ ({site.pages.length} หน้า)</span><ChevronDown className="size-4 text-slate-500 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <Paged items={site.pages} pagerClass="border-t border-slate-100">{rows => (
          <ul className="divide-y divide-slate-100 border-t border-slate-100">
            {rows.map(pg => (
              <li key={pg.url} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-5 py-2.5 text-sm">
                <span className="min-w-0 flex-1 font-medium text-slate-800">{pg.title || hostOf(pg.url)}</span>
                <a href={pg.url} target="_blank" rel="noreferrer" className="max-w-full truncate text-xs text-emerald-800 underline underline-offset-2">{pg.url.replace(/^https?:\/\//, '')}</a>
              </li>
            ))}
          </ul>
          )}</Paged>
          <p className="border-t border-slate-100 px-5 py-2.5 text-xs text-slate-500">AI อ่านหน้าแรกและหน้าอื่นในเว็บเดียวกันไม่เกิน 8 หน้า หน้าที่สร้างด้วย PHP หรือ WPCode อ่านได้ถ้าผลลัพธ์เป็นข้อความบนหน้าเว็บ ส่วนข้อความที่โหลดด้วย JavaScript หลังเปิดหน้าจะอ่านไม่เห็น</p>
        </details>
      )}

      {done && (
        <div className="flex flex-col gap-3 rounded-2xl bg-[#0C2A1E] p-4 text-white sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#0B8A62]"><Check className="size-5" /></span>
            <p><b className="block text-base">ตรวจครบแล้ว · เว็บนี้พร้อม {pct}%</b><span className="text-sm text-emerald-50/80">{pct < 90 ? 'ดูแถบขวาว่ายังขาดอะไร เติมแล้วบทความจะตรงธุรกิจขึ้น' : 'ข้อมูลละเอียดพอแล้ว'}{counts.skip ? ` · ข้ามไว้ ${counts.skip} เรื่อง` : ''}</span></p></div>
          {site.isMain && <Link to={p.nextUrl} className="inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-white px-4 text-sm font-semibold text-[#0C2A1E] hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">{p.nextUrl.startsWith('/sites') ? 'ต่อไป: เว็บไซต์' : 'กลับไปทำต่อที่หน้าเดิม'}<ArrowRight className="size-4" /></Link>}
        </div>
      )}

      <div className="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-5">
          <section className={`${panel} min-w-0 overflow-hidden`} aria-label="ข้อมูลธุรกิจแต่ละเรื่อง">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-3">
              <div className={segment} role="tablist">
                {tabs.map(([id, l, n]) => <button key={id} role="tab" aria-selected={filter === id} type="button" onClick={() => setFilter(id)} className={segmentItem(filter === id)}>{l} <span className="text-xs opacity-70">{n}</span></button>)}
              </div>
              <div className="relative w-full sm:w-64"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <input value={q} onChange={e => setQ(e.target.value)} placeholder="ค้นหาในโปรไฟล์" aria-label="ค้นหาในโปรไฟล์" className={`${field} !h-9 pl-9`} /></div>
            </div>
            <ul className="divide-y divide-slate-100">
              {rows.map(t => {
                const isOpen = open === t.id; const e = isEmpty(t.id, draft); const s = status[t.id];
                const unsaved = dirty.has(t.id); const pv: Previous | undefined = prev[t.id];
                const canUndo = !!pv && !isEmpty(t.id, { ...EMPTY, ...pv.values });
                const isEditing = editing.has(t.id);
                return (
                  <li key={t.id} id={`topic-${t.id}`} className="scroll-mt-4">
                    <div className="space-y-2.5 px-5 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
                        <span className="flex min-w-0 items-center gap-2.5 text-[0.95rem] font-semibold text-[#10231B]"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500"><t.Icon className="size-4" /></span><span className="text-xs font-medium text-slate-400">{IDS.indexOf(t.id) + 1}</span>{t.k}</span>
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <StatusChip s={s} />
                          <button type="button" onClick={() => confirm(t.id)} disabled={e || (!unsaved && (s === 'ok' || s === 'edited'))} className={`${quiet} shrink-0 whitespace-nowrap px-3`} aria-label={`${unsaved ? 'บันทึก' : 'ยืนยัน'} ${t.k}`}><Check className="size-4" />{unsaved ? 'บันทึก' : 'ถูกต้อง'}</button>
                          <button type="button" onClick={() => setOne(t.id, 'skip')} disabled={s === 'skip'} className={`${quiet} shrink-0 whitespace-nowrap px-3`}>ข้าม</button>
                          <button type="button" onClick={() => setOpen(isOpen ? null : t.id)} aria-expanded={isOpen} aria-controls={`panel-${t.id}`} className={`${quiet} shrink-0 whitespace-nowrap px-3`}>รายละเอียด<ChevronDown className={`size-3.5 transition-transform motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`} /></button>
                        </div>
                      </div>
                      <div className="min-w-0 sm:pl-[3.9rem]">
                        {e ? <p className="text-sm italic text-slate-400">ยังไม่มีคำตอบ — กดรายละเอียดเพื่อกรอก</p>
                          : t.id === 'keywords' ? (
                            <div className="flex flex-wrap items-center gap-1.5 text-sm text-slate-700">
                              <b className="mr-1 text-slate-900">เลือก {selectedCount} จาก {draft.keywords.length} คำ</b>
                              {draft.keywords.filter(k => k.on).slice(0, 5).map(k => <span key={k.term} className="rounded-full bg-[#E6F4EE] px-2.5 py-0.5 text-xs font-medium text-[#0C2A1E]">{k.term}</span>)}
                              {selectedCount > 5 && <span className="text-xs text-slate-500">และอีก {selectedCount - 5}</span>}
                            </div>
                          ) : t.id === 'services' ? (
                            <div className="flex flex-wrap items-center gap-1.5 text-sm text-slate-700">
                              {draft.services.filter(x => x.kind === 'main' && x.name.trim()).slice(0, 5).map(x => <span key={x.name} className="rounded-full bg-[#E6F4EE] px-2.5 py-0.5 text-xs font-medium text-[#0C2A1E]">{x.name}</span>)}
                              {draft.services.some(x => x.kind === 'extra') && <span className="text-xs text-slate-500">เสริม {draft.services.filter(x => x.kind === 'extra').length} รายการ</span>}
                            </div>
                          ) : <p className="line-clamp-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{summary(t.id, draft)}</p>}
                        {(pv || unsaved) && (
                          <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                            {pv && <span className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">ข้อมูลใหม่จากการสแกน</span>}
                            {unsaved && <span className="text-slate-500">ยังไม่บันทึก</span>}
                            {canUndo && <button type="button" onClick={() => undo(t.id)} className="font-semibold text-emerald-800 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-emerald-600">ใช้ของเดิม</button>}
                          </p>
                        )}
                      </div>
                    </div>
                    {isOpen && (
                      <div id={`panel-${t.id}`} className="space-y-3 border-t border-slate-100 bg-slate-50/60 px-5 py-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="min-w-0 flex-1 text-sm text-slate-600">{t.q} · {t.hint}</p>
                          <div className={segment} role="tablist" aria-label="โหมดแสดง">
                            <button type="button" role="tab" aria-selected={!isEditing} onClick={() => toggleEdit(t.id, false)} className={segmentItem(!isEditing)}>ดูรายละเอียด</button>
                            <button type="button" role="tab" aria-selected={isEditing} onClick={() => toggleEdit(t.id, true)} className={segmentItem(isEditing)}><Pencil className="mr-1 inline size-3.5" />แก้ไข</button>
                          </div>
                        </div>
                        {s === 'skip' && <p className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600">ข้ามไว้ — AI จะไม่เดาเรื่องนี้ ถ้าแก้ข้อมูลด้านล่าง ระบบจะนับว่าแก้แล้ว</p>}
                        <DetailBody id={t.id} editing={isEditing} {...bodyProps} />
                        <div className="flex flex-wrap items-center gap-2">
                          <button type="button" disabled={e || (!unsaved && (s === 'ok' || s === 'edited'))} onClick={() => confirm(t.id)} className={`${primary} !h-9 whitespace-nowrap px-4`}><Check className="size-4" />{unsaved ? 'บันทึก' : 'ถูกต้อง'}</button>
                          {s !== 'wait' && <button type="button" onClick={() => setOne(t.id, 'wait')} className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-sm text-slate-500 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-600"><RotateCcw className="size-3.5" />ตรวจใหม่</button>}
                          {canUndo && <button type="button" onClick={() => undo(t.id)} className={`${quiet} whitespace-nowrap`}>ใช้ของเดิม</button>}
                          <span className="text-xs text-slate-500">ข้าม = AI จะไม่เดาเรื่องนี้</span>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
              {!rows.length && <li className="px-4 py-10 text-center text-sm text-slate-500">ไม่มีเรื่องที่ตรงกับตัวกรอง <button type="button" onClick={() => { setFilter('all'); setQ(''); }} className="font-semibold text-emerald-800 underline">ดูทั้งหมด</button></li>}
            </ul>
          </section>

          {p.others.length > 0 && (
            <details className={`${panel} p-4`}>
              <summary className="cursor-pointer text-sm font-bold text-[#10231B]">ข้อมูลอื่นที่บันทึกไว้ (AI ใช้อยู่) <span className="font-normal text-slate-500">{p.others.length} รายการ</span></summary>
              <ul className="mt-3 grid gap-2 md:grid-cols-2">
                {p.others.map(item => (
                  <li key={item.id} className="rounded-xl bg-slate-50 p-3">
                    <div className="flex items-start justify-between gap-2"><b className="text-sm text-slate-800">{item.title}</b>
                      <button type="button" aria-label={`ลบ ${item.title}`} className="text-slate-400 hover:text-red-600" onClick={() => p.onRemoveOther(item)}><Trash2 className="size-4" /></button></div>
                    <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-sm text-slate-600">{item.content}</p>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        <Rail
          pct={pct} status={status} scores={scores} onJump={jump} scanning={scanning}
          selectedCount={selectedCount} onWrite={() => write(draft.keywords.filter(k => k.on).map(k => k.term))} writeBusy={writeBusy} links={links}
          rivals={rivals} rivalUrl={rivalUrl} setRivalUrl={setRivalUrl} rivalBusy={rivalBusy} onScanRival={scanRival}
        />
      </div>
      {copy && <CopyDialog payload={copy} targets={p.otherProjects} onClose={() => setCopy(null)} onDone={m => { setCopy(null); p.onChanged(m); }} />}
    </div>
  );
}
export { proposalOf, pick };
