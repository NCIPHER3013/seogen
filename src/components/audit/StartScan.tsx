// ตรวจเว็บ: หน้าเริ่มตรวจ และหน้าระหว่างตรวจ
import Mascot from '@/components/Mascot';
import { useEffect, useState } from 'react';
import { ArrowRight, Check, CircleDashed, Globe, History, Link2, Loader2, PenLine, ScanSearch, Search, Zap, ListChecks, Gauge } from 'lucide-react';
import { field, panel, primary } from '@/lib/ui';
import { cleanHost, ring, tone, longDate, type HistoryEntry } from './model';
import { Bar } from './charts';

const WHAT = [
  { icon: <Gauge className="size-4" />, name: 'คะแนนรวมสุขภาพเว็บ', hint: 'รวมเนื้อหารายหน้ากับระบบเทคนิค' },
  { icon: <Search className="size-4" />, name: 'SEO รายหน้า', hint: 'ชื่อ คำอธิบาย หัวข้อ รูป' },
  { icon: <Zap className="size-4" />, name: 'ความเร็วหน้าแรก', hint: 'เวลาตอบสนอง ขนาดหน้า' },
  { icon: <Link2 className="size-4" />, name: 'ลิงก์', hint: 'ตรวจลิงก์ว่ายังเปิดได้' },
  { icon: <ListChecks className="size-4" />, name: 'เช็กลิสต์พื้นฐาน', hint: 'HTTPS, sitemap, robots' },
  { icon: <PenLine className="size-4" />, name: 'ลำดับสิ่งที่ควรแก้', hint: 'พร้อมวิธีแก้ภาษาง่ายๆ' },
];

export function StartView({ linkedUrl, address, setAddress, onRun, history, error }: {
  linkedUrl: string | null; address: string; setAddress: (v: string) => void; onRun: (url: string) => void; history: HistoryEntry[]; error: string;
}) {
  const last = linkedUrl ? [...history].reverse().find(h => h.host === cleanHost(linkedUrl)) : undefined;
  const hosts = [...new Set([...history].reverse().map(h => h.host))].slice(0, 6);
  const recent = [...history].reverse().slice(0, 6);
  return (
    <>
      <div className={`grid gap-5 ${linkedUrl ? 'lg:grid-cols-2' : ''}`}>
        {linkedUrl && (
          <button type="button" onClick={() => onRun(linkedUrl)} className={`group flex flex-col justify-between gap-6 rounded-2xl bg-[#0B8A62] p-6 text-left text-white hover:bg-[#097552] ${ring}`}>
            <span className="flex items-center gap-4"><span className="flex size-14 items-center justify-center rounded-2xl bg-white/15"><Globe className="size-7" /></span><span className="min-w-0"><b className="block text-xl">ตรวจเว็บของฉันเลย</b><span className="block truncate text-white/85">{cleanHost(linkedUrl)} · เว็บที่เชื่อมไว้</span></span></span>
            <span className="flex items-center justify-between text-sm text-white/90"><span>{last ? `ตรวจล่าสุด ${longDate(last.at)} · ${last.score} คะแนน · ${last.pages} หน้า` : 'ยังไม่เคยตรวจเว็บนี้'}</span><span className="inline-flex items-center gap-1.5 font-semibold">เริ่มคลิกเดียว <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></span></span>
          </button>
        )}
        <section className={`${panel} space-y-4 p-6`}>
          <h2 className="font-bold text-[#10231B]">{linkedUrl ? 'หรือตรวจเว็บอื่น' : 'ที่อยู่เว็บที่อยากตรวจ'}</h2>
          <form onSubmit={e => { e.preventDefault(); if (address.trim()) onRun(address); }} className="flex flex-col gap-2 sm:flex-row">
            <input aria-label="ที่อยู่เว็บ" type="text" inputMode="url" className={`${field} min-w-0 sm:flex-1`} placeholder="เช่น example.com (เว็บคู่แข่งหรือเว็บลูกค้า)" value={address} onChange={e => setAddress(e.target.value)} />
            <button className={primary} disabled={!address.trim()}><ScanSearch className="size-4" /> เริ่มตรวจ</button>
          </form>
          {hosts.length > 0 && (
            <div><p className="mb-2 text-xs font-semibold text-slate-500">เว็บที่เคยตรวจ</p>
              <div className="flex flex-wrap gap-2">{hosts.map(h => <button key={h} type="button" onClick={() => setAddress(h)} className={`inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700 hover:border-emerald-600 ${ring}`}><History className="size-3.5 text-slate-400" />{h}</button>)}</div>
            </div>
          )}
          {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
        </section>
      </div>

      <section aria-label="สิ่งที่จะตรวจ" className={`${panel} p-5`}>
        <h2 className="mb-3 font-bold text-[#10231B]">ผลตรวจจะบอกอะไรคุณ</h2>
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          {WHAT.map(c => <li key={c.name} className="flex items-start gap-3 rounded-xl bg-slate-50 p-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#E6F4EE] text-[#0B8A62]">{c.icon}</span><span><b className="block text-sm text-[#10231B]">{c.name}</b><span className="text-xs text-slate-500">{c.hint}</span></span></li>)}
        </ul>
        <p className="mt-3 text-xs text-slate-500">ตรวจสูงสุด 25 หน้า · ใช้เวลา 1–2 นาที · อ่านอย่างเดียว ไม่แก้อะไรบนเว็บของคุณ · ตรวจซ้ำได้ไม่จำกัด</p>
      </section>

      {recent.length === 0 && <Mascot pose="jetpack" className="mx-auto h-36 sm:h-40" />}

      {recent.length > 0 && (
        <section aria-label="ผลที่เคยตรวจ">
          <h2 className="mb-3 font-bold text-[#10231B]">ผลที่เคยตรวจ <span className="text-sm font-normal text-slate-500">เก็บไว้ในเบราว์เซอร์นี้</span></h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {recent.map(h => (
              <button key={`${h.host}-${h.at}`} type="button" onClick={() => onRun(h.host)} className={`${panel} space-y-3 p-4 text-left hover:border-emerald-600 ${ring}`}>
                <span className="flex items-center justify-between gap-3"><b className="truncate text-[#10231B]">{h.host}</b><b className="text-lg" style={{ color: tone(h.score) }}>{h.score}</b></span>
                <Bar value={h.score} h="h-2" />
                <span className="block text-xs text-slate-500">{longDate(h.at)} · {h.pages} หน้า · พบ {h.issues} จุด · กดเพื่อตรวจซ้ำ</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

const STEPS = ['เปิดหน้าแรกและอ่านเหมือน Google', 'หารายชื่อหน้าทั้งหมดจาก sitemap', 'ตรวจทีละหน้า (สูงสุด 25 หน้า)', 'สรุปและเรียงตามความสำคัญ'];

/** ระหว่างตรวจ: ระบบไม่บอกจำนวนหน้าที่อ่านแล้ว จึงแสดงเป็นขั้นตอนกับเวลาที่ผ่านไป ไม่แสดงเปอร์เซ็นต์ปลอม */
export function ScanView({ host, phase }: { host: string; phase: number }) {
  const [sec, setSec] = useState(0);
  useEffect(() => { const t = window.setInterval(() => setSec(s => s + 1), 1000); return () => window.clearInterval(t); }, []);
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]" role="status" aria-label="กำลังตรวจ">
      <section className={`${panel} space-y-5 p-6`}>
        <div className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm"><Globe className="size-4 text-[#0B8A62]" /><b className="truncate text-[#10231B]">{host}</b></div>
        <ol className="space-y-3">
          {STEPS.map((s, i) => (
            <li key={s} className={`flex items-center gap-3 text-[15px] ${i > phase ? 'text-slate-400' : 'text-slate-800'}`}>
              <span className={`flex size-8 items-center justify-center rounded-full ${i < phase ? 'bg-[#0B8A62] text-white' : i === phase ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100'}`}>
                {i < phase ? <Check className="size-4" /> : i === phase ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : <CircleDashed className="size-4" />}
              </span>
              {s}
            </li>
          ))}
        </ol>
        <p className="text-xs text-slate-500">รออยู่หน้านี้ได้เลย ผลตรวจจะขึ้นเองเมื่อเสร็จ</p>
      </section>
      <aside className={`${panel} space-y-4 p-5 lg:sticky lg:top-4`}>
        <div><p className="text-sm font-semibold text-slate-600">เวลาที่ผ่านไป</p><p className="text-4xl font-bold text-[#10231B]">{sec} <span className="text-lg font-semibold text-slate-500">วินาที</span></p></div>
        <span className="block h-2 w-full overflow-hidden rounded-full bg-slate-100"><span className="block h-full w-1/3 rounded-full bg-[#0B8A62] motion-safe:animate-pulse" /></span>
        <p className="text-sm text-slate-600">ปกติใช้เวลา 1–2 นาที ขึ้นกับจำนวนหน้าและความเร็วของเว็บ</p>
      </aside>
    </div>
  );
}
