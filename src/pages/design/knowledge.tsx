// ดีไซน์หน้า "ข้อมูลธุรกิจ" 3 แบบ (ข้อมูลจำลองทั้งหมด ไม่เรียกระบบจริง)
// ใช้ได้ครบ: เลือกแหล่งข้อมูล → AI อ่าน → ตรวจ/แก้/ข้ามทีละเรื่อง → โปรไฟล์ครบ แก้ต่อได้ตลอด
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Award, Building2, Check, ChevronDown, ChevronLeft, ChevronRight, Clock, FileUp, Globe, Loader2, Package, Pencil,
  PenLine, Phone, Plus, RotateCcw, Search, Sparkles, Tag, Target, Users, X,
} from 'lucide-react';
import { field, panel, primary, quiet, segment, segmentItem } from '@/lib/ui';
import { JOURNEY, MOCK } from './kit';

export const styles: string[] = ['พื้นที่โปรไฟล์ 3 คอลัมน์', 'ตารางตรวจคำตอบ', 'แท็บโปรไฟล์เต็มหน้า'];

/* ───────── ข้อมูลจำลองร่วม ───────── */
type TopicId = 'business' | 'services' | 'keywords' | 'audience' | 'price' | 'strengths' | 'contact';
type Status = 'wait' | 'ok' | 'edited' | 'skip';
type Phase = 'start' | 'scan' | 'work';
type Prio = 'สูง' | 'กลาง' | 'ต่ำ';
type SrcKind = 'web' | 'pdf' | 'self';
interface KW { term: string; intent: string; source: string; prio: Prio; on: boolean }
interface Data {
  business: string;
  services: { main: string[]; extra: string[] };
  keywords: KW[];
  audience: { who: string; where: string };
  price: string; strengths: string; contact: string;
}
interface Src { id: number; kind: SrcKind; name: string; at: string; found: number }
interface Comp { domain: string; kws: string[] }
type Icon = ComponentType<{ className?: string }>;

const TOPICS: { id: TopicId; k: string; q: string; from: string; hint: string; Icon: Icon }[] = [
  { id: 'business', k: 'ธุรกิจ', q: 'ธุรกิจคุณทำอะไรให้ใคร', from: 'หน้าแรกของเว็บ', hint: 'เขียน 1–2 ประโยค AI จะใช้เป็นแกนของทุกบทความ', Icon: Building2 },
  { id: 'services', k: 'บริการและสินค้า', q: 'คุณขายอะไรบ้าง', from: 'หน้าบริการ', hint: 'หลัก = ตัวที่อยากขายที่สุด เสริม = บริการที่ทำเพิ่มได้', Icon: Package },
  { id: 'keywords', k: 'คีย์เวิร์ดเป้าหมาย', q: 'อยากให้ลูกค้าเจอคุณจากคำไหน', from: 'หน้าบริการ และคำที่ลูกค้ามักค้นหา', hint: 'ติ๊กเฉพาะคำที่อยากเขียนบทความถึง', Icon: Target },
  { id: 'audience', k: 'ลูกค้าและพื้นที่', q: 'ใครคือลูกค้า และให้บริการที่ไหน', from: 'หน้าเกี่ยวกับเรา', hint: 'ช่วยให้ AI ใช้น้ำเสียงและตัวอย่างที่ตรงกลุ่ม', Icon: Users },
  { id: 'price', k: 'ราคา', q: 'ราคาเริ่มต้นเท่าไร', from: 'หน้าราคา', hint: 'ไม่อยากบอกราคา กด "ข้าม" ได้ AI จะไม่เดาตัวเลข', Icon: Tag },
  { id: 'strengths', k: 'จุดแข็ง', q: 'ทำไมลูกค้าควรเลือกคุณ', from: 'หน้าเกี่ยวกับเรา', hint: 'แยกด้วย · หรือขึ้นบรรทัดใหม่ก็ได้', Icon: Award },
  { id: 'contact', k: 'ช่องทางติดต่อ', q: 'ลูกค้าติดต่อคุณทางไหน', from: 'ท้ายหน้าเว็บ', hint: 'AI จะใส่ท้ายบทความเป็นปุ่มชวนติดต่อ', Icon: Phone },
];
const IDS = TOPICS.map(t => t.id);

const EMPTY: Data = { business: '', services: { main: [], extra: [] }, keywords: [], audience: { who: '', where: '' }, price: '', strengths: '', contact: '' };
const PROPOSAL: Data = {
  business: `${MOCK.project} รับยิงโลโก้และตัดงานบนโลหะ พลาสติก และอะคริลิก ให้โรงงาน ร้านค้า และแบรนด์ที่ต้องการงานตั้งแต่ชิ้นเดียวถึงล็อตใหญ่`,
  services: { main: MOCK.services, extra: ['ช่วยออกแบบไฟล์งาน', 'ส่งงานด่วนภายใน 24 ชั่วโมง'] },
  keywords: [
    { term: 'ยิงเลเซอร์โลโก้', intent: 'พร้อมซื้อ', source: 'หน้าบริการ', prio: 'สูง', on: true },
    { term: 'ยิงเลเซอร์โลโก้ ราคา', intent: 'พร้อมซื้อ', source: 'หน้าราคา', prio: 'สูง', on: true },
    { term: 'ยิงเลเซอร์โลโก้ เชียงใหม่', intent: 'ท้องถิ่น', source: 'AI แนะนำ', prio: 'กลาง', on: true },
    { term: 'ตัดอะคริลิก', intent: 'พร้อมซื้อ', source: 'หน้าบริการ', prio: 'กลาง', on: true },
    { term: 'งานกัดลึก คืออะไร', intent: 'หาข้อมูล', source: 'AI แนะนำ', prio: 'ต่ำ', on: false },
    { term: 'เลเซอร์ต่างจากสกรีนอย่างไร', intent: 'หาข้อมูล', source: 'AI แนะนำ', prio: 'ต่ำ', on: false },
  ],
  audience: { who: 'โรงงาน ร้านค้า และแบรนด์ที่ต้องการโลโก้บนสินค้า', where: 'เชียงใหม่ และส่งทั่วประเทศ' },
  price: 'เริ่มที่ 50 บาทต่อชิ้น รับขั้นต่ำ 1 ชิ้น',
  strengths: 'ประสบการณ์ 12 ปี · รับงานชิ้นเดียว · งานเสียแก้ให้ฟรี',
  contact: 'LINE @lasersample · โทร 053-000-000',
};
const SCAN_STEPS = ['เปิดหน้าเว็บ', 'อ่านหน้าแรกและหน้าบริการ', 'หาราคา จุดแข็ง และช่องทางติดต่อ', 'ร่างคำตอบ 7 เรื่อง'];
const COMP_KWS = ['รับยิงเลเซอร์ด่วน', 'ยิงเลเซอร์สแตนเลส ราคาถูก', 'ป้ายอะคริลิกเลเซอร์', 'ยิงเลเซอร์โลโก้ กรุงเทพ'];
const STATUS_TEXT: Record<Status, string> = { wait: 'รอตรวจ', ok: 'ถูกต้อง', edited: 'แก้แล้ว', skip: 'ข้ามไว้' };
const STATUS_CLS: Record<Status, string> = {
  wait: 'bg-amber-50 text-amber-800 ring-amber-200', ok: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  edited: 'bg-[#E6F4EE] text-[#0C2A1E] ring-emerald-300', skip: 'bg-slate-100 text-slate-600 ring-slate-200',
};
const PRIOS: Prio[] = ['สูง', 'กลาง', 'ต่ำ'];
const SRC_LABEL: Record<SrcKind, string> = { web: 'สแกนเว็บไซต์', pdf: 'อัปโหลด PDF', self: 'กรอกเอง' };
const initStatus = (): Record<TopicId, Status> => ({ business: 'wait', services: 'wait', keywords: 'wait', audience: 'wait', price: 'wait', strengths: 'wait', contact: 'wait' });
const tinfo = (id: TopicId) => TOPICS.find(t => t.id === id)!;
const linkTo = (id: string) => `/design/${id}/1`;

function isEmpty(id: TopicId, d: Data): boolean {
  switch (id) {
    case 'services': return d.services.main.length + d.services.extra.length === 0;
    case 'keywords': return d.keywords.length === 0;
    case 'audience': return !d.audience.who.trim() && !d.audience.where.trim();
    default: return !d[id].trim();
  }
}
function summary(id: TopicId, d: Data): string {
  switch (id) {
    case 'services': return [d.services.main.join(' · '), d.services.extra.length ? `เสริม: ${d.services.extra.join(', ')}` : ''].filter(Boolean).join('  |  ');
    case 'keywords': return `เลือก ${d.keywords.filter(x => x.on).length} จาก ${d.keywords.length} คำ — ${d.keywords.filter(x => x.on).slice(0, 3).map(x => x.term).join(', ')}`;
    case 'audience': return [d.audience.who, d.audience.where].filter(Boolean).join(' · ');
    default: return d[id];
  }
}

/* ───────── สถานะการทำงาน (ใช้ร่วมกันทั้ง 3 แบบ) ───────── */
function useKnowledge() {
  const [phase, setPhase] = useState<Phase>('start');
  const [step, setStep] = useState(0);
  const [data, setData] = useState<Data>(EMPTY);
  const [status, setStatus] = useState(initStatus);
  const [history, setHistory] = useState<Src[]>([]);
  const [comps, setComps] = useState<Comp[]>([]);
  const [compBusy, setCompBusy] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => { timers.current.forEach(clearTimeout); }, []);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  const stamp = (kind: SrcKind, name: string, found: number) => setHistory(h => [{ id: Date.now(), kind, name, at: 'เมื่อสักครู่', found }, ...h]);

  const scan = (kind: SrcKind, name: string) => {
    if (kind === 'self') { setData(EMPTY); setStatus(initStatus()); setPhase('work'); stamp(kind, 'กรอกเอง', 0); return; }
    setPhase('scan'); setStep(0);
    [1, 2, 3].forEach(i => later(() => setStep(i), i * 750));
    later(() => { setData(PROPOSAL); setStatus(initStatus()); stamp(kind, name, 7); setPhase('work'); }, 3100);
  };
  const setStatusOf = (id: TopicId, s: Status) => setStatus(p => ({ ...p, [id]: s }));
  const edit = (id: TopicId, patch: Partial<Data>) => { setData(d => ({ ...d, ...patch })); setStatus(p => ({ ...p, [id]: 'edited' })); };
  const acceptAll = () => setStatus(p => { const n = { ...p }; IDS.forEach(id => { if (n[id] === 'wait') n[id] = isEmpty(id, data) ? 'skip' : 'ok'; }); return n; });
  const reset = () => { timers.current.forEach(clearTimeout); setPhase('start'); setData(EMPTY); setStatus(initStatus()); };
  const scanComp = (domain: string) => {
    setCompBusy(true);
    later(() => { setComps(c => [{ domain, kws: COMP_KWS }, ...c.filter(x => x.domain !== domain)]); setCompBusy(false); }, 1400);
  };
  const addKw = (term: string) => {
    if (data.keywords.some(x => x.term === term)) return;
    edit('keywords', { keywords: [...data.keywords, { term, intent: 'พร้อมซื้อ', source: 'คู่แข่ง', prio: 'กลาง', on: true }] });
  };
  const counts = { wait: 0, ok: 0, edited: 0, skip: 0 };
  IDS.forEach(id => { counts[status[id]]++; });
  const filled = IDS.filter(id => (status[id] === 'ok' || status[id] === 'edited') && !isEmpty(id, data)).length;
  const pct = Math.round((filled / IDS.length) * 100);
  const done = phase === 'work' && counts.wait === 0;
  return { phase, step, data, status, history, comps, compBusy, scan, setStatusOf, edit, acceptAll, reset, scanComp, addKw, counts, filled, pct, done };
}
type K = ReturnType<typeof useKnowledge>;

/* ───────── ชิ้นส่วนร่วม ───────── */
function StatusChip({ s }: { s: Status }) {
  return <span className={`inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold ring-1 ring-inset ${STATUS_CLS[s]}`}>{s === 'ok' || s === 'edited' ? <Check className="size-3" /> : null}{STATUS_TEXT[s]}</span>;
}

function Header({ k, right }: { k: K; right?: ReactNode }) {
  const sub = k.phase === 'start' ? 'บอก AI ว่าคุณขายอะไรให้ใคร เลือกวิธีด้านล่าง ข้ามได้ ทุกอย่างแก้ทีหลังได้'
    : k.phase === 'scan' ? 'AI กำลังอ่านข้อมูลและร่างคำตอบให้ รอสักครู่'
    : k.done ? 'ครบแล้ว กดแก้ตรงไหนก็ได้ AI จะใช้ข้อมูลล่าสุดตอนเขียน' : 'AI ร่างคำตอบให้แล้ว ตรวจทีละเรื่อง ถูกต้องกด "ถูกต้อง" ไม่ตรงกด "แก้" ไม่อยากตอบกด "ข้าม"';
  return (
    <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        <p className="mb-1.5 flex flex-wrap items-center gap-2 text-sm text-slate-500">
          <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-white px-2.5 font-semibold text-slate-700 ring-1 ring-slate-200"><span className="size-1.5 rounded-full bg-[#0B8A62]" />{MOCK.project}</span>
          <span>{MOCK.domain}</span>
        </p>
        <h1 className="text-2xl font-bold text-[#10231B]">ข้อมูลธุรกิจ</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">{sub}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">{right}</div>
    </header>
  );
}

function Meter({ k, className = '' }: { k: K; className?: string }) {
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between"><span className="text-sm font-semibold text-slate-800">โปรไฟล์ครบ</span><span className="text-sm font-bold text-[#0B8A62]">{k.pct}%</span></div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={k.pct} aria-valuemin={0} aria-valuemax={100} aria-label="ความครบของโปรไฟล์">
        <div className="h-full rounded-full bg-[#0B8A62] transition-[width] motion-reduce:transition-none" style={{ width: `${k.pct}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-slate-500">{k.filled} จาก 7 เรื่องพร้อมใช้ · ข้ามไว้ {k.counts.skip} · รอตรวจ {k.counts.wait}</p>
    </div>
  );
}

/** สถานะข้อมูลที่ AI เห็น: เรื่องที่ข้ามหรือว่าง AI จะไม่เดา */
function AiPreview({ k }: { k: K }) {
  return (
    <div className="divide-y divide-slate-100">
      {TOPICS.map(t => {
        const usable = (k.status[t.id] === 'ok' || k.status[t.id] === 'edited') && !isEmpty(t.id, k.data);
        return (
          <div key={t.id} className="py-2.5 first:pt-0 last:pb-0">
            <p className="text-xs font-semibold text-slate-500">{t.k}</p>
            {usable ? <p className="mt-0.5 text-sm text-slate-800">{summary(t.id, k.data)}</p>
              : <p className="mt-0.5 text-sm italic text-slate-400">{k.status[t.id] === 'skip' ? 'ข้ามไว้ — AI จะไม่เดา' : 'ยังไม่ได้ยืนยัน — AI จะไม่ใช้'}</p>}
          </div>
        );
      })}
    </div>
  );
}

function NextLinks({ k, className = '' }: { k: K; className?: string }) {
  const items = [JOURNEY[1], JOURNEY[4], JOURNEY[5]];
  return (
    <div className={className}>
      <p className="text-sm font-semibold text-slate-800">ไปต่อได้เมื่อพร้อม <span className="font-normal text-slate-500">(ไม่บังคับ)</span></p>
      <ul className="mt-2 space-y-1">
        {items.map(s => (
          <li key={s.id}>
            <Link to={linkTo(s.id)} className="group flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-sm hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald-600">
              <span className="min-w-0"><b className="block font-semibold text-slate-800">{s.label}</b><span className="block truncate text-xs text-slate-500">{s.todo}</span></span>
              <ArrowRight className="size-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0B8A62]" />
            </Link>
          </li>
        ))}
      </ul>
      {k.counts.skip + k.counts.wait > 0 && k.phase === 'work' && <p className="mt-2 px-2.5 text-xs text-slate-500">ยังเหลือ {k.counts.skip + k.counts.wait} เรื่องที่ไม่ได้ยืนยัน ไปต่อก่อนได้ กลับมาเติมทีหลังได้</p>}
    </div>
  );
}

function SourceHistory({ k }: { k: K }) {
  if (!k.history.length) return <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">ยังไม่มีประวัติ เลือกแหล่งข้อมูลแล้วจะขึ้นที่นี่</p>;
  return (
    <ul className="space-y-1.5">
      {k.history.map(h => (
        <li key={h.id} className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#E6F4EE] text-[#0B8A62]">{h.kind === 'web' ? <Globe className="size-4" /> : h.kind === 'pdf' ? <FileUp className="size-4" /> : <PenLine className="size-4" />}</span>
          <span className="min-w-0 flex-1"><b className="block truncate text-sm font-semibold text-slate-800">{h.name}</b><span className="block text-xs text-slate-500">{SRC_LABEL[h.kind]} · {h.at}{h.found ? ` · พบ ${h.found} เรื่อง` : ''}</span></span>
          {h.kind === 'web' && <button type="button" onClick={() => k.scan('web', h.name)} className={quiet} aria-label={`สแกน ${h.name} ใหม่`}><RotateCcw className="size-3.5" />สแกนใหม่</button>}
        </li>
      ))}
    </ul>
  );
}

function CompetitorPanel({ k }: { k: K }) {
  const [domain, setDomain] = useState('');
  const go = () => { const d = domain.trim() || 'laser-rival.co.th'; k.scanComp(d); setDomain(''); };
  return (
    <div>
      <p className="mb-2 text-xs text-slate-500">ดูว่าคู่แข่งติดคำไหน แล้วเลือกเพิ่มเป็นคีย์เวิร์ดของคุณ</p>
      <form className="flex gap-2" onSubmit={e => { e.preventDefault(); go(); }}>
        <label className="sr-only" htmlFor="comp-domain">เว็บคู่แข่ง</label>
        <input id="comp-domain" value={domain} onChange={e => setDomain(e.target.value)} placeholder="laser-rival.co.th" className={`${field} !h-9`} />
        <button type="submit" disabled={k.compBusy} className={`${quiet} shrink-0`}>{k.compBusy ? <Loader2 className="size-4 motion-safe:animate-spin" /> : <Search className="size-4" />}สแกน</button>
      </form>
      {k.compBusy && <p className="mt-2 text-xs text-slate-500" role="status">กำลังอ่านเว็บคู่แข่ง…</p>}
      <div className="mt-3 space-y-3">
        {k.comps.map(c => (
          <div key={c.domain} className="rounded-lg border border-slate-200 p-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-slate-800"><Globe className="size-4 text-slate-400" />{c.domain}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {c.kws.map(w => {
                const has = k.data.keywords.some(x => x.term === w);
                return (
                  <button key={w} type="button" disabled={has || k.phase !== 'work'} onClick={() => k.addKw(w)}
                    className="inline-flex h-7 items-center gap-1 rounded-full bg-slate-100 px-2.5 text-xs font-medium text-slate-700 hover:bg-[#E6F4EE] hover:text-[#0C2A1E] focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-60">
                    {has ? <Check className="size-3" /> : <Plus className="size-3" />}{w}
                  </button>
                );
              })}
            </div>
            {k.phase !== 'work' && <p className="mt-2 text-xs text-slate-500">สแกนธุรกิจของคุณก่อน แล้วจึงเพิ่มคำได้</p>}
          </div>
        ))}
        {!k.comps.length && !k.compBusy && <p className="rounded-lg bg-slate-50 px-3 py-3 text-sm text-slate-500">ยังไม่ได้สแกนคู่แข่ง (ไม่บังคับ)</p>}
      </div>
    </div>
  );
}

/* ───────── เลือกแหล่งข้อมูล (หน้าเริ่ม) ───────── */
function SourcePicker({ k, columns = false }: { k: K; columns?: boolean }) {
  const [url, setUrl] = useState(MOCK.domain);
  const fileRef = useRef<HTMLInputElement>(null);
  const card = `${panel} flex flex-col p-5`;
  return (
    <div className={columns ? 'grid gap-4 md:grid-cols-3' : 'grid gap-4 xl:grid-cols-3'}>
      <form className={card} onSubmit={e => { e.preventDefault(); k.scan('web', url.trim() || MOCK.domain); }}>
        <span className="grid size-10 place-items-center rounded-xl bg-[#E6F4EE] text-[#0B8A62]"><Globe className="size-5" /></span>
        <h3 className="mt-3 text-base font-bold text-[#10231B]">สแกนเว็บไซต์</h3>
        <p className="mt-1 flex-1 text-sm text-slate-600">AI อ่านหน้าแรก หน้าบริการ และราคา แล้วร่างคำตอบให้ครบ 7 เรื่อง เร็วสุด</p>
        <label className="sr-only" htmlFor="k-url">ที่อยู่เว็บไซต์</label>
        <input id="k-url" value={url} onChange={e => setUrl(e.target.value)} className={`${field} mt-4`} placeholder="เช่น laser-sample.co.th" />
        <button type="submit" className={`${primary} mt-2.5`}><Sparkles className="size-4" />สแกนเว็บนี้</button>
      </form>
      <div className={card}>
        <span className="grid size-10 place-items-center rounded-xl bg-[#E6F4EE] text-[#0B8A62]"><FileUp className="size-5" /></span>
        <h3 className="mt-3 text-base font-bold text-[#10231B]">อัปโหลด PDF</h3>
        <p className="mt-1 flex-1 text-sm text-slate-600">เหมาะถ้ายังไม่มีเว็บ ใช้โบรชัวร์ แคตตาล็อก หรือใบเสนอราคา</p>
        <input ref={fileRef} type="file" accept="application/pdf" className="sr-only" aria-label="เลือกไฟล์ PDF"
          onChange={e => { const f = e.target.files?.[0]; if (f) k.scan('pdf', f.name); e.target.value = ''; }} />
        <button type="button" onClick={() => fileRef.current?.click()} className={`${quiet} mt-4 h-11 border-dashed`}><FileUp className="size-4" />เลือกไฟล์ PDF</button>
        <button type="button" onClick={() => k.scan('pdf', 'โบรชัวร์บริษัท.pdf')} className="mt-2 text-xs font-medium text-slate-500 underline-offset-2 hover:text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-600">ลองด้วยไฟล์ตัวอย่าง</button>
      </div>
      <div className={card}>
        <span className="grid size-10 place-items-center rounded-xl bg-[#E6F4EE] text-[#0B8A62]"><PenLine className="size-5" /></span>
        <h3 className="mt-3 text-base font-bold text-[#10231B]">กรอกเอง</h3>
        <p className="mt-1 flex-1 text-sm text-slate-600">ตอบเองทีละเรื่อง ไม่ต้องมีเว็บหรือไฟล์ เรื่องไหนไม่อยากตอบกดข้ามได้</p>
        <button type="button" onClick={() => k.scan('self', '')} className={`${quiet} mt-4 h-11`}><Pencil className="size-4" />เริ่มกรอกเอง</button>
      </div>
    </div>
  );
}

function ScanProgress({ k }: { k: K }) {
  return (
    <div className={`${panel} p-6`} role="status" aria-live="polite">
      <div className="flex items-center gap-3"><Loader2 className="size-5 text-[#0B8A62] motion-safe:animate-spin" /><h2 className="text-base font-bold text-[#10231B]">AI กำลังอ่านและร่างคำตอบ</h2></div>
      <ol className="mt-4 grid gap-3 md:grid-cols-4">
        {SCAN_STEPS.map((s, i) => (
          <li key={s} className={`rounded-xl border px-3.5 py-3 text-sm ${i < k.step ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : i === k.step ? 'border-[#0B8A62] bg-white font-semibold text-[#10231B]' : 'border-slate-200 text-slate-400'}`}>
            <span className="mb-1 flex items-center gap-1.5 text-xs">{i < k.step ? <Check className="size-3.5" /> : i === k.step ? <Loader2 className="size-3.5 motion-safe:animate-spin" /> : <Clock className="size-3.5" />}ขั้น {i + 1}</span>{s}
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-slate-500">ร่างให้เท่านั้น ยังไม่บันทึกจนกว่าคุณจะกดตรวจแต่ละเรื่อง</p>
    </div>
  );
}

/* ───────── ตัวแก้ไขรายเรื่อง (ใช้ซ้ำทุกแบบ) ───────── */
function ChipList({ title, hint, items, onChange }: { title: string; hint: string; items: string[]; onChange: (v: string[]) => void }) {
  const [v, setV] = useState('');
  const add = () => { const t = v.trim(); if (t && !items.includes(t)) onChange([...items, t]); setV(''); };
  return (
    <div className="rounded-xl border border-slate-200 p-3.5">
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
        <input value={v} onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} className={`${field} !h-9`} placeholder="พิมพ์แล้วกด Enter" aria-label={`เพิ่ม${title}`} />
        <button type="button" onClick={add} className={quiet}><Plus className="size-4" />เพิ่ม</button>
      </div>
    </div>
  );
}

function KeywordTable({ k }: { k: K }) {
  const [v, setV] = useState('');
  const list = k.data.keywords;
  const upd = (i: number, p: Partial<KW>) => k.edit('keywords', { keywords: list.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  const add = () => { const t = v.trim(); if (t && !list.some(x => x.term === t)) k.edit('keywords', { keywords: [...list, { term: t, intent: 'พร้อมซื้อ', source: 'เพิ่มเอง', prio: 'กลาง', on: true }] }); setV(''); };
  return (
    <div>
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
            <tr><th className="w-12 px-3 py-2">ใช้</th><th className="px-3 py-2">คำ</th><th className="px-3 py-2">เจตนาค้นหา</th><th className="px-3 py-2">มาจาก</th><th className="px-3 py-2">ความสำคัญ</th><th className="w-10 px-2 py-2"><span className="sr-only">ลบ</span></th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {list.map((w, i) => (
              <tr key={w.term} className={w.on ? '' : 'text-slate-400'}>
                <td className="px-3 py-2"><input type="checkbox" checked={w.on} onChange={e => upd(i, { on: e.target.checked })} className="size-4 accent-[#0B8A62]" aria-label={`ใช้คำ ${w.term}`} /></td>
                <td className="px-3 py-2 font-medium">{w.term}</td>
                <td className="px-3 py-2"><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{w.intent}</span></td>
                <td className="px-3 py-2 text-xs">{w.source}</td>
                <td className="px-3 py-2">
                  <select value={w.prio} onChange={e => upd(i, { prio: e.target.value as Prio })} aria-label={`ความสำคัญของ ${w.term}`} className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-sm focus-visible:outline-2 focus-visible:outline-emerald-600">
                    {PRIOS.map(p => <option key={p}>{p}</option>)}
                  </select>
                </td>
                <td className="px-2 py-2"><button type="button" onClick={() => k.edit('keywords', { keywords: list.filter((_, j) => j !== i) })} aria-label={`ลบ ${w.term}`} className="grid size-7 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-emerald-600"><X className="size-4" /></button></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">ยังไม่มีคำ เพิ่มเองด้านล่าง หรือสแกนคู่แข่งเพื่อหาคำ</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="mt-2.5 flex gap-2">
        <input value={v} onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} className={`${field} !h-9`} placeholder="เพิ่มคำใหม่ แล้วกด Enter" aria-label="เพิ่มคีย์เวิร์ด" />
        <button type="button" onClick={add} className={quiet}><Plus className="size-4" />เพิ่มคำ</button>
      </div>
    </div>
  );
}

function EditorBody({ k, id }: { k: K; id: TopicId }) {
  const d = k.data;
  if (id === 'services') return (
    <div className="grid gap-3 md:grid-cols-2">
      <ChipList title="บริการ/สินค้าหลัก" hint="ตัวที่อยากขายที่สุด" items={d.services.main} onChange={main => k.edit('services', { services: { ...d.services, main } })} />
      <ChipList title="บริการ/สินค้าเสริม" hint="ทำเพิ่มได้ หรือช่วยปิดการขาย" items={d.services.extra} onChange={extra => k.edit('services', { services: { ...d.services, extra } })} />
    </div>
  );
  if (id === 'keywords') return <KeywordTable k={k} />;
  if (id === 'audience') return (
    <div className="grid gap-3 md:grid-cols-2">
      <div><label className="mb-1.5 block text-sm font-semibold text-slate-800" htmlFor={`f-who-${id}`}>ลูกค้าคือใคร</label>
        <textarea id={`f-who-${id}`} rows={3} value={d.audience.who} onChange={e => k.edit('audience', { audience: { ...d.audience, who: e.target.value } })} className={`${field} h-auto py-2.5`} /></div>
      <div><label className="mb-1.5 block text-sm font-semibold text-slate-800" htmlFor={`f-where-${id}`}>ให้บริการที่ไหน</label>
        <textarea id={`f-where-${id}`} rows={3} value={d.audience.where} onChange={e => k.edit('audience', { audience: { ...d.audience, where: e.target.value } })} className={`${field} h-auto py-2.5`} /></div>
    </div>
  );
  const key = id as 'business' | 'price' | 'strengths' | 'contact';
  return (
    <div>
      <label className="sr-only" htmlFor={`f-${id}`}>{tinfo(id).q}</label>
      <textarea id={`f-${id}`} rows={id === 'business' ? 4 : 3} value={d[key]} onChange={e => k.edit(id, { [key]: e.target.value } as Partial<Data>)} className={`${field} h-auto py-2.5`} placeholder="พิมพ์คำตอบของคุณ" />
    </div>
  );
}

function TopicActions({ k, id }: { k: K; id: TopicId }) {
  const s = k.status[id];
  const empty = isEmpty(id, k.data);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" disabled={empty || s === 'ok'} onClick={() => k.setStatusOf(id, 'ok')} className={`${primary} !h-9 px-4`}><Check className="size-4" />ถูกต้อง</button>
      <button type="button" disabled={s === 'skip'} onClick={() => k.setStatusOf(id, 'skip')} className={quiet}><Minus2 />ข้ามเรื่องนี้</button>
      {s !== 'wait' && <button type="button" onClick={() => k.setStatusOf(id, 'wait')} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm text-slate-500 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-600"><RotateCcw className="size-3.5" />ตรวจใหม่</button>}
      <span className="text-xs text-slate-500">ข้าม = AI จะไม่เดาเรื่องนี้</span>
    </div>
  );
}
function Minus2() { return <span aria-hidden className="inline-block h-0.5 w-3 rounded bg-current" />; }

function SkipNote({ s }: { s: Status }) {
  if (s !== 'skip') return null;
  return <p className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600">ข้ามไว้ — AI จะไม่เดาเรื่องนี้ ถ้าแก้ข้อมูลด้านล่าง ระบบจะนับว่าแก้แล้ว</p>;
}

function DoneBanner({ k }: { k: K }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-[#0C2A1E] p-4 text-white sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#0B8A62]"><Check className="size-5" /></span>
        <p><b className="block text-base">AI รู้จักธุรกิจคุณแล้ว ({k.pct}%)</b><span className="text-sm text-emerald-50/80">ข้ามไว้ {k.counts.skip} เรื่อง กลับมาเติมได้ตลอด แก้ข้อมูลตรงไหนก็ได้ในหน้านี้</span></p></div>
      <Link to={linkTo('sites')} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[#0C2A1E] hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">ต่อไป: เว็บไซต์<ArrowRight className="size-4" /></Link>
    </div>
  );
}

function ResetBtn({ k }: { k: K }) {
  return k.phase === 'start' ? null : <button type="button" onClick={k.reset} className={quiet}><RotateCcw className="size-4" />เริ่มใหม่</button>;
}

/* ═════════ แบบ 1: พื้นที่โปรไฟล์ 3 คอลัมน์ (รายการเรื่อง · ตัวแก้ · AI เห็นอย่างไร) ═════════ */
function WorkspaceVariant() {
  const k = useKnowledge();
  const [sel, setSel] = useState<TopicId>('business');
  const [side, setSide] = useState<'ai' | 'src' | 'comp'>('ai');
  const i = IDS.indexOf(sel); const t = tinfo(sel);
  const go = (n: number) => setSel(IDS[(n + IDS.length) % IDS.length]);
  return (
    <div className="w-full space-y-5">
      <Header k={k} right={<><ResetBtn k={k} />{k.phase === 'work' && k.counts.wait > 0 && <button type="button" onClick={k.acceptAll} className={primary}><Check className="size-4" />ยอมรับที่เหลือ ({k.counts.wait})</button>}</>} />
      {k.done && <DoneBanner k={k} />}
      <div className="grid items-start gap-5 lg:grid-cols-[16rem_minmax(0,1fr)] 2xl:grid-cols-[17rem_minmax(0,1fr)_24rem]">
        <nav className={`${panel} p-2`} aria-label="7 เรื่องของธุรกิจ">
          <p className="px-3 pb-1 pt-2 text-xs font-semibold text-slate-500">7 เรื่องที่ AI ต้องรู้</p>
          {TOPICS.map(x => (
            <button key={x.id} type="button" onClick={() => setSel(x.id)} aria-current={sel === x.id ? 'true' : undefined}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm focus-visible:outline-2 focus-visible:outline-emerald-600 ${sel === x.id ? 'bg-[#E6F4EE] font-semibold text-[#0C2A1E]' : 'text-slate-700 hover:bg-slate-50'}`}>
              <x.Icon className="size-4 shrink-0 text-slate-500" /><span className="flex-1">{x.k}</span>
              {k.phase === 'work' ? <span className={`size-2.5 rounded-full ${k.status[x.id] === 'wait' ? 'bg-amber-400' : k.status[x.id] === 'skip' ? 'bg-slate-300' : 'bg-[#0B8A62]'}`} title={STATUS_TEXT[k.status[x.id]]} /> : null}
            </button>
          ))}
          <div className="mt-2 border-t border-slate-100 p-3"><Meter k={k} /></div>
        </nav>
        <section className="min-w-0 space-y-5">
          {k.phase === 'start' && <><SourcePicker k={k} /><p className="text-sm text-slate-500">ยังไม่ได้เลือกแหล่งข้อมูล ทั้ง 7 เรื่องจึงว่างอยู่ จะข้ามหน้านี้ไปก่อนก็ได้ แต่ AI จะเขียนตรงขึ้นมากถ้ารู้จักธุรกิจคุณ</p></>}
          {k.phase === 'scan' && <ScanProgress k={k} />}
          {k.phase === 'work' && (
            <div className={`${panel} overflow-hidden`}>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">
                <div><p className="text-xs font-semibold text-slate-500">เรื่องที่ {i + 1} จาก 7 · ร่างจาก {t.from}</p>
                  <h2 className="mt-0.5 text-lg font-bold text-[#10231B]">{t.q}</h2><p className="mt-0.5 text-sm text-slate-600">{t.hint}</p></div>
                <StatusChip s={k.status[sel]} />
              </div>
              <div className="space-y-4 p-5"><SkipNote s={k.status[sel]} /><EditorBody k={k} id={sel} /></div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
                <TopicActions k={k} id={sel} />
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => go(i - 1)} className={quiet} aria-label="เรื่องก่อนหน้า"><ChevronLeft className="size-4" /></button>
                  <button type="button" onClick={() => go(i + 1)} className={quiet}>เรื่องถัดไป<ChevronRight className="size-4" /></button>
                </div>
              </div>
            </div>
          )}
        </section>
        <aside className={`${panel} p-4 lg:col-span-2 2xl:col-span-1`}>
          <div className={`${segment} mb-3`} role="tablist">
            {([['ai', 'AI เห็นอย่างนี้'], ['src', 'แหล่งข้อมูล'], ['comp', 'คู่แข่ง']] as const).map(([id, l]) => (
              <button key={id} role="tab" aria-selected={side === id} type="button" onClick={() => setSide(id)} className={segmentItem(side === id)}>{l}</button>
            ))}
          </div>
          {side === 'ai' && <AiPreview k={k} />}
          {side === 'src' && <SourceHistory k={k} />}
          {side === 'comp' && <CompetitorPanel k={k} />}
          <NextLinks k={k} className="mt-4 border-t border-slate-100 pt-4" />
        </aside>
      </div>
    </div>
  );
}

/* ═════════ แบบ 2: ตารางตรวจคำตอบ (ทุกเรื่องในตารางเดียว แถวกางแก้ได้) + แถบข้างทำงานจริง ═════════ */
function ReviewTableVariant() {
  const k = useKnowledge();
  const [filter, setFilter] = useState<'all' | Status>('all');
  const [open, setOpen] = useState<TopicId | null>(null);
  const [q, setQ] = useState('');
  const rows = TOPICS.filter(t => (filter === 'all' || k.status[t.id] === filter) && (!q.trim() || (t.k + t.q + summary(t.id, k.data)).includes(q.trim())));
  const tabs: ['all' | Status, string, number][] = [['all', 'ทั้งหมด', 7], ['wait', 'รอตรวจ', k.counts.wait], ['ok', 'ถูกต้อง', k.counts.ok], ['edited', 'แก้แล้ว', k.counts.edited], ['skip', 'ข้ามไว้', k.counts.skip]];
  const work = k.phase === 'work';
  return (
    <div className="w-full space-y-5">
      <Header k={k} right={<><ResetBtn k={k} />{work && <button type="button" onClick={k.acceptAll} disabled={k.counts.wait === 0} className={primary}><Check className="size-4" />ยอมรับทั้งหมดที่รอตรวจ</button>}</>} />
      {k.done && <DoneBanner k={k} />}
      {k.phase === 'start' && <SourcePicker k={k} columns />}
      {k.phase === 'scan' && <ScanProgress k={k} />}
      {work && (
        <div className={`${panel} flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm`}>
          <span className="flex items-center gap-2 font-semibold text-slate-800"><Globe className="size-4 text-[#0B8A62]" />แหล่งล่าสุด: {k.history[0]?.name || 'กรอกเอง'}</span>
          <span className="text-slate-500">{k.history[0]?.at}</span>
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={() => k.scan('web', MOCK.domain)} className={quiet}><RotateCcw className="size-3.5" />สแกนเว็บใหม่</button>
            <button type="button" onClick={k.reset} className={quiet}>เปลี่ยนแหล่งข้อมูล</button>
          </div>
        </div>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <section className={`${panel} min-w-0 overflow-hidden`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-3">
            <div className={segment} role="tablist">
              {tabs.map(([id, l, n]) => <button key={id} role="tab" aria-selected={filter === id} type="button" onClick={() => setFilter(id)} className={segmentItem(filter === id)}>{l} <span className="text-xs opacity-70">{n}</span></button>)}
            </div>
            <div className="relative w-full sm:w-64"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="ค้นหาในโปรไฟล์" aria-label="ค้นหาในโปรไฟล์" className={`${field} !h-9 pl-9`} /></div>
          </div>
          <div className="hidden grid-cols-[2.5rem_11rem_minmax(0,1fr)_7rem_5.5rem_13rem] gap-3 border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-500 lg:grid">
            <span>#</span><span>เรื่อง</span><span>คำตอบที่ AI ร่าง</span><span>มาจาก</span><span>สถานะ</span><span className="text-right">ทำอะไร</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {rows.map(t => {
              const isOpen = open === t.id; const e = work && isEmpty(t.id, k.data);
              return (
                <li key={t.id}>
                  <div className="grid items-center gap-x-3 gap-y-2 px-4 py-3.5 lg:grid-cols-[2.5rem_11rem_minmax(0,1fr)_7rem_5.5rem_13rem]">
                    <span className="hidden text-sm text-slate-400 lg:block">{IDS.indexOf(t.id) + 1}</span>
                    <span className="flex items-center gap-2 text-sm font-semibold text-[#10231B]"><t.Icon className="size-4 shrink-0 text-slate-500" />{t.k}</span>
                    <p className={`min-w-0 text-sm ${work && !e ? 'text-slate-700' : 'italic text-slate-400'} lg:truncate`}>{!work ? 'รอข้อมูลจากแหล่งที่เลือก' : e ? 'ยังไม่มีคำตอบ — กดแก้ไขเพื่อกรอก' : summary(t.id, k.data)}</p>
                    <span className="text-xs text-slate-500">{work ? (k.history[0]?.kind === 'self' ? 'กรอกเอง' : t.from) : '—'}</span>
                    <span>{work ? <StatusChip s={k.status[t.id]} /> : <span className="text-xs text-slate-400">รอสแกน</span>}</span>
                    <div className="flex justify-end gap-1.5">
                      {work && <>
                        <button type="button" onClick={() => k.setStatusOf(t.id, 'ok')} disabled={e || k.status[t.id] === 'ok'} className={`${quiet} px-2.5`} aria-label={`ยืนยัน ${t.k}`}><Check className="size-4" /></button>
                        <button type="button" onClick={() => k.setStatusOf(t.id, 'skip')} disabled={k.status[t.id] === 'skip'} className={`${quiet} px-2.5`}>ข้าม</button>
                        <button type="button" onClick={() => setOpen(isOpen ? null : t.id)} aria-expanded={isOpen} className={`${quiet} px-2.5`}><Pencil className="size-3.5" />แก้<ChevronDown className={`size-3.5 transition-transform motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`} /></button>
                      </>}
                    </div>
                  </div>
                  {isOpen && work && <div className="space-y-3 border-t border-slate-100 bg-slate-50/60 px-4 py-4 lg:pl-[3.5rem]"><p className="text-sm text-slate-600">{t.q} · {t.hint}</p><SkipNote s={k.status[t.id]} /><EditorBody k={k} id={t.id} /></div>}
                </li>
              );
            })}
            {!rows.length && <li className="px-4 py-10 text-center text-sm text-slate-500">ไม่มีเรื่องที่ตรงกับตัวกรอง <button type="button" onClick={() => { setFilter('all'); setQ(''); }} className="font-semibold text-emerald-800 underline">ดูทั้งหมด</button></li>}
          </ul>
        </section>
        <aside className="space-y-5">
          <div className={`${panel} p-4`}><Meter k={k} /></div>
          <div className={`${panel} p-4`}><h3 className="mb-2 text-sm font-bold text-[#10231B]">ประวัติการสแกน</h3><SourceHistory k={k} /></div>
          <div className={`${panel} p-4`}><h3 className="mb-1 text-sm font-bold text-[#10231B]">สแกนคู่แข่ง</h3><CompetitorPanel k={k} /></div>
          <div className={`${panel} p-4`}><NextLinks k={k} /></div>
        </aside>
      </div>
    </div>
  );
}

/* ═════════ แบบ 3: แท็บโปรไฟล์เต็มหน้า (การ์ดแก้ในที่ · แหล่งข้อมูล · คู่แข่ง · AI เห็น) ═════════ */
function TabsVariant() {
  const k = useKnowledge();
  const [tab, setTab] = useState<'profile' | 'source' | 'comp' | 'ai'>('profile');
  const [open, setOpen] = useState<TopicId | null>(null);
  const stats: [string, number, string][] = [['พร้อมใช้', k.filled, 'text-[#0B8A62]'], ['รอตรวจ', k.counts.wait, 'text-amber-600'], ['ข้ามไว้', k.counts.skip, 'text-slate-500'], ['แก้แล้ว', k.counts.edited, 'text-[#0C2A1E]']];
  const work = k.phase === 'work';
  return (
    <div className="w-full space-y-5">
      <Header k={k} right={<><ResetBtn k={k} />{work && k.counts.wait > 0 && <button type="button" onClick={k.acceptAll} className={primary}><Check className="size-4" />ยอมรับที่เหลือ ({k.counts.wait})</button>}</>} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,1fr))]">
        <div className={`${panel} p-4 sm:col-span-2 xl:col-span-1`}><Meter k={k} /></div>
        {stats.map(([l, n, c]) => <div key={l} className={`${panel} p-4`}><p className="text-xs font-semibold text-slate-500">{l}</p><p className={`mt-1 text-2xl font-bold ${c}`}>{work ? n : '–'}</p></div>)}
      </div>
      {k.done && <DoneBanner k={k} />}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
        <div className="flex gap-1" role="tablist">
          {([['profile', 'โปรไฟล์ 7 เรื่อง'], ['source', 'แหล่งข้อมูลและประวัติ'], ['comp', 'คู่แข่ง'], ['ai', 'AI เห็นอย่างไร']] as const).map(([id, l]) => (
            <button key={id} role="tab" aria-selected={tab === id} type="button" onClick={() => setTab(id)}
              className={`-mb-px h-11 border-b-2 px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-emerald-600 ${tab === id ? 'border-[#0B8A62] text-[#0B8A62]' : 'border-transparent text-slate-600 hover:text-slate-900'}`}>{l}</button>
          ))}
        </div>
      </div>
      {tab === 'profile' && (
        k.phase === 'start' ? (
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
            <div><h2 className="mb-3 text-base font-bold text-[#10231B]">เริ่มจากอะไรดี</h2><SourcePicker k={k} columns /></div>
            <div className={`${panel} p-4`}><h3 className="text-sm font-bold text-[#10231B]">AI จะร่างให้ 7 เรื่อง</h3>
              <ul className="mt-2 divide-y divide-slate-100">{TOPICS.map(t => <li key={t.id} className="flex items-center gap-2.5 py-2 text-sm text-slate-700"><t.Icon className="size-4 text-slate-400" />{t.k}<span className="ml-auto text-xs text-slate-400">รอข้อมูล</span></li>)}</ul></div>
          </div>
        ) : k.phase === 'scan' ? <ScanProgress k={k} /> : (
          <div className="grid items-start gap-4 lg:grid-cols-2 2xl:grid-cols-3">
            {TOPICS.map(t => {
              const isOpen = open === t.id; const wide = t.id === 'keywords';
              return (
                <article key={t.id} className={`${panel} flex flex-col p-4 ${wide || isOpen ? 'lg:col-span-2' : ''}`}>
                  <div className="flex items-start gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#E6F4EE] text-[#0B8A62]"><t.Icon className="size-4.5" /></span>
                    <div className="min-w-0 flex-1"><h3 className="text-sm font-bold text-[#10231B]">{t.k}</h3><p className="text-xs text-slate-500">{t.q}</p></div>
                    <StatusChip s={k.status[t.id]} />
                  </div>
                  {!isOpen && <p className={`mt-3 flex-1 text-sm ${isEmpty(t.id, k.data) ? 'italic text-slate-400' : 'text-slate-700'} ${k.status[t.id] === 'skip' ? 'opacity-60' : ''}`}>{isEmpty(t.id, k.data) ? 'ยังไม่มีคำตอบ' : summary(t.id, k.data)}</p>}
                  {isOpen && <div className="mt-3 space-y-3"><SkipNote s={k.status[t.id]} /><EditorBody k={k} id={t.id} /></div>}
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <button type="button" onClick={() => setOpen(isOpen ? null : t.id)} className={quiet}><Pencil className="size-3.5" />{isOpen ? 'เสร็จ' : 'แก้ไข'}</button>
                    <button type="button" disabled={isEmpty(t.id, k.data) || k.status[t.id] === 'ok'} onClick={() => k.setStatusOf(t.id, 'ok')} className={quiet}><Check className="size-3.5" />ถูกต้อง</button>
                    <button type="button" disabled={k.status[t.id] === 'skip'} onClick={() => k.setStatusOf(t.id, 'skip')} className={quiet}>ข้าม</button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}
      {tab === 'source' && (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="space-y-4"><h2 className="text-base font-bold text-[#10231B]">{work ? 'เพิ่มหรือสแกนแหล่งข้อมูลใหม่' : 'เลือกแหล่งข้อมูล'}</h2>{k.phase === 'scan' ? <ScanProgress k={k} /> : <SourcePicker k={k} columns />}
            {work && <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-900">สแกนใหม่จะร่างคำตอบใหม่ทั้ง 7 เรื่อง และล้างสถานะที่ตรวจไว้ ถ้าไม่อยากเสียงานเดิม ให้แก้ในแท็บโปรไฟล์แทน</p>}</div>
          <div className={`${panel} p-4`}><h3 className="mb-2 text-sm font-bold text-[#10231B]">ประวัติแหล่งข้อมูล</h3><SourceHistory k={k} /></div>
        </div>
      )}
      {tab === 'comp' && (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className={`${panel} p-5`}><h2 className="mb-1 text-base font-bold text-[#10231B]">สแกนเว็บคู่แข่ง</h2><CompetitorPanel k={k} /></div>
          <div className={`${panel} p-4`}><h3 className="mb-2 text-sm font-bold text-[#10231B]">คำที่คุณมีแล้ว</h3>
            <div className="flex flex-wrap gap-1.5">{k.data.keywords.filter(x => x.on).map(x => <span key={x.term} className="rounded-full bg-[#E6F4EE] px-2.5 py-1 text-xs font-medium text-[#0C2A1E]">{x.term}</span>)}
              {!k.data.keywords.some(x => x.on) && <p className="text-sm text-slate-500">ยังไม่มีคำที่เลือก</p>}</div>
            <NextLinks k={k} className="mt-4 border-t border-slate-100 pt-4" /></div>
        </div>
      )}
      {tab === 'ai' && (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className={`${panel} p-5`}><h2 className="mb-1 text-base font-bold text-[#10231B]">AI เห็นธุรกิจคุณอย่างนี้ตอนเขียนบทความ</h2><p className="mb-4 text-sm text-slate-600">เรื่องที่ข้ามหรือยังไม่ยืนยัน AI จะไม่เดาและไม่ใช้</p><AiPreview k={k} /></div>
          <div className={`${panel} p-4`}><NextLinks k={k} /></div>
        </div>
      )}
    </div>
  );
}

export const variants: ComponentType[] = [WorkspaceVariant, ReviewTableVariant, TabsVariant];
