// ตัวแบ่งหน้าของรายการยาวทุกหน้า: 10 รายการต่อหน้า เลือกเพิ่มได้ และจำค่าที่เลือกไว้
import { useEffect, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const SIZES = [10, 20, 50, 100];
const KEY = 'page_size';
const savedSize = () => { const n = Number(localStorage.getItem(KEY)); return SIZES.includes(n) ? n : SIZES[0]; };

/** resetKey เปลี่ยน (เช่น ค้นหาหรือกรองใหม่) = กลับไปหน้าแรก */
export function usePaged<T>(items: T[], resetKey: unknown = '') {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(savedSize);
  useEffect(() => { setPage(1); }, [resetKey]);
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(page, pages);
  const start = (current - 1) * size;
  return {
    rows: items.slice(start, start + size),
    start, size, page: current, pages, total: items.length, setPage,
    setSize: (n: number) => { try { localStorage.setItem(KEY, String(n)); } catch { /* เก็บไม่ได้ก็ใช้ต่อในรอบนี้ */ } setSize(n); setPage(1); },
  };
}

export default function Pager({ p, className = '' }: { p: ReturnType<typeof usePaged<any>>; className?: string }) {
  if (p.total <= SIZES[0]) return null;
  // เลขหน้า: หน้าแรก หน้าสุดท้าย และรอบหน้าปัจจุบัน
  const numbers = Array.from({ length: p.pages }, (_, i) => i + 1).filter(n => n === 1 || n === p.pages || Math.abs(n - p.page) <= 1);
  const btn = 'inline-flex size-9 cursor-pointer items-center justify-center rounded-lg border text-sm font-semibold tabular-nums focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-35';
  const idle = 'border-slate-200 bg-white text-slate-700 hover:border-slate-400';
  return (
    <nav aria-label="แบ่งหน้า" className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm text-slate-500 print:hidden ${className}`}>
      <span>{p.start + 1}–{Math.min(p.start + p.size, p.total)} จาก {p.total}</span>
      <label className="order-last flex items-center gap-2 sm:order-none">ต่อหน้า
        <select value={p.size} onChange={e => p.setSize(Number(e.target.value))} className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-2 text-sm font-semibold text-slate-700 focus-visible:outline-2 focus-visible:outline-emerald-600">
          {SIZES.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <div className="flex items-center gap-1.5">
        <button type="button" className={`${btn} ${idle}`} disabled={p.page === 1} onClick={() => p.setPage(p.page - 1)} aria-label="หน้าก่อน"><ChevronLeft className="size-4" /></button>
        {numbers.map((n, i) => (
          <span key={n} className="flex items-center gap-1.5">
            {i > 0 && n - numbers[i - 1] > 1 && <span aria-hidden>…</span>}
            <button type="button" aria-current={n === p.page ? 'page' : undefined} onClick={() => p.setPage(n)} className={`${btn} ${n === p.page ? 'border-[#0B8A62] bg-[#0B8A62] text-white' : idle}`}>{n}</button>
          </span>
        ))}
        <button type="button" className={`${btn} ${idle}`} disabled={p.page === p.pages} onClick={() => p.setPage(p.page + 1)} aria-label="หน้าถัดไป"><ChevronRight className="size-4" /></button>
      </div>
    </nav>
  );
}

/** ใช้แทน hook เมื่อรายการอยู่หลัง early return หรือในฟังก์ชันย่อย */
export function Paged<T>({ items, resetKey, pagerClass, children }: {
  items: T[];
  resetKey?: unknown;
  pagerClass?: string;
  children: (rows: T[], range: { start: number; end: number }) => ReactNode;
}) {
  const p = usePaged(items, resetKey);
  return <>{children(p.rows, { start: p.start, end: p.start + p.size })}<Pager p={p} className={pagerClass} /></>;
}
