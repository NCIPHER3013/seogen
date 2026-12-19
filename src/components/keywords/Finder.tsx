// แท็บ "ค้นหาคำ": hero เขียว (ค้นหา / พิมพ์เอง / CSV / ให้ AI คิด) + ผลลัพธ์ + แผงข้าง
// ตัวเลขทุกตัวมาจากข้อมูลจริงเท่านั้น: ไอเดีย AI ไม่มียอดค้นหา จึงแสดง "ความตรงกับธุรกิจ" ที่คิดจากข้อมูลธุรกิจของเว็บ, ไฟล์ Search Console มีอันดับ/การเห็น/คลิกจริง
import Mascot from '@/components/Mascot';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, ClipboardPaste, FileUp, History, Loader2, Network, Plus, Search, Sparkles } from 'lucide-react';
import { keywordIdeas } from '@/lib/tools';
import { opportunities } from '@/lib/gsc';
import { findClash, type Known } from '@/lib/keywordMatch';
import { primary } from '@/lib/ui';
import SitePicker from './SitePicker';
import { allSites, fitOf, groupOf, guessIntent, type Hit, type SiteOpt, type Tracked, type TrackedApi } from './model';
import { BTN, BTN2, Basket, CARD, Donut, INTENT_COLOR, IntentBadge, Ring, SideCard, SkipClash, Stat, Tick, ring } from './parts';

type Mode = 'search' | 'paste' | 'csv' | 'ai';
const MODES: { id: Mode; label: string; icon: typeof Search }[] = [
  { id: 'search', label: 'ค้นหา', icon: Search }, { id: 'paste', label: 'พิมพ์ / วางเอง', icon: ClipboardPaste },
  { id: 'csv', label: 'CSV', icon: FileUp }, { id: 'ai', label: 'ให้ AI คิด', icon: Sparkles },
];
const HELP: Record<Mode, string> = {
  search: 'พิมพ์สิ่งที่คุณขาย 1–3 คำ AI จะเสนอคำที่คนน่าจะค้น (เป็นไอเดีย ไม่มียอดค้นหาจริง)',
  paste: 'มีคำอยู่ในใจแล้ว? พิมพ์หรือวางได้เลย หนึ่งคำต่อบรรทัดหรือคั่นด้วยคอมมา',
  csv: 'ดึงคำที่เว็บติดอันดับอยู่แล้วจากไฟล์ Queries.csv ของ Search Console (อ่านในเครื่อง ไม่ส่งออก)',
  ai: 'AI จะอ่านข้อมูลธุรกิจของเว็บที่เลือก แล้วคิดคำที่ตรงกับสิ่งที่คุณขายจริง',
};
const GOALS = ['ได้ลูกค้าสั่งงาน', 'ให้ความรู้ สร้างความน่าเชื่อถือ', 'ติดอันดับในพื้นที่'];
const INTENT_OPTS = ['ทุกแบบ', 'พร้อมซื้อ', 'หาข้อมูล', 'เปรียบเทียบ', 'ท้องถิ่น'];
const glassSel = 'h-10 rounded-full bg-white/10 px-3.5 text-sm text-white ring-1 ring-white/25 hover:bg-white/20 [&>option]:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
const chipBtn = 'rounded-full bg-white/10 px-3 py-1 text-sm text-white/90 ring-1 ring-white/20 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white';
const PAGE = 10;
const GRID = 'grid items-center gap-x-4 grid-cols-[3.5rem_minmax(0,1fr)_6.5rem_2rem] sm:grid-cols-[3.5rem_minmax(0,1fr)_10rem_6.5rem_2rem]';

const toTracked = (h: Hit): Tracked => ({ word: h.word, src: h.pos !== undefined ? 'gsc' : 'ai', intent: h.intent, pos: h.pos, imp: h.imp, clicks: h.clicks });

interface Props {
  t: TrackedApi; sites: SiteOpt[]; known: Known[]; busy: boolean;
  onFlash: (m: string) => void; openTracked: () => void;
  sendArticles: (words: string[], skipClash: boolean, extra: Tracked[]) => Promise<void>;
  goTopical: (words: string[]) => void;
}

function ResultRow({ h, site, added, chosen, onToggle, clash }: { h: Hit; site: SiteOpt; added: boolean; chosen: boolean; onToggle: () => void; clash: ReturnType<typeof findClash> }) {
  const [open, setOpen] = useState(false);
  const fit = h.pos === undefined ? fitOf(h.word, site) : undefined;
  return (
    <li className={`relative rounded-2xl ring-1 transition duration-150 hover:-translate-y-px hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none ${chosen ? 'bg-[#F0F9F4] ring-emerald-300' : 'bg-white ring-slate-200'}`}>
      {chosen && <span aria-hidden className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-[#0B8A62]" />}
      <div className={`${GRID} min-h-[72px] px-4 py-3`}>
        {h.pos !== undefined ? (
          <div className={`flex h-12 w-14 flex-col items-center justify-center rounded-xl ${h.pos <= 10 ? 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200' : 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200'}`} title={`อันดับเฉลี่ย ${h.pos.toFixed(1)}`}>
            <span className="text-[10px] leading-none opacity-70">อันดับ</span><span className="text-base font-bold leading-tight tabular-nums">{h.pos.toFixed(1)}</span>
          </div>
        ) : fit !== undefined ? <Ring v={fit} label="ความตรงกับธุรกิจ" /> : <span className="grid size-12 place-items-center rounded-full bg-slate-100 text-slate-400"><Search className="size-4" /></span>}
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold text-[#10231B]">{h.word}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            {h.pos === undefined && <IntentBadge intent={h.intent} />}
            {h.reason && <span className="text-xs text-emerald-700">{h.reason}</span>}
            {clash && <span className="text-xs font-medium text-amber-700">{clash.kind === 'same' ? 'เขียนไว้แล้ว' : 'มีบทความใกล้เคียงแล้ว'}</span>}
          </div>
        </div>
        <div className="hidden text-sm sm:block">
          {h.pos !== undefined
            ? <span className="tabular-nums text-slate-600">เห็น <b className="text-slate-800">{(h.imp ?? 0).toLocaleString()}</b> · คลิก <b className="text-slate-800">{(h.clicks ?? 0).toLocaleString()}</b></span>
            : fit !== undefined ? <span className="text-slate-500" title="คิดจากความคล้ายกับบริการและคำเป้าหมายของเว็บที่เลือก">ตรงธุรกิจ <b className="tabular-nums text-slate-800">{fit}%</b></span> : <span className="text-xs text-slate-400">ยังไม่มีข้อมูลธุรกิจ</span>}
        </div>
        {added ? <span className="inline-flex h-9 items-center justify-center gap-1 text-sm text-slate-400"><Check className="size-4" />ติดตามแล้ว</span>
          : <button onClick={onToggle} aria-pressed={chosen} className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition ${ring} ${chosen ? 'bg-[#0B8A62] text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-[#E6F4EE] hover:text-emerald-900'}`}>{chosen ? <><Check className="size-4" />เลือกแล้ว</> : <><Plus className="size-4" />เลือก</>}</button>}
        <button className={`grid size-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 ${ring}`} aria-expanded={open} aria-label={`รายละเอียด ${h.word}`} onClick={() => setOpen(o => !o)}>
          <ChevronDown className={`size-4 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {open && (
        <div className="mx-4 grid gap-3 border-t border-slate-100 py-4 pl-[4.5rem] text-sm">
          {h.pos !== undefined ? (
            <div className="max-w-md" title={`อันดับ ${h.pos.toFixed(1)}`}>
              <p className="mb-1.5 text-xs text-slate-400">ตำแหน่งบนหน้า Google (CTR {h.imp ? (((h.clicks ?? 0) / h.imp) * 100).toFixed(1) : '0'}%)</p>
              <span className="relative block h-1.5 rounded-full bg-slate-100"><span className="absolute inset-y-0 left-0 w-[31%] rounded-l-full bg-emerald-100" /><span className={`absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow ${h.pos <= 10 ? 'bg-[#0B8A62]' : 'bg-slate-400'}`} style={{ left: `${(Math.min(h.pos, 30) - 1) / 29 * 100}%` }} /></span>
              <span className="mt-1.5 flex justify-between text-[11px] text-slate-400"><span>1</span><span>หน้าแรก (10)</span><span>30+</span></span>
            </div>
          ) : <p className="text-slate-500">ความตั้งใจของคนค้นเป็นไอเดียจาก AI ไม่ใช่ตัวเลขจริง · คะแนน “ตรงธุรกิจ” บอกว่าคำนี้ใกล้บริการหรือคำเป้าหมายของเว็บที่เลือกแค่ไหน</p>}
          {clash && <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-900">มีบทความใกล้เคียงแล้ว — <Link to={`/article/${clash.article.id}`} className="font-semibold underline">เปิด “{clash.article.title.slice(0, 40)}” แก้ของเดิมแทนเขียนใหม่</Link></p>}
        </div>
      )}
    </li>
  );
}

function SuggestCard({ k, added, onAdd }: { k: { term: string; intent: string; priority: number }; added: boolean; onAdd: () => void }) {
  return (
    <li className={`${CARD} flex items-center gap-3.5 p-4 transition duration-150 hover:-translate-y-px hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none`}>
      <Ring v={Math.round(k.priority)} size={52} label="ความสำคัญ" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-[#10231B]">{k.term}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2"><IntentBadge intent={k.intent} /><span className="text-xs text-slate-500">ความสำคัญ</span></div>
      </div>
      {added ? <span className="grid size-9 place-items-center rounded-full bg-[#E6F4EE] text-emerald-800" title="ติดตามแล้ว"><Check className="size-4" /></span>
        : <button onClick={onAdd} aria-label={`ติดตาม ${k.term}`} title="เพิ่มเข้ารายการติดตาม" className={`grid size-9 place-items-center rounded-full bg-[#0B8A62] text-white shadow-sm transition hover:brightness-110 ${ring}`}><Plus className="size-4" /></button>}
    </li>
  );
}

export default function Finder({ t, sites, known, busy: busyAction, onFlash, openTracked, sendArticles, goTopical }: Props) {
  const options = useMemo(() => [allSites(sites), ...sites], [sites]);
  const [mode, setMode] = useState<Mode>('search');
  const [siteId, setSiteId] = useState(() => (sites[0] ? sites[0].id : 'all'));
  const siteInfo = options.find(s => s.id === siteId) ?? options[0];
  useEffect(() => { if (!options.some(o => o.id === siteId)) setSiteId(options[1]?.id ?? 'all'); }, [options]);

  const [seed, setSeed] = useState('');
  const [asked, setAsked] = useState('');
  const [working, setWorking] = useState<'' | 'search' | 'ai'>('');
  const [error, setError] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [aiHits, setAiHits] = useState<Hit[]>([]);
  const [csvHits, setCsvHits] = useState<Hit[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('order');
  const [limit, setLimit] = useState(PAGE);
  const [text, setText] = useState('');
  const [goal, setGoal] = useState(GOALS[0]);
  const [intentPref, setIntentPref] = useState(INTENT_OPTS[0]);
  const [aiSeed, setAiSeed] = useState('');
  const [skipClash, setSkipClash] = useState(true);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  // เรื่องตั้งต้นของ AI: บริการแรกของเว็บที่เลือก
  useEffect(() => { setAiSeed(siteInfo?.services[0] || siteInfo?.keywords[0]?.term || ''); setAiHits([]); }, [siteInfo?.id]);

  const resetView = () => { setChosen([]); setFilter('all'); setLimit(PAGE); };
  const run = async (name: 'search' | 'ai', job: () => Promise<void>) => {
    setWorking(name); setError('');
    try { await job(); } catch (e: any) { if (alive.current) setError(e.message || 'ทำรายการไม่สำเร็จ'); } finally { if (alive.current) setWorking(''); }
  };
  const search = (s0: string) => {
    const s = s0.trim();
    if (!s || working) return;
    setMode('search'); setSeed(s);
    run('search', async () => {
      const { ideas } = await keywordIdeas(s);
      setHits(ideas.map(i => ({ word: i.keyword.trim(), intent: i.intent || guessIntent(i.keyword) })));
      setAsked(s); setRecent(r => [s, ...r.filter(x => x !== s)].slice(0, 3)); resetView();
    });
  };
  const askAi = () => {
    const topic = aiSeed.trim();
    if (!topic || working) return;
    run('ai', async () => {
      const ctx = [siteInfo.context, `เป้าหมายของบทความ: ${goal}`, intentPref !== 'ทุกแบบ' ? `เน้นคำที่คนค้นเพื่อ: ${intentPref}` : ''].filter(Boolean).join('\n');
      const { ideas } = await keywordIdeas(topic, ctx);
      const list = ideas.map(i => ({ word: i.keyword.trim(), intent: i.intent || guessIntent(i.keyword) }));
      setAiHits(intentPref === 'ทุกแบบ' ? list : list.filter(h => h.intent === intentPref).concat(list.filter(h => h.intent !== intentPref)));
      resetView();
    });
  };
  const readCsv = async (file: File) => {
    const rows = opportunities(await file.text());
    setCsvHits(rows.map(r => ({ word: r.query, intent: guessIntent(r.query), pos: r.position, imp: r.impressions, clicks: r.clicks, reason: r.reason })));
    setSort('rank'); resetView();
    if (!rows.length) setError('ไม่พบคำที่เข้าเกณฑ์ หรือไฟล์ไม่ใช่ Queries.csv');
  };

  const pool: Hit[] = mode === 'ai' ? aiHits : mode === 'search' ? hits : mode === 'csv' ? csvHits : [];
  const canPick = mode !== 'paste';
  const loading = working !== '' && (mode === 'search' || mode === 'ai');
  const showResults = canPick && !loading && pool.length > 0;
  const isRank = pool.some(h => h.pos !== undefined);
  const sortKey = isRank ? (['rank', 'imp'].includes(sort) ? sort : 'rank') : (['order', 'fit'].includes(sort) ? sort : 'order');
  const fitMap = useMemo(() => new Map(pool.map(h => [h.word, fitOf(h.word, siteInfo)] as const)), [pool, siteInfo]);
  const clashOf = (w: string) => findClash(w, known);

  const groups = [...new Set(pool.map(groupOf))];
  const list = pool.filter(h => filter === 'all' || groupOf(h) === filter).sort((a, b) =>
    sortKey === 'rank' ? (a.pos ?? 99) - (b.pos ?? 99) : sortKey === 'imp' ? (b.imp ?? 0) - (a.imp ?? 0) : sortKey === 'fit' ? (fitMap.get(b.word) ?? -1) - (fitMap.get(a.word) ?? -1) : 0);
  const shown = list.slice(0, limit);
  const selectable = shown.filter(h => !t.has(h.word)).map(h => h.word);
  const allOn = selectable.length > 0 && selectable.every(w => chosen.includes(w));
  const selectAll = () => setChosen(c => (allOn ? c.filter(w => !selectable.includes(w)) : [...new Set([...c, ...selectable])]));
  const toggle = (w: string) => setChosen(c => (c.includes(w) ? c.filter(x => x !== w) : [...c, w]));
  const chosenTracked = () => chosen.map(w => pool.find(h => h.word === w) ?? [...hits, ...aiHits, ...csvHits].find(h => h.word === w)).filter((h): h is Hit => !!h).map(toTracked);

  const addChosen = () => { const n = t.add(chosenTracked()); onFlash(n ? `เพิ่ม ${n} คำเข้ารายการติดตามแล้ว` : 'ไม่มีคำใหม่ (มีอยู่ในรายการแล้วทั้งหมด)'); setChosen([]); };
  const sendChosen = async () => { await sendArticles(chosen, skipClash, chosenTracked()); setChosen([]); };
  const clashing = chosen.filter(w => clashOf(w)).length;

  const suggest = siteInfo.keywords.filter(k => !t.has(k.term)).sort((a, b) => b.priority - a.priority).slice(0, 6);
  const near = t.items.filter(i => i.pos !== undefined && i.pos <= 10).length;
  const chips = siteInfo.services.slice(0, 4);
  const split = groups.map(g => ({ n: pool.filter(h => groupOf(h) === g).length, color: INTENT_COLOR[g] ?? '#94A3B8', label: g }));
  const fits = pool.map(h => fitMap.get(h.word)).filter((x): x is number => x !== undefined);

  return (
    <div className="space-y-6">
      {/* ── HERO ── */}
      <section aria-label="ค้นหาคำ" className="relative z-10 rounded-3xl bg-gradient-to-br from-[#0C2A1E] via-[#0A5A41] to-[#0B8A62] text-white shadow-[0_28px_60px_-30px_rgb(12_42_30/0.8)]">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl">
          <div className="absolute inset-0 opacity-[0.16]" style={{ backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1.3px)', backgroundSize: '22px 22px' }} />
          <div className="absolute -right-24 -top-28 size-[26rem] rounded-full bg-emerald-300/25 blur-3xl" />
          <div className="absolute -bottom-36 left-1/4 size-80 rounded-full bg-[#F2A93B]/15 blur-3xl" />
        </div>
        <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:p-10">
          <div className="min-w-0">
            <div className="flex items-center gap-4">
              <Mascot pose="arrow" className="size-20 shrink-0 sm:size-28" />
              <div className="min-w-0">
                <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-[34px]">ค้นหาคำที่ลูกค้าพิมพ์หาคุณ</h1>
                <p className="mt-2 max-w-xl text-[15px] text-white/75">{HELP[mode]}</p>
              </div>
            </div>

            <div className="mt-6 flex max-w-full flex-wrap gap-1.5" role="tablist" aria-label="วิธีเพิ่มคำ">
              {MODES.map(m => (
                <button key={m.id} role="tab" aria-selected={mode === m.id} onClick={() => { setMode(m.id); setError(''); setFilter('all'); setLimit(PAGE); setChosen([]); setSort(m.id === 'csv' ? 'rank' : 'order'); }} className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${mode === m.id ? 'bg-white text-[#0C2A1E] shadow' : 'bg-white/10 text-white/85 ring-1 ring-white/20 hover:bg-white/20'}`}>
                  <m.icon className="size-4" />{m.label}
                </button>
              ))}
            </div>

            <div className="mt-3 max-w-2xl">
              {mode === 'search' && (
                <form onSubmit={e => { e.preventDefault(); search(seed); }} className="flex items-center gap-2 rounded-full bg-white p-1.5 pl-5 text-slate-900 shadow-xl ring-4 ring-white/15 focus-within:ring-white/40">
                  <Search className="size-5 shrink-0 text-slate-400" />
                  <input className="h-11 min-w-0 flex-1 bg-transparent text-base text-[#10231B] placeholder:text-slate-400 focus:outline-none" aria-label="คำตั้งต้น" maxLength={200} value={seed} onChange={e => setSeed(e.target.value)} placeholder="พิมพ์สินค้าหรือบริการ เช่น ยิงเลเซอร์โลโก้" />
                  <button className={`inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-[#0B8A62] to-[#09694D] px-7 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-40 ${ring}`} disabled={!seed.trim() || !!working}>{working === 'search' && <Loader2 className="size-4 animate-spin" />}หาคำ</button>
                </form>
              )}
              {mode === 'paste' && (
                <div className="rounded-3xl bg-white p-3 text-slate-900 shadow-xl ring-4 ring-white/15">
                  <textarea rows={3} aria-label="วางคำ" value={text} onChange={e => setText(e.target.value)} placeholder={'ป้ายชื่อโลหะ ราคา\nยิงเลเซอร์บนไม้'} className="w-full resize-none rounded-xl bg-transparent p-2 text-base placeholder:text-slate-400 focus:outline-none" />
                  <div className="flex justify-end"><button className={`${primary} !rounded-full`} disabled={!text.trim()} onClick={() => {
                    const ws = [...new Set(text.split(/[\n,]/).map(s => s.trim()).filter(Boolean))];
                    const n = t.add(ws.map(w => ({ word: w, src: 'own' as const, intent: guessIntent(w) })));
                    onFlash(n ? `เพิ่ม ${n} คำเข้ารายการติดตามแล้ว` : 'ไม่มีคำใหม่ (มีอยู่ในรายการแล้วทั้งหมด)'); setText('');
                  }}><Plus className="size-4" />เพิ่มเข้ารายการติดตาม</button></div>
                </div>
              )}
              {mode === 'csv' && (
                <label className="flex cursor-pointer flex-wrap items-center gap-4 rounded-3xl bg-white p-4 pl-5 text-slate-900 shadow-xl ring-4 ring-white/15 focus-within:ring-white/40">
                  <FileUp className="size-6 text-emerald-700" />
                  <span className="min-w-[10rem] flex-1"><span className="block text-base font-semibold text-slate-800">เลือกไฟล์ Queries.csv</span><span className="block text-xs text-slate-500">Search Console → ประสิทธิภาพ → ส่งออก → CSV แล้วแตก zip</span></span>
                  <span className={`${primary} !rounded-full`}>เลือกไฟล์</span>
                  <input type="file" accept=".csv" className="sr-only" onChange={async e => { const f = e.target.files?.[0]; if (f) await readCsv(f); e.target.value = ''; }} />
                </label>
              )}
              {mode === 'ai' && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="sr-only" htmlFor="kw-seed">เรื่องที่ให้ AI คิดคำ</label>
                  <input id="kw-seed" value={aiSeed} onChange={e => setAiSeed(e.target.value)} maxLength={200} placeholder="เรื่องที่จะให้คิดคำ" className={`${glassSel} w-56 placeholder:text-white/50`} />
                  <label className="sr-only" htmlFor="kw-goal">เป้าหมายของคำ</label>
                  <select id="kw-goal" className={glassSel} value={goal} onChange={e => setGoal(e.target.value)}>{GOALS.map(g => <option key={g}>{g}</option>)}</select>
                  <label className="sr-only" htmlFor="kw-intent">ความตั้งใจของคนค้น</label>
                  <select id="kw-intent" className={glassSel} value={intentPref} onChange={e => setIntentPref(e.target.value)}>{INTENT_OPTS.map(g => <option key={g}>{g}</option>)}</select>
                  <button className="inline-flex h-10 items-center gap-2 rounded-full bg-[#F2A93B] px-5 text-sm font-semibold text-[#0C2A1E] shadow transition hover:brightness-105 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" disabled={!!working || !aiSeed.trim()} onClick={askAi}>{working === 'ai' ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}{working === 'ai' ? 'AI กำลังคิด…' : 'ให้ AI คิดคำ'}</button>
                  {!siteInfo.context && <p className="w-full text-sm text-amber-200">เว็บนี้ยังไม่มีข้อมูลธุรกิจ AI จะคิดจากเรื่องที่พิมพ์อย่างเดียว · <Link to="/knowledge" className="font-semibold underline">เติมข้อมูลธุรกิจ</Link></p>}
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2.5">
              <SitePicker sites={options} value={siteInfo.id} onChange={id => { setSiteId(id); setChosen([]); }} />
              {mode === 'search' && (
                <div className="flex flex-wrap items-center gap-2">
                  {recent.length > 0 && showResults
                    ? <><span className="inline-flex items-center gap-1.5 text-sm text-white/60"><History className="size-3.5" />ค้นล่าสุด</span>{recent.map(s => <button key={s} onClick={() => search(s)} className={chipBtn}>{s}</button>)}</>
                    : chips.length > 0 && <><span className="text-sm text-white/60">ลองค้น</span>{chips.map(c => <button key={c} onClick={() => search(c)} className={chipBtn}>{c}</button>)}</>}
                </div>
              )}
            </div>
          </div>

          <div className="hidden flex-col gap-3 lg:flex" aria-label="สถิติโปรเจ็กต์">
            {[
              { k: 'คำที่ติดตาม', v: t.items.length },
              { k: 'ใกล้หน้าแรก (อันดับ ≤ 10)', v: near },
              { k: 'ส่งไปสร้างบทความแล้ว', v: t.items.filter(i => i.sent).length },
            ].map(s => (
              <div key={s.k} className="flex items-center justify-between gap-3 rounded-2xl bg-white/10 px-4 py-3.5 ring-1 ring-white/20 backdrop-blur">
                <p className="text-sm text-white/80">{s.k}</p><p className="text-3xl font-bold tabular-nums leading-none">{s.v}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}

      {/* ── ผลลัพธ์ + แผงขวา ── */}
      <div className="grid gap-6 pb-28 lg:grid-cols-[minmax(0,1fr)_22rem] lg:pb-8">
        <div className="min-w-0">
          {loading && (
            <div role="status" aria-live="polite" className="space-y-3">
              <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin text-emerald-700" />{working === 'ai' ? 'AI กำลังคิดคำจากข้อมูลธุรกิจ…' : `กำลังหาคำเกี่ยวกับ “${seed}”…`}</p>
              {[0, 1, 2, 3].map(i => (
                <div key={i} className={`${CARD} flex min-h-[72px] animate-pulse items-center gap-4 px-4 motion-reduce:animate-none`}>
                  <div className="size-12 rounded-full bg-slate-100" /><div className="h-3.5 rounded-full bg-slate-100" style={{ width: `${55 - i * 8}%` }} />
                </div>
              ))}
            </div>
          )}

          {showResults && (
            <section aria-label="ผลค้นหา" className="space-y-4">
              <div className={`${CARD} flex flex-wrap items-center gap-x-4 gap-y-3 p-3`}>
                <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="กรองผล">
                  {['all', ...groups].map(g => {
                    const n = g === 'all' ? pool.length : pool.filter(h => groupOf(h) === g).length;
                    return (
                      <button key={g} role="tab" aria-selected={filter === g} onClick={() => { setFilter(g); setLimit(PAGE); }} className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition ${ring} ${filter === g ? 'bg-[#0C2A1E] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                        {g === 'all' ? 'ทั้งหมด' : g}<span className={`rounded-full px-1.5 text-xs tabular-nums ${filter === g ? 'bg-white/20' : 'bg-white text-slate-500'}`}>{n}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <label className="text-sm text-slate-500" htmlFor="kw-sort">เรียงตาม</label>
                  <select id="kw-sort" value={sortKey} onChange={e => setSort(e.target.value)} className={`h-9 rounded-full border border-slate-200 bg-white px-3 text-sm text-slate-700 hover:border-slate-300 ${ring}`}>
                    {isRank ? <><option value="rank">อันดับ (ใกล้หน้าแรกก่อน)</option><option value="imp">จำนวนที่คนเห็น</option></> : <><option value="order">ตามที่ AI เสนอ</option><option value="fit">ตรงธุรกิจมากสุด</option></>}
                  </select>
                  <button onClick={selectAll} disabled={!selectable.length} className={`inline-flex h-9 items-center gap-1.5 rounded-full bg-[#E6F4EE] px-3.5 text-sm font-medium text-emerald-900 hover:bg-emerald-100 disabled:opacity-40 ${ring}`}><Tick on={allOn} />{allOn ? 'ยกเลิกที่เลือก' : 'เลือกทั้งหมดที่แสดง'}</button>
                </div>
              </div>

              <p className="px-1 text-sm text-slate-500">
                {isRank ? <>พบ <b className="text-slate-800">{pool.length} คำ</b> จากไฟล์ Search Console · ตัวเลขเป็นของจริงจากไฟล์</> : mode === 'ai' ? <>AI คิดให้ <b className="text-slate-800">{pool.length} คำ</b> จากข้อมูลของ {siteInfo.name} · เป็นไอเดีย ไม่มียอดค้นหาจริง</> : <>พบ <b className="text-slate-800">{pool.length} คำ</b> จาก “{asked}” · เป็นไอเดียจาก AI ไม่มียอดค้นหาจริง</>}
              </p>

              <ul className="space-y-3">
                {shown.map(h => <ResultRow key={h.word} h={h} site={siteInfo} added={t.has(h.word)} chosen={chosen.includes(h.word)} onToggle={() => toggle(h.word)} clash={clashOf(h.word)} />)}
              </ul>
              {list.length === 0 && <p className={`${CARD} px-4 py-8 text-center text-sm text-slate-500`}>ไม่มีคำในกลุ่มนี้</p>}
              {list.length > limit && <button className={`h-11 w-full rounded-2xl bg-white text-sm font-medium text-emerald-800 ring-1 ring-slate-200 hover:bg-[#E6F4EE] ${ring}`} onClick={() => setLimit(l => l + PAGE)}>ดูอีก {list.length - limit} คำ</button>}
            </section>
          )}

          {!loading && !showResults && (
            <section aria-label="คำแนะนำสำหรับคุณ">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                <div>
                  <h2 className="text-lg font-semibold text-[#10231B]">คำแนะนำสำหรับคุณ</h2>
                  <p className="text-sm text-slate-500">คำเป้าหมายจากข้อมูลธุรกิจของ {siteInfo.name} · กด + เพื่อเก็บไว้ติดตาม</p>
                </div>
                <p className="text-xs text-slate-400">วงแหวน = ความสำคัญที่ระบบให้ไว้ในข้อมูลธุรกิจ (0–100)</p>
              </div>
              {suggest.length === 0
                ? <p className={`${CARD} px-4 py-8 text-center text-sm text-slate-500`}>ยังไม่มีคำเป้าหมายให้แนะนำ — <Link to="/knowledge" className="font-semibold text-emerald-800 underline">เติมข้อมูลธุรกิจ</Link> หรือค้นหาคำเองด้านบน</p>
                : <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{suggest.map(k => <SuggestCard key={k.term} k={k} added={t.has(k.term)} onAdd={() => { t.add([{ word: k.term, src: 'profile', intent: k.intent }]); onFlash('เพิ่ม 1 คำเข้ารายการติดตามแล้ว'); }} />)}</ul>}
            </section>
          )}
        </div>

        <aside className="min-w-0 space-y-4 lg:sticky lg:top-6 lg:self-start" aria-label="แผงข้าง">
          <Basket words={chosen} onRemove={w => setChosen(c => c.filter(x => x !== w))} onClear={() => setChosen([])}
            empty={canPick ? 'กด “เลือก” ที่คำทางซ้าย แล้วเก็บไว้ติดตามหรือส่งต่อทีเดียว' : 'โหมดนี้เพิ่มคำเข้ารายการติดตามได้เลย ไม่ต้องเลือก'}
            extra={<SkipClash n={clashing} on={skipClash} set={setSkipClash} />}>
            <button className={BTN} disabled={!chosen.length} onClick={addChosen}><Plus className="size-4" />เพิ่มเข้ารายการติดตาม</button>
            <button className={BTN2} disabled={!chosen.length || busyAction} onClick={sendChosen}>{busyAction ? <Loader2 className="size-4 animate-spin" /> : null}ส่งไปสร้างบทความ<ArrowRight className="size-4" /></button>
            <button className={BTN2} disabled={!chosen.length} onClick={() => goTopical(chosen)}><Network className="size-4" />ส่งไป Topical Map</button>
          </Basket>
          <SideCard title="ข้อมูลจาก">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#E6F4EE] text-base font-bold text-emerald-800">{siteInfo.letter}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[#10231B]">{siteInfo.name}</p>
                <p className="text-xs text-slate-500">{siteInfo.services.length} บริการ · {siteInfo.keywords.length} คำเป้าหมาย</p>
              </div>
              {siteInfo.ready !== null && <Ring v={siteInfo.ready} size={46} stroke={5} tone={siteInfo.ready < 50 ? 'amber' : 'green'} label="ข้อมูลพร้อม" />}
            </div>
            <Link to="/knowledge" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-emerald-800 hover:underline">{siteInfo.ready !== null && siteInfo.ready < 50 ? 'เติมข้อมูลธุรกิจให้ AI คิดคำตรงขึ้น' : 'ดูข้อมูลธุรกิจ'}<ArrowRight className="size-4" /></Link>
          </SideCard>
          {showResults ? (
            <SideCard title="สรุปผลค้นหา">
              <div className="flex items-center gap-4">
                <Donut parts={split} />
                <ul className="flex-1 space-y-1.5 text-sm">
                  {split.map(p => <li key={p.label} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: p.color }} /><span className="truncate text-slate-600">{p.label}</span><b className="ml-auto tabular-nums text-[#10231B]">{p.n}</b></li>)}
                </ul>
              </div>
              <dl className="mt-3 border-t border-slate-100 pt-2">
                <Stat k="พบทั้งหมด" v={`${pool.length} คำ`} />
                {isRank ? <Stat k="คนเห็นรวม" v={pool.reduce((a, h) => a + (h.imp ?? 0), 0).toLocaleString()} /> : fits.length > 0 && <Stat k="ตรงธุรกิจเฉลี่ย" v={`${Math.round(fits.reduce((a, b) => a + b, 0) / fits.length)}%`} />}
              </dl>
            </SideCard>
          ) : (
            <SideCard title="คำที่ติดตามอยู่">
              {t.items.length === 0 ? <p className="text-sm text-slate-500">ยังไม่มีคำ — เริ่มจากค้นคำแรกด้านบนได้เลย</p> : (
                <>
                  <dl>
                    <Stat k="ทั้งหมด" v={`${t.items.length} คำ`} />
                    <Stat k="ใกล้หน้าแรก" v={`${near} คำ`} />
                    <Stat k="ส่งไปสร้างบทความแล้ว" v={`${t.items.filter(i => i.sent).length} คำ`} />
                  </dl>
                  <button onClick={openTracked} className={`mt-2 inline-flex items-center gap-1 rounded text-sm font-medium text-emerald-800 hover:underline ${ring}`}>ดูคำที่ติดตาม<ArrowRight className="size-4" /></button>
                </>
              )}
            </SideCard>
          )}
          <Mascot pose="surprise" className="mx-auto h-32" />
        </aside>

        {chosen.length > 0 && canPick && (
          <div className="max-md:!bottom-16 md:max-lg:!left-[5.25rem] fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 shadow-[0_-8px_24px_-16px_rgb(0_0_0/0.3)] backdrop-blur lg:hidden">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
              <span className="font-semibold text-[#10231B]">เลือก {chosen.length} คำ</span>
              <button className={`rounded text-sm text-slate-500 underline ${ring}`} onClick={() => setChosen([])}>ล้าง</button>
              <div className="ml-auto flex flex-wrap gap-2">
                <button className={primary} onClick={addChosen}><Plus className="size-4" />ติดตาม</button>
                <button className={`${primary} !bg-white !text-emerald-900 ring-1 ring-slate-200 hover:!bg-slate-50`} disabled={busyAction} onClick={sendChosen}>สร้างบทความ</button>
                <button className={`${primary} !bg-white !text-emerald-900 ring-1 ring-slate-200 hover:!bg-slate-50`} onClick={() => goTopical(chosen)}>Topical Map</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
