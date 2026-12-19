// ดีไซน์หน้า "เว็บไซต์" (รอบ 3): เลือกแพลตฟอร์ม + แดชบอร์ดแยกของแต่ละเว็บ (ข้อมูลจำลองทั้งหมด ไม่เรียกระบบจริง)
// - หน้าแรกแค่ลิสต์เว็บที่เชื่อมไว้ + เลือกแพลตฟอร์มเพื่อเพิ่มเว็บ  กดเว็บไหนก็เข้าแดชบอร์ดของเว็บนั้นเท่านั้น
// - WordPress ใช้ตัวสลับสถานะด้านบน: ยังไม่เชื่อม / กำลังเชื่อม / เชื่อมแล้ว / ต้องต่ออายุ (ลองใส่เว็บที่มีคำว่า "ready" เพื่อข้ามขั้นติดตั้งตัวช่วย)
// - Shopify / Ghost ฯลฯ เชื่อมผ่าน Webhook และมีแดชบอร์ดของตัวเอง แยกประวัติ แยกการตั้งค่า
import { useEffect, useRef, useState, type ComponentType, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, ArrowRight, Check, CheckCircle2, Download, ExternalLink, FileText, Globe, KeyRound,
  Loader2, Lock, Plus, RefreshCw, ScanSearch, Send, Trash2, XCircle,
} from 'lucide-react';
import Mascot from '@/components/Mascot';
import { field, label, panel, primary, quiet, segment, segmentItem } from '@/lib/ui';
import { MOCK } from './kit';

export const styles: string[] = ['เลือกแพลตฟอร์ม + แดชบอร์ดแต่ละเว็บ'];

/* ───────── โลโก้แพลตฟอร์ม (SVG วาดเอง ไม่ใช้รูปภายนอก) ───────── */
type LogoProps = { size?: number; className?: string };
const svgBase = (size: number, name: string) => ({ width: size, height: size, viewBox: '0 0 48 48', role: 'img' as const, 'aria-label': name });

function WordPressLogo({ size = 40, className }: LogoProps) {
  return (
    <svg {...svgBase(size, 'โลโก้ WordPress')} className={className}>
      <circle cx="24" cy="24" r="22" fill="#21759B" />
      <circle cx="24" cy="24" r="18.5" fill="none" stroke="#fff" strokeWidth="2" />
      <path d="M11 17h6.5M30.5 17H37M14.5 17l5.5 16 4-11.5L28 33l5.5-16" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function ShopifyLogo({ size = 40, className }: LogoProps) {
  return (
    <svg {...svgBase(size, 'โลโก้ Shopify')} className={className}>
      <rect width="48" height="48" rx="11" fill="#EAF4D6" />
      <path d="M12 16.5 14 40h20l2-23.5Z" fill="#95BF47" />
      <path d="M12 16.5h24l-.6 5.5H12.6Z" fill="#7BA032" />
      <path d="M18 18v-3a6 6 0 0 1 12 0v3" fill="none" stroke="#5E8E3E" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M27.5 25.5c-1-1-3.2-1.2-3.7.2-.6 1.7 4.3 1.5 3.7 4.2-.4 1.8-3 2.2-4.8.6" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
function WixLogo({ size = 40, className }: LogoProps) {
  return (
    <svg {...svgBase(size, 'โลโก้ Wix')} className={className}>
      <rect width="48" height="48" rx="11" fill="#0C0C0C" />
      <path d="M6.5 17.5 10.5 31l4-9 4 9 4-13.5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" opacity=".9" />
      <path d="M26.5 18v13" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M31 18l8.5 13M39.5 18 31 31" stroke="#FBBD71" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
function GhostLogo({ size = 40, className }: LogoProps) {
  return (
    <svg {...svgBase(size, 'โลโก้ Ghost')} className={className}>
      <rect width="48" height="48" rx="11" fill="#E8EBEE" />
      <path d="M24 8.5c-7.5 0-11.5 5.5-11.5 12.5v18l4.7-3.6 3.3 3.6 3.5-3.6 3.5 3.6 3.3-3.6 4.7 3.6V21c0-7-4-12.5-11.5-12.5Z" fill="#15171A" />
      <circle cx="19.5" cy="22" r="2.4" fill="#fff" />
      <circle cx="28.5" cy="22" r="2.4" fill="#fff" />
    </svg>
  );
}
function WebflowLogo({ size = 40, className }: LogoProps) {
  return (
    <svg {...svgBase(size, 'โลโก้ Webflow')} className={className}>
      <rect width="48" height="48" rx="11" fill="#146EF5" />
      <path d="M7.5 17.5c2.5 0 3.6.6 4.4 2.7l3.5 9.6 5-12.3c.9-2.2 2.2-3.4 4.6-3.4h8.5L26.4 31.3c-.9 2.2-2.3 3.3-4.6 3.3-2.6 0-3.8-.9-4.7-3.4L13 21.5c-.5-1.4-1-1.6-2-1.6Z" fill="#fff" />
    </svg>
  );
}
function HookLogo({ size = 40, className }: LogoProps) {
  return (
    <svg {...svgBase(size, 'ไอคอน Webhook')} className={className}>
      <rect width="48" height="48" rx="11" fill="#0C2A1E" />
      <path d="M16 31a6 6 0 1 1 5.5-8.5M32 31a6 6 0 1 0-1.2-11.8M24 22.5 18.5 32" fill="none" stroke="#7FD6B3" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24" cy="19" r="3.2" fill="#fff" /><circle cx="17" cy="33" r="3.2" fill="#fff" /><circle cx="32" cy="32" r="3.2" fill="#fff" />
    </svg>
  );
}
const LOGOS: Record<string, ComponentType<LogoProps>> = { wp: WordPressLogo, shopify: ShopifyLogo, wix: WixLogo, ghost: GhostLogo, webflow: WebflowLogo, other: HookLogo };
function PlatformLogo({ id, size = 40, className }: { id: string } & LogoProps) {
  const L = LOGOS[id] || HookLogo;
  return <L size={size} className={`shrink-0 rounded-[22%] ${className || ''}`} />;
}

/* ───────── ตัวจำลองการเชื่อมต่อ WordPress ───────── */
type Phase = 'idle' | 'checking' | 'plugin' | 'approve' | 'waiting' | 'connected' | 'error';
type Tone = 'slate' | 'sky' | 'emerald' | 'amber';
const clean = (u: string) => u.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
const ring = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600';

function useConnect() {
  const [phase, setPhase] = useState<Phase>('connected');
  const [url, setUrl] = useState(MOCK.domain);
  const [name, setName] = useState(MOCK.project);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [tested, setTested] = useState('วันนี้ 09:12');
  const timer = useRef<number | undefined>(undefined);
  const later = (fn: () => void, ms: number) => { window.clearTimeout(timer.current); timer.current = window.setTimeout(fn, ms); };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const host = clean(url);
  return {
    phase, url, setUrl, name, setName, busy, note, host, tested,
    start() { if (!host) return; setNote(null); setPhase('checking'); later(() => setPhase(host.includes('ready') ? 'approve' : 'plugin'), 1000); },
    recheck() { setBusy(true); later(() => { setBusy(false); setPhase('approve'); }, 1300); },
    goApprove() { setPhase('waiting'); },
    deny() { setPhase('approve'); },
    approve() { setBusy(true); later(() => { setBusy(false); setNote({ ok: true, text: 'เชื่อมต่อแล้วในชื่อผู้ใช้ admin' }); setTested('เมื่อสักครู่'); setPhase('connected'); }, 1100); },
    test() {
      setBusy(true); setNote(null);
      later(() => {
        setBusy(false);
        if (phase === 'error') setNote({ ok: false, text: 'WordPress ไม่รับรหัสเดิมแล้ว (หมดอายุหรือถูกลบ) กด "ต่ออายุสิทธิ์" เพื่อต่อใหม่' });
        else { setTested('เมื่อสักครู่'); setNote({ ok: true, text: 'ใช้งานได้ พบ 6 หมวดหมู่ ส่งบทความขึ้นเว็บได้เลย' }); }
      }, 1100);
    },
    renew() { setNote(null); setPhase('waiting'); },
    disconnect() { window.clearTimeout(timer.current); setBusy(false); setNote(null); setUrl(''); setName(''); setTested(''); setPhase('idle'); },
    demo(p: Phase) {
      window.clearTimeout(timer.current); setBusy(false); setNote(null); setTested(p === 'connected' ? 'วันนี้ 09:12' : '');
      if (p === 'idle') { setUrl(''); setName(''); } else { setUrl(url || MOCK.domain); setName(name || MOCK.project); }
      setPhase(p);
    },
  };
}
type Connect = ReturnType<typeof useConnect>;

const PHASE_INFO: Record<Phase, { tone: Tone; label: string }> = {
  idle: { tone: 'slate', label: 'ยังไม่เชื่อม' }, checking: { tone: 'sky', label: 'กำลังเชื่อม' }, plugin: { tone: 'sky', label: 'รอติดตั้งตัวช่วย' },
  approve: { tone: 'sky', label: 'รออนุมัติ' }, waiting: { tone: 'sky', label: 'รออนุมัติ' }, connected: { tone: 'emerald', label: 'ปกติ' }, error: { tone: 'amber', label: 'ต้องต่ออายุ' },
};
const toneCls: Record<Tone, string> = { slate: 'bg-slate-100 text-slate-600', sky: 'bg-sky-50 text-sky-800', emerald: 'bg-emerald-50 text-emerald-800', amber: 'bg-amber-50 text-amber-900' };
const dotCls: Record<Tone, string> = { slate: 'bg-slate-400', sky: 'bg-sky-500', emerald: 'bg-emerald-500', amber: 'bg-amber-500' };

/* ───────── ข้อมูลจำลองของแต่ละเว็บ (แยกกันทั้งหมด) ───────── */
type Log = { t: string; title: string; ok: boolean; note: string };
type Pub = { title: string; date: string; state: string };
type Settings = { category: string; author: string; status: string; cover: boolean; links: boolean };
type HookSite = { id: string; pf: string; name: string; host: string; hook: string; ok: boolean; tested: string; logs: Log[]; pubs: Pub[]; published: number; month: number; ping: string };

const WP_LOGS: Log[] = [
  { t: 'วันนี้ 09:12', title: 'ยิงเลเซอร์โลโก้บนสแตนเลส ต้องรู้อะไรก่อนสั่งงาน', ok: true, note: 'ลงเว็บแล้ว · โพสต์ #482' },
  { t: '15 ธ.ค. 14:05', title: 'งานกัดลึกคืออะไร เหมาะกับงานแบบไหน', ok: true, note: 'บันทึกเป็นฉบับร่าง · โพสต์ #476' },
  { t: '12 ธ.ค. 10:30', title: 'ตัดอะคริลิกแบบไหนไม่ไหม้ขอบ', ok: true, note: 'ลงเว็บแล้ว · โพสต์ #461' },
  { t: '9 ธ.ค. 16:48', title: 'ทดสอบการเชื่อมต่อ', ok: true, note: 'พบ 6 หมวดหมู่' },
];
const WP_FAILED: Log = { t: 'เมื่อวาน 18:20', title: 'ราคายิงเลเซอร์โลโก้ คิดจากอะไรบ้าง', ok: false, note: 'ส่งไม่สำเร็จ · WordPress ไม่รับรหัส (401)' };
const WP_PUBS: Pub[] = [
  { title: 'ยิงเลเซอร์โลโก้บนสแตนเลส ต้องรู้อะไรก่อนสั่งงาน', date: 'วันนี้', state: 'ลงเว็บแล้ว' },
  { title: 'งานกัดลึกคืออะไร เหมาะกับงานแบบไหน', date: '15 ธ.ค.', state: 'ฉบับร่างบนเว็บ' },
  { title: 'ตัดอะคริลิกแบบไหนไม่ไหม้ขอบ', date: '12 ธ.ค.', state: 'ลงเว็บแล้ว' },
  { title: 'เลือกความหนาเหล็กแผ่นให้เหมาะกับงานตัด', date: '4 ธ.ค.', state: 'ลงเว็บแล้ว' },
];
const INITIAL_HOOKS: HookSite[] = [
  {
    id: 'shop', pf: 'shopify', name: 'ร้านคราฟต์ล้านนา', host: 'lanna-craft.myshopify.com', hook: 'https://hooks.zapier.com/hooks/catch/18842/lanna', ok: true, tested: 'วันนี้ 08:40', published: 18, month: 5, ping: '0.8 วินาที',
    logs: [
      { t: 'วันนี้ 08:40', title: 'ผ้าฝ้ายทอมือ ดูแลยังไงให้อยู่ได้นาน', ok: true, note: 'Zapier รับแล้ว · ลงบล็อกร้าน' },
      { t: '16 ธ.ค. 11:20', title: 'ของขวัญงานแต่งจากงานคราฟต์ เลือกยังไง', ok: true, note: 'Zapier รับแล้ว · ลงบล็อกร้าน' },
      { t: '13 ธ.ค. 09:02', title: 'ย้อมคราม ย้อมฝาด ต่างกันอย่างไร', ok: false, note: 'ส่งไม่สำเร็จ · ปลายทางตอบ 500 (ส่งใหม่แล้วผ่าน)' },
      { t: '13 ธ.ค. 09:10', title: 'ย้อมคราม ย้อมฝาด ต่างกันอย่างไร', ok: true, note: 'Zapier รับแล้ว · ลงบล็อกร้าน' },
    ],
    pubs: [
      { title: 'ผ้าฝ้ายทอมือ ดูแลยังไงให้อยู่ได้นาน', date: 'วันนี้', state: 'ส่งผ่าน Webhook' },
      { title: 'ของขวัญงานแต่งจากงานคราฟต์ เลือกยังไง', date: '16 ธ.ค.', state: 'ส่งผ่าน Webhook' },
      { title: 'ย้อมคราม ย้อมฝาด ต่างกันอย่างไร', date: '13 ธ.ค.', state: 'ส่งผ่าน Webhook' },
    ],
  },
  {
    id: 'ghost', pf: 'ghost', name: 'บล็อกคลินิกตัวอย่าง', host: 'blog.clinic-sample.co.th', hook: 'https://hook.eu2.make.com/k3p9x7ghostclinic', ok: false, tested: '2 ธ.ค.', published: 7, month: 0, ping: '—',
    logs: [
      { t: '2 ธ.ค. 15:30', title: 'จัดฟันใสเหมาะกับใคร ใช้เวลานานแค่ไหน', ok: false, note: 'ส่งไม่สำเร็จ · ปลายทางตอบ 410 (ซีนาริโอ Make ถูกปิด)' },
      { t: '28 พ.ย. 10:05', title: 'ขูดหินปูนบ่อยแค่ไหนถึงพอดี', ok: true, note: 'Make รับแล้ว · ลงบล็อก' },
    ],
    pubs: [
      { title: 'ขูดหินปูนบ่อยแค่ไหนถึงพอดี', date: '28 พ.ย.', state: 'ส่งผ่าน Webhook' },
      { title: 'ฟันผุในเด็ก ผู้ปกครองดูแลได้อย่างไร', date: '21 พ.ย.', state: 'ส่งผ่าน Webhook' },
    ],
  },
];
const PLATFORMS = [
  { id: 'wp', name: 'WordPress', d: 'เชื่อมตรง ลงบทความให้เอง', tag: 'แนะนำ' },
  { id: 'shopify', name: 'Shopify', d: 'ส่งผ่าน Webhook', tag: '' },
  { id: 'wix', name: 'Wix', d: 'ส่งผ่าน Webhook', tag: '' },
  { id: 'ghost', name: 'Ghost', d: 'ส่งผ่าน Webhook', tag: '' },
  { id: 'webflow', name: 'Webflow', d: 'ส่งผ่าน Webhook', tag: '' },
  { id: 'other', name: 'ระบบอื่นๆ', d: 'ส่งผ่าน Webhook', tag: '' },
];
const pfName = (id: string) => PLATFORMS.find(p => p.id === id)?.name || 'ระบบอื่นๆ';
const DEFAULT_SETTINGS: Settings = { category: 'บทความ', author: 'ทีมงาน', status: 'draft', cover: true, links: true };
const CATEGORIES: Record<string, string[]> = {
  wp: ['งานเลเซอร์', 'ความรู้วัสดุ', 'ราคาและบริการ', 'ผลงานลูกค้า', 'เคล็ดลับ', 'ข่าวสาร'],
  shop: ['บล็อกร้าน', 'ความรู้ผ้า', 'ไอเดียของขวัญ'],
  ghost: ['ความรู้ทั่วไป', 'ดูแลฟัน', 'ข่าวคลินิก'],
};

/* ───────── ชิ้นส่วนร่วม ───────── */
function Chip({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${toneCls[tone]}`}><span className={`size-1.5 rounded-full ${dotCls[tone]}`} />{children}</span>;
}
function Notice({ ok, children }: { ok: boolean; children: ReactNode }) {
  return <p role="status" className={`flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-sm ${ok ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
    {ok ? <Check className="mt-0.5 size-4 shrink-0" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0" />}<span>{children}</span></p>;
}
function Card({ title, aside, children, className = '' }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`${panel} ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5"><h2 className="font-semibold text-slate-900">{title}</h2>{aside}</div>
      {children}
    </section>
  );
}
function Stat({ name, value, hint, tone = 'slate' }: { name: string; value: ReactNode; hint: string; tone?: Tone }) {
  return (
    <div className={`${panel} p-4`}>
      <p className="text-xs font-semibold text-slate-500">{name}</p>
      <p className={`mt-1 text-xl font-bold ${tone === 'amber' ? 'text-amber-800' : 'text-slate-900'}`}>{value}</p>
      <p className="truncate text-xs text-slate-500">{hint}</p>
    </div>
  );
}

function DemoBar({ c }: { c: Connect }) {
  const items: [Phase, string][] = [['idle', 'ยังไม่เชื่อม'], ['plugin', 'กำลังเชื่อม'], ['connected', 'เชื่อมแล้ว'], ['error', 'ต้องต่ออายุ']];
  const active = c.phase === 'checking' || c.phase === 'approve' || c.phase === 'waiting' ? 'plugin' : c.phase;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
      <span className="inline-flex items-center gap-1.5"><WordPressLogo size={16} /> ดูตัวอย่างสถานะของเว็บ WordPress</span>
      <div className={segment} role="group" aria-label="สลับสถานะตัวอย่าง">
        {items.map(([p, t]) => <button key={p} type="button" aria-pressed={active === p} onClick={() => c.demo(p)} className={segmentItem(active === p)}>{t}</button>)}
      </div>
    </div>
  );
}

/** ไปต่อที่ขั้นข้างเคียง: เบาๆ ไม่บังคับ */
function Neighbours({ host }: { host?: string }) {
  const items = [
    { to: '/design/audit/1', icon: ScanSearch, t: 'ตรวจเว็บ', d: host ? `ตรวจ ${host} หาจุดอ่อน SEO` : 'ใส่เว็บก่อนก็ตรวจได้ ไม่ต้องเชื่อมก็ได้' },
    { to: '/design/queue/1', icon: FileText, t: 'สร้างบทความ', d: 'ตั้งค่าแล้วสั่ง AI เขียนบทความ' },
    { to: '/design/publish/1', icon: Send, t: 'เผยแพร่', d: host ? 'ตั้งเวลาลงเว็บนี้ได้เลย' : 'เลือกเว็บปลายทางและตั้งเวลาลง' },
  ];
  return (
    <section className={`${panel} p-5`} aria-label="ไปต่อ">
      <h2 className="font-semibold text-slate-900">ไปต่อที่ไหนก็ได้</h2>
      <ul className="mt-3 space-y-1.5">
        {items.map(({ to, icon: Icon, t, d }) => (
          <li key={to}><Link to={to} className={`flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5 hover:border-emerald-400 hover:bg-emerald-50/50 ${ring}`}>
            <Icon className="size-4 shrink-0 text-emerald-700" /><span className="min-w-0 flex-1"><b className="block text-sm text-slate-900">{t}</b><span className="block truncate text-xs text-slate-500">{d}</span></span><ArrowRight className="size-4 text-slate-400" />
          </Link></li>
        ))}
      </ul>
      <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">ข้อมูลธุรกิจยังว่าง? <Link to="/design/knowledge/1" className="font-semibold text-emerald-700 underline underline-offset-2">เติมข้อมูลธุรกิจ</Link> เพื่อให้ AI เขียนตรงขึ้น (ไม่บังคับ)</p>
    </section>
  );
}

/* ───────── ขั้นตอนเชื่อม WordPress ───────── */
function UrlForm({ c }: { c: Connect }) {
  const submit = (e: FormEvent) => { e.preventDefault(); c.start(); };
  return (
    <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
      <div>
        <label htmlFor="wp-url" className={label}>ที่อยู่เว็บของคุณ</label>
        <input id="wp-url" inputMode="url" className={field} placeholder="เช่น www.myshop.co.th" value={c.url} onChange={e => c.setUrl(e.target.value)} />
      </div>
      <div>
        <label htmlFor="wp-name" className={label}>ชื่อเรียก <span className="font-normal text-slate-400">(ไม่บังคับ)</span></label>
        <input id="wp-name" className={field} placeholder="เช่น เว็บร้านหลัก" maxLength={80} value={c.name} onChange={e => c.setName(e.target.value)} />
      </div>
      <div className="flex flex-wrap items-center gap-3 md:col-span-2">
        <button type="submit" disabled={!c.host} className={primary}>เช็กเว็บของฉัน <ArrowRight className="size-4" /></button>
        <span className="text-xs text-slate-500">เราไม่เห็นรหัสผ่านที่คุณใช้ล็อกอิน WordPress</span>
      </div>
    </form>
  );
}

function PluginHelp({ c }: { c: Connect }) {
  return (
    <div className="space-y-4 text-sm leading-relaxed text-slate-700">
      <p>เว็บ <b className="break-all">{c.host}</b> ต้องมี "ตัวช่วยเชื่อมต่อ" ของเราก่อน เป็นไฟล์เล็กๆ ติดตั้งครั้งเดียว ไม่แตะเนื้อหาเดิมของเว็บ</p>
      <ol className="space-y-3">
        <li className="flex flex-wrap items-center gap-3"><b className="w-5">1.</b><span>ดาวน์โหลดไฟล์</span><a href="/ciphertheseo-connector.zip" download className={quiet}><Download className="size-4" /> ตัวช่วย .zip</a></li>
        <li className="flex flex-wrap items-center gap-3"><b className="w-5">2.</b><span>ใน WordPress กด "อัปโหลดปลั๊กอิน" เลือกไฟล์ กด "ติดตั้ง" แล้ว "เปิดใช้งาน"</span>
          <a href={`https://${c.host}/wp-admin/plugin-install.php?tab=upload`} target="_blank" rel="noopener noreferrer" className={quiet}><ExternalLink className="size-4" /> เปิดหน้าอัปโหลด</a></li>
        <li className="flex flex-wrap items-center gap-3"><b className="w-5">3.</b><span>กลับมากดเช็กอีกครั้ง</span>
          <button type="button" onClick={c.recheck} disabled={c.busy} className={primary}>
            {c.busy ? <><Loader2 className="size-4 animate-spin" /> กำลังเช็ก…</> : <><RefreshCw className="size-4" /> ติดตั้งแล้ว เช็กอีกครั้ง</>}
          </button></li>
      </ol>
      <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-amber-900">ไม่สะดวกทำเอง? ทักแชททีมงาน เราเข้าไปช่วยติดตั้งให้ได้ ใช้เวลาไม่ถึง 5 นาที</p>
    </div>
  );
}

function WpApproval({ c }: { c: Connect }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm" role="group" aria-label="ตัวอย่างหน้าอนุมัติใน WordPress">
      <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-100 px-3 py-2 text-xs text-slate-500"><Lock className="size-3.5" /><span className="truncate">https://{c.host}/wp-admin/authorize-application.php</span></div>
      <div className="space-y-4 p-5">
        <p className="flex items-center gap-2 text-xs font-semibold text-slate-400"><WordPressLogo size={16} /> หน้าของ WordPress (ตัวอย่าง)</p>
        <h3 className="text-lg font-bold text-slate-900">แอป "CipherTheSeo" ขอเชื่อมต่อกับเว็บของคุณ</h3>
        <p className="text-sm text-slate-600">แอปนี้จะลงบทความให้คุณได้ แต่ไม่เห็นรหัสผ่านที่คุณใช้ล็อกอิน</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={c.approve} disabled={c.busy} className="inline-flex h-10 items-center gap-2 rounded-lg bg-sky-700 px-4 text-sm font-semibold text-white hover:bg-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 disabled:opacity-60">
            {c.busy && <Loader2 className="size-4 animate-spin" />} ใช่ ฉันอนุมัติ
          </button>
          <button type="button" onClick={c.deny} disabled={c.busy} className={quiet}>ไม่อนุมัติ</button>
        </div>
      </div>
    </div>
  );
}

function Checklist({ c }: { c: Connect }) {
  const at: Record<Phase, number> = { idle: 0, checking: 0, plugin: 1, approve: 2, waiting: 2, connected: 4, error: 2 };
  const steps = ['บอกที่อยู่เว็บ', 'ติดตั้งตัวช่วย', 'อนุมัติใน WordPress', 'ทดสอบการเชื่อมต่อ'];
  return (
    <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4" aria-label="เช็กลิสต์การเชื่อมต่อ">
      {steps.map((t, i) => {
        const warn = c.phase === 'error' && i === 2, done = i < at[c.phase] && !(c.phase === 'error' && i >= 2), active = i === at[c.phase];
        const cls = warn ? 'bg-amber-500 text-white' : done ? 'bg-[#0B8A62] text-white' : active ? 'border-2 border-emerald-600 text-emerald-700' : 'border-2 border-slate-300 text-slate-400';
        return (
          <li key={t} aria-current={active ? 'step' : undefined} className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 ${active ? 'border-emerald-300 bg-emerald-50/70' : 'border-slate-200'} ${warn ? '!border-amber-300 !bg-amber-50' : ''}`}>
            <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${cls}`}>{warn ? '!' : done ? <Check className="size-3.5" /> : i + 1}</span>
            <b className={`text-sm ${done ? 'text-slate-500' : 'text-slate-900'}`}>{t}</b>
          </li>
        );
      })}
    </ol>
  );
}

function WpConnectBody({ c, onOpen }: { c: Connect; onOpen: () => void }) {
  switch (c.phase) {
    case 'idle': return <UrlForm c={c} />;
    case 'checking': return <p className="flex items-center gap-2 py-6 text-sm text-slate-600" role="status"><Loader2 className="size-5 animate-spin text-emerald-700" /> กำลังเช็กว่า {c.host} มีตัวช่วยเชื่อมต่อหรือยัง…</p>;
    case 'plugin': return <PluginHelp c={c} />;
    case 'approve': return (
      <div className="space-y-3 text-sm text-slate-700">
        <Notice ok>เว็บ {c.host} พร้อมแล้ว เหลือขั้นสุดท้าย: อนุมัติให้เราลงบทความได้</Notice>
        <p>ระบบจะพาไปหน้าของ WordPress ล็อกอินแล้วกด "ใช่ ฉันอนุมัติ" หนึ่งครั้ง แล้วกลับมาที่นี่เอง</p>
        <button type="button" className={primary} onClick={c.goApprove}><KeyRound className="size-4" /> ไปหน้าอนุมัติใน WordPress</button>
      </div>
    );
    case 'waiting': return <WpApproval c={c} />;
    case 'connected': return (
      <div className="space-y-3"><Notice ok>เชื่อมต่อ {c.host} แล้ว พร้อมรับบทความ</Notice>
        <button type="button" className={primary} onClick={onOpen}>เปิดแดชบอร์ดของเว็บนี้ <ArrowRight className="size-4" /></button></div>
    );
    case 'error': return (
      <div className="space-y-3"><Notice ok={false}>ส่งบทความไม่ได้ในตอนนี้ WordPress ไม่รับรหัสเดิม ต่ออายุสิทธิ์หนึ่งครั้งแล้วใช้งานต่อได้เลย บทความที่เขียนไว้ไม่หาย</Notice>
        <div className="flex flex-wrap gap-2"><button type="button" className={primary} onClick={c.renew}><KeyRound className="size-4" /> ต่ออายุสิทธิ์</button><button type="button" className={quiet} onClick={onOpen}>ดูแดชบอร์ดของเว็บนี้</button></div></div>
    );
  }
}

/* ───────── ฟอร์มเพิ่มเว็บผ่าน Webhook (ใช้กับ Shopify / Wix / Ghost / Webflow / อื่นๆ) ───────── */
function HookConnect({ pf, onCreate, onBack }: { pf: string; onCreate: (s: HookSite) => void; onBack: () => void }) {
  const [name, setName] = useState('');
  const [host, setHost] = useState('');
  const [hook, setHook] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [tested, setTested] = useState(false);
  const valid = hook.trim().startsWith('https://') && hook.trim().length > 12;
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const test = () => {
    if (!valid) { setMsg({ ok: false, text: 'ลิงก์ต้องขึ้นต้นด้วย https://' }); return; }
    setTesting(true); setMsg(null);
    timer.current = window.setTimeout(() => { setTesting(false); setTested(true); setMsg({ ok: true, text: 'ปลายทางรับข้อความทดสอบแล้ว ไปดูใน Zapier หรือ Make ได้เลย' }); }, 1100);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) { setMsg({ ok: false, text: 'ลิงก์ต้องขึ้นต้นด้วย https://' }); return; }
    const h = clean(host) || `${pfName(pf).toLowerCase()}-ใหม่`;
    onCreate({ id: `new-${Date.now()}`, pf, name: name.trim() || `เว็บ ${pfName(pf)} ใหม่`, host: h, hook: hook.trim(), ok: true, tested: tested ? 'เมื่อสักครู่' : 'ยังไม่ทดสอบ', published: 0, month: 0, ping: tested ? '0.9 วินาที' : '—', pubs: [], logs: tested ? [{ t: 'เมื่อสักครู่', title: 'ข้อความทดสอบ', ok: true, note: 'ปลายทางรับแล้ว (200 OK)' }] : [] });
  };
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <Card title={`เชื่อม ${pfName(pf)} ผ่าน Webhook`} aside={<Chip tone="slate">ยังไม่เชื่อม</Chip>}>
        <form onSubmit={submit} className="space-y-4 p-5">
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700"><PlatformLogo id={pf} size={36} /><p>{pfName(pf)} ยังไม่มีการเชื่อมต่อตรง ให้ส่งบทความผ่านลิงก์ Webhook ของ Zapier หรือ Make แล้วให้ตัวกลางลงในร้านหรือบล็อกของคุณอีกที</p></div>
          <div className="grid gap-4 md:grid-cols-2">
            <div><label htmlFor="h-name" className={label}>ชื่อเรียก</label><input id="h-name" className={field} placeholder="เช่น ร้านออนไลน์หลัก" maxLength={80} value={name} onChange={e => setName(e.target.value)} /></div>
            <div><label htmlFor="h-host" className={label}>ที่อยู่เว็บ <span className="font-normal text-slate-400">(ไม่บังคับ)</span></label><input id="h-host" inputMode="url" className={field} placeholder="เช่น shop.example.com" value={host} onChange={e => setHost(e.target.value)} /></div>
          </div>
          <div><label htmlFor="h-hook" className={label}>ลิงก์ Webhook</label><input id="h-hook" type="url" className={field} placeholder="https://hooks.zapier.com/..." value={hook} onChange={e => { setHook(e.target.value); setMsg(null); setTested(false); }} /></div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`${quiet} !h-11 !rounded-xl`} disabled={testing} onClick={test}>{testing ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} ส่งข้อความทดสอบ</button>
            <button type="submit" className={primary}>บันทึกและเปิดแดชบอร์ด <ArrowRight className="size-4" /></button>
            <button type="button" className={`${quiet} !h-11 !rounded-xl`} onClick={onBack}>ยกเลิก</button>
          </div>
          {msg && <Notice ok={msg.ok}>{msg.text}</Notice>}
        </form>
      </Card>
      <Card title="วิธีตั้งค่าและข้อมูลที่ส่งไป">
        <div className="space-y-4 p-5 text-sm text-slate-600">
          <ol className="list-decimal space-y-2 pl-5">
            <li>ใน Zapier หรือ Make สร้างขั้นแรกเป็น Webhook แบบรับข้อมูล แล้วคัดลอกลิงก์</li>
            <li>วางลิงก์ที่นี่ กด "ส่งข้อความทดสอบ" แล้วเลือกขั้นต่อไปเป็น {pfName(pf)} ของคุณ</li>
            <li>ไปหน้าบทความ เลือกบทความ แล้วกด "ส่งไป Webhook"</li>
          </ol>
          <pre className="overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs leading-relaxed text-slate-100">{'{\n  "title": "ชื่อบทความ",\n  "keyword": "คีย์เวิร์ด",\n  "html": "<h2>…</h2>",\n  "markdown": "## …",\n  "cover_image": "https://…"\n}'}</pre>
        </div>
      </Card>
    </div>
  );
}

/* ───────── แดชบอร์ดของแต่ละเว็บ ───────── */
type Check = [string, string, 'ok' | 'bad' | 'wait'];
type SiteView = {
  id: string; pf: string; kind: 'wp' | 'hook'; name: string; host: string; phase: Tone; status: string;
  checks: Check[]; logs: Log[]; pubs: Pub[]; details: [string, string][]; stats: [string, string, string, Tone?][];
};
const CheckIcon = ({ k }: { k: Check[2] }) => k === 'ok' ? <CheckCircle2 className="size-5 shrink-0 text-emerald-600" /> : k === 'bad' ? <XCircle className="size-5 shrink-0 text-amber-600" /> : <span className="size-5 shrink-0 rounded-full border-2 border-dashed border-slate-300" />;

function LogTable({ rows, onRetry, empty }: { rows: Log[]; onRetry: () => void; empty: string }) {
  if (!rows.length) return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      <Mascot pose="sit" className="h-24 w-auto" />
      <p className="font-semibold text-slate-800">ยังไม่มีประวัติการส่งของเว็บนี้</p>
      <p className="max-w-sm text-sm text-slate-500">{empty}</p>
    </div>
  );
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] text-left text-sm">
        <thead className="text-xs text-slate-500"><tr><th className="px-5 py-2 font-semibold">เวลา</th><th className="px-3 py-2 font-semibold">รายการ</th><th className="px-3 py-2 font-semibold">ผล</th><th className="px-5 py-2" /></tr></thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map(r => (
            <tr key={r.t + r.title + r.note}>
              <td className="whitespace-nowrap px-5 py-3 text-slate-500">{r.t}</td>
              <td className="px-3 py-3"><b className="block max-w-md truncate font-semibold text-slate-900">{r.title}</b><span className="text-xs text-slate-500">{r.note}</span></td>
              <td className="px-3 py-3"><Chip tone={r.ok ? 'emerald' : 'amber'}>{r.ok ? 'สำเร็จ' : 'ไม่สำเร็จ'}</Chip></td>
              <td className="px-5 py-3 text-right">{r.ok ? <Link to="/design/articles/1" className="text-sm font-semibold text-emerald-700 hover:underline">ดูบทความ</Link> : <button type="button" onClick={onRetry} className="text-sm font-semibold text-amber-800 hover:underline">แก้แล้วส่งใหม่</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SiteDashboard({ v, busy, note, onTest, onRenew, onDisconnect, onBack, settings, setSettings }: {
  v: SiteView; busy: boolean; note: { ok: boolean; text: string } | null; onTest: () => void; onRenew: () => void; onDisconnect: () => void; onBack: () => void;
  settings: Settings; setSettings: (s: Settings) => void;
}) {
  const [tab, setTab] = useState<'home' | 'posts' | 'settings'>('home');
  const [sure, setSure] = useState(false);
  const [saved, setSaved] = useState(false);
  const bad = v.phase === 'amber';
  const cats = CATEGORIES[v.id] || ['บทความ', 'ข่าวสาร', 'เคล็ดลับ'];
  const set = <K extends keyof Settings>(k: K, val: Settings[K]) => { setSettings({ ...settings, [k]: val }); setSaved(false); };
  const tabs: [typeof tab, string][] = [['home', 'ภาพรวมและสุขภาพ'], ['posts', 'บทความและประวัติการส่ง'], ['settings', 'ตั้งค่าเว็บนี้']];
  const retry = v.kind === 'wp' ? onRenew : onTest;

  return (
    <div className="space-y-5">
      <header className="space-y-4">
        <button type="button" onClick={onBack} className={`inline-flex items-center gap-1.5 rounded text-sm font-semibold text-slate-600 hover:text-emerald-700 ${ring}`}><ArrowLeft className="size-4" /> เว็บไซต์ทั้งหมด</button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <PlatformLogo id={v.pf} size={56} />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">แดชบอร์ดเว็บ · {pfName(v.pf)} · โปรเจ็กต์ {MOCK.project}</p>
              <h1 className="break-words text-2xl font-bold text-slate-900">{v.name}</h1>
              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                <a href={`https://${v.host}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all hover:text-emerald-700 hover:underline"><Globe className="size-3.5" />{v.host}</a><Chip tone={v.phase}>{v.status}</Chip>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={quiet + ' !h-11 !rounded-xl'} onClick={onTest} disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} ทดสอบการเชื่อมต่อ</button>
            {bad && v.kind === 'wp' && <button type="button" className={primary} onClick={onRenew}><KeyRound className="size-4" /> ต่ออายุสิทธิ์</button>}
            <Link to="/design/publish/1" className={primary}><Send className="size-4" /> ส่งบทความไปเว็บนี้</Link>
          </div>
        </div>
      </header>

      {note && <Notice ok={note.ok}>{note.text}</Notice>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{v.stats.map(([n, val, h, t]) => <Stat key={n} name={n} value={val} hint={h} tone={t} />)}</div>

      <div className={segment} role="tablist" aria-label="ส่วนของแดชบอร์ด">
        {tabs.map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={segmentItem(tab === k)}>{t}</button>)}
      </div>

      {tab === 'home' && (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="space-y-5">
            <Card title={`ตรวจสุขภาพการเชื่อมต่อของ ${v.name}`} aside={<span className="text-xs text-slate-500">ตรวจเฉพาะเว็บนี้</span>}>
              <ul className="divide-y divide-slate-100">
                {v.checks.map(([t, d, k]) => (
                  <li key={t} className="flex items-center gap-3 px-5 py-3.5"><CheckIcon k={k} /><span className="min-w-0 flex-1"><b className="block text-sm text-slate-900">{t}</b><span className={`block text-xs ${k === 'bad' ? 'text-amber-800' : 'text-slate-500'}`}>{d}</span></span></li>
                ))}
              </ul>
            </Card>
            <Card title="ส่งขึ้นเว็บนี้ล่าสุด" aside={<button type="button" onClick={() => setTab('posts')} className="text-sm font-semibold text-emerald-700 hover:underline">ดูทั้งหมด</button>}>
              <LogTable rows={v.logs.slice(0, 3)} onRetry={retry} empty="กด “ส่งบทความไปเว็บนี้” แล้วรายการจะมาโชว์ที่นี่" />
            </Card>
          </div>
          <div className="space-y-5">
            <Card title="รายละเอียดการเชื่อมต่อ">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-4 p-5 text-sm">
                {v.details.map(([k, val]) => <div key={k} className={val.length > 34 ? 'col-span-2' : ''}><dt className="text-xs text-slate-500">{k}</dt><dd className="break-all font-medium text-slate-900">{val}</dd></div>)}
              </dl>
              <div className="space-y-3 border-t border-slate-100 p-5">
                <div className="flex flex-wrap gap-2">
                  {v.kind === 'wp' && <button type="button" className={bad ? primary.replace('h-11', 'h-9').replace('rounded-xl', 'rounded-lg') : quiet} onClick={onRenew}><KeyRound className="size-4" /> ต่ออายุสิทธิ์</button>}
                  <button type="button" className={`${quiet} hover:!border-red-200 hover:!bg-red-50 hover:!text-red-600`} onClick={() => setSure(true)}><Trash2 className="size-4" /> ยกเลิกเชื่อมเว็บนี้</button>
                </div>
                {sure && (
                  <div role="alertdialog" aria-label="ยืนยันยกเลิกเชื่อม" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
                    <p>ยกเลิกการเชื่อมต่อ "{v.name}"? ผลกระทบเฉพาะเว็บนี้ เว็บอื่นที่เชื่อมไว้ไม่เปลี่ยน โพสต์บนเว็บยังอยู่ แต่ประวัติการเผยแพร่ของเว็บนี้จะถูกลบ</p>
                    <div className="mt-2.5 flex gap-2">
                      <button type="button" className="h-9 rounded-lg bg-red-600 px-3 text-sm font-semibold text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-red-600" onClick={() => { setSure(false); onDisconnect(); }}>ยกเลิกการเชื่อมต่อ</button>
                      <button type="button" className={quiet} onClick={() => setSure(false)}>ไม่ยกเลิก</button>
                    </div>
                  </div>
                )}
              </div>
            </Card>
            <Neighbours host={v.host} />
          </div>
        </div>
      )}

      {tab === 'posts' && (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <Card title="บทความที่ลงเว็บนี้" aside={<span className="text-xs text-slate-500">{v.pubs.length} รายการล่าสุด</span>}>
            {v.pubs.length === 0 ? <p className="px-5 py-10 text-center text-sm text-slate-500">ยังไม่มีบทความที่ลงเว็บนี้ เลือกบทความแล้วกด “ส่งขึ้นเว็บ” ได้จากหน้าบทความ</p> : (
              <ul className="divide-y divide-slate-100">
                {v.pubs.map(p => (
                  <li key={p.title} className="flex items-center gap-3 px-5 py-3.5">
                    <FileText className="size-4 shrink-0 text-slate-400" />
                    <span className="min-w-0 flex-1"><b className="block truncate text-sm text-slate-900">{p.title}</b><span className="text-xs text-slate-500">{p.date} · {p.state}</span></span>
                    <Link to="/design/articles/1" className="text-sm font-semibold text-emerald-700 hover:underline">เปิด</Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="ประวัติการส่งของเว็บนี้"><LogTable rows={v.logs} onRetry={retry} empty="ยังไม่เคยส่งบทความไปเว็บนี้" /></Card>
        </div>
      )}

      {tab === 'settings' && (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <Card title={`ค่าเริ่มต้นตอนส่งไป ${v.name}`}>
            <form className="space-y-4 p-5" onSubmit={(e: FormEvent) => { e.preventDefault(); setSaved(true); }}>
              <div className="grid gap-4 md:grid-cols-2">
                <div><label htmlFor="st-cat" className={label}>หมวดหมู่เริ่มต้น</label>
                  <select id="st-cat" className={field} value={settings.category} onChange={e => set('category', e.target.value)}>{[...cats, 'บทความ'].filter((x, i, a) => a.indexOf(x) === i).map(x => <option key={x}>{x}</option>)}</select></div>
                <div><label htmlFor="st-au" className={label}>ผู้เขียน</label>
                  <select id="st-au" className={field} value={settings.author} onChange={e => set('author', e.target.value)}>{['ทีมงาน', 'admin', 'บรรณาธิการ'].map(x => <option key={x}>{x}</option>)}</select></div>
              </div>
              <div><span className={label}>สถานะตอนลงเว็บ</span>
                <div className={segment} role="group" aria-label="สถานะตอนลงเว็บ">
                  {([['draft', 'ฉบับร่าง'], ['pending', 'รอตรวจ'], ['publish', 'เผยแพร่ทันที']] as const).map(([k, t]) => <button key={k} type="button" aria-pressed={settings.status === k} onClick={() => set('status', k)} className={segmentItem(settings.status === k)}>{t}</button>)}
                </div>
                {settings.status === 'publish' && <p className="mt-2 text-xs text-amber-800">บทความจะขึ้นหน้าเว็บจริงทันที แนะนำให้เปิดอ่านอีกรอบก่อนส่ง</p>}
              </div>
              <div className="space-y-2">
                {([['cover', 'ใส่รูปปกให้อัตโนมัติ', 'ส่งรูปปกของบทความขึ้นเว็บนี้ด้วย'], ['links', 'เก็บลิงก์ภายในที่ AI ใส่ไว้', 'ถ้าปิด ลิงก์ภายในจะถูกตัดออกก่อนส่ง']] as const).map(([k, t, d]) => (
                  <label key={k} className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 px-3.5 py-3 hover:border-slate-300">
                    <input type="checkbox" className="mt-1 size-4 accent-[#0B8A62]" checked={settings[k]} onChange={e => set(k, e.target.checked)} />
                    <span><b className="block text-sm text-slate-900">{t}</b><span className="text-xs text-slate-500">{d}</span></span>
                  </label>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3"><button type="submit" className={primary}>บันทึกการตั้งค่า</button>{saved && <span role="status" className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700"><Check className="size-4" /> บันทึกแล้ว ใช้เฉพาะเว็บนี้</span>}</div>
            </form>
          </Card>
          <section className={`${panel} p-5 text-sm leading-relaxed text-slate-600`}>
            <h2 className="font-semibold text-slate-900">ทำไมตั้งค่าแยกรายเว็บ</h2>
            <p className="mt-2">แต่ละเว็บมีหมวดหมู่ ผู้เขียน และกติกาลงบทความไม่เหมือนกัน การตั้งค่านี้มีผลกับ <b>{v.name}</b> เท่านั้น เว็บอื่นในโปรเจ็กต์ยังคงค่าของตัวเอง</p>
            <p className="mt-2">ตอนส่งจากหน้าบทความ คุณเปลี่ยนค่าเป็นรายบทความได้เสมอ</p>
          </section>
        </div>
      )}
    </div>
  );
}

/* ───────── หน้าเว็บไซต์ (ภาพรวม → แดชบอร์ดรายเว็บ) ───────── */
function SitesPage() {
  const c = useConnect();
  const [view, setView] = useState('overview'); // 'overview' | 'connect:<pf>' | 'site:<id>'
  const [hooks, setHooks] = useState<HookSite[]>(INITIAL_HOOKS);
  const [hookBusy, setHookBusy] = useState('');
  const [hookNote, setHookNote] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [settings, setSettings] = useState<Record<string, Settings>>({ wp: { ...DEFAULT_SETTINGS, category: 'งานเลเซอร์' }, shop: { ...DEFAULT_SETTINGS, status: 'pending' }, ghost: { ...DEFAULT_SETTINGS, author: 'บรรณาธิการ' } });
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const wpOn = c.phase !== 'idle';
  const wpOk = c.phase === 'connected', wpBad = c.phase === 'error';
  const wpView: SiteView | null = !wpOn ? null : {
    id: 'wp', pf: 'wp', kind: 'wp', name: c.name || c.host, host: c.host || '—', phase: PHASE_INFO[c.phase].tone, status: PHASE_INFO[c.phase].label,
    checks: [
      ['ตัวช่วยเชื่อมต่อ', wpOk || wpBad || c.phase === 'approve' || c.phase === 'waiting' ? 'ติดตั้งแล้ว v1.2 (เวอร์ชันล่าสุด)' : 'ยังไม่ได้ติดตั้ง', wpOk || wpBad || c.phase === 'approve' || c.phase === 'waiting' ? 'ok' : 'wait'],
      ['สิทธิ์ลงบทความ (Application Password)', wpOk ? 'ใช้ได้ ผู้ใช้ admin' : wpBad ? 'หมดอายุ ส่งไม่ได้' : 'ยังไม่อนุมัติ', wpOk ? 'ok' : wpBad ? 'bad' : 'wait'],
      ['เชื่อมถึงเว็บ (REST API)', wpOk ? 'ตอบกลับใน 0.4 วินาที' : wpBad ? 'ตอบกลับได้ แต่ไม่รับรหัส' : 'ยังไม่ได้เช็ก', wpOk ? 'ok' : wpBad ? 'bad' : 'wait'],
      ['หมวดหมู่บนเว็บ', wpOk ? 'พบ 6 หมวดหมู่ เลือกหมวดตอนส่งได้' : 'ยังไม่ได้เช็ก', wpOk ? 'ok' : 'wait'],
      ['โพสต์ล่าสุดที่ส่ง', wpOk ? '#482 วันนี้ 09:12' : wpBad ? '#476 15 ธ.ค. (ก่อนหมดอายุ)' : 'ยังไม่เคยส่ง', wpOk ? 'ok' : 'wait'],
    ],
    logs: wpOk ? WP_LOGS : wpBad ? [WP_FAILED, ...WP_LOGS.slice(0, 2)] : [],
    pubs: wpOk || wpBad ? WP_PUBS : [],
    details: [['วิธีเชื่อม', 'WordPress ตัวช่วย v1.2 (เชื่อมตรง)'], ['ผู้ใช้ที่อนุมัติ', wpBad ? 'admin (หมดอายุ)' : 'admin'], ['ที่อยู่เว็บ', c.host], ['ทดสอบล่าสุด', wpOk ? c.tested || 'วันนี้ 09:12' : wpBad ? '3 วันก่อน' : '—']],
    stats: [['สถานะเว็บ', PHASE_INFO[c.phase].label, c.host, PHASE_INFO[c.phase].tone], ['ส่งขึ้นเว็บแล้ว', wpOk || wpBad ? '12 บทความ' : '0 บทความ', wpOk ? 'เดือนนี้ 3 บทความ' : wpBad ? 'ล่าสุดส่งไม่สำเร็จ 1 รายการ' : 'ยังไม่เคยส่ง'], ['ทดสอบล่าสุด', wpOk ? c.tested || 'วันนี้ 09:12' : wpBad ? '3 วันก่อน' : '—', wpBad ? 'รหัสหมดอายุ' : 'กดทดสอบได้ตลอด'], ['เวลาตอบกลับ', wpOk ? '0.4 วินาที' : '—', 'REST API ของเว็บนี้']],
  };
  const hookView = (h: HookSite): SiteView => ({
    id: h.id, pf: h.pf, kind: 'hook', name: h.name, host: h.host, phase: h.ok ? 'emerald' : 'amber', status: h.ok ? 'ปกติ' : 'ต้องตรวจลิงก์',
    checks: [
      ['ลิงก์ Webhook', 'ตั้งค่าแล้ว · ' + h.hook.replace(/^https:\/\//, '').slice(0, 28) + '…', 'ok'],
      ['ปลายทางตอบรับ', h.ok ? `ตอบ 200 ใน ${h.ping}` : 'ปลายทางตอบ 410 (ซีนาริโอถูกปิดหรือลบ)', h.ok ? 'ok' : 'bad'],
      [`ตัวกลาง (${h.hook.includes('make') ? 'Make' : 'Zapier'})`, h.ok ? 'เปิดอยู่' : 'ปิดอยู่ ให้เปิดใหม่หรือสร้างลิงก์ใหม่', h.ok ? 'ok' : 'bad'],
      ['ข้อมูลที่ส่ง', 'title, keyword, html, markdown, cover_image ครบ', 'ok'],
      ['ส่งล่าสุด', h.logs[0] ? `${h.logs[0].t} · ${h.logs[0].ok ? 'สำเร็จ' : 'ไม่สำเร็จ'}` : 'ยังไม่เคยส่ง', h.logs[0] ? (h.logs[0].ok ? 'ok' : 'bad') : 'wait'],
    ],
    logs: h.logs, pubs: h.pubs,
    details: [['วิธีเชื่อม', `Webhook (${pfName(h.pf)})`], ['ที่อยู่เว็บ', h.host], ['ลิงก์ Webhook', h.hook], ['ทดสอบล่าสุด', h.tested]],
    stats: [['สถานะเว็บ', h.ok ? 'ปกติ' : 'ต้องตรวจลิงก์', h.host, h.ok ? 'emerald' : 'amber'], ['ส่งขึ้นเว็บแล้ว', `${h.published} บทความ`, h.month ? `เดือนนี้ ${h.month} บทความ` : 'เดือนนี้ยังไม่ได้ส่ง'], ['ทดสอบล่าสุด', h.tested, 'กดทดสอบได้ตลอด'], ['เวลาตอบกลับ', h.ping, 'ปลายทาง Webhook ของเว็บนี้']],
  });
  const sites: SiteView[] = [...(wpView ? [wpView] : []), ...hooks.map(hookView)];

  const testHook = (id: string) => {
    setHookBusy(id); setHookNote(n => { const { [id]: _drop, ...rest } = n; return rest; });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setHookBusy('');
      setHooks(hs => hs.map(h => h.id !== id ? h : { ...h, ok: true, tested: 'เมื่อสักครู่', ping: '0.9 วินาที', logs: [{ t: 'เมื่อสักครู่', title: 'ข้อความทดสอบ', ok: true, note: 'ปลายทางรับแล้ว (200 OK)' }, ...h.logs] }));
      setHookNote(n => ({ ...n, [id]: { ok: true, text: 'ปลายทางรับข้อความทดสอบแล้ว เว็บนี้พร้อมรับบทความ' } }));
    }, 1100);
  };

  const [kind, key] = view.split(':');
  const current = kind === 'site' ? sites.find(s => s.id === key) : undefined;

  /* แดชบอร์ดรายเว็บ */
  if (kind === 'site' && current) {
    const isWp = current.kind === 'wp';
    return (
      <SiteDashboard key={current.id} v={current} busy={isWp ? c.busy : hookBusy === current.id} note={isWp ? c.note : hookNote[current.id] || null}
        onTest={() => isWp ? c.test() : testHook(current.id)}
        onRenew={() => { c.renew(); setView('connect:wp'); }}
        onDisconnect={() => { if (isWp) c.disconnect(); else setHooks(hs => hs.filter(h => h.id !== current.id)); setView('overview'); }}
        onBack={() => setView('overview')}
        settings={settings[current.id] || DEFAULT_SETTINGS} setSettings={s => setSettings(m => ({ ...m, [current.id]: s }))} />
    );
  }

  /* หน้าเชื่อมเว็บใหม่ */
  if (kind === 'connect') {
    const pf = key;
    return (
      <div className="space-y-5">
        <header className="space-y-4">
          <button type="button" onClick={() => setView('overview')} className={`inline-flex items-center gap-1.5 rounded text-sm font-semibold text-slate-600 hover:text-emerald-700 ${ring}`}><ArrowLeft className="size-4" /> เว็บไซต์ทั้งหมด</button>
          <div className="flex items-center gap-4"><PlatformLogo id={pf} size={52} /><div><h1 className="text-2xl font-bold text-slate-900">เชื่อมเว็บ {pfName(pf)}</h1><p className="mt-0.5 text-sm text-slate-600">เชื่อมเสร็จแล้วเว็บนี้จะมีแดชบอร์ดของตัวเอง แยกจากเว็บอื่น</p></div></div>
          {pf === 'wp' && <DemoBar c={c} />}
        </header>
        {pf === 'wp' ? (
          <div className="space-y-5">
            <Checklist c={c} />
            <Card title={c.phase === 'connected' ? 'เชื่อมแล้ว' : c.phase === 'error' ? 'ต้องต่ออายุสิทธิ์' : 'เชื่อม WordPress'} aside={<Chip tone={PHASE_INFO[c.phase].tone}>{PHASE_INFO[c.phase].label}</Chip>}>
              <div className="grid gap-5 p-5 xl:grid-cols-[minmax(0,1fr)_14rem]">
                <WpConnectBody c={c} onOpen={() => setView('site:wp')} />
                <div className="hidden items-center justify-center rounded-2xl bg-emerald-50/60 p-3 xl:flex"><Mascot pose={c.phase === 'connected' ? 'cheer' : c.phase === 'error' ? 'stuck' : c.phase === 'plugin' ? 'tools' : 'laptop'} className="h-36 w-auto" /></div>
              </div>
            </Card>
          </div>
        ) : <HookConnect pf={pf} onBack={() => setView('overview')} onCreate={s => { setHooks(h => [...h, s]); setView(`site:${s.id}`); }} />}
      </div>
    );
  }

  /* ภาพรวม: แค่ลิสต์เว็บที่เชื่อมไว้ + เลือกแพลตฟอร์ม */
  const count = (pf: string) => sites.filter(s => s.pf === pf).length;
  return (
    <div className="space-y-5">
      <header className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm text-slate-500">โปรเจ็กต์ <b className="text-slate-800">{MOCK.project}</b></p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">เว็บไซต์</h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">เชื่อมเว็บที่จะลงบทความ แต่ละเว็บมีแดชบอร์ดของตัวเอง ตรวจสุขภาพ ดูประวัติการส่ง และตั้งค่าแยกกัน ยังไม่เชื่อมก็เขียนบทความและตรวจเว็บไปก่อนได้</p>
          </div>
          <button type="button" className={primary} onClick={() => document.getElementById('pick')?.scrollIntoView({ behavior: 'smooth' })}><Plus className="size-4" /> เพิ่มเว็บ</button>
        </div>
        <DemoBar c={c} />
      </header>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <Card title={`เว็บที่เชื่อมไว้ (${sites.length})`} aside={<span className="text-xs text-slate-500">กดเว็บเพื่อเข้าแดชบอร์ดของเว็บนั้น</span>}>
            {sites.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-4 py-12 text-center"><Mascot pose="sit" className="h-24 w-auto" /><p className="font-semibold text-slate-800">ยังไม่มีเว็บที่เชื่อม</p><p className="max-w-sm text-sm text-slate-500">เลือกแพลตฟอร์มด้านล่างเพื่อเริ่ม ใช้เวลาไม่กี่นาที</p></div>
            ) : (
              <ul className="grid gap-3 p-4 md:grid-cols-2 2xl:grid-cols-3">
                {sites.map(s => (
                  <li key={s.id}>
                    <button type="button" onClick={() => setView(`site:${s.id}`)} className={`flex h-full w-full flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-emerald-400 hover:bg-emerald-50/30 ${ring}`}>
                      <span className="flex items-start gap-3"><PlatformLogo id={s.pf} size={44} /><span className="min-w-0 flex-1"><b className="block truncate text-slate-900">{s.name}</b><span className="block truncate text-xs text-slate-500">{s.host}</span></span></span>
                      <span className="flex flex-wrap items-center gap-2"><Chip tone={s.phase}>{s.status}</Chip><span className="text-xs text-slate-500">{pfName(s.pf)}</span></span>
                      <span className="grid grid-cols-2 gap-2 text-xs text-slate-500"><span>ส่งแล้ว <b className="text-slate-800">{s.stats[1][1]}</b></span><span>ทดสอบ <b className="text-slate-800">{s.stats[2][1]}</b></span></span>
                      <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-emerald-700">เปิดแดชบอร์ด <ArrowRight className="size-4" /></span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <section id="pick" aria-label="เลือกแพลตฟอร์ม" className="space-y-3 scroll-mt-4">
            <h2 className="font-semibold text-slate-900">เพิ่มเว็บใหม่ เลือกแพลตฟอร์ม</h2>
            <div className="grid gap-3 sm:grid-cols-3 2xl:grid-cols-6">
              {PLATFORMS.map(p => (
                <button key={p.id} type="button" onClick={() => setView(`connect:${p.id}`)} className={`relative rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-emerald-500 hover:bg-emerald-50/40 ${ring}`}>
                  <PlatformLogo id={p.id} size={40} />
                  <b className="mt-2 block text-sm text-slate-900">{p.name}</b><span className="block text-xs text-slate-500">{p.d}</span>
                  {p.tag && <span className="absolute right-3 top-3 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">{p.tag}</span>}
                  {count(p.id) > 0 && <span className="mt-2 block text-xs font-semibold text-emerald-700">เชื่อมแล้ว {count(p.id)} เว็บ</span>}
                </button>
              ))}
            </div>
          </section>
        </div>
        <aside className="space-y-5 xl:sticky xl:top-4"><Neighbours host={wpView ? wpView.host : undefined} /></aside>
      </div>
    </div>
  );
}

export const variants: ComponentType[] = [SitesPage];
