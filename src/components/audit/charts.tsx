// กราฟ SVG ของหน้าตรวจเว็บ (ไม่พึ่งไลบรารี)
import { useEffect, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { tone, verdict } from './model';

export const Delta = ({ d, goodWhenUp = true, dark = false }: { d: number; goodWhenUp?: boolean; dark?: boolean }) => {
  if (d === 0) return <span className={`font-semibold ${dark ? 'text-white/70' : 'text-slate-500'}`}>เท่าเดิม</span>;
  const good = goodWhenUp ? d > 0 : d < 0;
  const c = good ? (dark ? 'text-emerald-300' : 'text-emerald-700') : (dark ? 'text-red-300' : 'text-red-600');
  return <span className={`inline-flex items-center gap-0.5 font-semibold ${c}`}>{d > 0 ? <ArrowUp className="size-3.5" /> : <ArrowDown className="size-3.5" />}{Math.abs(d)}</span>;
};

export const Bar = ({ value, h = 'h-1.5' }: { value: number; h?: string }) => (
  <span className={`block ${h} w-full overflow-hidden rounded-full bg-slate-100`}><span className="block h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: tone(value) }} /></span>
);

export function Ring({ value, size = 64, children }: { value: number; size?: number; children?: ReactNode }) {
  const r = 26, c = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 64 64" className="size-full -rotate-90" aria-hidden><circle cx="32" cy="32" r={r} fill="none" stroke="#E2E8F0" strokeWidth="7" /><circle cx="32" cy="32" r={r} fill="none" stroke={tone(value)} strokeWidth="7" strokeLinecap="round" strokeDasharray={`${(value / 100) * c} ${c}`} /></svg>
      <span className="absolute text-center font-bold leading-none">{children ?? value}</span>
    </span>
  );
}

/** เกจครึ่งวงกลมคะแนนรวม: เติมจาก 0 เมื่อโผล่ขึ้นมา */
export function BigGauge({ value }: { value: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setOn(true), 80); return () => window.clearTimeout(t); }, []);
  const L = Math.PI * 90;
  const pt = (v: number, rr: number) => { const a = Math.PI * (1 - v / 100); return [110 + rr * Math.cos(a), 110 - rr * Math.sin(a)]; };
  return (
    <figure className="relative mx-auto w-full max-w-[18rem]" aria-label={`คะแนนสุขภาพเว็บ ${value} จาก 100`}>
      <svg viewBox="0 0 220 128" className="w-full" aria-hidden>
        <defs><linearGradient id="gaugeG" x1="0" x2="1"><stop offset="0" stopColor="#F87171" /><stop offset="0.5" stopColor="#F2A93B" /><stop offset="1" stopColor="#34D399" /></linearGradient></defs>
        <path d="M20 110 A90 90 0 0 1 200 110" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="16" strokeLinecap="round" />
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

export interface Part { v: number; c: string; l: string }

/** แถบแบ่งส่วน: ความกว้างตามจำนวน */
export function SegBar({ parts, h = 'h-3' }: { parts: Part[]; h?: string }) {
  const sum = parts.reduce((n, x) => n + x.v, 0) || 1;
  return (
    <div className={`flex ${h} w-full gap-0.5 overflow-hidden rounded-full bg-white/10`} role="img" aria-label={parts.map(x => `${x.l} ${x.v}`).join(' · ')}>
      {parts.filter(x => x.v > 0).map(x => <span key={x.l} className="block h-full" style={{ width: `${(x.v / sum) * 100}%`, background: x.c }} />)}
    </div>
  );
}

export function Donut({ parts, size = 132, centre }: { parts: Part[]; size?: number; centre: ReactNode }) {
  const r = 40, C = 2 * Math.PI * r, sum = parts.reduce((n, x) => n + x.v, 0) || 1;
  let acc = 0;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} role="img" aria-label={parts.map(x => `${x.l} ${x.v}`).join(' · ')}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="#F1F5F9" strokeWidth="13" />
        {parts.map(x => { const len = (x.v / sum) * C, off = -acc; acc += len; return x.v > 0 ? <circle key={x.l} cx="50" cy="50" r={r} fill="none" stroke={x.c} strokeWidth="13" strokeDasharray={`${Math.max(0, len - 1.5)} ${C}`} strokeDashoffset={off} /> : null; })}
      </svg>
      <span className="absolute text-center leading-tight">{centre}</span>
    </span>
  );
}

/** เส้นแนวโน้มคะแนน (ต้องมีอย่างน้อย 2 จุด) */
export function Spark({ data, w = 260, h = 88, dark = false }: { data: { d: string; s: number }[]; w?: number; h?: number; dark?: boolean }) {
  if (data.length < 2) return null;
  const px = 18, py = 14, min = Math.max(0, Math.min(...data.map(x => x.s)) - 15), max = 100;
  const xy = data.map((x, i) => [px + (i / (data.length - 1)) * (w - px * 2), py + (1 - (x.s - min) / (max - min)) * (h - py * 2 - 12)] as const);
  const line = xy.map(([x, y]) => `${x},${y}`).join(' ');
  const stroke = dark ? '#6EE7B7' : '#0B8A62';
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={`แนวโน้มคะแนน ${data.map(x => x.s).join(' → ')}`}>
      <polygon points={`${xy[0][0]},${h - 12} ${line} ${xy[xy.length - 1][0]},${h - 12}`} fill={stroke} opacity="0.14" />
      <polyline points={line} fill="none" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {xy.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={i === xy.length - 1 ? 5 : 3.5} fill={i === xy.length - 1 ? '#F2A93B' : stroke} stroke={dark ? '#0C2A1E' : '#fff'} strokeWidth="2" />
          <text x={x} y={y - 9} textAnchor="middle" fontSize="10" fontWeight="700" fill={dark ? '#fff' : '#10231B'}>{data[i].s}</text>
          <text x={x} y={h - 1} textAnchor="middle" fontSize="8.5" fill={dark ? 'rgba(255,255,255,0.6)' : '#64748B'}>{data[i].d}</text>
        </g>
      ))}
    </svg>
  );
}
