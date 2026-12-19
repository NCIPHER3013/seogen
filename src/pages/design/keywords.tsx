// ดีไซน์หน้า "คีย์เวิร์ด" (รอบ 6 · ครบ ทันสมัย แต่เป็นระเบียบ)
// Hero สีเขียวเข้มเป็นจุดเด่นเดียว (ค้นหา + สถิติ) · ผลลัพธ์เป็นการ์ดแถวคอลัมน์คงที่ มีวงแหวนคะแนนโอกาส · แผงขวาใช้งานได้จริง
// ข้อมูลจำลอง ไม่เรียก API — ตรรกะค้นหา / AI / ติดตาม เหมือนเดิม
import { useEffect, useId, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowDownRight, ArrowRight, ArrowUp, ArrowUpRight, Check, ChevronDown, ClipboardPaste, FileUp, History, Loader2, Plus, Search, Sparkles, X } from 'lucide-react';
import Mascot from '@/components/Mascot';
import { MOCK } from './kit';
import { primary, quiet } from '@/lib/ui';

export const styles: string[] = ['Hero เขียว การ์ดวงแหวนโอกาส'];

/* ───────── ข้อมูลจำลอง ───────── */
interface Kw { word: string; src: 'ai' | 'gsc' | 'own'; intent: string; pos?: number; imp?: number; clicks?: number; sent?: boolean }

const SEEDED: Kw[] = [
  { word: 'ป้ายอะคริลิกตัดเลเซอร์', src: 'gsc', intent: 'หาข้อมูล', pos: 4.8, imp: 2140, clicks: 31 },
  { word: 'ยิงเลเซอร์สแตนเลส', src: 'gsc', intent: 'หาข้อมูล', pos: 6.2, imp: 1620, clicks: 28 },
  { word: 'ราคาตัดอะคริลิก', src: 'gsc', intent: 'พร้อมซื้อ', pos: 8.9, imp: 980, clicks: 12 },
  { word: 'เลเซอร์กัดลึกโลหะ', src: 'gsc', intent: 'หาข้อมูล', pos: 11.4, imp: 1330, clicks: 6 },
  { word: 'ร้านยิงเลเซอร์ เชียงใหม่', src: 'gsc', intent: 'ท้องถิ่น', pos: 13.1, imp: 720, clicks: 4 },
  { word: 'ทำป้ายชื่อโลหะ', src: 'gsc', intent: 'หาข้อมูล', pos: 17.2, imp: 410, clicks: 1 },
  { word: 'ยิงเลเซอร์โลโก้ ราคา', src: 'ai', intent: 'พร้อมซื้อ' },
  { word: 'งานกัดลึก คืออะไร', src: 'ai', intent: 'หาข้อมูล' },
  { word: 'ตัดอะคริลิก ราคาต่อชิ้น', src: 'ai', intent: 'พร้อมซื้อ' },
  { word: 'ป้ายชื่อโลหะ ราคา', src: 'own', intent: 'พร้อมซื้อ' },
];

function clashOf(word: string) {
  return MOCK.articles.find(a => a.keyword === word) || MOCK.articles.find(a => word.includes(a.keyword) || a.keyword.includes(word));
}
const guessIntent = (w: string) => (/ราคา|รับ|สั่ง|ร้าน|price|buy/i.test(w) ? 'พร้อมซื้อ' : /เชียงใหม่|กรุงเทพ|ใกล้|ที่ไหน|near/i.test(w) ? 'ท้องถิ่น' : /เทียบ|ต่างจาก|ดีไหม|vs/i.test(w) ? 'เปรียบเทียบ' : /ตัวอย่าง|แบบ|idea/i.test(w) ? 'หาแรงบันดาลใจ' : 'หาข้อมูล');
const hash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 1000003; return h; };
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

interface Hit { word: string; intent: string; vol: number; diff: number; group: 'rec' | 'q' | 'long'; site?: string }

const SITES = [
  { id: 'main', name: MOCK.domain, letter: 'L', ready: 86, services: MOCK.services },
  { id: 'shop', name: 'laser-shop.example', letter: 'S', ready: 64, services: ['ป้ายชื่อโลหะ', 'ของที่ระลึกสลักชื่อ'] },
  { id: 'blog', name: 'laser-blog.example', letter: 'B', ready: 35, services: ['ความรู้งานเลเซอร์'] },
];
const AREAS = ['เชียงใหม่', 'กรุงเทพ', 'ทั่วประเทศ'];
const GOALS = ['ได้ลูกค้าสั่งงาน', 'ให้ความรู้ สร้างความน่าเชื่อถือ', 'ติดอันดับในพื้นที่'];
const INTENT_OPTS = ['ทุกแบบ', 'พร้อมซื้อ', 'หาข้อมูล', 'ท้องถิ่น'];

function aiIdeas(siteId: string, goal: string, area: string, intent: string): Hit[] {
  const out: Hit[] = [];
  for (const s of SITES.filter(x => siteId === 'all' || x.id === siteId)) for (const sv of s.services) {
    const cand = [`${sv} ราคา`, `รับ${sv}`, `${sv} คืออะไร`, `${sv} ${area !== 'ทั่วประเทศ' ? area : 'ที่ไหนดี'}`, ...(goal.includes('ความรู้') ? [`วิธีเลือก${sv}`] : [])];
    for (const w of cand) {
      const it = guessIntent(w);
      if (intent !== 'ทุกแบบ' && it !== intent) continue;
      if (out.some(o => o.word === w)) continue;
      const h = hash(w);
      out.push({ word: w, intent: it, vol: Math.max(20, Math.round((40 + (h % 1800)) / 10) * 10), diff: 8 + (h % 82), group: 'rec', site: s.name });
    }
  }
  return out;
}
const SUF: [string, number][] = [['ราคา', 1.2], ['ใกล้ฉัน', 0.6], ['เชียงใหม่', 0.5], ['กรุงเทพ', 0.9], ['รีวิว', 0.7], ['ตัวอย่างงาน', 0.4], ['สั่งทำ ขั้นต่ำกี่ชิ้น', 0.25], ['ราคาต่อชิ้น งานด่วน', 0.2]];
const PRE: [string, number][] = [['รับ', 0.9], ['ร้าน', 0.8], ['สั่งทำ', 0.7]];
const QS: [string, number][] = [['ราคาเท่าไหร่', 0.8], ['ที่ไหนดี', 0.7], ['ดีไหม', 0.5], ['ต่างจากวิธีอื่นอย่างไร', 0.3], ['ใช้เวลากี่วัน', 0.3]];

function research(seedRaw: string): Hit[] {
  const seed = seedRaw.trim().replace(/\s+/g, ' ');
  if (!seed) return [];
  const out: Hit[] = [];
  const push = (word: string, mult: number, group: Hit['group']) => {
    if (out.some(o => o.word === word)) return;
    const h = hash(word);
    out.push({ word, intent: guessIntent(word), vol: Math.max(20, Math.round((40 + (h % 2600)) * mult / 10) * 10), diff: 8 + (h % 82), group });
  };
  push(seed, 1.6, 'rec');
  PRE.forEach(([t, m]) => push(`${t} ${seed}`, m, 'rec'));
  SUF.slice(0, 5).forEach(([t, m]) => push(`${seed} ${t}`, m, 'rec'));
  QS.forEach(([t, m]) => push(`${seed} ${t}`, m, 'q'));
  push(`วิธีเลือก${seed}`, 0.5, 'q');
  SUF.slice(5).forEach(([t, m]) => push(`${seed} ${t}`, m, 'long'));
  push(`${seed} สำหรับร้านค้าออนไลน์`, 0.25, 'long');
  push(`${seed} ชิ้นเดียว ไม่มีขั้นต่ำ`, 0.2, 'long');
  return out;
}

const diffStep = (d: number) => (d < 35 ? 1 : d < 60 ? 2 : 3);
const diffText = (d: number) => ['', 'ง่าย', 'ปานกลาง', 'ยาก'][diffStep(d)];
/* คะแนนโอกาส 0–100: ค้นเยอะ + แข่งไม่หนัก + พร้อมซื้อ = สูง */
const oppOf = (h: { vol: number; diff: number; intent: string }) => clamp(Math.round(30 + Math.min(38, Math.log10(Math.max(h.vol, 10)) * 12) - h.diff * 0.4 + (h.intent === 'พร้อมซื้อ' ? 9 : 0)), 8, 98);
const seriesOf = (w: string, vol: number, n = 6) => Array.from({ length: n }, (_, i) => (i === n - 1 ? vol : Math.round(vol * (0.5 + (hash(w + i) % 46) / 100))));
const trendOf = (w: string) => (hash(w + 't') % 46) - 14;

/* ───────── สถานะคำที่ติดตาม ───────── */
function useTracked(start: 'empty' | 'work') {
  const [items, setItems] = useState<Kw[]>(start === 'work' ? SEEDED : []);
  const [sent, setSent] = useState<number | null>(null);
  const has = (w: string) => items.some(i => i.word === w);
  const add = (list: Kw[]) => {
    const fresh = list.filter((a, i) => !has(a.word) && list.findIndex(x => x.word === a.word) === i);
    if (fresh.length) setItems(cur => [...cur, ...fresh.filter(a => !cur.some(c => c.word === a.word))]);
    return fresh.length;
  };
  return {
    items, has, add, sent, setSent,
    reset: (k: 'empty' | 'work') => { setItems(k === 'work' ? SEEDED : []); setSent(null); },
    remove: (w: string) => setItems(cur => cur.filter(i => i.word !== w)),
    send: (ws: string[]) => { setItems(cur => cur.map(c => (ws.includes(c.word) ? { ...c, sent: true } : c))); setSent(ws.length); },
  };
}
type Tracked = ReturnType<typeof useTracked>;

/* ───────── ชิ้นส่วนภาพ ───────── */
const ring = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600';
const BTN = `inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0B8A62] to-[#09694D] text-sm font-semibold text-white shadow-[0_10px_22px_-10px_rgb(11_138_98/0.8)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none ${ring}`;
const BTN2 = `inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-white text-sm font-medium text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-50 hover:text-emerald-900 disabled:cursor-not-allowed disabled:opacity-40 ${ring}`;
const CARD = 'rounded-2xl bg-white ring-1 ring-slate-200';

const INTENT_STYLE: Record<string, string> = {
  'พร้อมซื้อ': 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  'หาข้อมูล': 'bg-sky-50 text-sky-800 ring-sky-200',
  'เปรียบเทียบ': 'bg-violet-50 text-violet-800 ring-violet-200',
  'ท้องถิ่น': 'bg-amber-50 text-amber-800 ring-amber-200',
};
const IntentBadge = ({ intent }: { intent: string }) => (
  <span className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${INTENT_STYLE[intent] ?? 'bg-slate-50 text-slate-600 ring-slate-200'}`}>{intent}</span>
);

/* วงแหวนคะแนน — เติมครั้งเดียวตอนแสดงผล */
function Ring({ v, size = 48, stroke = 5, tone = 'green' }: { v: number; size?: number; stroke?: number; tone?: 'green' | 'amber' }) {
  const gid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [on, setOn] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(r); }, []);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const [from, to] = tone === 'amber' ? ['#FBBF24', '#F2A93B'] : ['#34D399', '#0B8A62'];
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${v} จาก 100`} className="shrink-0">
      <defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient></defs>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E8EEEA" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${gid})`} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={on ? c * (1 - v / 100) : c} transform={`rotate(-90 ${size / 2} ${size / 2})`} className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none" />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fontSize={size * 0.32} fontWeight={700} fill="#10231B">{v}</text>
    </svg>
  );
}

function Bars({ data }: { data: number[] }) {
  const max = Math.max(1, ...data);
  return (
    <span className="flex h-7 items-end gap-[3px]" aria-hidden>
      {data.map((d, i) => <span key={i} className={`w-1.5 rounded-sm ${i === data.length - 1 ? 'bg-[#0B8A62]' : 'bg-emerald-200'}`} style={{ height: `${Math.max(14, d / max * 100)}%` }} />)}
    </span>
  );
}

function Spark({ data, stroke = '#fff', w = 84, h = 28 }: { data: number[]; stroke?: string; w?: number; h?: number }) {
  const max = Math.max(...data), min = Math.min(...data), span = Math.max(1, max - min);
  const pts = data.map((d, i) => `${(i / (data.length - 1) * (w - 4) + 2).toFixed(1)},${(h - 3 - (d - min) / span * (h - 6)).toFixed(1)}`).join(' ');
  return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden className="shrink-0"><polyline points={pts} fill="none" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function Meter({ d }: { d: number }) {
  const s = diffStep(d);
  const tone = s === 1 ? ['bg-emerald-500', 'text-emerald-800 bg-emerald-50 ring-emerald-200'] : s === 2 ? ['bg-amber-400', 'text-amber-800 bg-amber-50 ring-amber-200'] : ['bg-rose-500', 'text-rose-800 bg-rose-50 ring-rose-200'];
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${tone[1]}`} title={`ความยากในการแข่งขัน ${d} จาก 100`}>
      <span className="flex gap-0.5" aria-hidden>{[1, 2, 3].map(i => <span key={i} className={`h-1.5 w-3 rounded-full ${i <= s ? tone[0] : 'bg-black/10'}`} />)}</span>{diffText(d)}
    </span>
  );
}

function TrendChip({ w }: { w: string }) {
  const p = trendOf(w);
  const up = p >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-1 text-xs font-semibold tabular-nums ${up ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600'}`} title="เทียบกับเดือนก่อน">
      {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}{up ? '+' : ''}{p}%
    </span>
  );
}

function Donut({ parts }: { parts: { n: number; color: string; label: string }[] }) {
  const total = Math.max(1, parts.reduce((a, p) => a + p.n, 0));
  let acc = 0;
  return (
    <svg width="92" height="92" viewBox="0 0 36 36" role="img" aria-label={parts.map(p => `${p.label} ${p.n}`).join(' ')} className="shrink-0 -rotate-90">
      <circle cx="18" cy="18" r="15.9155" fill="none" stroke="#EEF2F0" strokeWidth="4.5" />
      {parts.map(p => {
        const len = p.n / total * 100;
        const el = len > 0 ? <circle key={p.label} cx="18" cy="18" r="15.9155" fill="none" stroke={p.color} strokeWidth="4.5" strokeDasharray={`${Math.max(0, len - 1)} ${100 - Math.max(0, len - 1)}`} strokeDashoffset={-acc} /> : null;
        acc += len;
        return el;
      })}
    </svg>
  );
}

const Tick = ({ on }: { on: boolean }) => (
  <span className={`grid size-5 place-items-center rounded-md border ${on ? 'border-[#0B8A62] bg-[#0B8A62] text-white' : 'border-slate-300 bg-white'}`}>{on && <Check className="size-3.5" />}</span>
);

const Stat = ({ k, v }: { k: string; v: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-3 py-1.5 text-sm"><dt className="text-slate-500">{k}</dt><dd className="font-semibold tabular-nums text-[#10231B]">{v}</dd></div>
);

const SideCard = ({ title, count, children }: { title: string; count?: number; children: ReactNode }) => (
  <section className={`${CARD} p-5`}>
    <h2 className="mb-3 text-[15px] font-semibold text-[#10231B]">{title}{count !== undefined && <span className="ml-1.5 rounded-full bg-[#E6F4EE] px-2 py-0.5 text-xs font-semibold text-emerald-800">{count}</span>}</h2>
    {children}
  </section>
);

function Basket({ words, onRemove, onClear, onGo, label, onSecond, secondLabel, empty, extra }: { words: string[]; onRemove: (w: string) => void; onClear: () => void; onGo: () => void; label: ReactNode; onSecond?: () => void; secondLabel?: ReactNode; empty: string; extra?: ReactNode }) {
  return (
    <SideCard title="รายการที่เลือก" count={words.length}>
      {words.length === 0 ? <p className="rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-500">{empty}</p> : (
        <ul className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
          {words.map(w => (
            <li key={w} className="inline-flex max-w-full items-center gap-0.5 rounded-full bg-[#E6F4EE] py-0.5 pl-3 pr-0.5 text-sm text-emerald-950">
              <span className="truncate">{w}</span>
              <button aria-label={`เอา ${w} ออกจากรายการที่เลือก`} onClick={() => onRemove(w)} className={`grid size-6 shrink-0 place-items-center rounded-full text-emerald-800 hover:bg-white ${ring}`}><X className="size-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
      {extra}
      <div className="mt-4 space-y-2">
        <button className={BTN} disabled={!words.length} onClick={onGo}>{label}</button>
        {onSecond && <button className={BTN2} disabled={!words.length} onClick={onSecond}>{secondLabel}</button>}
      </div>
      {words.length > 0 && <button className={`mt-3 w-full rounded text-center text-xs text-slate-500 underline ${ring}`} onClick={onClear}>ล้างที่เลือก</button>}
    </SideCard>
  );
}

/* ───────── การ์ดผลค้นหา (คอลัมน์กว้างคงที่ ตาม container) ───────── */
const GRID = 'grid items-center gap-x-4 grid-cols-[3rem_minmax(0,1fr)_6.5rem_2rem] @xl:grid-cols-[3rem_minmax(0,1fr)_7rem_6.5rem_2rem] @3xl:grid-cols-[3rem_minmax(0,1fr)_7.5rem_8.5rem_5.5rem_6.5rem_2rem]';

function ResultRow({ h, added, chosen, onToggle }: { h: Hit; added: boolean; chosen: boolean; onToggle: () => void }) {
  const [open, setOpen] = useState(false);
  const clash = clashOf(h.word);
  const hv = hash(h.word);
  const series = useMemo(() => seriesOf(h.word, h.vol), [h.word, h.vol]);
  const line = useMemo(() => seriesOf(h.word + 'x', h.vol, 12), [h.word, h.vol]);
  const lmax = Math.max(...line), lmin = Math.min(...line);
  const related = [`${h.word} ราคา`, `${h.word} ที่ไหนดี`, `วิธีเลือก${h.word}`];
  return (
    <li className={`relative rounded-2xl ring-1 transition duration-150 hover:-translate-y-px hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none ${chosen ? 'bg-[#F0F9F4] ring-emerald-300' : 'bg-white ring-slate-200'}`}>
      {chosen && <span aria-hidden className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-[#0B8A62]" />}
      <div className={`${GRID} min-h-[72px] px-4 py-3`}>
        <Ring v={oppOf(h)} />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold text-[#10231B]">{h.word}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <IntentBadge intent={h.intent} />
            <span className="text-xs tabular-nums text-slate-500 @xl:hidden">{h.vol.toLocaleString()} / เดือน</span>
            <span className="@3xl:hidden"><Meter d={h.diff} /></span>
            {clash && <span className="text-xs font-medium text-amber-700">มีบทความใกล้เคียงแล้ว</span>}
          </div>
        </div>
        <div className="hidden items-center gap-2.5 @xl:flex" title="ค้นต่อเดือน (ประมาณ) ย้อนหลัง 6 เดือน">
          <Bars data={series} />
          <span className="text-sm font-semibold tabular-nums text-slate-800">{h.vol.toLocaleString()}</span>
        </div>
        <div className="hidden @3xl:block"><Meter d={h.diff} /></div>
        <div className="hidden @3xl:block"><TrendChip w={h.word} /></div>
        {added ? <span className="inline-flex h-9 items-center justify-center gap-1 text-sm text-slate-400"><Check className="size-4" />ติดตามแล้ว</span>
          : <button onClick={onToggle} aria-pressed={chosen} className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition ${ring} ${chosen ? 'bg-[#0B8A62] text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-[#E6F4EE] hover:text-emerald-900'}`}>{chosen ? <><Check className="size-4" />เลือกแล้ว</> : <><Plus className="size-4" />เลือก</>}</button>}
        <button className={`grid size-8 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 ${ring}`} aria-expanded={open} aria-label={`รายละเอียด ${h.word}`} onClick={() => setOpen(o => !o)}>
          <ChevronDown className={`size-4 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {open && (
        <div className="mx-4 grid gap-x-8 gap-y-4 border-t border-slate-100 py-4 pl-[4rem] text-sm sm:grid-cols-3">
          <div>
            <p className="mb-1.5 text-xs text-slate-400">คำใกล้เคียง</p>
            <div className="flex flex-wrap gap-1.5">{related.map(r => <span key={r} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700">{r}</span>)}</div>
          </div>
          <div>
            <p className="text-xs text-slate-400">ค่าโฆษณาโดยประมาณ (CPC)</p>
            <p className="mt-0.5 text-lg font-semibold text-[#10231B]">฿{(5 + hv % 40).toLocaleString()} <span className="text-xs font-normal text-slate-500">/ คลิก</span></p>
            {h.site && <p className="text-xs text-slate-500">จากข้อมูลของ {h.site}</p>}
          </div>
          <div>
            <p className="mb-1 text-xs text-slate-400">แนวโน้ม 12 เดือน</p>
            <svg viewBox="0 0 120 36" className="h-9 w-full max-w-[10rem]" aria-hidden>
              <polyline fill="none" stroke="#0B8A62" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={line.map((d, i) => `${(i / 11 * 116 + 2).toFixed(1)},${(33 - (d - lmin) / Math.max(1, lmax - lmin) * 30).toFixed(1)}`).join(' ')} />
            </svg>
          </div>
          {clash && <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-900 sm:col-span-3">มีบทความใกล้เคียงแล้ว — <Link to="/design/articles/1" className="font-semibold underline">เปิด “{clash.title.slice(0, 36)}…” แทนเขียนใหม่</Link></p>}
        </div>
      )}
    </li>
  );
}

function SuggestCard({ h, added, onAdd }: { h: Hit; added: boolean; onAdd: () => void }) {
  return (
    <li className={`${CARD} flex items-center gap-3.5 p-4 transition duration-150 hover:-translate-y-px hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none`}>
      <Ring v={oppOf(h)} size={52} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-[#10231B]">{h.word}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2"><IntentBadge intent={h.intent} /><span className="text-xs tabular-nums text-slate-500">{h.vol.toLocaleString()} / เดือน</span></div>
      </div>
      {added ? <span className="grid size-9 place-items-center rounded-full bg-[#E6F4EE] text-emerald-800" title="ติดตามแล้ว"><Check className="size-4" /></span>
        : <button onClick={onAdd} aria-label={`ติดตาม ${h.word}`} title="เพิ่มเข้ารายการติดตาม" className={`grid size-9 place-items-center rounded-full bg-[#0B8A62] text-white shadow-sm transition hover:brightness-110 ${ring}`}><Plus className="size-4" /></button>}
    </li>
  );
}

/* ───────── เลือกเว็บ (ดรอปดาวน์บนแถบเข้ม) ───────── */
const SITE_OPTS = [{ id: 'all', name: 'ทุกเว็บ', letter: '∗', ready: 62, services: SITES.flatMap(s => s.services) }, ...SITES];

function SitePicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  const cur = SITE_OPTS.find(s => s.id === value) ?? SITE_OPTS[0];
  return (
    <div ref={box} className="relative">
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(o => !o)} className={`inline-flex h-10 max-w-full items-center gap-2 rounded-full bg-white/10 pl-3.5 pr-3 text-sm text-white ring-1 ring-white/25 transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`}>
        <span className="text-white/65">ข้อมูลจาก:</span><b className="truncate font-semibold">{cur.name}</b><ChevronDown className={`size-4 shrink-0 text-white/70 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul role="listbox" aria-label="เลือกเว็บ" className="absolute left-0 top-12 z-30 w-72 max-w-[85vw] rounded-2xl border border-slate-200 bg-white p-1.5 text-slate-900 shadow-[0_20px_44px_-16px_rgb(16_35_27/0.45)]">
          {SITE_OPTS.map(s => (
            <li key={s.id} role="option" aria-selected={s.id === value}>
              <button type="button" onClick={() => { onChange(s.id); setOpen(false); }} className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-slate-50 ${ring}`}>
                <span className={`grid size-8 shrink-0 place-items-center rounded-lg text-sm font-bold ${s.id === value ? 'bg-[#0B8A62] text-white' : 'bg-slate-100 text-slate-600'}`}>{s.letter}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-[#10231B]">{s.name}</span><span className={`block text-xs ${s.ready < 50 ? 'text-amber-700' : 'text-slate-500'}`}>ข้อมูลพร้อม {s.ready}%{s.ready < 50 ? ' · ยังน้อย' : ''}</span></span>
                {s.id === value && <Check className="size-4 shrink-0 text-emerald-700" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ───────── หน้าค้นหา ───────── */
type Mode = 'search' | 'paste' | 'csv' | 'ai';
const MODES: { id: Mode; label: string; icon: typeof Search }[] = [
  { id: 'search', label: 'ค้นหา', icon: Search }, { id: 'paste', label: 'พิมพ์ / วางเอง', icon: ClipboardPaste },
  { id: 'csv', label: 'CSV', icon: FileUp }, { id: 'ai', label: 'ให้ AI คิด', icon: Sparkles },
];
const HELP: Record<Mode, string> = {
  search: 'พิมพ์สิ่งที่คุณขาย 1–3 คำก็พอ เราจะหาคำที่คนค้นจริง พร้อมปริมาณและความยาก',
  paste: 'มีคำอยู่ในใจแล้ว? พิมพ์หรือวางได้เลย หนึ่งคำต่อบรรทัดหรือคั่นด้วยคอมมา',
  csv: 'ดึงคำที่เว็บติดอันดับอยู่แล้วจากไฟล์ Queries.csv ของ Search Console (อ่านในเครื่อง ไม่ส่งออก)',
  ai: 'ยังไม่รู้จะเริ่มตรงไหน? AI จะอ่านข้อมูลธุรกิจของเว็บที่เลือกแล้วคิดคำให้ (เป็นค่าประมาณ)',
};
const glassSel = `h-10 rounded-full bg-white/10 px-3.5 text-sm text-white ring-1 ring-white/25 hover:bg-white/20 [&>option]:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`;

type Filter = 'all' | 'rec' | 'q' | 'long' | 'easy';
type Sort = 'opp' | 'vol' | 'diff';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' }, { id: 'rec', label: 'แนะนำ' }, { id: 'q', label: 'คำถาม' }, { id: 'long', label: 'คำยาว' }, { id: 'easy', label: 'คำง่าย' },
];
const PAGE = 10;

function Finder({ t, onFlash, openTracked }: { t: Tracked; onFlash: (m: string) => void; openTracked: () => void }) {
  const [mode, setMode] = useState<Mode>('search');
  const [site, setSite] = useState('all');
  const [seed, setSeed] = useState('');
  const [asked, setAsked] = useState('');
  const [loading, setLoading] = useState(false);
  const [hits, setHits] = useState<Hit[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('opp');
  const [limit, setLimit] = useState(PAGE);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<'' | 'csv' | 'ai'>('');
  const [goal, setGoal] = useState(GOALS[0]);
  const [area, setArea] = useState('เชียงใหม่');
  const [intent, setIntent] = useState('ทุกแบบ');
  const [aiHits, setAiHits] = useState<Hit[]>([]);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const added = (n: number) => onFlash(n ? `เพิ่ม ${n} คำเข้ารายการติดตามแล้ว` : 'ไม่มีคำใหม่ (มีอยู่ในรายการแล้วทั้งหมด)');
  const resetView = () => { setChosen([]); setFilter('all'); setLimit(PAGE); };

  const search = (s0: string) => {
    const s = s0.trim();
    if (!s || loading) return;
    setMode('search'); setSeed(s); setLoading(true); setHits([]); resetView();
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { setHits(research(s)); setAsked(s); setLoading(false); setRecent(r => [s, ...r.filter(x => x !== s)].slice(0, 3)); }, 1100);
  };
  const fake = (kind: 'csv' | 'ai') => {
    setBusy(kind);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (kind === 'csv') added(t.add(SEEDED.filter(k => k.src === 'gsc')));
      else { setAiHits(aiIdeas(site, goal, area, intent)); resetView(); }
      setBusy('');
    }, 1000);
  };
  const toKw = (list: Hit[], words: string[]): Kw[] => list.filter((h, i) => words.includes(h.word) && list.findIndex(x => x.word === h.word) === i).map(h => ({ word: h.word, src: h.site ? 'ai' as const : 'own' as const, intent: h.intent }));
  const addChosen = () => { added(t.add(toKw([...hits, ...aiHits], chosen))); setChosen([]); };
  const sendChosen = () => {
    t.add(toKw([...hits, ...aiHits], chosen));
    t.send(chosen);
    onFlash(`ส่ง ${chosen.length} คำไปสร้างบทความแล้ว (ยังไม่เริ่มเขียน)`);
    setChosen([]);
  };
  const toggle = (w: string) => setChosen(c => (c.includes(w) ? c.filter(x => x !== w) : [...c, w]));

  const siteInfo = SITE_OPTS.find(s => s.id === site) ?? SITE_OPTS[0];
  const ideas = useMemo(() => aiIdeas(site, GOALS[0], 'เชียงใหม่', 'ทุกแบบ').sort((a, b) => oppOf(b) - oppOf(a)), [site]);
  const sugg = ideas.slice(0, 6);
  const opps = ideas.filter(h => oppOf(h) >= 60).length;
  const easyFree = ideas.filter(h => diffStep(h.diff) === 1 && !t.has(h.word)).length;
  const chips = siteInfo.services.slice(0, 4);
  const canPick = mode === 'search' || mode === 'ai';
  const pool = mode === 'ai' ? aiHits : mode === 'search' ? hits : [];
  const showResults = canPick && !loading && pool.length > 0;
  const compact = loading || showResults;

  const passes = (h: Hit, f: Filter) => (f === 'all' ? true : f === 'easy' ? diffStep(h.diff) === 1 : h.group === f);
  const counts = Object.fromEntries(FILTERS.map(f => [f.id, pool.filter(h => passes(h, f.id)).length])) as Record<Filter, number>;
  const list = pool.filter(h => passes(h, filter)).sort((a, b) => (sort === 'vol' ? b.vol - a.vol : sort === 'diff' ? a.diff - b.diff : oppOf(b) - oppOf(a)));
  const shown = list.slice(0, limit);
  const selectable = shown.filter(h => !t.has(h.word)).map(h => h.word);
  const allOn = selectable.length > 0 && selectable.every(w => chosen.includes(w));
  const selectAll = () => setChosen(c => (allOn ? c.filter(w => !selectable.includes(w)) : [...new Set([...c, ...selectable])]));

  const avgVol = pool.length ? Math.round(pool.reduce((a, h) => a + h.vol, 0) / pool.length / 10) * 10 : 0;
  const split = [1, 2, 3].map(s => pool.filter(h => diffStep(h.diff) === s).length);
  const near = t.items.filter(i => i.pos !== undefined && i.pos <= 10).length;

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
            <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-[34px]">ค้นหาคำที่ลูกค้าพิมพ์หาคุณ</h1>
            <p className="mt-2 max-w-xl text-[15px] text-white/75">{HELP[mode]}</p>

            <div className="mt-6 flex max-w-full flex-wrap gap-1.5" role="tablist" aria-label="วิธีเพิ่มคำ">
              {MODES.map(m => (
                <button key={m.id} role="tab" aria-selected={mode === m.id} onClick={() => setMode(m.id)} className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${mode === m.id ? 'bg-white text-[#0C2A1E] shadow' : 'bg-white/10 text-white/85 ring-1 ring-white/20 hover:bg-white/20'}`}>
                  <m.icon className="size-4" />{m.label}
                </button>
              ))}
            </div>

            <div className="mt-3 max-w-2xl">
              {mode === 'search' && (
                <form onSubmit={e => { e.preventDefault(); search(seed); }} className="flex items-center gap-2 rounded-full bg-white p-1.5 pl-5 text-slate-900 shadow-xl ring-4 ring-white/15 focus-within:ring-white/40">
                  <Search className="size-5 shrink-0 text-slate-400" />
                  <input className="h-11 min-w-0 flex-1 bg-transparent text-base text-[#10231B] placeholder:text-slate-400 focus:outline-none" aria-label="คำตั้งต้น" value={seed} onChange={e => setSeed(e.target.value)} placeholder="พิมพ์สินค้าหรือบริการ เช่น ยิงเลเซอร์โลโก้" />
                  <button className={`inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-r from-[#0B8A62] to-[#09694D] px-7 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-40 ${ring}`} disabled={!seed.trim() || loading}>{loading ? <Loader2 className="size-4 animate-spin" /> : null}ค้นหา</button>
                </form>
              )}
              {mode === 'paste' && (
                <div className="rounded-3xl bg-white p-3 text-slate-900 shadow-xl ring-4 ring-white/15">
                  <textarea rows={3} aria-label="วางคำ" value={text} onChange={e => setText(e.target.value)} placeholder={'ป้ายชื่อโลหะ ราคา\nยิงเลเซอร์บนไม้'} className="w-full resize-none rounded-xl bg-transparent p-2 text-base placeholder:text-slate-400 focus:outline-none" />
                  <div className="flex justify-end"><button className={`${primary} !rounded-full`} disabled={!text.trim()} onClick={() => { const ws = [...new Set(text.split(/[\n,]/).map(s => s.trim()).filter(Boolean))]; added(t.add(ws.map(w => ({ word: w, src: 'own' as const, intent: guessIntent(w) })))); setText(''); }}><Plus className="size-4" />เพิ่มเข้ารายการติดตาม</button></div>
                </div>
              )}
              {mode === 'csv' && (
                <div className="flex flex-wrap items-center gap-4 rounded-3xl bg-white p-4 pl-5 text-slate-900 shadow-xl ring-4 ring-white/15">
                  <FileUp className="size-6 text-emerald-700" />
                  <p className="min-w-[10rem] flex-1 text-base text-slate-700">ลากไฟล์ Queries.csv มาวาง หรือเลือกไฟล์</p>
                  <button className={`${primary} !rounded-full`} disabled={!!busy} onClick={() => fake('csv')}>{busy === 'csv' ? <Loader2 className="size-4 animate-spin" /> : null}{busy === 'csv' ? 'กำลังอ่านไฟล์…' : 'ลองด้วยไฟล์ตัวอย่าง'}</button>
                </div>
              )}
              {mode === 'ai' && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="sr-only" htmlFor="kw-goal">เป้าหมายของคำ</label>
                  <select id="kw-goal" className={glassSel} value={goal} onChange={e => setGoal(e.target.value)}>{GOALS.map(g => <option key={g}>{g}</option>)}</select>
                  <label className="sr-only" htmlFor="kw-area">พื้นที่ให้บริการ</label>
                  <select id="kw-area" className={glassSel} value={area} onChange={e => setArea(e.target.value)}>{AREAS.map(g => <option key={g}>{g}</option>)}</select>
                  <label className="sr-only" htmlFor="kw-intent">ความตั้งใจของคนค้น</label>
                  <select id="kw-intent" className={glassSel} value={intent} onChange={e => setIntent(e.target.value)}>{INTENT_OPTS.map(g => <option key={g}>{g}</option>)}</select>
                  <button className={`inline-flex h-10 items-center gap-2 rounded-full bg-[#F2A93B] px-5 text-sm font-semibold text-[#0C2A1E] shadow transition hover:brightness-105 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`} disabled={!!busy} onClick={() => fake('ai')}>{busy === 'ai' ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}{busy === 'ai' ? 'AI กำลังคิด…' : 'ให้ AI คิดคำ'}</button>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2.5">
              <SitePicker value={site} onChange={id => { setSite(id); setAiHits([]); }} />
              {mode === 'search' && (
                <div className="flex flex-wrap items-center gap-2">
                  {recent.length > 0 && !loading && compact
                    ? <><span className="inline-flex items-center gap-1.5 text-sm text-white/60"><History className="size-3.5" />ค้นล่าสุด</span>{recent.map(s => <button key={s} onClick={() => search(s)} className={`rounded-full bg-white/10 px-3 py-1 text-sm text-white/90 ring-1 ring-white/20 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white`}>{s}</button>)}</>
                    : <><span className="text-sm text-white/60">ลองค้น</span>{chips.map(c => <button key={c} onClick={() => search(c)} className={`rounded-full bg-white/10 px-3 py-1 text-sm text-white/90 ring-1 ring-white/20 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white`}>{c}</button>)}</>}
                </div>
              )}
            </div>
          </div>

          <div className="hidden flex-col gap-3 lg:flex" aria-label="สถิติโปรเจ็กต์">
            {[
              { k: 'คำที่ติดตาม', v: t.items.length, d: [3, 4, 4, 6, 7, 9, Math.max(10, t.items.length)] },
              { k: 'โอกาสที่พบวันนี้', v: opps, d: [2, 5, 3, 6, 5, 8, Math.max(6, opps)] },
              { k: 'คำง่ายที่ยังไม่ได้ใช้', v: easyFree, d: [6, 5, 6, 4, 5, 3, Math.max(3, easyFree)] },
            ].map(s => (
              <div key={s.k} className="flex items-center justify-between gap-3 rounded-2xl bg-white/10 px-4 py-3.5 ring-1 ring-white/20 backdrop-blur">
                <div><p className="text-xs text-white/70">{s.k}</p><p className="mt-0.5 text-3xl font-bold tabular-nums leading-none">{s.v}</p></div>
                <Spark data={s.d} stroke="#6EE7B7" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── ผลลัพธ์ + แผงขวา ── */}
      <div className="grid gap-6 pb-28 lg:grid-cols-[minmax(0,1fr)_22rem] lg:pb-8">
        <div className="min-w-0">
          {mode === 'search' && loading && (
            <div role="status" aria-live="polite" className="space-y-3">
              <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="size-4 animate-spin text-emerald-700" />กำลังหาคำที่คนค้นเกี่ยวกับ “{seed}”…</p>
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
                  {FILTERS.filter(f => f.id === 'all' || counts[f.id] > 0).map(f => (
                    <button key={f.id} role="tab" aria-selected={filter === f.id} onClick={() => { setFilter(f.id); setLimit(PAGE); }} className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition ${ring} ${filter === f.id ? 'bg-[#0C2A1E] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                      {f.label}<span className={`rounded-full px-1.5 text-xs tabular-nums ${filter === f.id ? 'bg-white/20' : 'bg-white text-slate-500'}`}>{counts[f.id]}</span>
                    </button>
                  ))}
                </div>
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <label className="text-sm text-slate-500" htmlFor="kw-sort">เรียงตาม</label>
                  <select id="kw-sort" value={sort} onChange={e => setSort(e.target.value as Sort)} className={`h-9 rounded-full border border-slate-200 bg-white px-3 text-sm text-slate-700 hover:border-slate-300 ${ring}`}>
                    <option value="opp">โอกาส</option><option value="vol">ปริมาณ</option><option value="diff">ความยาก</option>
                  </select>
                  <button onClick={selectAll} disabled={!selectable.length} className={`inline-flex h-9 items-center gap-1.5 rounded-full bg-[#E6F4EE] px-3.5 text-sm font-medium text-emerald-900 hover:bg-emerald-100 disabled:opacity-40 ${ring}`}><Tick on={allOn} />{allOn ? 'ยกเลิกที่เลือก' : 'เลือกทั้งหมดที่แสดง'}</button>
                </div>
              </div>

              <p className="px-1 text-sm text-slate-500">{mode === 'ai' ? <>AI คิดให้ <b className="text-slate-800">{pool.length} คำ</b></> : <>พบ <b className="text-slate-800">{pool.length} คำ</b> จาก “{asked}”</>} · ตัวเลขเป็นค่าประมาณ</p>

              <div className="@container">
                <div className={`${GRID} @3xl:grid-cols-[3rem_minmax(0,1fr)_7.5rem_8.5rem_5.5rem_6.5rem_2rem] mb-2 hidden px-4 text-xs font-medium text-slate-400 @3xl:grid`} aria-hidden>
                  <span>โอกาส</span><span>คำค้นหา</span><span>ค้น / เดือน</span><span>ความยาก</span><span>แนวโน้ม</span><span /><span />
                </div>
                <ul className="space-y-3">
                  {shown.map(h => <ResultRow key={h.word} h={h} added={t.has(h.word)} chosen={chosen.includes(h.word)} onToggle={() => toggle(h.word)} />)}
                </ul>
                {list.length === 0 && <p className={`${CARD} px-4 py-8 text-center text-sm text-slate-500`}>ไม่มีคำในกลุ่มนี้</p>}
                {list.length > limit && <button className={`mt-3 h-11 w-full rounded-2xl bg-white text-sm font-medium text-emerald-800 ring-1 ring-slate-200 hover:bg-[#E6F4EE] ${ring}`} onClick={() => setLimit(l => l + PAGE)}>ดูอีก {list.length - limit} คำ</button>}
              </div>
            </section>
          )}

          {!loading && !showResults && (
            <section aria-label="คำแนะนำสำหรับคุณ">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                <div>
                  <h2 className="text-lg font-semibold text-[#10231B]">คำแนะนำสำหรับคุณ</h2>
                  <p className="text-sm text-slate-500">คิดจากบริการของ {siteInfo.name} · กด + เพื่อเก็บไว้ติดตาม</p>
                </div>
                <p className="text-xs text-slate-400">คะแนนโอกาส 0–100 · ยิ่งสูงยิ่งน่าเขียน</p>
              </div>
              {sugg.length === 0
                ? <p className={`${CARD} px-4 py-8 text-center text-sm text-slate-500`}>ยังไม่มีบริการให้คิดคำ — เติมข้อมูลธุรกิจก่อน หรือค้นหาคำเองด้านบน</p>
                : <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{sugg.map(h => <SuggestCard key={h.word} h={h} added={t.has(h.word)} onAdd={() => added(t.add([{ word: h.word, src: 'ai', intent: h.intent }]))} />)}</ul>}
            </section>
          )}
        </div>

        <aside className="min-w-0 space-y-4 lg:sticky lg:top-6 lg:self-start" aria-label="แผงข้าง">
          <Basket
            words={chosen}
            onRemove={w => setChosen(c => c.filter(x => x !== w))}
            onClear={() => setChosen([])}
            onGo={addChosen}
            label={<><Plus className="size-4" />เพิ่มเข้ารายการติดตาม</>}
            onSecond={sendChosen}
            secondLabel={<>ส่งไปสร้างบทความ<ArrowRight className="size-4" /></>}
            empty={canPick ? 'กด “เลือก” ที่คำทางซ้าย แล้วเก็บไว้ติดตามทีเดียว' : 'โหมดนี้เพิ่มคำเข้ารายการติดตามได้เลย ไม่ต้องเลือก'}
          />
          <SideCard title="ข้อมูลจาก">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#E6F4EE] text-base font-bold text-emerald-800">{siteInfo.letter}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[#10231B]">{siteInfo.name}</p>
                <p className={`text-xs ${siteInfo.ready < 50 ? 'text-amber-700' : 'text-slate-500'}`}>ข้อมูลธุรกิจ{siteInfo.ready < 50 ? 'ยังน้อย' : 'พร้อมใช้'}</p>
              </div>
              <Ring v={siteInfo.ready} size={46} stroke={5} tone={siteInfo.ready < 50 ? 'amber' : 'green'} />
            </div>
            <Link to="/design/knowledge/1" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-emerald-800 hover:underline">{siteInfo.ready < 50 ? 'เติมข้อมูลธุรกิจให้ AI เขียนตรงขึ้น' : 'ดูข้อมูลธุรกิจ'}<ArrowRight className="size-4" /></Link>
          </SideCard>
          {showResults ? (
            <SideCard title="สรุปผลค้นหา">
              <div className="flex items-center gap-4">
                <Donut parts={[{ n: split[0], color: '#10B981', label: 'ง่าย' }, { n: split[1], color: '#FBBF24', label: 'ปานกลาง' }, { n: split[2], color: '#F43F5E', label: 'ยาก' }]} />
                <ul className="flex-1 space-y-1.5 text-sm">
                  {[['ง่าย', 'bg-emerald-500', split[0]], ['ปานกลาง', 'bg-amber-400', split[1]], ['ยาก', 'bg-rose-500', split[2]]].map(([l, c, n]) => (
                    <li key={l as string} className="flex items-center gap-2"><span className={`size-2.5 rounded-full ${c}`} /><span className="text-slate-600">{l}</span><b className="ml-auto tabular-nums text-[#10231B]">{n}</b></li>
                  ))}
                </ul>
              </div>
              <dl className="mt-3 border-t border-slate-100 pt-2"><Stat k="พบทั้งหมด" v={`${pool.length} คำ`} /><Stat k="ค้นเฉลี่ยต่อเดือน" v={avgVol.toLocaleString()} /></dl>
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
        </aside>

        {chosen.length > 0 && canPick && (
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 shadow-[0_-8px_24px_-16px_rgb(0_0_0/0.3)] backdrop-blur lg:hidden">
            <div className="flex flex-wrap items-center gap-4 px-4 py-3 sm:px-6">
              <span className="font-semibold text-[#10231B]">เลือก {chosen.length} คำ</span>
              <button className={`ml-auto rounded text-sm text-slate-500 underline ${ring}`} onClick={() => setChosen([])}>ล้าง</button>
              <button className={primary} onClick={addChosen}><Plus className="size-4" />เพิ่มเข้ารายการติดตาม</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────── คำที่ติดตาม (บันไดอันดับ) ───────── */
const LROW = 'grid grid-cols-[1.5rem_3.5rem_minmax(0,1fr)_2rem] @2xl:grid-cols-[1.5rem_3.5rem_minmax(0,1fr)_12rem_4.5rem_2rem] items-center gap-x-4';
const moveOf = (w: string) => (hash(w + 'm') % 9) - 3;

function Ladder({ t, goFind }: { t: Tracked; goFind: () => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [skip, setSkip] = useState(true);
  const bands: { id: string; title: string; hint: string; dot: string; of: (i: Kw) => boolean }[] = [
    { id: 'a', title: 'ใกล้หน้าแรก', hint: 'อันดับ 4–10 · ดันอีกนิดก็ขึ้นหน้าแรก', dot: 'bg-emerald-500', of: i => i.pos !== undefined && i.pos <= 10 },
    { id: 'b', title: 'หน้าสอง', hint: 'อันดับ 11–20 · เขียนเสริมให้ขึ้น', dot: 'bg-amber-400', of: i => i.pos !== undefined && i.pos > 10 },
    { id: 'c', title: 'ยังไม่มีข้อมูลอันดับ', hint: 'คำจาก AI หรือที่คุณเพิ่มเอง', dot: 'bg-slate-300', of: i => i.pos === undefined },
  ];
  const dup = picked.filter(w => clashOf(w)).length;
  const sendList = picked.filter(w => !(skip && clashOf(w)));
  const doSend = () => { t.send(sendList); setPicked([]); };

  if (!t.items.length) {
    return (
      <div className={`${CARD} flex flex-col items-center gap-2 px-6 py-20 text-center`}>
        <Mascot pose="think" className="w-20" />
        <h2 className="text-lg font-bold text-[#10231B]">ยังไม่มีคำที่ติดตาม</h2>
        <p className="max-w-md text-sm text-slate-500">คำที่เลือกจากการค้นหาจะมารวมกันที่นี่ แล้วจัดตามอันดับให้เห็นว่าคำไหนใกล้หน้าแรก</p>
        <button className={`${primary} mt-3 !rounded-full`} onClick={goFind}><Search className="size-4" />ไปค้นหาคำแรก</button>
      </div>
    );
  }
  const near = t.items.filter(i => i.pos !== undefined && i.pos <= 10).length;
  const second = t.items.filter(i => i.pos !== undefined && i.pos > 10).length;
  const nSent = t.items.filter(i => i.sent).length;
  const dupNote = dup > 0 ? (
    <label className="mt-3 flex items-center gap-2 text-sm text-amber-800"><input type="checkbox" className="size-4 accent-[#F2A93B]" checked={skip} onChange={e => setSkip(e.target.checked)} />ข้าม {dup} คำที่มีบทความแล้ว</label>
  ) : null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { k: 'ทั้งหมด', v: t.items.length, c: 'text-[#10231B]', bar: 'bg-slate-300' },
          { k: 'ใกล้หน้าแรก', v: near, c: 'text-emerald-700', bar: 'bg-emerald-500' },
          { k: 'หน้าสอง', v: second, c: 'text-amber-700', bar: 'bg-amber-400' },
          { k: 'ส่งไปสร้างบทความแล้ว', v: nSent, c: 'text-[#10231B]', bar: 'bg-[#0B8A62]' },
        ].map(s => (
          <div key={s.k} className={`${CARD} relative overflow-hidden p-4`}>
            <span aria-hidden className={`absolute inset-x-0 top-0 h-1 ${s.bar}`} />
            <p className="text-sm text-slate-500">{s.k}</p>
            <p className={`mt-1 text-3xl font-bold tabular-nums ${s.c}`}>{s.v}<span className="ml-1 text-sm font-normal text-slate-400">คำ</span></p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 pb-28 lg:grid-cols-[minmax(0,1fr)_22rem] lg:pb-8">
        <div className="min-w-0 space-y-7">
          {t.sent !== null && (
            <p className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#E6F4EE] px-4 py-3 text-sm text-emerald-900" role="status"><Check className="size-4" />ส่ง {t.sent} คำไปสร้างบทความแล้ว (ยังไม่เริ่มเขียน)<Link to="/design/queue/1" className="ml-auto font-semibold underline">ไปสร้างบทความ →</Link><button aria-label="ปิด" onClick={() => t.setSent(null)}><X className="size-4" /></button></p>
          )}
          <div className="@container space-y-7">
            {bands.map(b => {
              const list = t.items.filter(b.of).sort((a, z) => (a.pos ?? 99) - (z.pos ?? 99));
              if (!list.length) return null;
              return (
                <section key={b.id} aria-label={b.title}>
                  <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
                    <span className={`size-2.5 rounded-full ${b.dot}`} aria-hidden />
                    <h2 className="text-lg font-semibold text-[#10231B]">{b.title}</h2>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-600">{list.length}</span>
                    <p className="text-sm text-slate-400">{b.hint}</p>
                  </div>
                  <ul className="space-y-3">
                    {list.map(r => {
                      const on = picked.includes(r.word);
                      const clash = clashOf(r.word);
                      const mv = r.pos !== undefined ? moveOf(r.word) : 0;
                      const chip = r.pos === undefined ? 'bg-slate-50 text-slate-400' : r.pos <= 10 ? 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200' : 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200';
                      return (
                        <li key={r.word} className={`${LROW} min-h-[72px] rounded-2xl px-4 py-3 ring-1 transition duration-150 hover:-translate-y-px hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none ${on ? 'bg-[#F0F9F4] ring-emerald-300' : 'bg-white ring-slate-200'}`}>
                          <button className={`rounded-md ${ring}`} role="checkbox" aria-checked={on} aria-label={`เลือก ${r.word}`} disabled={r.sent} onClick={() => setPicked(p => (p.includes(r.word) ? p.filter(x => x !== r.word) : [...p, r.word]))}>{r.sent ? <Check className="size-5 text-emerald-700" /> : <Tick on={on} />}</button>
                          <div className={`flex h-12 w-14 flex-col items-center justify-center rounded-xl ${chip}`} title={r.pos !== undefined ? `อันดับเฉลี่ย ${r.pos.toFixed(1)}` : 'ยังไม่มีอันดับ'}>
                            <span className="text-[10px] leading-none opacity-70">อันดับ</span>
                            <span className="text-base font-bold leading-tight tabular-nums">{r.pos !== undefined ? r.pos.toFixed(1) : '—'}</span>
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[15px] font-semibold text-[#10231B]">{r.word}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                              <IntentBadge intent={r.intent} />
                              {clash && <Link to="/design/articles/1" className="text-xs font-medium text-amber-700 underline">มีบทความแล้ว</Link>}
                              {r.sent && <Link to="/design/queue/1" className="text-xs font-medium text-emerald-800 underline">ส่งไปสร้างบทความแล้ว</Link>}
                            </div>
                          </div>
                          {r.pos !== undefined ? (
                            <div className="hidden @2xl:block" title={`อันดับ ${r.pos.toFixed(1)} · เห็น ${r.imp} · คลิก ${r.clicks}`}>
                              <div className="flex justify-between text-xs text-slate-500"><span>เห็น {r.imp?.toLocaleString()}</span><span>คลิก {r.clicks}</span></div>
                              <span className="relative mt-2 block h-1.5 rounded-full bg-slate-100"><span className="absolute inset-y-0 left-0 w-[31%] rounded-l-full bg-emerald-100" /><span className={`absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow ${r.pos <= 10 ? 'bg-[#0B8A62]' : 'bg-slate-400'}`} style={{ left: `${(Math.min(r.pos, 30) - 1) / 29 * 100}%` }} /></span>
                            </div>
                          ) : <span className="hidden text-xs text-slate-400 @2xl:block">ยังไม่มีข้อมูลอันดับ</span>}
                          <span className={`hidden items-center justify-center gap-0.5 rounded-full px-2 py-1 text-xs font-semibold tabular-nums @2xl:inline-flex ${r.pos === undefined || mv === 0 ? 'text-slate-400' : mv > 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600'}`} title="เทียบกับสัปดาห์ก่อน">
                            {r.pos === undefined || mv === 0 ? '–' : mv > 0 ? <><ArrowUp className="size-3.5" />{mv}</> : <><ArrowDown className="size-3.5" />{-mv}</>}
                          </span>
                          <button className={`grid size-8 place-items-center rounded-full text-slate-300 hover:bg-slate-100 hover:text-slate-700 ${ring}`} aria-label={`เอา ${r.word} ออก`} onClick={() => { t.remove(r.word); setPicked(p => p.filter(x => x !== r.word)); }}><X className="size-4" /></button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>

        <aside className="min-w-0 space-y-4 lg:sticky lg:top-6 lg:self-start" aria-label="แผงข้าง">
          <Basket
            words={picked}
            onRemove={w => setPicked(p => p.filter(x => x !== w))}
            onClear={() => setPicked([])}
            onGo={doSend}
            label={<>ส่งไปสร้างบทความ<ArrowRight className="size-4" /></>}
            empty="ติ๊กคำทางซ้ายเพื่อส่งไปสร้างบทความทีละหลายคำ"
            extra={dupNote}
          />
          <SideCard title="ขั้นต่อไป (เลือกทำเมื่อพร้อม)">
            <ul className="space-y-1 text-sm">
              <li><button onClick={goFind} className={`w-full rounded-lg px-2 py-2 text-left text-emerald-800 hover:bg-[#E6F4EE] ${ring}`}>← ค้นหาคำเพิ่ม</button></li>
              <li><Link to="/design/topical-map/1" className="block rounded-lg px-2 py-2 text-emerald-800 hover:bg-[#E6F4EE]">ดู Topical Map</Link></li>
              <li><Link to="/design/queue/1" className="block rounded-lg px-2 py-2 text-emerald-800 hover:bg-[#E6F4EE]">ไปสร้างบทความ →</Link></li>
            </ul>
          </SideCard>
        </aside>

        {picked.length > 0 && (
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 shadow-[0_-8px_24px_-16px_rgb(0_0_0/0.3)] backdrop-blur lg:hidden">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 sm:px-6">
              <span className="font-semibold text-[#10231B]">เลือก {picked.length} คำ</span>
              {dup > 0 && <label className="flex items-center gap-2 text-sm text-amber-800"><input type="checkbox" className="size-4 accent-[#F2A93B]" checked={skip} onChange={e => setSkip(e.target.checked)} />ข้าม {dup} คำที่มีบทความแล้ว</label>}
              <button className={`ml-auto rounded text-sm text-slate-500 underline ${ring}`} onClick={() => setPicked([])}>ล้าง</button>
              <button className={primary} onClick={doSend}>ส่งไปสร้างบทความ<ArrowRight className="size-4" /></button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────── หน้า ───────── */
function KeywordsPage() {
  const t = useTracked('work');
  const [demo, setDemo] = useState<'empty' | 'work'>('work');
  const [view, setView] = useState<'find' | 'tracked'>('find');
  const [flash, setFlash] = useState('');
  const n = t.items.length;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="min-w-0 truncate text-sm text-slate-500"><span className="font-semibold text-slate-700">{MOCK.project}</span> · {MOCK.domain}</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <div className="inline-flex gap-0.5 rounded-full bg-white p-1 ring-1 ring-slate-200" role="tablist" aria-label="มุมมอง">
            {([['find', 'ค้นหาคำ'], ['tracked', `คำที่ติดตาม ${n}`]] as const).map(([v, l]) => (
              <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`h-8 rounded-full px-4 text-sm font-medium transition ${ring} ${view === v ? 'bg-[#0B8A62] text-white' : 'text-slate-600 hover:text-slate-900'}`}>{l}</button>
            ))}
          </div>
          <Link to="/design/topical-map/1" className="text-slate-500 hover:text-emerald-800 hover:underline">Topical Map</Link>
          <Link to="/design/queue/1" className={quiet}>สร้างบทความ<ArrowRight className="size-4" /></Link>
        </div>
      </header>

      {flash && <p className="flex items-center gap-2 rounded-2xl bg-[#E6F4EE] px-4 py-2.5 text-sm text-emerald-900" role="status"><Check className="size-4" />{flash}<button className="ml-auto font-semibold underline" onClick={() => { setView('tracked'); setFlash(''); }}>ดูรายการ</button><button aria-label="ปิด" onClick={() => setFlash('')}><X className="size-4" /></button></p>}

      {view === 'find'
        ? <Finder t={t} onFlash={setFlash} openTracked={() => setView('tracked')} />
        : (
          <>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#10231B]">คำที่ติดตาม</h1>
              <p className="mt-1 text-sm text-slate-500">จัดตามอันดับใน Google — เห็นว่าคำไหนใกล้หน้าแรก แล้วส่งไปสร้างบทความได้ทีละหลายคำ</p>
            </div>
            <Ladder t={t} goFind={() => setView('find')} />
          </>
        )}

      <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-xs text-slate-400">
        ตัวอย่างสถานะ
        {([['empty', 'ใช้ครั้งแรก'], ['work', 'มีคำแล้ว']] as const).map(([v, l]) => (
          <button key={v} className={`rounded-full px-3 py-1 ${ring} ${demo === v ? 'bg-slate-200 text-slate-700' : 'hover:text-slate-700'}`} onClick={() => { setDemo(v); t.reset(v); setView('find'); setFlash(''); }}>{l}</button>
        ))}
      </div>
    </div>
  );
}

export const variants: ComponentType[] = [KeywordsPage];
