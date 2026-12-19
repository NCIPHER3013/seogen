// หน้าแดชบอร์ดระหว่างสแกน: เข้ามาดูความคืบหน้าได้ทันที ไม่ต้องรออยู่หน้ารายการ
import Mascot from '@/components/Mascot';
import { ArrowLeft, Check, Clock, Loader2, RotateCcw, X } from 'lucide-react';
import SiteLogo from './SiteLogo';
import { TOPICS } from './model';
import { panel, quiet } from '@/lib/ui';

const STEPS = ['เปิดหน้าแรกของเว็บ', 'หาหน้าบริการ สินค้า ราคา และหน้าอื่นในเว็บเดียวกัน', 'อ่านทีละหน้าแล้วหาราคา จุดแข็ง ช่องทางติดต่อ', 'ร่างคำตอบ 7 เรื่องและให้คะแนนคีย์เวิร์ด'];

interface Props {
  name: string; url?: string; kind: 'web' | 'pdf' | 'self'; elapsed: number; error?: string;
  onBack: () => void; onCancel: () => void; onRetry: () => void;
}

export default function ScanView({ name, url, kind, elapsed, error, onBack, onCancel, onRetry }: Props) {
  const step = Math.min(STEPS.length - 1, Math.floor(elapsed / 25));
  return (
    <div className="space-y-5">
      <header className={`${panel} space-y-4 p-5`}>
        <button type="button" onClick={onBack} className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-600"><ArrowLeft className="size-4" />เว็บทั้งหมด</button>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Mascot pose="search" className="hidden size-24 shrink-0 sm:block" />
            <SiteLogo kind={kind} url={url} name={name} size={52} />
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-bold text-[#10231B]">{name}</h1>
              <p className="mt-0.5 text-sm text-slate-500">{error ? 'สแกนไม่สำเร็จ' : `กำลังสแกน · ${elapsed} วินาที`}</p>
            </div>
          </div>
          {!error && <button type="button" onClick={onCancel} className={`${quiet} h-11 whitespace-nowrap px-4`}><X className="size-4" />ยกเลิกการสแกน</button>}
        </div>
      </header>

      {error ? (
        <div className={`${panel} space-y-3 p-5`} role="alert">
          <p className="text-sm text-red-700">{error}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onRetry} className={`${quiet} h-10 whitespace-nowrap`}><RotateCcw className="size-4" />ลองอีกครั้ง</button>
            <button type="button" onClick={onBack} className={`${quiet} h-10 whitespace-nowrap`}>กลับไปรายการเว็บ</button>
          </div>
        </div>
      ) : (
        <div className={`${panel} p-5`} role="status" aria-live="polite">
          <div className="flex items-center gap-3"><Loader2 className="size-5 text-[#0B8A62] motion-safe:animate-spin" /><h2 className="text-base font-bold text-[#10231B]">AI กำลังอ่านเว็บและร่างคำตอบ</h2></div>
          <ol className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s} className={`rounded-xl border px-3.5 py-3 text-sm ${i < step ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : i === step ? 'border-[#0B8A62] bg-white font-semibold text-[#10231B]' : 'border-slate-200 text-slate-400'}`}>
                <span className="mb-1 flex items-center gap-1.5 text-xs">{i < step ? <Check className="size-3.5" /> : i === step ? <Loader2 className="size-3.5 motion-safe:animate-spin" /> : <Clock className="size-3.5" />}ขั้น {i + 1}</span>{s}
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs leading-relaxed text-slate-500">ใช้เวลาราว 2–3 นาที ออกไปดูเว็บอื่นระหว่างรอได้ สแกนต่อให้ตราบที่ไม่ปิดหรือรีเฟรชหน้านี้ เสร็จแล้วรายชื่อหน้าที่ AI อ่านจะขึ้นที่นี่ ไม่แก้อะไรบนเว็บของคุณ</p>
        </div>
      )}

      <section className={`${panel} overflow-hidden`} aria-label="ข้อมูลที่จะได้">
        <div className="border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-500">ข้อมูลที่จะขึ้นเมื่ออ่านเสร็จ</div>
        <ul className="divide-y divide-slate-100">
          {TOPICS.map(t => (
            <li key={t.id} className="flex items-center gap-3 px-4 py-3.5">
              <t.Icon className="size-4 shrink-0 text-slate-400" />
              <span className="w-44 shrink-0 text-sm font-semibold text-[#10231B]">{t.k}</span>
              <span className="h-3 flex-1 rounded-full bg-slate-100 motion-safe:animate-pulse" />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
