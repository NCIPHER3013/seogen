// ชิ้นส่วนภาพของหน้าคีย์เวิร์ด (วงแหวนคะแนน โดนัท ป้ายความตั้งใจ การ์ดข้าง ตะกร้าคำที่เลือก)
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';

export const ring = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600';
export const BTN = `inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0B8A62] to-[#09694D] text-sm font-semibold text-white shadow-[0_10px_22px_-10px_rgb(11_138_98/0.8)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none ${ring}`;
export const BTN2 = `inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-white text-sm font-medium text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-50 hover:text-emerald-900 disabled:cursor-not-allowed disabled:opacity-40 ${ring}`;
export const CARD = 'rounded-2xl bg-white ring-1 ring-slate-200';

const INTENT_STYLE: Record<string, string> = {
  'พร้อมซื้อ': 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  'หาข้อมูล': 'bg-sky-50 text-sky-800 ring-sky-200',
  'เปรียบเทียบ': 'bg-violet-50 text-violet-800 ring-violet-200',
  'ท้องถิ่น': 'bg-amber-50 text-amber-800 ring-amber-200',
  'แบรนด์': 'bg-slate-100 text-slate-700 ring-slate-200',
};
export const INTENT_COLOR: Record<string, string> = { 'พร้อมซื้อ': '#10B981', 'หาข้อมูล': '#38BDF8', 'เปรียบเทียบ': '#8B5CF6', 'ท้องถิ่น': '#FBBF24', 'แบรนด์': '#94A3B8', 'ใกล้หน้าแรก': '#10B981', 'หน้าสอง': '#FBBF24', 'ไกลกว่านั้น': '#94A3B8' };

export const IntentBadge = ({ intent }: { intent: string }) => (
  <span className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${INTENT_STYLE[intent] ?? 'bg-slate-50 text-slate-600 ring-slate-200'}`}>{intent}</span>
);

/** วงแหวนคะแนน 0-100 เติมครั้งเดียวตอนแสดงผล */
export function Ring({ v, size = 48, stroke = 5, tone = 'green', label = 'จาก 100' }: { v: number; size?: number; stroke?: number; tone?: 'green' | 'amber'; label?: string }) {
  const gid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [on, setOn] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(r); }, []);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const [from, to] = tone === 'amber' ? ['#FBBF24', '#F2A93B'] : ['#34D399', '#0B8A62'];
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label} ${v}`} className="shrink-0">
      <defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient></defs>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E8EEEA" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${gid})`} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={on ? c * (1 - v / 100) : c} transform={`rotate(-90 ${size / 2} ${size / 2})`} className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none" />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fontSize={size * 0.32} fontWeight={700} fill="#10231B">{v}</text>
    </svg>
  );
}

export function Donut({ parts }: { parts: { n: number; color: string; label: string }[] }) {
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

export const Tick = ({ on }: { on: boolean }) => (
  <span className={`grid size-5 place-items-center rounded-md border ${on ? 'border-[#0B8A62] bg-[#0B8A62] text-white' : 'border-slate-300 bg-white'}`}>{on && <Check className="size-3.5" />}</span>
);

export const Stat = ({ k, v }: { k: string; v: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-3 py-1.5 text-sm"><dt className="text-slate-500">{k}</dt><dd className="font-semibold tabular-nums text-[#10231B]">{v}</dd></div>
);

export const SideCard = ({ title, count, children }: { title: string; count?: number; children: ReactNode }) => (
  <section className={`${CARD} p-5`}>
    <h2 className="mb-3 text-[15px] font-semibold text-[#10231B]">{title}{count !== undefined && <span className="ml-1.5 rounded-full bg-[#E6F4EE] px-2 py-0.5 text-xs font-semibold text-emerald-800">{count}</span>}</h2>
    {children}
  </section>
);

/** ตะกร้าคำที่เลือก: ปุ่มหลักอยู่ใน actions (ปุ่มแรกเป็นปุ่มเด่น) */
export function Basket({ words, onRemove, onClear, empty, extra, children }: { words: string[]; onRemove: (w: string) => void; onClear: () => void; empty: string; extra?: ReactNode; children: ReactNode }) {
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
      <div className="mt-4 space-y-2">{children}</div>
      {words.length > 0 && <button className={`mt-3 w-full rounded text-center text-xs text-slate-500 underline ${ring}`} onClick={onClear}>ล้างที่เลือก</button>}
    </SideCard>
  );
}

/** ติ๊ก "ข้ามคำที่มีบทความแล้ว" */
export const SkipClash = ({ n, on, set }: { n: number; on: boolean; set: (v: boolean) => void }) => n > 0 ? (
  <label className="mt-3 flex items-center gap-2 text-sm text-amber-800"><input type="checkbox" className="size-4 accent-[#F2A93B]" checked={on} onChange={e => set(e.target.checked)} />ข้าม {n} คำที่มีบทความแล้ว (เฉพาะตอนส่งไปสร้างบทความ)</label>
) : null;
