// ดีไซน์หน้า "ตรวจเว็บ" แบบเดียว: แดชบอร์ดสำรวจรายหน้า (หน้าเริ่ม → สแกน → ผลลัพธ์ระดับ Ubersuggest)
// ข้อมูลจำลอง ไม่เรียกระบบจริง · กราฟทั้งหมดเป็น SVG ในไฟล์นี้
import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown, ArrowRight, ArrowUp, Check, CheckCircle2, ChevronDown, CircleDashed, Clock, Copy, ExternalLink, FileDown,
  Gauge, Globe, History, Info, Link2, ListChecks, Loader2, Map as MapIcon, PenLine, RotateCcw, ScanSearch, Search,
  Share2, Smartphone, Sparkles, TrendingUp, X, XCircle, Zap,
} from 'lucide-react';
import { field, label, panel, primary, quiet, segment, segmentItem } from '@/lib/ui';
import { MOCK, nextOf, prevOf } from './kit';

export const styles: string[] = ['แดชบอร์ดสุขภาพเว็บ'];

/* ───────── ข้อมูลจำลอง ───────── */
type Sev = 'critical' | 'warn' | 'info';
type Cat = 'on' | 'speed' | 'content' | 'links' | 'mobile' | 'index';
interface IssueDef { id: string; sev: Sev; cat: Cat; title: string; why: string; how: string; gain: number; hard: boolean; mins: string; prev: number }
interface PageRow { path: string; title: string; score: number; on: number; tech: number; ms: number; words: number; issues: string[] }

const ISSUES: IssueDef[] = [
  { id: 'meta', sev: 'critical', cat: 'on', title: 'หน้าเว็บยังไม่มีคำอธิบายใต้ชื่อ', gain: 8, hard: false, mins: '~10 นาที', prev: 9,
    why: 'คำอธิบายสั้นๆ ที่ขึ้นใต้ชื่อเว็บใน Google ถ้าไม่มี Google จะหยิบข้อความแบบสุ่มมาแทน คนเลยไม่อยากคลิก',
    how: 'เขียนคำอธิบาย 140-160 ตัวอักษรต่อหน้า บอกว่าหน้านี้ช่วยลูกค้าเรื่องอะไร' },
  { id: 'mobile', sev: 'critical', cat: 'mobile', title: 'บางหน้าอ่านยากบนมือถือ', gain: 7, hard: true, mins: '~2 ชม.', prev: 5,
    why: 'คนส่วนใหญ่ค้นหาจากมือถือ ถ้าตัวหนังสือเล็กหรือปุ่มชิดกัน เขาจะกดออกทันที และ Google ก็ลดอันดับหน้าแบบนี้',
    how: 'ขยายตัวอักษรเป็นอย่างน้อย 16 พิกเซล และเว้นระยะระหว่างปุ่มให้นิ้วกดง่าย' },
  { id: 'h1', sev: 'critical', cat: 'on', title: 'มีหัวข้อใหญ่มากกว่าหนึ่งอันในหน้าเดียว', gain: 6, hard: false, mins: '~5 นาที', prev: 3,
    why: 'หัวข้อใหญ่ของหน้าควรมีอันเดียว เหมือนชื่อหนังสือหนึ่งเล่ม ถ้ามีหลายอัน Google จะสับสนว่าหน้านี้พูดเรื่องอะไร',
    how: 'เก็บหัวข้อใหญ่ไว้หนึ่งอัน ที่เหลือเปลี่ยนเป็นหัวข้อรอง' },
  { id: 'broken', sev: 'critical', cat: 'links', title: 'มีลิงก์ที่กดแล้วไปหน้าที่ไม่มีอยู่แล้ว', gain: 5, hard: false, mins: '~15 นาที', prev: 4,
    why: 'ลิงก์เสียทำให้ลูกค้าเจอหน้า "ไม่พบหน้านี้" และ Google มองว่าเว็บไม่ได้รับการดูแล',
    how: 'แก้ลิงก์ให้ไปหน้าที่ถูกต้อง หรือลบลิงก์นั้นออก' },
  { id: 'alt', sev: 'warn', cat: 'on', title: 'รูปภาพไม่มีคำบรรยาย', gain: 5, hard: false, mins: '~30 นาที', prev: 8,
    why: 'คำบรรยายรูปคือสิ่งที่ Google ใช้อ่านรูป ใส่แล้วรูปของคุณมีโอกาสขึ้นในผลค้นหารูปภาพ',
    how: 'ใส่คำบรรยายสั้นๆ ว่าในรูปมีอะไร เช่น "ป้ายสแตนเลสยิงเลเซอร์โลโก้"' },
  { id: 'thin', sev: 'warn', cat: 'content', title: 'เนื้อหาในหน้าสั้นเกินไป', gain: 4, hard: true, mins: 'ให้ AI ช่วยได้', prev: 3,
    why: 'หน้าที่มีเนื้อหาน้อยกว่า 300 คำมักตอบคำถามลูกค้าไม่ครบ Google จึงไม่ให้ขึ้นอันดับต้นๆ',
    how: 'เพิ่มเนื้อหาที่ตอบคำถามจริงของลูกค้า หรือให้ AI เขียนบทความเสริมแล้วลิงก์มาที่หน้านี้' },
  { id: 'speed', sev: 'warn', cat: 'speed', title: 'หน้าโหลดช้ากว่า 1.5 วินาที', gain: 4, hard: true, mins: '~1 ชม.', prev: 2,
    why: 'ถ้าหน้าเปิดช้า คนจะกดออกก่อนเห็นเนื้อหา และ Google ใช้ความเร็วเป็นตัวตัดสินอันดับด้วย',
    how: 'ลดขนาดรูป (บีบอัดเป็น WebP) และปิดปลั๊กอินที่ไม่ได้ใช้' },
  { id: 'title', sev: 'warn', cat: 'on', title: 'ชื่อหน้ายาวเกินไป ถูกตัดท้ายใน Google', gain: 3, hard: false, mins: '~10 นาที', prev: 4,
    why: 'ชื่อหน้าที่เกิน 70 ตัวอักษรจะถูกตัดท้ายในผลค้นหา คำสำคัญที่อยู่ท้ายจึงหายไป',
    how: 'ย่อชื่อให้กระชับ และวางคำที่ลูกค้าค้นหาไว้ต้นประโยค' },
  { id: 'canon', sev: 'info', cat: 'index', title: 'ยังไม่ได้บอก Google ว่าหน้าไหนคือหน้าหลัก', gain: 2, hard: true, mins: '~20 นาที', prev: 7,
    why: 'ป้ายหน้าหลักกันไม่ให้ Google มองว่าเว็บคุณมีหน้าซ้ำกัน',
    how: 'ติดตั้งปลั๊กอิน SEO ใน WordPress แล้วเปิดตัวเลือกหน้าหลัก' },
];
const PAGES: PageRow[] = [
  { path: '/', title: 'หน้าแรก', score: 82, on: 85, tech: 79, ms: 2400, words: 620, issues: ['speed'] },
  { path: '/service-laser-logo', title: 'ยิงเลเซอร์โลโก้', score: 41, on: 38, tech: 44, ms: 1900, words: 210, issues: ['meta', 'h1', 'mobile', 'thin', 'alt'] },
  { path: '/service-acrylic', title: 'ตัดอะคริลิก', score: 66, on: 64, tech: 68, ms: 1200, words: 540, issues: ['title', 'alt', 'canon'] },
  { path: '/service-deep-engrave', title: 'งานกัดลึก', score: 63, on: 60, tech: 66, ms: 1100, words: 480, issues: ['meta', 'alt'] },
  { path: '/blog/acrylic-price', title: 'ตัดอะคริลิกราคาเท่าไร', score: 55, on: 52, tech: 58, ms: 1400, words: 900, issues: ['meta', 'h1', 'title', 'canon'] },
  { path: '/blog/choose-material', title: 'วิธีเลือกวัสดุ', score: 71, on: 70, tech: 72, ms: 1000, words: 1200, issues: ['alt', 'canon'] },
  { path: '/about', title: 'เกี่ยวกับเรา', score: 74, on: 72, tech: 76, ms: 900, words: 380, issues: ['meta'] },
  { path: '/contact', title: 'ติดต่อเรา', score: 69, on: 78, tech: 60, ms: 1300, words: 150, issues: ['mobile', 'broken'] },
  { path: '/product/steel-sign', title: 'ป้ายสแตนเลส', score: 48, on: 44, tech: 52, ms: 2100, words: 180, issues: ['meta', 'mobile', 'thin', 'alt', 'title'] },
  { path: '/blog/care-guide', title: 'ดูแลชิ้นงานอย่างไร', score: 77, on: 76, tech: 78, ms: 900, words: 1300, issues: ['canon'] },
  { path: '/service-bulk', title: 'รับงานจำนวนมาก', score: 52, on: 55, tech: 49, ms: 1800, words: 420, issues: ['meta', 'h1', 'mobile', 'speed'] },
  { path: '/blog/customer-works', title: 'ตัวอย่างงานลูกค้า', score: 80, on: 80, tech: 80, ms: 1000, words: 760, issues: ['alt'] },
  { path: '/product/acrylic-stand', title: 'ขาตั้งอะคริลิก', score: 58, on: 54, tech: 62, ms: 1500, words: 330, issues: ['meta', 'alt', 'canon', 'broken'] },
  { path: '/blog/old-promo', title: 'โปรโมชันเก่า', score: 36, on: 30, tech: 42, ms: 1700, words: 120, issues: ['thin', 'broken', 'meta', 'canon'] },
];
const CHECKS = [
  { label: 'เว็บใช้ HTTPS (กุญแจล็อก)', ok: true, detail: 'ปลอดภัย ลูกค้าไม่เห็นคำเตือน' },
  { label: 'มีแผนที่เว็บ (sitemap)', ok: true, detail: 'Google หาหน้าของคุณเจอครบ 14 หน้า' },
  { label: 'ไม่ได้ห้าม Google เข้าอ่านเว็บ', ok: true, detail: 'ไฟล์ robots.txt เปิดทางแล้ว' },
  { label: 'ไม่มีหน้าที่ส่งต่อวนหลายทอด', ok: true, detail: 'ลิงก์ส่งต่อไม่เกิน 1 ทอด' },
  { label: 'มีไฟล์ robots.txt และ sitemap ตรงกัน', ok: true, detail: 'ที่อยู่ในแผนที่เว็บเปิดได้ทุกหน้า' },
  { label: 'เปิดบนมือถือได้ดี', ok: false, detail: 'ตัวหนังสือเล็กเกินไปใน 4 หน้า' },
  { label: 'หน้าแรกโหลดเร็วพอ', ok: false, detail: 'ใช้ 2.4 วินาที ควรไม่เกิน 1.5 วินาที' },
  { label: 'มีข้อมูลธุรกิจให้ Google (schema)', ok: false, detail: 'ยังไม่มีชื่อร้าน ที่อยู่ เวลาเปิด-ปิดในรูปแบบที่ Google อ่านออก' },
];
const HISTORY = [
  { id: 'h3', host: MOCK.domain, date: '2 ธ.ค. 2569', score: 49, on: 52, tech: 46, pages: 14, issues: 9 },
  { id: 'h2', host: MOCK.domain, date: '18 พ.ย. 2569', score: 41, on: 44, tech: 38, pages: 12, issues: 11 },
  { id: 'h1', host: 'laser-sample-shop.com', date: '5 พ.ย. 2569', score: 63, on: 66, tech: 60, pages: 8, issues: 5 },
];
const TREND = [{ d: '4 พ.ย.', s: 34 }, { d: '18 พ.ย.', s: 41 }, { d: '2 ธ.ค.', s: 49 }, { d: 'วันนี้', s: 58 }];
const TOTAL = 58;
const CATS: { id: Cat; name: string; hint: string; score: number; prev: number; icon: ReactNode }[] = [
  { id: 'on', name: 'SEO ในหน้า', hint: 'ชื่อ คำอธิบาย หัวข้อ รูป', score: 61, prev: 52, icon: <Search className="size-4" /> },
  { id: 'speed', name: 'ความเร็ว', hint: 'เวลาเปิดหน้า ขนาดรูป', score: 52, prev: 47, icon: <Zap className="size-4" /> },
  { id: 'content', name: 'เนื้อหา', hint: 'ความยาว ความครบถ้วน', score: 64, prev: 58, icon: <PenLine className="size-4" /> },
  { id: 'links', name: 'ลิงก์', hint: 'ลิงก์ภายใน ลิงก์เสีย', score: 58, prev: 50, icon: <Link2 className="size-4" /> },
  { id: 'mobile', name: 'มือถือ', hint: 'ตัวอักษร ปุ่ม การแสดงผล', score: 47, prev: 38, icon: <Smartphone className="size-4" /> },
  { id: 'index', name: 'การเข้าถึงของ Google', hint: 'sitemap robots หน้าหลัก', score: 78, prev: 70, icon: <Globe className="size-4" /> },
];
const SEV: Record<Sev, { label: string; en: string; dot: string; chip: string; solid: string; hex: string }> = {
  critical: { label: 'ต้องแก้', en: 'Errors', dot: 'bg-red-600', chip: 'bg-red-50 text-red-700 border-red-200', solid: 'bg-red-500', hex: '#EF4444' },
  warn: { label: 'ควรแก้', en: 'Warnings', dot: 'bg-amber-500', chip: 'bg-[#FDF3DC] text-amber-800 border-amber-200', solid: 'bg-[#F2A93B]', hex: '#F2A93B' },
  info: { label: 'แนะนำ', en: 'Notices', dot: 'bg-slate-400', chip: 'bg-slate-100 text-slate-600 border-slate-200', solid: 'bg-sky-400', hex: '#38BDF8' },
};
const SEVS: Sev[] = ['critical', 'warn', 'info'];
const issueOf = (id: string) => ISSUES.find(i => i.id === id)!;
const pagesOf = (id: string) => PAGES.filter(p => p.issues.includes(id));
const sevHits = (s: Sev) => ISSUES.filter(i => i.sev === s).reduce((n, i) => n + pagesOf(i.id).length, 0);
const tone = (s: number) => (s >= 80 ? '#0B8A62' : s >= 60 ? '#B7791F' : '#DC2626');
const verdict = (s: number) => (s >= 80 ? 'แข็งแรง' : s >= 60 ? 'พอใช้' : s >= 45 ? 'ต้องปรับปรุง' : 'ยังมีจุดอ่อนเยอะ');
const cleanHost = (h: string) => h.trim().replace(/^https?:\/\//, '').replace(/\/$/, '');
const ring = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600';
const groupOf = (path: string) => (path.startsWith('/blog') ? 'บทความ (/blog)' : path.startsWith('/product') ? 'สินค้า (/product)' : path.startsWith('/service') ? 'บริการ (/service)' : 'หน้าทั่วไป');
const impactOf = (g: number) => (g >= 6 ? 'สูง' : g >= 4 ? 'กลาง' : 'ต่ำ');
const NOW_ISSUE_TOTAL = ISSUES.reduce((n, i) => n + pagesOf(i.id).length, 0);
const PREV_ISSUE_TOTAL = ISSUES.reduce((n, i) => n + i.prev, 0);

/* ───────── ตัวช่วยร่วม ───────── */
function useTicker(active: boolean, onDone: () => void, speed: number) {
  const [p, setP] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!active) { setP(0); return; }
    const t = window.setInterval(() => setP(v => Math.min(100, v + speed + Math.random() * 1.2)), 120);
    return () => window.clearInterval(t);
  }, [active, speed]);
  useEffect(() => { if (active && p >= 100) done.current(); }, [active, p]);
  return p;
}
const Crumb = ({ host }: { host: string }) => (
  <p className="flex flex-wrap items-center gap-x-2 text-sm text-slate-500">
    <span className="font-semibold text-[#0C2A1E]">{MOCK.project}</span><span aria-hidden>·</span>
    <span className="inline-flex items-center gap-1"><Globe className="size-3.5" />{host}</span>
  </p>
);
function FlowLinks({ done }: { done: boolean }) {
  const p = prevOf('audit'), n = nextOf('audit');
  return (
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-sm">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-slate-600">
        {p && <Link to={`/design/${p.id}/1`} className="hover:text-slate-900">← ก่อนหน้า: {p.label}</Link>}
        <span className="inline-flex items-center gap-1.5"><Info className="size-4 text-amber-600" />ข้อมูลธุรกิจยังว่าง <Link to="/design/knowledge/1" className="font-semibold text-emerald-800 hover:underline">เติมเพื่อให้ AI เขียนตรงขึ้น</Link></span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {done && <Link to="/design/queue/1" className={quiet}><PenLine className="size-4" /> สร้างบทความแก้จุดอ่อน</Link>}
        {n && <Link to={`/design/${n.id}/1`} className={quiet}><MapIcon className="size-4" /> ถัดไป: {n.label} <ArrowRight className="size-4" /></Link>}
      </div>
    </footer>
  );
}
const Delta = ({ d, goodWhenUp = true, dark = false }: { d: number; goodWhenUp?: boolean; dark?: boolean }) => {
  const good = goodWhenUp ? d >= 0 : d <= 0;
  const c = good ? (dark ? 'text-emerald-300' : 'text-emerald-700') : (dark ? 'text-red-300' : 'text-red-600');
  return <span className={`inline-flex items-center gap-0.5 font-semibold ${c}`}>{d >= 0 ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" />}{Math.abs(d)}</span>;
};
const Bar = ({ value, h = 'h-1.5' }: { value: number; h?: string }) => <span className={`block ${h} w-full overflow-hidden rounded-full bg-slate-100`}><span className="block h-full rounded-full" style={{ width: `${value}%`, background: tone(value) }} /></span>;

function Ring({ value, size = 64, children, track = '#E2E8F0' }: { value: number; size?: number; children?: ReactNode; track?: string }) {
  const r = 26, c = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 64 64" className="size-full -rotate-90" aria-hidden><circle cx="32" cy="32" r={r} fill="none" stroke={track} strokeWidth="7" /><circle cx="32" cy="32" r={r} fill="none" stroke={tone(value)} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${(value / 100) * c} ${c}`} /></svg>
      <span className="absolute text-center font-bold leading-none">{children ?? value}</span>
    </span>
  );
}

/** เกจครึ่งวงกลมสำหรับคะแนนรวม: เติมจาก 0 เมื่อโผล่ขึ้นมา */
function BigGauge({ value, projected }: { value: number; projected: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setOn(true), 80); return () => window.clearTimeout(t); }, []);
  const L = Math.PI * 90;
  const pt = (v: number, rr: number) => { const a = Math.PI * (1 - v / 100); return [110 + rr * Math.cos(a), 110 - rr * Math.sin(a)]; };
  return (
    <figure className="relative mx-auto w-full max-w-[18rem]" aria-label={`คะแนนสุขภาพเว็บ ${value} จาก 100`}>
      <svg viewBox="0 0 220 128" className="w-full" aria-hidden>
        <defs><linearGradient id="gaugeG" x1="0" x2="1"><stop offset="0" stopColor="#F87171" /><stop offset="0.5" stopColor="#F2A93B" /><stop offset="1" stopColor="#34D399" /></linearGradient></defs>
        <path d="M20 110 A90 90 0 0 1 200 110" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="16" strokeLinecap="round" />
        {projected > value && <path d="M20 110 A90 90 0 0 1 200 110" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="16" strokeLinecap="round" strokeDasharray={`${(projected / 100) * L} ${L}`} className="transition-all duration-500 motion-reduce:transition-none" />}
        <path d="M20 110 A90 90 0 0 1 200 110" fill="none" stroke="url(#gaugeG)" strokeWidth="16" strokeLinecap="round" strokeDasharray={`${on ? (value / 100) * L : 0} ${L}`} className="transition-all duration-[1200ms] ease-out motion-reduce:transition-none" />
        {[40, 60, 80].map(t => { const [x1, y1] = pt(t, 80), [x2, y2] = pt(t, 100); return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />; })}
        {[0, 40, 60, 80, 100].map(t => { const [x, y] = pt(t, 112); return <text key={t} x={x} y={y + 3} textAnchor="middle" fontSize="8" fill="rgba(255,255,255,0.55)">{t}</text>; })}
      </svg>
      <figcaption className="absolute inset-x-0 bottom-0 text-center">
        <span className="block text-6xl font-bold leading-none text-white">{value}</span>
        <span className="mt-1 block text-sm text-emerald-100/80">จาก 100 · {verdict(value)}</span>
      </figcaption>
    </figure>
  );
}

/** แถบแบ่งส่วน: ความกว้างตามจำนวน */
function SegBar({ parts, h = 'h-3' }: { parts: { v: number; c: string; l: string }[]; h?: string }) {
  const sum = parts.reduce((n, x) => n + x.v, 0) || 1;
  return (
    <div className={`flex ${h} w-full gap-0.5 overflow-hidden rounded-full`} role="img" aria-label={parts.map(x => `${x.l} ${x.v}`).join(' · ')}>
      {parts.map(x => <span key={x.l} className="block h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(x.v / sum) * 100}%`, background: x.c }} />)}
    </div>
  );
}

function Donut({ parts, size = 132, centre }: { parts: { v: number; c: string; l: string }[]; size?: number; centre: ReactNode }) {
  const r = 40, C = 2 * Math.PI * r, sum = parts.reduce((n, x) => n + x.v, 0) || 1;
  let acc = 0;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} role="img" aria-label={parts.map(x => `${x.l} ${x.v}`).join(' · ')}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="#F1F5F9" strokeWidth="13" />
        {parts.map(x => { const len = (x.v / sum) * C, off = -acc; acc += len; return <circle key={x.l} cx="50" cy="50" r={r} fill="none" stroke={x.c} strokeWidth="13" strokeDasharray={`${Math.max(0, len - 1.5)} ${C}`} strokeDashoffset={off} />; })}
      </svg>
      <span className="absolute text-center leading-tight">{centre}</span>
    </span>
  );
}

function Spark({ data, w = 260, h = 88, dark = false }: { data: { d: string; s: number }[]; w?: number; h?: number; dark?: boolean }) {
  const px = 14, py = 14, min = 20, max = 100;
  const xy = data.map((x, i) => [px + (i / (data.length - 1)) * (w - px * 2), py + (1 - (x.s - min) / (max - min)) * (h - py * 2 - 12)] as const);
  const line = xy.map(([x, y]) => `${x},${y}`).join(' ');
  const stroke = dark ? '#6EE7B7' : '#0B8A62';
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={`แนวโน้มคะแนน ${data.map(x => x.s).join(' → ')}`}>
      <polygon points={`${xy[0][0]},${h - 12} ${line} ${xy[xy.length - 1][0]},${h - 12}`} fill={stroke} opacity="0.14" />
      <polyline points={line} fill="none" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {xy.map(([x, y], i) => (
        <g key={data[i].d}>
          <circle cx={x} cy={y} r={i === xy.length - 1 ? 5 : 3.5} fill={i === xy.length - 1 ? '#F2A93B' : stroke} stroke={dark ? '#0C2A1E' : '#fff'} strokeWidth="2" />
          <text x={x} y={y - 9} textAnchor="middle" fontSize="10" fontWeight="700" fill={dark ? '#fff' : '#10231B'}>{data[i].s}</text>
          <text x={x} y={h - 1} textAnchor="middle" fontSize="8.5" fill={dark ? 'rgba(255,255,255,0.6)' : '#64748B'}>{data[i].d}</text>
        </g>
      ))}
    </svg>
  );
}

/** แท่งเล็กสามแท่งต่อหน้า: เนื้อหา · เทคนิค · ความเร็ว */
function MiniBars({ pg }: { pg: PageRow }) {
  const speed = Math.max(10, Math.round(100 - (pg.ms - 800) / 18));
  const v = [pg.on, pg.tech, speed];
  return (
    <svg viewBox="0 0 30 22" className="h-5 w-8" aria-label={`เนื้อหา ${pg.on} เทคนิค ${pg.tech} ความเร็ว ${speed}`} role="img">
      {v.map((x, i) => <rect key={i} x={i * 10 + 1} y={22 - (x / 100) * 22} width="8" height={(x / 100) * 22} rx="2" fill={tone(x)} opacity="0.85" />)}
    </svg>
  );
}

const SCAN_STEPS = ['เปิดหน้าแรกและอ่านเหมือน Google', 'หารายชื่อหน้าทั้งหมด', 'ตรวจทีละหน้า', 'ให้คะแนนและเรียงตามความสำคัญ'];
const SECTIONS: [string, string][] = [['a-ov', 'ภาพรวม'], ['a-cat', 'หมวดคะแนน'], ['a-fix', 'สิ่งที่ควรแก้ก่อน'], ['a-trend', 'แนวโน้มและการกระจาย'], ['a-chk', 'เช็กลิสต์'], ['a-pages', 'รายหน้า']];

/* ═════════════════════════════════════════════════════════════
   หน้าตรวจเว็บ
   ═════════════════════════════════════════════════════════════ */
function AuditDashboard() {
  const [stage, setStage] = useState<'start' | 'scan' | 'done'>('start');
  const [addr, setAddr] = useState('');
  const [host, setHost] = useState(MOCK.domain);
  const [cmp, setCmp] = useState('h3');
  const [fixed, setFixed] = useState<Set<string>>(new Set());
  const [openFix, setOpenFix] = useState<string | null>('meta');
  const [pdfOpen, setPdfOpen] = useState(false);
  const [agency, setAgency] = useState('');
  const [client, setClient] = useState(MOCK.project);
  const [saved, setSaved] = useState(false);
  const [shared, setShared] = useState(false);
  const [active, setActive] = useState('a-ov');
  const [q, setQ] = useState('');
  const [sevF, setSevF] = useState<'all' | Sev>('all');
  const [catF, setCatF] = useState<'all' | Cat>('all');
  const [weak, setWeak] = useState(false);
  const [sort, setSort] = useState<'score' | 'path' | 'ms'>('score');
  const [openRow, setOpenRow] = useState<string | null>('/service-laser-logo');

  const p = useTicker(stage === 'scan', () => setStage('done'), 1.6);
  const begin = (h: string) => { const c = cleanHost(h); if (!c) return; setHost(c); setFixed(new Set()); setStage('scan'); };
  const found = Math.min(PAGES.length, Math.ceil(p / 12) + 1);
  const read = Math.min(found, Math.floor((p / 100) * (PAGES.length + 1)));
  const prevRun = HISTORY.find(h => h.id === cmp) || HISTORY[0];

  /* ติดตามว่าเลื่อนอยู่ที่หัวข้อไหน เพื่อไฮไลต์เมนูลอย */
  useEffect(() => {
    if (stage !== 'done') return;
    const els = SECTIONS.map(([id]) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(es => { const v = es.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setActive(v.target.id); }, { rootMargin: '-20% 0px -65% 0px' });
    els.forEach(e => io.observe(e));
    return () => io.disconnect();
  }, [stage]);

  const ranked = useMemo(() => [...ISSUES].sort((a, b) => b.gain / (b.hard ? 2 : 1) - a.gain / (a.hard ? 2 : 1)), []);
  const gainFixed = ranked.filter(i => fixed.has(i.id)).reduce((n, i) => n + i.gain, 0);
  const projected = Math.min(100, TOTAL + gainFixed);
  const toggleFix = (id: string) => setFixed(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const dist = useMemo(() => Array.from({ length: 7 }, (_, i) => { const lo = 30 + i * 10; return { lo, n: PAGES.filter(x => x.score >= lo && x.score < lo + 10).length }; }), []);
  const distMax = Math.max(...dist.map(d => d.n));
  const byCat = useMemo(() => CATS.map(c => ({ ...c, n: ISSUES.filter(i => i.cat === c.id).reduce((s, i) => s + pagesOf(i.id).length, 0) })), []);

  const rows = useMemo(() => PAGES.filter(pg =>
    (!weak || pg.score < 60) && (!q.trim() || pg.title.includes(q.trim()) || pg.path.includes(q.trim().toLowerCase())) &&
    (sevF === 'all' || pg.issues.some(id => issueOf(id).sev === sevF)) && (catF === 'all' || pg.issues.some(id => issueOf(id).cat === catF)),
  ).sort((a, b) => (sort === 'score' ? a.score - b.score : sort === 'ms' ? b.ms - a.ms : a.path.localeCompare(b.path))), [weak, q, sevF, catF, sort]);
  const passN = CHECKS.filter(c => c.ok).length;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Crumb host={host} />
          <h1 className="text-2xl font-bold tracking-tight text-[#10231B]">{stage === 'done' ? 'ผลตรวจสุขภาพเว็บ' : stage === 'scan' ? 'กำลังตรวจเว็บ' : 'ตรวจเว็บ'}</h1>
          <p className="max-w-2xl text-slate-600">{stage === 'done' ? <>ตรวจ {PAGES.length} หน้า เมื่อสักครู่ · เริ่มจาก "สิ่งที่ควรแก้ก่อน" แล้วค่อยดูรายหน้า</> : stage === 'scan' ? 'ระบบกำลังไล่เปิดทุกหน้าและให้คะแนนทีละหน้า รออยู่หน้านี้ได้เลย' : 'ระบบจะไล่เปิดทุกหน้าของเว็บ ให้คะแนนสุขภาพ SEO และบอกว่าควรแก้อะไรก่อน'}</p>
        </div>
        {stage === 'done' && (
          <div className="relative flex flex-wrap gap-2">
            <button type="button" onClick={() => setStage('start')} className={`${quiet} !h-11`}><RotateCcw className="size-4" /> ตรวจใหม่</button>
            <button type="button" onClick={() => { setShared(true); window.setTimeout(() => setShared(false), 2200); }} className={`${quiet} !h-11`}>{shared ? <><Check className="size-4 text-emerald-700" /> คัดลอกลิงก์แล้ว</> : <><Share2 className="size-4" /> แชร์ผลตรวจ</>}</button>
            <button type="button" onClick={() => { setPdfOpen(v => !v); setSaved(false); }} aria-expanded={pdfOpen} className={primary}><FileDown className="size-4" /> ส่งออก PDF</button>
            {pdfOpen && (
              <div className={`${panel} absolute right-0 top-full z-30 mt-2 w-80 space-y-3 p-4 shadow-xl`} role="dialog" aria-label="ตั้งค่ารายงาน PDF">
                <div className="flex items-start justify-between"><h2 className="font-bold text-[#10231B]">รายงาน PDF ส่งลูกค้า</h2><button type="button" aria-label="ปิด" onClick={() => setPdfOpen(false)} className={`rounded p-1 text-slate-500 hover:bg-slate-100 ${ring}`}><X className="size-4" /></button></div>
                <div><label htmlFor="e-ag" className={label}>ชื่อบริษัทของคุณ</label><input id="e-ag" className={field} value={agency} maxLength={80} onChange={e => setAgency(e.target.value)} placeholder="แสดงที่หัวรายงาน" /></div>
                <div><label htmlFor="e-cl" className={label}>ชื่อลูกค้า</label><input id="e-cl" className={field} value={client} maxLength={80} onChange={e => setClient(e.target.value)} placeholder="ไม่บังคับ" /></div>
                <button type="button" onClick={() => setSaved(true)} className={`${primary} w-full`}>บันทึกเป็น PDF</button>
                {saved && <p className="text-xs text-emerald-800" role="status">เปิดหน้าต่างพิมพ์แล้ว เลือก "บันทึกเป็น PDF" · หัวรายงาน: {agency || 'ไม่ระบุบริษัท'} / {client || 'ไม่ระบุลูกค้า'}</p>}
              </div>
            )}
          </div>
        )}
      </header>

      {/* ───── หน้าเริ่ม ───── */}
      {stage === 'start' && (
        <>
          <div className="grid gap-5 lg:grid-cols-2">
            <button type="button" onClick={() => begin(MOCK.domain)} className={`group flex flex-col justify-between gap-6 rounded-2xl bg-[#0B8A62] p-6 text-left text-white hover:bg-[#097552] ${ring}`}>
              <span className="flex items-center gap-4"><span className="flex size-14 items-center justify-center rounded-2xl bg-white/15"><Globe className="size-7" /></span><span><b className="block text-xl">ตรวจเว็บของฉันเลย</b><span className="text-white/85">{MOCK.domain} · เว็บที่เชื่อมไว้</span></span></span>
              <span className="flex items-center justify-between text-sm text-white/90"><span>ตรวจล่าสุด 2 ธ.ค. · 49 คะแนน · 14 หน้า</span><span className="inline-flex items-center gap-1.5 font-semibold">เริ่มคลิกเดียว <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></span></span>
            </button>
            <section className={`${panel} space-y-4 p-6`}>
              <h2 className="font-bold text-[#10231B]">หรือตรวจเว็บอื่น</h2>
              <form onSubmit={e => { e.preventDefault(); begin(addr); }} className="flex flex-col gap-2 sm:flex-row">
                <input aria-label="ที่อยู่เว็บ" inputMode="url" className={`${field} min-w-0 flex-1`} placeholder="เช่น example.com (เว็บคู่แข่งหรือเว็บลูกค้า)" value={addr} onChange={e => setAddr(e.target.value)} />
                <button className={primary} disabled={!addr.trim()}><ScanSearch className="size-4" /> ตรวจ</button>
              </form>
              <div><p className="mb-2 text-xs font-semibold text-slate-500">เว็บที่เคยตรวจ</p><div className="flex flex-wrap gap-2">{[...new Set(HISTORY.map(h => h.host))].map(h => <button key={h} type="button" onClick={() => setAddr(h)} className={`inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700 hover:border-emerald-600 ${ring}`}><History className="size-3.5 text-slate-400" />{h}</button>)}</div></div>
            </section>
          </div>

          <section aria-label="สิ่งที่จะตรวจ" className={`${panel} p-5`}>
            <h2 className="mb-3 font-bold text-[#10231B]">ผลตรวจจะบอกอะไรคุณ</h2>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
              {CATS.map(c => <li key={c.id} className="flex items-start gap-3 rounded-xl bg-slate-50 p-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#E6F4EE] text-[#0B8A62]">{c.icon}</span><span><b className="block text-sm text-[#10231B]">{c.name}</b><span className="text-xs text-slate-500">{c.hint}</span></span></li>)}
            </ul>
            <p className="mt-3 text-xs text-slate-500">ตรวจสูงสุด 50 หน้า · ใช้เวลาราว 1 นาที · อ่านอย่างเดียว ไม่แก้อะไรบนเว็บของคุณ</p>
          </section>

          <section aria-label="ผลที่เคยตรวจ">
            <h2 className="mb-3 font-bold text-[#10231B]">ผลที่เคยตรวจ</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {HISTORY.map(h => (
                <button key={h.id} type="button" onClick={() => begin(h.host)} className={`${panel} p-4 text-left hover:border-emerald-600 ${ring}`}>
                  <div className="flex items-center justify-between"><b className="truncate text-[#10231B]">{h.host}</b><b className="text-lg" style={{ color: tone(h.score) }}>{h.score}</b></div>
                  <div className="mt-3 flex flex-wrap gap-1" aria-hidden>{Array.from({ length: h.pages }).map((_, i) => <span key={i} className="size-3.5 rounded-[4px]" style={{ background: tone(Math.max(30, h.score + ((i * 17) % 40) - 20)), opacity: 0.8 }} />)}</div>
                  <p className="mt-3 text-xs text-slate-500">{h.date} · {h.pages} หน้า · กดเพื่อตรวจซ้ำ</p>
                </button>
              ))}
            </div>
          </section>
        </>
      )}

      {/* ───── กำลังสแกน ───── */}
      {stage === 'scan' && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]" role="status" aria-label="กำลังตรวจ">
          <section className={`${panel} p-5`}>
            <div className="mb-4 flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm"><Globe className="size-4 text-[#0B8A62]" /><b className="text-[#10231B]">{host}</b><span className="text-slate-400">/</span><span className="truncate text-slate-600">{read < PAGES.length ? `กำลังอ่าน ${PAGES[Math.min(read, PAGES.length - 1)].path}` : 'อ่านครบแล้ว'}</span></div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {PAGES.map((pg, i) => {
                const st = i < read ? 'done' : i < found ? 'reading' : 'unknown';
                return (
                  <div key={pg.path} className={`flex items-center gap-3 rounded-xl border p-3 transition-colors ${st === 'done' ? 'border-slate-200 bg-white' : st === 'reading' ? 'border-amber-300 bg-[#FDF3DC] motion-safe:animate-pulse' : 'border-dashed border-slate-200 bg-slate-50/60'}`}>
                    {st === 'done' ? <Ring value={pg.score} size={40}><span className="text-xs">{pg.score}</span></Ring> : <span className="flex size-10 items-center justify-center rounded-full bg-white/70">{st === 'reading' ? <Loader2 className="size-4 animate-spin text-amber-600 motion-reduce:animate-none" /> : <CircleDashed className="size-4 text-slate-300" />}</span>}
                    <span className="min-w-0"><b className={`block truncate text-sm ${st === 'unknown' ? 'text-slate-300' : 'text-[#10231B]'}`}>{st === 'unknown' ? 'ยังไม่พบ' : pg.title}</b><code className={`block truncate text-xs ${st === 'unknown' ? 'text-slate-300' : 'text-slate-500'}`}>{st === 'unknown' ? '···' : pg.path}</code></span>
                  </div>
                );
              })}
            </div>
          </section>
          <aside className={`${panel} space-y-4 p-5 lg:sticky lg:top-4`}>
            <div><p className="text-sm font-semibold text-slate-600">ความคืบหน้า</p><p className="text-4xl font-bold text-[#10231B]">{Math.round(p)}%</p><div className="mt-2"><Bar value={p} h="h-2" /></div></div>
            <ol className="space-y-2 text-sm">
              {SCAN_STEPS.map((s, i) => {
                const cur = p < 10 ? 0 : p < 24 ? 1 : p < 92 ? 2 : 3;
                return <li key={s} className={`flex items-center gap-2 ${i > cur ? 'text-slate-400' : 'text-slate-800'}`}>{i < cur ? <Check className="size-4 text-[#0B8A62]" /> : i === cur ? <Loader2 className="size-4 animate-spin text-amber-600 motion-reduce:animate-none" /> : <CircleDashed className="size-4" />}{s}</li>;
              })}
            </ol>
            <dl className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center text-sm">
              <div><dd className="text-xl font-bold text-[#10231B]">{found}</dd><dt className="text-xs text-slate-500">พบหน้า</dt></div>
              <div><dd className="text-xl font-bold text-[#10231B]">{read}</dd><dt className="text-xs text-slate-500">อ่านแล้ว</dt></div>
              <div><dd className="text-xl font-bold text-red-600">{Math.round((p / 100) * sevHits('critical'))}</dd><dt className="text-xs text-slate-500">ต้องแก้</dt></div>
            </dl>
            <button type="button" onClick={() => setStage('start')} className={`${quiet} w-full`}>ยกเลิก</button>
          </aside>
        </div>
      )}

      {/* ───── ผลลัพธ์ ───── */}
      {stage === 'done' && (
        <>
          <nav aria-label="ข้ามไปยังหัวข้อ" className="sticky top-0 z-20 -mx-1 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white/90 px-2 py-1.5 shadow-sm backdrop-blur">
            <ul className="flex min-w-max items-center gap-1">
              {SECTIONS.map(([id, t]) => (
                <li key={id}><a href={`#${id}`} onClick={() => setActive(id)} aria-current={active === id ? 'true' : undefined} className={`inline-flex h-9 items-center rounded-lg px-3.5 text-sm font-semibold ${ring} ${active === id ? 'bg-[#0C2A1E] text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{t}</a></li>
              ))}
              <li className="ml-auto hidden items-center gap-2 pl-4 text-xs text-slate-500 md:flex"><Clock className="size-3.5" />ตรวจเมื่อสักครู่ · {PAGES.length} หน้า</li>
            </ul>
          </nav>

          {/* 1 ภาพรวม */}
          <section id="a-ov" aria-label="ภาพรวม" className="scroll-mt-20 overflow-hidden rounded-3xl bg-[#0C2A1E] text-white shadow-[0_24px_60px_-30px_rgb(12_42_30/0.8)]">
            <div className="grid gap-px bg-white/10 lg:grid-cols-[22rem_minmax(0,1fr)_21rem]">
              <div className="space-y-4 bg-[#0C2A1E] p-6 sm:p-8">
                <p className="flex items-center gap-2 text-sm font-semibold text-emerald-300"><Gauge className="size-4" /> คะแนนสุขภาพเว็บ</p>
                <BigGauge value={TOTAL} projected={projected} />
                <p className="text-center text-sm text-emerald-100/85">
                  {gainFixed > 0 ? <>ถ้าแก้ที่เลือกครบ คะแนนจะขึ้นเป็น <b className="text-[#F2A93B]">{projected}</b></> : <>ดีกว่าเว็บในหมวดเดียวกันราว <b className="text-white">38%</b></>}
                </p>
              </div>

              <div className="space-y-6 bg-[#0C2A1E] p-6 sm:p-8">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-lg font-bold">ปัญหาที่พบ <span className="font-normal text-emerald-100/70">{NOW_ISSUE_TOTAL} จุดใน {PAGES.length} หน้า</span></h2>
                  <span className="text-sm text-emerald-100/80">เทียบครั้งก่อน <Delta dark d={NOW_ISSUE_TOTAL - PREV_ISSUE_TOTAL} goodWhenUp={false} /> จุด</span>
                </div>
                <SegBar h="h-4" parts={SEVS.map(s => ({ v: sevHits(s), c: SEV[s].hex, l: SEV[s].label }))} />
                <ul className="grid gap-3 sm:grid-cols-3">
                  {SEVS.map(s => (
                    <li key={s} className="rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10">
                      <p className="flex items-center gap-2 text-sm text-emerald-100/85"><i className="size-2.5 rounded-full" style={{ background: SEV[s].hex }} />{SEV[s].label} <span className="text-xs text-white/40">{SEV[s].en}</span></p>
                      <b className="mt-1 block text-4xl leading-none">{sevHits(s)}</b>
                      <p className="mt-1.5 text-xs text-emerald-100/70">{ISSUES.filter(i => i.sev === s).length} เรื่อง</p>
                    </li>
                  ))}
                </ul>
                <div className="grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-3">
                  {[['หน้าที่ตรวจ', `${PAGES.length}`, 'ครบทุกหน้าใน sitemap'], ['หน้าที่คะแนนต่ำกว่า 60', `${PAGES.filter(x => x.score < 60).length}`, 'ควรดูแลก่อน'], ['เวลาโหลดเฉลี่ย', `${(PAGES.reduce((n, x) => n + x.ms, 0) / PAGES.length / 1000).toFixed(1)} วิ`, 'เป้าหมายไม่เกิน 1.5 วิ']].map(([a, b, c]) => <div key={a}><p className="text-xs text-emerald-100/70">{a}</p><b className="text-2xl">{b}</b><p className="text-xs text-white/45">{c}</p></div>)}
                </div>
              </div>

              <div className="space-y-3 bg-[#0C2A1E] p-6 sm:p-8">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 font-bold"><TrendingUp className="size-4 text-emerald-300" /> เทียบกับครั้งก่อน</h2>
                  <select aria-label="เลือกครั้งที่จะเทียบ" value={cmp} onChange={e => setCmp(e.target.value)} className="h-8 rounded-lg border border-white/20 bg-white/10 px-2 text-xs text-white focus-visible:outline-2 focus-visible:outline-emerald-400">
                    {HISTORY.filter(h => h.host === MOCK.domain).map(h => <option key={h.id} value={h.id} className="text-slate-900">{h.date}</option>)}
                  </select>
                </div>
                <p className="flex items-baseline gap-2"><b className="text-4xl">{TOTAL - prevRun.score >= 0 ? '+' : '−'}{Math.abs(TOTAL - prevRun.score)}</b><span className="text-sm text-emerald-100/80">คะแนนจาก {prevRun.score} → {TOTAL}</span></p>
                <Spark dark data={TREND} />
                <p className="rounded-xl bg-white/[0.06] p-3 text-xs leading-relaxed text-emerald-50/90"><Sparkles className="mr-1 inline size-3.5 text-[#F2A93B]" />ปัญหาลดลง {PREV_ISSUE_TOTAL - NOW_ISSUE_TOTAL} จุดตั้งแต่ครั้งก่อน ส่วนใหญ่มาจากเรื่องรูปและชื่อหน้า</p>
              </div>
            </div>
          </section>

          {/* 2 หมวด */}
          <section id="a-cat" aria-label="คะแนนตามหมวด" className="scroll-mt-20">
            <h2 className="mb-3 text-lg font-bold text-[#10231B]">คะแนนตามหมวด <span className="text-sm font-normal text-slate-500">ดูว่าจุดอ่อนอยู่ตรงไหน</span></h2>
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
              {byCat.map(c => (
                <li key={c.id}>
                  <button type="button" onClick={() => { setCatF(c.id); document.getElementById('a-pages')?.scrollIntoView({ behavior: 'smooth' }); }} className={`${panel} group block h-full w-full space-y-3 p-4 text-left transition-colors hover:border-emerald-600 ${ring}`}>
                    <span className="flex items-center justify-between gap-2"><span className="flex size-8 items-center justify-center rounded-lg bg-[#E6F4EE] text-[#0B8A62]">{c.icon}</span><Ring value={c.score} size={52}><span className="text-sm">{c.score}</span></Ring></span>
                    <span className="block"><b className="block text-[#10231B]">{c.name}</b><span className="text-xs text-slate-500">{c.hint}</span></span>
                    <span className="flex items-center justify-between text-xs"><span className="text-slate-600">{c.n} จุดที่ควรแก้</span><Delta d={c.score - c.prev} /></span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {/* 3 ลำดับแก้ */}
          <section id="a-fix" aria-label="สิ่งที่ควรแก้ก่อน" className={`${panel} scroll-mt-20 overflow-hidden`}>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-5 sm:px-6">
              <div><h2 className="text-lg font-bold text-[#10231B]">สิ่งที่ควรแก้ก่อน</h2><p className="text-sm text-slate-600">เรียงตามคะแนนที่ได้เพิ่มเทียบกับแรงที่ต้องใช้ · ติ๊กเรื่องที่จะทำเพื่อดูคะแนนที่คาดว่าจะได้</p></div>
              <div className="flex items-center gap-3 rounded-xl bg-[#E6F4EE] px-4 py-2.5"><span className="text-sm text-emerald-900">คะแนนที่คาดไว้</span><b className="text-2xl text-[#0B8A62]">{projected}</b>{gainFixed > 0 && <span className="text-sm font-semibold text-emerald-800">+{gainFixed}</span>}</div>
            </div>
            <ol className="divide-y divide-slate-100">
              {ranked.map((i, n) => {
                const open = openFix === i.id, on = fixed.has(i.id), hits = pagesOf(i.id);
                return (
                  <li key={i.id} className={on ? 'bg-emerald-50/50' : ''}>
                    <div className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                      <input type="checkbox" checked={on} onChange={() => toggleFix(i.id)} aria-label={`เลือกแก้: ${i.title}`} className="size-5 shrink-0 accent-[#0B8A62]" />
                      <span className="hidden w-5 text-sm text-slate-400 sm:block">{n + 1}</span>
                      <button type="button" aria-expanded={open} onClick={() => setOpenFix(open ? null : i.id)} className={`flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left ${ring}`}>
                        <i className={`size-2.5 shrink-0 rounded-full ${SEV[i.sev].dot}`} />
                        <span className="min-w-0 flex-1"><b className={`block truncate font-semibold text-[#10231B] ${on ? 'line-through decoration-emerald-600/50' : ''}`}>{i.title}</b><span className="text-xs text-slate-500">{hits.length} หน้า · {CATS.find(c => c.id === i.cat)!.name}</span></span>
                        <span className="hidden flex-wrap items-center justify-end gap-1.5 md:flex">
                          <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${SEV[i.sev].chip}`}>{SEV[i.sev].label}</span>
                          <span className="rounded-full bg-[#E6F4EE] px-2 py-0.5 text-xs font-semibold text-emerald-800">ผลต่อคะแนน {impactOf(i.gain)} +{i.gain}</span>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${i.hard ? 'bg-slate-200 text-slate-700' : 'bg-sky-50 text-sky-800'}`}>{i.hard ? 'ใช้แรงมาก' : 'ทำง่าย'} · {i.mins}</span>
                        </span>
                        <ChevronDown className={`size-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                    {open && (
                      <div className="grid gap-5 border-t border-dashed border-slate-200 bg-slate-50/70 px-5 py-4 text-sm sm:px-6 lg:grid-cols-[1fr_1fr_16rem]">
                        <div><p className="mb-1 font-bold text-slate-800">ทำไมสำคัญ</p><p className="text-slate-600">{i.why}</p></div>
                        <div><p className="mb-1 font-bold text-slate-800">วิธีแก้</p><p className="rounded-lg bg-[#E6F4EE] p-3 text-emerald-950">{i.how}</p></div>
                        <div className="space-y-2">
                          <p className="font-bold text-slate-800">หน้าที่ได้รับผลกระทบ</p>
                          <p className="flex flex-wrap gap-1.5">{hits.slice(0, 4).map(pg => <code key={pg.path} className="rounded bg-white px-1.5 py-0.5 text-xs text-slate-600 ring-1 ring-slate-200">{pg.path}</code>)}{hits.length > 4 && <span className="text-xs text-slate-500">และอีก {hits.length - 4} หน้า</span>}</p>
                          {(i.id === 'thin' || i.id === 'alt') && <Link to="/design/queue/1" className={`${quiet} w-full`}><PenLine className="size-4" /> ส่งไปสร้างบทความ</Link>}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>

          {/* 4 แนวโน้ม + การกระจาย */}
          <section id="a-trend" aria-label="แนวโน้มและการกระจาย" className="scroll-mt-20">
            <h2 className="mb-3 text-lg font-bold text-[#10231B]">แนวโน้มและการกระจาย</h2>
            <div className="grid gap-5 lg:grid-cols-3">
              <div className={`${panel} space-y-4 p-5`}>
                <div><h3 className="font-bold text-[#10231B]">คะแนนทุกครั้งที่ตรวจ</h3><p className="text-xs text-slate-500">ขึ้นต่อเนื่อง 4 ครั้งติด</p></div>
                <Spark data={TREND} w={300} h={120} />
              </div>
              <div className={`${panel} space-y-4 p-5`}>
                <div><h3 className="font-bold text-[#10231B]">คะแนนของแต่ละหน้ากระจายอย่างไร</h3><p className="text-xs text-slate-500">จำนวนหน้าในแต่ละช่วงคะแนน</p></div>
                <svg viewBox="0 0 300 130" className="w-full" role="img" aria-label={dist.map(d => `${d.lo}-${d.lo + 9}: ${d.n} หน้า`).join(', ')}>
                  {dist.map((d, i) => { const bh = distMax ? (d.n / distMax) * 80 : 0, x = 8 + i * 41; return (
                    <g key={d.lo}>
                      <rect x={x} y={100 - bh} width="32" height={Math.max(bh, 2)} rx="5" fill={tone(d.lo + 5)} opacity={d.n ? 0.9 : 0.25} />
                      {d.n > 0 && <text x={x + 16} y={95 - bh} textAnchor="middle" fontSize="11" fontWeight="700" fill="#10231B">{d.n}</text>}
                      <text x={x + 16} y="116" textAnchor="middle" fontSize="9" fill="#64748B">{d.lo}-{d.lo + 9}</text>
                    </g>
                  ); })}
                  <line x1="0" x2="300" y1="100" y2="100" stroke="#E2E8F0" />
                </svg>
              </div>
              <div className={`${panel} space-y-4 p-5`}>
                <div><h3 className="font-bold text-[#10231B]">ปัญหาแยกตามหมวด</h3><p className="text-xs text-slate-500">สัดส่วนจุดที่ควรแก้ทั้งหมด {NOW_ISSUE_TOTAL} จุด</p></div>
                <div className="flex items-center gap-5">
                  <Donut size={124} parts={byCat.map((c, i) => ({ v: c.n, c: ['#0B8A62', '#F2A93B', '#0C2A1E', '#38BDF8', '#EF4444', '#94A3B8'][i], l: c.name }))} centre={<><b className="block text-2xl text-[#10231B]">{NOW_ISSUE_TOTAL}</b><span className="text-[10px] text-slate-500">จุด</span></>} />
                  <ul className="min-w-0 flex-1 space-y-1 text-xs">
                    {byCat.map((c, i) => <li key={c.id} className="flex items-center gap-2"><i className="size-2.5 shrink-0 rounded-sm" style={{ background: ['#0B8A62', '#F2A93B', '#0C2A1E', '#38BDF8', '#EF4444', '#94A3B8'][i] }} /><span className="min-w-0 flex-1 truncate text-slate-700">{c.name}</span><b className="text-slate-900">{c.n}</b></li>)}
                  </ul>
                </div>
              </div>
            </div>
          </section>

          {/* 5 เช็กลิสต์ */}
          <section id="a-chk" aria-label="เช็กลิสต์" className={`${panel} scroll-mt-20 p-5 sm:p-6`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-lg font-bold text-[#10231B]"><ListChecks className="size-5 text-[#0B8A62]" /> เช็กลิสต์พื้นฐานของเว็บ</h2>
              <div className="flex min-w-56 items-center gap-3 text-sm"><span className="font-semibold text-slate-700">ผ่าน {passN} จาก {CHECKS.length}</span><span className="w-32"><SegBar parts={[{ v: passN, c: '#0B8A62', l: 'ผ่าน' }, { v: CHECKS.length - passN, c: '#EF4444', l: 'ไม่ผ่าน' }]} h="h-2.5" /></span></div>
            </div>
            <ul className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {[...CHECKS].sort((a, b) => Number(a.ok) - Number(b.ok)).map(c => (
                <li key={c.label} className={`flex items-start gap-3 rounded-xl border p-3.5 text-sm ${c.ok ? 'border-slate-200 bg-white' : 'border-red-200 bg-red-50/50'}`}>
                  {c.ok ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-label="ผ่าน" /> : <XCircle className="mt-0.5 size-5 shrink-0 text-red-600" aria-label="ไม่ผ่าน" />}
                  <span><b className="block font-semibold text-slate-800">{c.label}</b><span className="text-xs text-slate-500">{c.detail}</span></span>
                </li>
              ))}
            </ul>
          </section>

          {/* 6 รายหน้า */}
          <section id="a-pages" aria-label="รายหน้า" className={`${panel} scroll-mt-20 overflow-hidden`}>
            <div className="space-y-3 border-b border-slate-100 p-4 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold text-[#10231B]">คะแนนรายหน้า <span className="text-sm font-normal text-slate-500">{rows.length} จาก {PAGES.length} หน้า</span></h2>
                {(q || sevF !== 'all' || catF !== 'all' || weak) && <button type="button" onClick={() => { setQ(''); setSevF('all'); setCatF('all'); setWeak(false); }} className="text-sm font-semibold text-emerald-800 hover:underline">ล้างตัวกรอง</button>}</div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-48 flex-1"><Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><input aria-label="ค้นหาหน้า" className={`${field} !h-9 !pl-8`} placeholder="ค้นหาชื่อหรือที่อยู่หน้า" value={q} onChange={e => setQ(e.target.value)} /></div>
                <div className={segment} role="group" aria-label="กรองตามระดับ">
                  {(['all', ...SEVS] as const).map(s => <button key={s} type="button" aria-pressed={sevF === s} onClick={() => setSevF(s)} className={segmentItem(sevF === s)}>{s === 'all' ? 'ทุกระดับ' : SEV[s].label}</button>)}
                </div>
                <select aria-label="กรองตามหมวด" value={catF} onChange={e => setCatF(e.target.value as 'all' | Cat)} className={`${field} !h-9 !w-auto`}><option value="all">ทุกหมวด</option>{CATS.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                <label className="flex h-9 items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={weak} onChange={e => setWeak(e.target.checked)} className="size-4 accent-[#0B8A62]" />ต่ำกว่า 60</label>
                <select aria-label="เรียงลำดับ" value={sort} onChange={e => setSort(e.target.value as 'score' | 'path' | 'ms')} className={`${field} !h-9 !w-auto`}><option value="score">คะแนนต่ำสุดก่อน</option><option value="ms">ช้าที่สุดก่อน</option><option value="path">เรียงตามที่อยู่</option></select>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[56rem] text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500"><tr>
                  <th className="px-6 py-2.5 font-semibold">หน้า</th><th className="w-44 px-3 py-2.5 font-semibold">คะแนน</th><th className="px-3 py-2.5 font-semibold">เนื้อหา · เทคนิค · เร็ว</th>
                  <th className="px-3 py-2.5 font-semibold">โหลด</th><th className="px-3 py-2.5 font-semibold">คำ</th><th className="px-3 py-2.5 font-semibold">ปัญหา</th><th className="w-10 px-3" />
                </tr></thead>
                <tbody>
                  {rows.length === 0 && <tr><td colSpan={7} className="px-6 py-14 text-center text-slate-500">ไม่พบหน้าที่ตรงเงื่อนไข ลองล้างตัวกรอง</td></tr>}
                  {rows.map(pg => {
                    const open = openRow === pg.path;
                    return [
                      <tr key={pg.path} className={`cursor-pointer border-t border-slate-100 ${open ? 'bg-[#E6F4EE]/60' : 'hover:bg-slate-50/70'}`} onClick={() => setOpenRow(open ? null : pg.path)}>
                        <td className="px-6 py-3"><button type="button" aria-expanded={open} className={`text-left ${ring}`} onClick={e => { e.stopPropagation(); setOpenRow(open ? null : pg.path); }}><b className="block font-medium text-[#10231B]">{pg.title}</b><code className="text-xs text-slate-500">{pg.path}</code></button></td>
                        <td className="px-3 py-3"><span className="flex items-center gap-2"><b className="w-7 text-right" style={{ color: tone(pg.score) }}>{pg.score}</b><span className="flex-1"><Bar value={pg.score} h="h-2" /></span></span></td>
                        <td className="px-3 py-3"><MiniBars pg={pg} /></td>
                        <td className={`px-3 py-3 ${pg.ms > 1500 ? 'font-semibold text-red-600' : 'text-slate-600'}`}>{(pg.ms / 1000).toFixed(1)} วิ</td>
                        <td className="px-3 py-3 text-slate-600">{pg.words}</td>
                        <td className="px-3 py-3"><span className="flex items-center gap-1">{SEVS.map(s => { const n = pg.issues.filter(id => issueOf(id).sev === s).length; return n ? <span key={s} className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full border px-1.5 text-xs font-bold ${SEV[s].chip}`}>{n}</span> : null; })}</span></td>
                        <td className="px-3 py-3"><ChevronDown className={`size-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} /></td>
                      </tr>,
                      open && (
                        <tr key={`${pg.path}-d`} className="bg-slate-50/70">
                          <td colSpan={7} className="px-6 py-4">
                            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_16rem]">
                              <ul className="grid gap-2 md:grid-cols-2">
                                {pg.issues.map(id => { const i = issueOf(id); return (
                                  <li key={id} className="rounded-xl border border-slate-200 bg-white p-3"><p className="flex items-center gap-2 text-sm font-semibold text-[#10231B]"><i className={`size-2.5 shrink-0 rounded-full ${SEV[i.sev].dot}`} />{i.title}</p><p className="mt-1 text-xs text-slate-600"><b className="text-emerald-800">วิธีแก้ · </b>{i.how}</p></li>
                                ); })}
                              </ul>
                              <div className="space-y-2 text-sm">
                                <a href="#" onClick={e => e.preventDefault()} className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline">เปิดหน้านี้ <ExternalLink className="size-3.5" /></a>
                                <Link to="/design/queue/1" className={`${primary} w-full`}><PenLine className="size-4" /> เขียนบทความเสริม</Link>
                                <button type="button" className={`${quiet} !h-11 w-full`}><Copy className="size-4" /> คัดลอกวิธีแก้</button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ),
                    ];
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
      <FlowLinks done={stage === 'done'} />
    </div>
  );
}

export const variants: ComponentType[] = [AuditDashboard];
