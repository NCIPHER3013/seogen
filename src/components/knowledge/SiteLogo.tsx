// โลโก้เว็บ: โหลด favicon ตรงจากเว็บนั้น (ไม่ผ่านบริการภายนอก) โหลดไม่ได้ใช้ตัวอักษรสีแทน
import { useState } from 'react';
import { FileUp, PenLine } from 'lucide-react';
import { hostOf } from './model';

const COLORS = ['#0B8A62', '#0C2A1E', '#B45309', '#1D4ED8', '#7C3AED', '#BE123C', '#0F766E'];

export default function SiteLogo({ kind, url, name, size = 44 }: { kind: string; url?: string; name: string; size?: number }) {
  const [bad, setBad] = useState(false);
  let origin = '';
  try { if (url) origin = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).origin; } catch { /* ไม่มีโลโก้ */ }
  const box = { width: size, height: size };
  if (kind === 'pdf') return <span style={box} className="grid shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-amber-200"><FileUp className="size-5" /></span>;
  if (kind === 'self' && !origin) return <span style={box} className="grid shrink-0 place-items-center rounded-xl bg-[#E6F4EE] text-[#0B8A62]"><PenLine className="size-5" /></span>;
  if (origin && !bad) return <img src={`${origin}/favicon.ico`} alt="" style={box} loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} className="shrink-0 rounded-xl bg-white object-contain p-1.5 ring-1 ring-slate-200" />;
  const label = (hostOf(url || name).replace(/^www\./, '')[0] || '?').toUpperCase();
  const color = COLORS[[...(url || name)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  return <span style={{ ...box, background: color }} aria-hidden className="grid shrink-0 place-items-center rounded-xl text-base font-bold text-white">{label}</span>;
}
