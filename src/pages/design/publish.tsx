// ดีไซน์หน้า "เผยแพร่": ปฏิทิน + การ์ดรูปปกบทความ (รูปปกเป็นภาพหลัก ชื่อเป็นตัวเล็กด้านล่าง) ข้อมูลจำลอง ไม่เรียกระบบจริง
import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, ExternalLink, FileText, GlassWater, Globe, ImagePlus, Layers, ListChecks, Loader2, MousePointerClick, RotateCw, Search, Shapes, Sparkles, Stamp, Undo2, X, type LucideIcon } from 'lucide-react';
import Mascot from '@/components/Mascot';
import { MOCK, NextCta } from './kit';
import { field, panel, primary, quiet, segment, segmentItem } from '@/lib/ui';

export const styles: string[] = ['ปฏิทิน + การ์ดรูปปก'];

// ───────── ข้อมูลและตัวช่วย ─────────
const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const MS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const DOW_MON = ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'];
const DOW_BY_DAY = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const DOW_ORDER = [1, 2, 3, 4, 5, 6, 0];
const TODAY = new Date(2026, 11, 18);
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dkey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const fromKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m, d); };
const fmt = (d: Date) => `${d.getDate()} ${MS[d.getMonth()]}`;

type Kind = 'ready' | 'draft' | 'published';
interface Item { id: string; title: string; keyword: string; score: number; words: number; kind: Kind; tag: string; note?: string; cover: boolean }

// ภาพปกจำลอง: ไล่สี + ไอคอน + ลวดลายวงกลม ไม่ใช้ภาพจากภายนอก
const TAGS: Record<string, { icon: LucideIcon; from: string; to: string }> = {
  logo: { icon: Stamp, from: '#0B8A62', to: '#0C2A1E' },
  deep: { icon: Layers, from: '#2F6DB5', to: '#142B4D' },
  acrylic: { icon: Shapes, from: '#8B5CC9', to: '#3A1F66' },
  steel: { icon: GlassWater, from: '#D98A1E', to: '#6B3D0A' },
};
const COVER_VAR: Record<string, { angle: number; cx: number; cy: number; r: number }> = {
  a5: { angle: 135, cx: 82, cy: 20, r: 38 }, a2: { angle: 160, cx: 18, cy: 78, r: 44 }, a4: { angle: 120, cx: 70, cy: 80, r: 36 },
  a6: { angle: 150, cx: 20, cy: 25, r: 40 }, a7: { angle: 110, cx: 85, cy: 70, r: 42 }, a8: { angle: 145, cx: 30, cy: 70, r: 34 },
  a9: { angle: 125, cx: 78, cy: 28, r: 40 }, a1: { angle: 165, cx: 22, cy: 30, r: 46 },
};
const ALL: Item[] = [
  { id: 'a5', title: 'เลเซอร์ต่างจากสกรีนอย่างไร เลือกแบบไหนดี', keyword: 'เลเซอร์ต่างจากสกรีนอย่างไร', score: 88, words: 1720, kind: 'ready', tag: 'logo', cover: true },
  { id: 'a2', title: 'ราคายิงเลเซอร์โลโก้ คิดจากอะไรบ้าง', keyword: 'ยิงเลเซอร์โลโก้ ราคา', score: 86, words: 1620, kind: 'ready', tag: 'logo', cover: true },
  { id: 'a4', title: 'งานกัดลึกคืออะไร เหมาะกับงานแบบไหน', keyword: 'งานกัดลึก คืออะไร', score: 81, words: 1400, kind: 'ready', tag: 'deep', cover: true },
  { id: 'a6', title: 'ยิงเลเซอร์บนแก้วสแตนเลสได้ไหม', keyword: 'เลเซอร์แก้วสแตนเลส', score: 79, words: 1310, kind: 'ready', tag: 'steel', cover: false },
  { id: 'a7', title: 'ตัดอะคริลิกด้วยเลเซอร์ ความหนาเท่าไรดี', keyword: 'ตัดอะคริลิกเลเซอร์', score: 84, words: 1540, kind: 'ready', tag: 'acrylic', cover: true },
  { id: 'a8', title: 'ยิงเลเซอร์โลโก้ เชียงใหม่ รับงานชิ้นเดียว', keyword: 'ยิงเลเซอร์โลโก้ เชียงใหม่', score: 68, words: 1100, kind: 'draft', tag: 'logo', note: 'ยังไม่ได้อนุมัติ', cover: true },
  { id: 'a9', title: 'ลายกัดลึกบนโลหะ ลึกได้กี่มิลลิเมตร', keyword: 'กัดลึกโลหะ', score: 59, words: 860, kind: 'draft', tag: 'deep', note: 'ยังไม่ได้อนุมัติ', cover: false },
  { id: 'a1', title: 'ยิงเลเซอร์โลโก้บนสแตนเลส ต้องรู้อะไรก่อนสั่งงาน', keyword: 'ยิงเลเซอร์โลโก้', score: 92, words: 1850, kind: 'published', tag: 'steel', note: 'ลงแล้ว 10 ธ.ค.', cover: true },
];
const byId = (id: string) => ALL.find(a => a.id === id)!;
const kindText = (a: Item, scheduled: boolean) => (scheduled ? 'ตั้งวันแล้ว' : a.kind === 'ready' ? 'พร้อมลง' : a.kind === 'draft' ? 'ฉบับร่าง · ยังไม่อนุมัติ' : a.note ?? 'ลงแล้ว');

// รูปปกจำลอง (ใช้ทั้งในการ์ดและในช่องปฏิทิน)
function Cover({ item, has, iconSize = 'size-9', busy }: { item: Item; has: boolean; iconSize?: string; busy?: boolean }) {
  const t = TAGS[item.tag];
  const v = COVER_VAR[item.id] ?? COVER_VAR.a5;
  if (!has) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-slate-100 text-slate-500" style={{ backgroundImage: 'repeating-linear-gradient(135deg, transparent 0 10px, rgba(148,163,184,.14) 10px 11px)' }}>
        {busy ? <Loader2 className="size-5 motion-safe:animate-spin" /> : <ImagePlus className="size-5" />}
        <span className="text-xs font-medium">{busy ? 'กำลังสร้างรูปปก…' : 'ยังไม่มีรูปปก'}</span>
      </div>
    );
  }
  const Icon = t.icon;
  return (
    <div className="relative h-full w-full overflow-hidden" style={{ background: `linear-gradient(${v.angle}deg, ${t.from}, ${t.to})` }} aria-hidden>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 56" preserveAspectRatio="xMidYMid slice">
        <circle cx={v.cx} cy={v.cy * 0.56} r={v.r} fill="#fff" fillOpacity=".10" />
        <circle cx={v.cx} cy={v.cy * 0.56} r={v.r * 0.6} fill="#fff" fillOpacity=".10" />
        <path d={`M0 ${40 + (v.angle % 7)} Q 30 ${30 + (v.cx % 9)} 60 ${42} T 100 ${34 + (v.cy % 8)} V56 H0Z`} fill="#000" fillOpacity=".16" />
      </svg>
      <Icon className={`absolute left-1/2 top-1/2 ${iconSize} -translate-x-1/2 -translate-y-1/2 text-white/90 drop-shadow`} strokeWidth={1.6} />
    </div>
  );
}

type Mode = 'review' | 'auto';
type Status = 'waiting' | 'publishing' | 'done' | 'failed';
interface Job { id: string; title: string; date: Date; time: string; status: Status; mode: Mode }

const SEED: Job[] = [
  { id: 'j1', title: 'ยิงเลเซอร์โลโก้บนสแตนเลส ต้องรู้อะไรก่อนสั่งงาน', date: new Date(2026, 11, 10), time: '09:00', status: 'done', mode: 'auto' },
  { id: 'j2', title: 'ตัดอะคริลิกกับเลเซอร์ ต่างกับตัดมือยังไง', date: new Date(2026, 11, 12), time: '09:00', status: 'done', mode: 'review' },
  { id: 'j3', title: 'ป้ายชื่อสแตนเลสสั่งทำกี่วันได้', date: new Date(2026, 11, 15), time: '09:00', status: 'failed', mode: 'auto' },
  { id: 'j4', title: 'ของที่ระลึกยิงเลเซอร์ สั่งขั้นต่ำกี่ชิ้น', date: new Date(2026, 11, 18), time: '09:00', status: 'publishing', mode: 'auto' },
];

const STATUS_UI: Record<Status, { text: string; cls: string }> = {
  waiting: { text: 'รอลงเว็บ', cls: 'bg-slate-100 text-slate-700' },
  publishing: { text: 'กำลังลง', cls: 'bg-amber-100 text-amber-800' },
  done: { text: 'ลงแล้ว', cls: 'bg-emerald-100 text-emerald-800' },
  failed: { text: 'ลงไม่สำเร็จ', cls: 'bg-rose-100 text-rose-700' },
};

function useJobs() {
  const [jobs, setJobs] = useState<Job[]>(SEED);
  const timers = useRef<number[]>([]);
  useEffect(() => {
    const t = window.setTimeout(() => setJobs(js => js.map(j => (j.id === 'j4' && j.status === 'publishing' ? { ...j, status: 'done' } : j))), 3500);
    const list = timers.current;
    return () => { window.clearTimeout(t); list.forEach(window.clearTimeout); };
  }, []);
  const retry = (id: string) => {
    setJobs(js => js.map(j => (j.id === id ? { ...j, status: 'publishing' } : j)));
    timers.current.push(window.setTimeout(() => setJobs(js => js.map(j => (j.id === id ? { ...j, status: 'done' } : j))), 1800));
  };
  const add = (more: Job[]) => setJobs(js => [...js, ...more]);
  return { jobs, retry, add };
}

function StatusBadge({ status }: { status: Status }) {
  const s = STATUS_UI[status];
  return (
    <span className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold ${s.cls}`}>
      {status === 'publishing' && <Loader2 className="size-3.5 motion-safe:animate-spin" />}
      {status === 'done' && <Check className="size-3.5" />}
      {status === 'failed' && <AlertCircle className="size-3.5" />}
      {s.text}
    </span>
  );
}

function JobsList({ jobs, onRetry, onClose }: { jobs: Job[]; onRetry: (id: string) => void; onClose?: () => void }) {
  const sorted = useMemo(() => [...jobs].sort((a, b) => a.date.getTime() - b.date.getTime()), [jobs]);
  return (
    <div className={`${panel} divide-y divide-slate-100`}>
      {sorted.map(j => (
        <div key={j.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5">
          <div className="w-20 shrink-0 text-sm font-semibold text-[#10231B]">{fmt(j.date)}<span className="block text-xs font-normal text-slate-500">{j.time} น.</span></div>
          <div className="min-w-0 flex-1 basis-56">
            <p className="text-sm font-medium text-[#10231B]">{j.title}</p>
            {j.status === 'waiting' && <p className="text-xs text-slate-500">{j.mode === 'review' ? 'รอให้คุณกดอนุมัติก่อนลง' : 'ลงให้อัตโนมัติ'}</p>}
            {j.status === 'failed' && <p className="text-xs text-rose-600">เชื่อมเว็บไม่ติดตอนลง ลองใหม่ได้เลย</p>}
          </div>
          <StatusBadge status={j.status} />
          {j.status === 'failed' && <button onClick={() => onRetry(j.id)} className={quiet}><RotateCw className="size-4" />ลงอีกครั้ง</button>}
        </div>
      ))}
      {onClose && <div className="px-5 py-3 text-right"><button onClick={onClose} className="text-sm font-semibold text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-600">กลับไปตั้งเวลา</button></div>}
    </div>
  );
}

function Success({ title, lines, action, onAction }: { title: string; lines: string[]; action: string; onAction: () => void }) {
  return (
    <div className="mx-auto max-w-xl space-y-6 py-6 text-center text-[#10231B]">
      <Mascot pose="cheer" className="mx-auto h-40 motion-safe:animate-[pulse_2.4s_ease-in-out_1]" />
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        <ul className="mx-auto mt-3 max-w-sm space-y-1.5 text-left text-base text-slate-600">
          {lines.map(l => <li key={l} className="flex gap-2"><Check className="mt-1 size-4 shrink-0 text-[#0B8A62]" />{l}</li>)}
        </ul>
      </div>
      <button onClick={onAction} className={primary}>{action}</button>
      <div className="mx-auto max-w-sm space-y-2 pt-4 text-left">
        <p className="text-sm text-slate-500">ถ้าสนใจ (ไม่ทำก็ได้)</p>
        <NextCta current="publish" />
      </div>
    </div>
  );
}

function Empty({ onBack }: { onBack: () => void }) {
  return (
    <div className="mx-auto max-w-md py-12 text-center">
      <Mascot pose="sit" className="mx-auto h-36" />
      <h2 className="mt-4 text-xl font-bold text-[#10231B]">ยังไม่มีบทความที่พร้อมลงเว็บ</h2>
      <p className="mt-2 text-slate-600">บทความที่คุณกดอนุมัติแล้วจะมาอยู่ที่นี่ แล้วค่อยเลือกวันลงได้</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/articles" className={primary}>ไปอ่านและอนุมัติบทความ</Link>
        <button onClick={onBack} className={quiet}>กลับไปดูตัวอย่างที่มีบทความ</button>
      </div>
    </div>
  );
}

function ModeSwitch({ mode, setMode }: { mode: Mode; setMode: (m: Mode) => void }) {
  return (
    <div className={segment} role="group" aria-label="วิธีลงเว็บ">
      <button onClick={() => setMode('review')} aria-pressed={mode === 'review'} className={segmentItem(mode === 'review')}>ให้ฉันดูก่อนลง</button>
      <button onClick={() => setMode('auto')} aria-pressed={mode === 'auto'} className={segmentItem(mode === 'auto')}>ลงให้เลย</button>
    </div>
  );
}

const modeWord = (m: Mode) => (m === 'review' ? 'จะแจ้งให้คุณกดอนุมัติก่อนลงทุกบทความ' : 'ระบบลงให้เองตามเวลา ไม่ต้องรอ');

// ───────── หน้าหลัก ─────────
type Filter = 'all' | 'ready' | 'draft';

function CalendarPicker() {
  const { jobs, retry, add } = useJobs();
  const [empty, setEmpty] = useState(false);
  const [view, setView] = useState({ y: 2026, m: 11 });
  const [tab, setTab] = useState<'cal' | 'list'>('cal');
  const [placed, setPlaced] = useState<Record<string, string>>({}); // วัน -> id บทความ
  const [history, setHistory] = useState<{ placed: Record<string, string>; label: string }[]>([]);
  const [checked, setChecked] = useState<string[]>(['a5', 'a2']);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [gap, setGap] = useState(1);
  const [hover, setHover] = useState<string | null>(null);
  const [inCal, setInCal] = useState(false);
  const [mode, setMode] = useState<Mode>('review');
  const [time, setTime] = useState('09:00');
  const [autoOpen, setAutoOpen] = useState(false);
  const [days, setDays] = useState<number[]>([1, 4]);
  const [done, setDone] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [covers, setCovers] = useState<Record<string, boolean>>(() => Object.fromEntries(ALL.map(a => [a.id, a.cover])));
  const [making, setMaking] = useState<string[]>([]);
  const pill = useRef<HTMLDivElement>(null);
  const coverTimers = useRef<number[]>([]);

  useEffect(() => { const l = coverTimers.current; return () => l.forEach(window.clearTimeout); }, []);

  const items = empty ? [] : ALL;
  const dateOf = useMemo(() => { const m: Record<string, string> = {}; Object.entries(placed).forEach(([k, id]) => { m[id] = k; }); return m; }, [placed]);
  const jobsByDay = useMemo(() => { const m: Record<string, Job> = {}; jobs.forEach(j => { m[dkey(j.date)] = j; }); return m; }, [jobs]);
  const selected = checked.filter(id => !dateOf[id] && byId(id).kind === 'ready');
  const readyLeft = items.filter(a => a.kind === 'ready' && !dateOf[a.id]);
  const counts = { all: items.length, ready: items.filter(a => a.kind === 'ready').length, draft: items.filter(a => a.kind === 'draft').length };
  const shown = items.filter(a => (filter === 'all' || a.kind === filter) && (!q.trim() || (a.title + a.keyword).includes(q.trim())));
  const selectable = shown.filter(a => a.kind === 'ready' && !dateOf[a.id]);
  const allOn = selectable.length > 0 && selectable.every(a => selected.includes(a.id));
  const n = Object.keys(placed).length;

  // วางบทความที่เลือกเรียงต่อกันตั้งแต่วันที่กำหนด ข้ามวันที่เต็มและวันที่ผ่านไปแล้ว
  const plan = (ids: string[], start: Date, from: Record<string, string> = placed) => {
    const out: Record<string, string> = {};
    let d = start;
    for (const id of ids) {
      let guard = 0;
      while ((d < TODAY || from[dkey(d)] || out[dkey(d)] || jobsByDay[dkey(d)]) && guard++ < 400) d = addDays(d, 1);
      out[dkey(d)] = id;
      d = addDays(d, gap);
    }
    return out;
  };
  const commit = (next: Record<string, string>, label: string) => {
    setHistory(h => [...h.slice(-9), { placed, label }]);
    setPlaced(next);
    setToast(label);
  };
  const place = (ids: string[], start: Date) => {
    if (ids.length === 0) return;
    const add1 = plan(ids, start);
    commit({ ...placed, ...add1 }, `วาง ${ids.length} บทความแล้ว`);
    setChecked(c => c.filter(id => !ids.includes(id)));
    const f = fromKey(Object.keys(add1).sort((a, b) => fromKey(a).getTime() - fromKey(b).getTime())[0]);
    setView({ y: f.getFullYear(), m: f.getMonth() });
  };
  const onDay = (d: Date) => {
    const k = dkey(d);
    if (placed[k]) { const id = placed[k]; const nx = { ...placed }; delete nx[k]; commit(nx, 'เอาบทความออกจากวันนี้แล้ว'); setChecked(c => (c.includes(id) ? c : [...c, id])); return; }
    if (d < TODAY || jobsByDay[k]) return;
    place(selected, d);
  };
  const unschedule = (id: string) => {
    const nx = { ...placed };
    Object.keys(nx).forEach(k => { if (nx[k] === id) delete nx[k]; });
    commit(nx, 'เอาออกจากปฏิทินแล้ว');
  };
  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    setPlaced(last.placed);
    setHistory(h => h.slice(0, -1));
    setToast('ย้อนกลับแล้ว');
  };
  const toggle = (id: string) => setChecked(c => (c.includes(id) ? c.filter(x => x !== id) : [...c, id]));
  const makeCover = (id: string) => {
    if (making.includes(id)) return;
    setMaking(m => [...m, id]);
    coverTimers.current.push(window.setTimeout(() => {
      setCovers(c => ({ ...c, [id]: true }));
      setMaking(m => m.filter(x => x !== id));
      setToast('สร้างรูปปกให้แล้ว');
    }, 1400));
  };
  const autoFill = () => {
    const ids = selected.length ? selected : readyLeft.map(a => a.id);
    const next = { ...placed };
    const queue = [...ids];
    let first: Date | null = null;
    for (let i = 1; i <= 120 && queue.length; i++) {
      const d = addDays(TODAY, i);
      const k = dkey(d);
      if (days.includes(d.getDay()) && !next[k] && !jobsByDay[k]) { next[k] = queue.shift()!; if (!first) first = d; }
    }
    commit(next, `จัดวันให้ ${ids.length - queue.length} บทความแล้ว`);
    setChecked(c => c.filter(id => !ids.includes(id)));
    setAutoOpen(false);
    if (first) setView({ y: first.getFullYear(), m: first.getMonth() });
  };
  const confirm = () => {
    add(Object.entries(placed).map(([k, id]) => ({ id: `n-${id}`, title: byId(id).title, date: fromKey(k), time, status: 'waiting' as const, mode })));
    setDone(true);
  };

  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 3500); return () => window.clearTimeout(t); }, [toast]);

  if (done) return <Success title="ตั้งวันลงเว็บเรียบร้อย" lines={[`${n} บทความ ลงเวลา ${time} น.`, modeWord(mode)]} action="ดูรายการที่ตั้งไว้" onAction={() => { setDone(false); setPlaced({}); setHistory([]); setTab('list'); }} />;
  if (empty) return <Empty onBack={() => setEmpty(false)} />;

  const first = new Date(view.y, view.m, 1);
  const lead = (first.getDay() + 6) % 7;
  const count = new Date(view.y, view.m + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => new Date(view.y, view.m, i + 1))];
  const move = (k: number) => setView(v => { const d = new Date(v.y, v.m + k, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const preview = hover && selected.length ? plan(selected, fromKey(hover)) : {};
  const holding = selected.length > 0;
  const nextFree = () => addDays(TODAY, 1);

  return (
    <div className="space-y-5 pb-28 text-[#10231B]">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">เลือกวันลงเว็บ</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-base text-slate-600"><Globe className="size-4 shrink-0 text-slate-400" />เลือกบทความจากรูปปกทางซ้าย แล้วคลิกหรือลากไปวางบนวันที่ในปฏิทิน · <b className="font-semibold text-[#10231B]">{MOCK.project}</b> <span className="text-slate-500">({MOCK.domain})</span></p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/articles" className={quiet}><FileText className="size-4" />ไปหน้าบทความ</Link>
          <div className={segment} role="group" aria-label="มุมมอง">
            <button onClick={() => setTab('cal')} aria-pressed={tab === 'cal'} className={segmentItem(tab === 'cal')}>ปฏิทิน</button>
            <button onClick={() => setTab('list')} aria-pressed={tab === 'list'} className={segmentItem(tab === 'list')}><ListChecks className="mr-1 inline size-4" />ที่ตั้งไว้แล้ว {jobs.length}</button>
          </div>
        </div>
      </header>

      {tab === 'list' ? <JobsList jobs={jobs} onRetry={retry} onClose={() => setTab('cal')} /> : (
        <div className="grid gap-5 lg:grid-cols-[28rem_1fr] xl:grid-cols-[34rem_1fr]">
          {/* ───── การ์ดรูปปกบทความ ───── */}
          <section aria-label="เลือกบทความที่จะลง" className={`${panel} flex min-h-0 flex-col lg:max-h-[calc(100vh-11rem)] lg:sticky lg:top-4`}
            onKeyDown={e => { if (e.key === 'Escape' && checked.length) setChecked([]); }}>
            <div className="space-y-3 border-b border-slate-100 p-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold">บทความของคุณ <span className="font-normal text-slate-500">{counts.all} บทความ</span></h2>
                <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                  <input type="checkbox" checked={allOn} disabled={selectable.length === 0}
                    onChange={() => setChecked(c => (allOn ? c.filter(id => !selectable.some(a => a.id === id)) : [...new Set([...c, ...selectable.map(a => a.id)])]))}
                    className="size-5 accent-[#0B8A62] focus-visible:outline-2 focus-visible:outline-emerald-600" />
                  เลือกทั้งหมด
                </label>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <input value={q} onChange={e => setQ(e.target.value)} placeholder="ค้นหาชื่อบทความหรือคีย์เวิร์ด" aria-label="ค้นหาบทความ" className={`${field} !pl-9`} />
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="กรองบทความ">
                {([['all', 'ทั้งหมด'], ['ready', 'พร้อมลง'], ['draft', 'ฉบับร่าง']] as [Filter, string][]).map(([f, t]) => (
                  <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}
                    className={`h-8 rounded-full px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-emerald-600 ${filter === f ? 'bg-[#0C2A1E] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                    {t} <span className={filter === f ? 'text-white/70' : 'text-slate-500'}>{counts[f]}</span>
                  </button>
                ))}
              </div>
            </div>

            <ul className="grid min-h-0 flex-1 grid-cols-2 content-start gap-3 overflow-y-auto p-3" aria-label="รายการบทความ">
              {shown.map(a => {
                const sd = dateOf[a.id];
                const on = selected.includes(a.id);
                const off = a.kind !== 'ready';
                const has = covers[a.id];
                const busy = making.includes(a.id);
                const canPlace = a.kind === 'ready' && !sd;
                return (
                  <li key={a.id} className="min-w-0">
                    <div draggable={canPlace}
                      title={`${a.title} — ${kindText(a, !!sd)}`}
                      onDragStart={e => { const ids = on ? selected : [a.id]; e.dataTransfer.setData('text/plain', ids.join(',')); if (!on) setChecked(c => [...c, a.id]); }}
                      className={`group relative flex h-full flex-col overflow-hidden rounded-xl border bg-white transition ${on ? 'border-[#0B8A62] ring-2 ring-[#0B8A62]/30' : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'} ${off && !sd ? 'opacity-80' : ''}`}>
                      <div className="relative aspect-video w-full">
                        <button type="button" onClick={() => canPlace && toggle(a.id)} disabled={!canPlace} aria-pressed={on}
                          aria-label={`${on ? 'เอาออกจากที่เลือก' : 'เลือก'} ${a.title}`}
                          className={`absolute inset-0 block ${canPlace ? 'cursor-pointer active:cursor-grabbing' : 'cursor-default'} focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-600`}>
                          <Cover item={a} has={has} busy={busy} />
                        </button>
                        {/* เครื่องหมายเลือก */}
                        <span aria-hidden className={`pointer-events-none absolute left-2 top-2 grid size-6 place-items-center rounded-full border-2 ${on ? 'border-[#0B8A62] bg-[#0B8A62] text-white' : canPlace ? 'border-white/90 bg-black/20 text-transparent' : 'hidden'}`}><Check className="size-3.5" /></span>
                        {/* ป้ายสถานะ */}
                        <span className="pointer-events-none absolute right-2 top-2 flex items-center gap-1">
                          {sd && <span className="inline-flex items-center gap-1 rounded-full bg-[#0B8A62] px-2 py-0.5 text-[11px] font-bold text-white shadow"><CalendarDays className="size-3" />{fmt(fromKey(sd))}</span>}
                          {a.kind === 'draft' && <span className="rounded-full bg-[#F2A93B] px-2 py-0.5 text-[11px] font-bold text-[#3A2400] shadow">ฉบับร่าง</span>}
                          {a.kind === 'published' && <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold text-slate-700 shadow">ลงแล้ว</span>}
                        </span>
                        {/* ข้อมูลเมื่อชี้เมาส์ / โฟกัส */}
                        <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/40 to-transparent px-2.5 pb-2 pt-8 text-white opacity-0 transition motion-reduce:transition-none group-hover:opacity-100 group-focus-within:opacity-100">
                          <span className="block text-xs font-semibold leading-snug">{a.title}</span>
                          <span className="mt-0.5 block text-[11px] text-white/80">{kindText(a, !!sd)} · SEO {a.score} · {a.words.toLocaleString()} คำ</span>
                        </span>
                        {sd && <button onClick={() => unschedule(a.id)} aria-label={`เอา ${a.title} ออกจากปฏิทิน`} className="absolute bottom-2 right-2 grid size-7 place-items-center rounded-full bg-white/95 text-slate-600 shadow hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-emerald-600"><X className="size-4" /></button>}
                      </div>

                      <div className="flex flex-1 flex-col gap-2 p-2.5">
                        <p className="line-clamp-2 text-[13px] font-medium leading-snug text-[#10231B]">{a.title}</p>
                        {!has && !busy && a.kind !== 'published' ? (
                          <button onClick={() => makeCover(a.id)} className="mt-auto inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-[#E6F4EE] px-2 text-xs font-semibold text-[#0B6B4C] hover:bg-[#d5ecdf] focus-visible:outline-2 focus-visible:outline-emerald-600"><Sparkles className="size-3.5" />สร้างรูปปก</button>
                        ) : canPlace ? (
                          <button onClick={() => place([a.id], nextFree())} className="mt-auto inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2 text-xs font-semibold text-slate-700 hover:border-[#0B8A62] hover:text-[#0B6B4C] focus-visible:outline-2 focus-visible:outline-emerald-600"><CalendarDays className="size-3.5" />จัดลงวัน</button>
                        ) : a.kind === 'draft' ? (
                          <Link to="/articles" className="mt-auto inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-amber-800 hover:bg-amber-50 focus-visible:outline-2 focus-visible:outline-emerald-600"><ExternalLink className="size-3.5" />อนุมัติก่อน</Link>
                        ) : <span className="mt-auto h-8 text-xs leading-8 text-slate-500">{sd ? 'อยู่ในปฏิทินแล้ว' : a.note}</span>}
                      </div>
                    </div>
                  </li>
                );
              })}
              {shown.length === 0 && (
                <li className="col-span-2 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center">
                  <Search className="mx-auto size-6 text-slate-400" />
                  <p className="mt-2 text-sm font-semibold">ไม่พบบทความที่ตรงกับ “{q || (filter === 'draft' ? 'ฉบับร่าง' : 'ตัวกรองนี้')}”</p>
                  <button onClick={() => { setQ(''); setFilter('all'); }} className="mt-2 text-sm font-semibold text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-600">ล้างการค้นหา</button>
                </li>
              )}
            </ul>

            <div className="space-y-3 border-t border-slate-100 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <p><b>เลือกไว้ {selected.length}</b> <span className="text-slate-500">· วางแล้ว {n} · รอตั้งวัน {readyLeft.length - selected.length}</span></p>
                {checked.length > 0 && <button onClick={() => setChecked([])} className="font-semibold text-slate-500 hover:text-slate-800 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-600">ล้างที่เลือก</button>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={() => place(selected, nextFree())} disabled={selected.length === 0} className={`${primary} flex-1`}><CalendarDays className="size-4" />จัดลงปฏิทิน {selected.length > 0 && `(${selected.length})`}</button>
                <button onClick={() => setAutoOpen(o => !o)} aria-expanded={autoOpen} className={quiet}><Sparkles className="size-4 text-[#0B8A62]" />ให้ระบบจัดวันให้</button>
              </div>
              {autoOpen && (
                <div className="space-y-3 rounded-xl bg-[#E6F4EE] p-4">
                  <p className="text-sm font-semibold">ลงทุกวัน… <span className="font-normal text-slate-600">({selected.length ? `เฉพาะ ${selected.length} บทความที่เลือก` : `ทุกบทความที่ยังไม่ตั้งวัน ${readyLeft.length}`})</span></p>
                  <div className="flex flex-wrap gap-1.5">
                    {DOW_ORDER.map(d => (
                      <button key={d} onClick={() => setDays(s => (s.includes(d) ? s.filter(x => x !== d) : [...s, d]))} aria-pressed={days.includes(d)}
                        className={`h-9 min-w-10 rounded-lg px-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-emerald-600 ${days.includes(d) ? 'bg-[#0B8A62] text-white' : 'bg-white text-slate-700'}`}>{DOW_BY_DAY[d]}</button>
                    ))}
                  </div>
                  <button onClick={autoFill} disabled={days.length === 0 || (selected.length === 0 && readyLeft.length === 0)} className={`${primary} w-full`}>จัดให้</button>
                </div>
              )}
            </div>
          </section>

          {/* ───── ปฏิทิน ───── */}
          <section aria-label="ปฏิทิน" className={`${panel} relative p-4 sm:p-6`}
            onMouseEnter={() => setInCal(true)} onMouseLeave={() => { setInCal(false); setHover(null); }}
            onMouseMove={e => { if (pill.current) pill.current.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 16}px)`; }}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">{MONTHS[view.m]} {view.y + 543}</h2>
                <div className="flex gap-1">
                  <button onClick={() => move(-1)} aria-label="เดือนก่อน" className={`${quiet} w-9 px-0`}><ChevronLeft className="size-4" /></button>
                  <button onClick={() => move(1)} aria-label="เดือนถัดไป" className={`${quiet} w-9 px-0`}><ChevronRight className="size-4" /></button>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-sm text-slate-600">เว้นระยะ
                  <select value={gap} onChange={e => setGap(Number(e.target.value))} className={`${field} !h-9 w-32`} aria-label="เว้นระยะระหว่างบทความ">
                    <option value={1}>ทุกวัน</option><option value={2}>วันเว้นวัน</option><option value={3}>ทุก 3 วัน</option><option value={7}>สัปดาห์ละบทความ</option>
                  </select>
                </label>
                <button onClick={undo} disabled={history.length === 0} className={quiet}><Undo2 className="size-4" />ย้อนกลับ</button>
              </div>
            </div>

            <div className={`mb-4 flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 text-sm ${holding ? 'bg-[#0C2A1E] text-white' : 'bg-slate-50 text-slate-600'}`} role="status" aria-live="polite">
              <MousePointerClick className={`size-5 shrink-0 ${holding ? 'text-[#F2A93B]' : 'text-slate-400'}`} />
              {holding
                ? <p className="flex-1"><b>กำลังวาง: {selected.length} บทความ</b> — คลิกวันที่ที่ต้องการ จะเรียงต่อไปทีละบทความ{gap > 1 ? ` (เว้น ${gap} วัน)` : ''}</p>
                : <p className="flex-1">ยังไม่ได้เลือกบทความ คลิกรูปปกทางซ้ายก่อน แล้วคลิกวันที่ที่ต้องการ</p>}
              {holding && <button onClick={() => setChecked([])} className="rounded-lg px-2 py-1 font-semibold text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white">ยกเลิก (Esc)</button>}
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {DOW_MON.map(d => <div key={d} className="pb-1 text-center text-xs font-semibold text-slate-500">{d}</div>)}
              {cells.map((d, i) => {
                if (!d) return <div key={`b${i}`} />;
                const k = dkey(d);
                const past = d < TODAY;
                const p = placed[k] ? byId(placed[k]) : null;
                const ghost = !p && preview[k] ? byId(preview[k]) : null;
                const job = jobsByDay[k];
                const isToday = k === dkey(TODAY);
                const blocked = past || !!job;
                return (
                  <button key={k} disabled={blocked && !p} onClick={() => onDay(d)}
                    onMouseEnter={() => setHover(k)} onFocus={() => setHover(k)}
                    onDragOver={e => { if (!blocked) e.preventDefault(); setHover(k); }}
                    onDrop={e => { e.preventDefault(); const ids = e.dataTransfer.getData('text/plain').split(',').filter(id => id && !dateOf[id]); if (!blocked && ids.length) place(ids, d); }}
                    aria-label={`${d.getDate()} ${MONTHS[view.m]}${p ? ` มีบทความ ${p.title} กดเพื่อเอาออก` : job ? ` ${STATUS_UI[job.status].text}` : holding && !past ? ` วาง ${selected.length} บทความตั้งแต่วันนี้` : ''}`}
                    className={`flex min-h-16 flex-col items-start gap-1 rounded-lg border p-1.5 text-left transition focus-visible:outline-2 focus-visible:outline-emerald-600 sm:min-h-28 sm:p-2 ${p ? 'border-[#0B8A62] bg-[#E6F4EE]' : ghost ? 'border-dashed border-[#0B8A62] bg-[#E6F4EE]/50' : past ? 'border-transparent bg-slate-50 text-slate-400' : holding && !job ? 'border-slate-200 hover:border-[#0B8A62]' : 'border-slate-200'}`}>
                    <span className={`grid size-6 place-items-center rounded-full text-xs font-semibold ${isToday ? 'bg-[#0C2A1E] text-white' : ''}`}>{d.getDate()}</span>
                    {p && <span className="hidden aspect-video w-full overflow-hidden rounded-md sm:block"><Cover item={p} has={covers[p.id]} iconSize="size-5" /></span>}
                    {p && <span className="line-clamp-1 hidden text-[11px] font-medium leading-tight text-emerald-900 sm:block">{p.title}</span>}
                    {p && <Check className="size-3.5 text-[#0B8A62] sm:hidden" />}
                    {ghost && <span className="hidden aspect-video w-full overflow-hidden rounded-md opacity-50 sm:block"><Cover item={ghost} has={covers[ghost.id]} iconSize="size-5" /></span>}
                    {!p && job && <span className={`hidden rounded px-1.5 py-0.5 text-[11px] font-semibold sm:inline ${STATUS_UI[job.status].cls}`}>{STATUS_UI[job.status].text}</span>}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-slate-500">คลิกบทความที่วางแล้วเพื่อเอาออก · ลากรูปปกมาวางที่วันก็ได้ หรือกด “จัดลงวัน” ที่การ์ด · เปลี่ยนเดือนเพื่อดูวันอื่น</p>
          </section>
        </div>
      )}

      <button onClick={() => setEmpty(true)} className="text-sm text-slate-500 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-600">ดูหน้านี้ตอนยังไม่มีบทความ</button>

      {/* ป้ายที่ตามเมาส์ขณะถือบทความ */}
      {holding && inCal && tab === 'cal' && (
        <div ref={pill} aria-hidden className="pointer-events-none fixed left-0 top-0 z-30 hidden md:block">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0B8A62] px-3 py-1.5 text-xs font-bold text-white shadow-lg"><FileText className="size-3.5" />{selected.length} บทความ</span>
        </div>
      )}

      {toast && (
        <div role="status" className="fixed bottom-24 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full bg-[#0C2A1E] py-2 pl-5 pr-2 text-sm text-white shadow-lg lg:ml-32">
          {toast}
          {history.length > 0 && <button onClick={undo} className="inline-flex h-8 items-center gap-1 rounded-full bg-white/15 px-3 font-semibold hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-white"><Undo2 className="size-4" />ย้อนกลับ</button>}
        </div>
      )}

      {n > 0 && tab === 'cal' && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur lg:left-[16rem]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 sm:px-8">
            <p className="text-base font-semibold">ตั้งวันแล้ว {n} บทความ</p>
            <label className="flex items-center gap-2 text-sm text-slate-600"><Clock className="size-4" />เวลา
              <input type="time" value={time} onChange={e => setTime(e.target.value)} className={`${field} !h-9 w-28`} />
            </label>
            <ModeSwitch mode={mode} setMode={setMode} />
            <button onClick={confirm} className={`${primary} ml-auto`}>ตั้งเวลา {n} บทความ</button>
          </div>
        </div>
      )}
    </div>
  );
}

export const variants: ComponentType[] = [CalendarPicker];
