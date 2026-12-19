// หน้าเผยแพร่ (Autoblog): เลือกบทความจากรูปปกทางซ้าย วางลงปฏิทิน ตรวจก่อนเผยแพร่ และตารางทำซ้ำ
import Mascot from '@/components/Mascot';
import { Eye as StatEye, Clock as StatClock, Loader2 as StatLoader2, AlertTriangle as StatAlertTriangle } from 'lucide-react';
import { Paged } from '@/components/Pager';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock, FileText, Loader2, MousePointerClick, Pause, Play, Plus, Search, Sparkles, Trash2, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import AppLayout from '@/components/AppLayout';
import { supabase, currentUser } from '@/lib/supabase';
import { getWorkspaceId, listSites, type Site } from '@/lib/wordpress';
import { fetchArticleContents } from '@/lib/articles';
import {
  addJobs, addSchedule, approveJob, bkkDate, bkkTime, DAY_NAMES, fromBkk, JOB_LABEL, loadAutoblog,
  MODE_LABEL, moveJob, parseKeywords, pauseSchedule, removeJob, removeSchedule,
  type Autoblog as Blog, type Job, type Mode,
} from '@/lib/autoblog';
import PageHeader from '@/components/PageHeader';
import { inProject, useProject } from '@/lib/project';
import { field, label, panel, primary, quiet, segment, segmentItem } from '@/lib/ui';

const tone: Record<Job['status'], string> = {
  pending: 'bg-slate-100 text-slate-700',
  running: 'bg-amber-100 text-amber-800',
  needs_review: 'bg-sky-100 text-sky-800',
  done: 'bg-emerald-100 text-emerald-800',
  failed: 'bg-red-100 text-red-700',
};

type Run = (action: () => Promise<unknown>) => Promise<void>;
type Timing = 'later' | 'schedule' | 'repeat';
type Covers = Record<string, string>; // article_id -> URL รูปปก

const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const MS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // เริ่มวันจันทร์
const movable = (j: Job) => j.status === 'pending' || j.status === 'failed';
const addStr = (date: string, n: number) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const shortDate = (date: string) => `${Number(date.slice(8, 10))} ${MS[Number(date.slice(5, 7)) - 1]}`;

const when = (job: Job) => job.run_at
  ? `${new Date(job.run_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' })} ${bkkTime(job.run_at)}`
  : 'ยังไม่ตั้งเวลา';

// รูปปกจริงจากเนื้อหาบทความ (รูปแรกที่เป็นปก ไม่มีก็รูปแรกในบทความ) เหมือนที่หน้าแก้ไขใช้
function coverFromContent(content: string): string {
  const cover = content.match(/!\[(?:Cover Image|Cover|ปกบทความ).*?\]\((.*?)\)/i);
  const any = cover || content.match(/!\[.*?\]\((https?:[^)\s]+).*?\)/i);
  return any?.[1]?.trim() || '';
}

const PALETTE = [['#0B8A62', '#0C2A1E'], ['#2F6DB5', '#142B4D'], ['#8B5CC9', '#3A1F66'], ['#D98A1E', '#6B3D0A']];

// รูปปก 16:9: ใช้รูปจริงถ้ามี ไม่มีก็เป็นภาพไล่สีพร้อมไอคอน
function Cover({ job, src, iconSize = 'size-9', text = true }: { job: Job; src?: string; iconSize?: string; text?: boolean }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  if (src && !broken) return <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-cover" />;
  const seed = [...job.id].reduce((s, c) => s + c.charCodeAt(0), 0);
  const [from, to] = PALETTE[seed % PALETTE.length];
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center gap-1 overflow-hidden" style={{ background: `linear-gradient(${110 + (seed % 60)}deg, ${from}, ${to})` }}>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 56" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <circle cx={20 + (seed % 60)} cy={14 + (seed % 30)} r={30 + (seed % 14)} fill="#fff" fillOpacity=".10" />
        <circle cx={20 + (seed % 60)} cy={14 + (seed % 30)} r={18} fill="#fff" fillOpacity=".10" />
      </svg>
      <FileText className={`relative ${iconSize} text-white/90 drop-shadow`} strokeWidth={1.6} aria-hidden />
      {text && <span className="relative text-xs font-medium text-white/90">ยังไม่มีรูปปก</span>}
    </div>
  );
}

function JobRow({ job, run, busy }: { job: Job; run: Run; busy: boolean }) {
  const [at, setAt] = useState('');
  return (
    <li className="flex flex-wrap items-center gap-3 p-4">
      <span className={`rounded-md px-2 py-1 text-xs font-semibold ${tone[job.status]}`}>{JOB_LABEL[job.status]}</span>
      <div className="min-w-0 flex-1 basis-56">
        <p className="break-words font-medium text-[#10231B]">{job.title || job.keyword}</p>
        <p className="text-xs text-slate-500">
          {when(job)} · {MODE_LABEL[job.mode]}
          {job.usage && ` · ${job.usage.tokens.toLocaleString()} token, ${job.usage.images} รูป`}
        </p>
        {job.error && <p className="mt-1 text-xs text-red-600">{job.error}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {job.article_id && <Link to={`/article/${job.article_id}`} className={quiet}>เปิดบทความ</Link>}
        {job.status === 'needs_review' && (job.site_id ? (
          <>
            <button className={quiet} disabled={busy} onClick={() => run(() => approveJob(job.id, 'draft'))}>ส่งเป็นฉบับร่าง</button>
            <button className={primary} disabled={busy} onClick={() => run(() => approveJob(job.id, 'publish'))}>อนุมัติและเผยแพร่</button>
          </>
        ) : <button className={quiet} disabled={busy} onClick={() => run(() => approveJob(job.id))}>ตรวจแล้ว</button>)}
        {(job.status === 'pending' || job.status === 'failed') && (
          <>
            <input type="datetime-local" aria-label={`ตั้งเวลาใหม่ให้ ${job.keyword}`} className={`${field} !w-52`} value={at}
              onChange={e => setAt(e.target.value)} />
            {at && <button className={quiet} disabled={busy} onClick={() => run(() => moveJob(job.id, fromBkk(at.slice(0, 10), at.slice(11, 16))))}>ตั้งเวลา</button>}
            <button className={quiet} disabled={busy} onClick={() => run(() => moveJob(job.id, new Date().toISOString()))}>
              {job.status === 'failed' ? 'ลองใหม่' : 'เจนเลย'}
            </button>
          </>
        )}
        {job.status !== 'running' && (
          <button className={quiet} disabled={busy} aria-label={`ลบ ${job.keyword}`}
            onClick={() => { if (window.confirm(`ลบ "${job.keyword}" ออกจากรายการ?\nบทความที่เจนแล้วยังอยู่`)) run(() => removeJob(job.id)); }}>
            <Trash2 className="size-4" />
          </button>
        )}
      </div>
    </li>
  );
}

function AddDialog({ open, onClose, workspaceId, sites, onAdded }: {
  open: boolean; onClose: () => void; workspaceId: string; sites: Site[]; onAdded: (message: string) => void;
}) {
  const { project } = useProject();
  const [form, setForm] = useState({
    text: '', siteId: project.site_id || '', mode: 'review' as Mode, timing: 'schedule' as Timing,
    at: '', everyDays: 1, days: [1, 2, 3, 4, 5], time: '09:00', perRun: 1, name: '', feedUrl: '', source: 'keywords' as 'keywords' | 'rss' | 'news', query: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (patch: Partial<typeof form>) => setForm(f => ({ ...f, ...patch }));
  const items = parseKeywords(form.text);
  // ข่าว = RSS ของ Bing News ตามคำค้น เซิร์ฟเวอร์ทำงานเหมือน RSS ทั่วไป
  const rss = form.timing === 'repeat' && form.source !== 'keywords';
  const news = rss && form.source === 'news';
  const feedUrl = news ? `https://www.bing.com/news/search?q=${encodeURIComponent(form.query.trim())}&format=rss&setlang=th&cc=TH` : form.feedUrl;

  useEffect(() => {
    if (!open || !workspaceId) return;
    setError('');
  }, [open, workspaceId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const base = { workspaceId, campaignId: project.id, siteId: form.siteId || null, mode: form.mode, items };
      let warnings: string[];
      if (form.timing === 'repeat') {
        ({ warnings } = await addSchedule({
          ...base, source: rss ? 'rss' : 'keywords', feedUrl, name: form.name || (news ? `ข่าว: ${form.query.trim()}` : ''),
          days: form.days, times: [form.time], perRun: form.perRun,
        }));
      } else {
        const runAt = form.timing === 'schedule' ? fromBkk(form.at.slice(0, 10), form.at.slice(11, 16)) : null;
        ({ warnings } = await addJobs({ ...base, runAt, everyDays: form.everyDays }));
      }
      onAdded(warnings.length ? `เพิ่มแล้ว · คำที่อาจชนกับบทความเดิม: ${warnings.join(', ')}` : 'เพิ่มแล้ว');
      set({ text: '', name: '', feedUrl: '', query: '' });
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={o => { if (!o && !saving) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto bg-white sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>เพิ่มบทความ</DialogTitle>
          <DialogDescription>เซิร์ฟเวอร์จะเขียนให้เอง ปิดหน้านี้ได้ เวลาทั้งหมดเป็นเวลาไทย</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <fieldset className="flex flex-wrap gap-2">
            <legend className={label}>เมื่อไหร่</legend>
            {([['later', 'เก็บไว้ก่อน'], ['schedule', 'ตั้งเวลา'], ['repeat', 'ทำซ้ำ']] as const).map(([value, text]) => (
              <label key={value} className={`cursor-pointer rounded-lg border px-3 py-2 text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-emerald-600 ${form.timing === value ? 'border-[#0B8A62] bg-[#E6F4EE] text-[#0C2A1E]' : 'border-slate-200 text-slate-600'}`}>
                <input type="radio" name="timing" className="sr-only" checked={form.timing === value} onChange={() => set({ timing: value })} />
                {text}
              </label>
            ))}
          </fieldset>

          {form.timing === 'schedule' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm text-slate-600">บทความแรก
                <input type="datetime-local" required className={field} value={form.at} onChange={e => set({ at: e.target.value })} />
              </label>
              <label className="text-sm text-slate-600">บทความถัดไปห่างกัน (วัน)
                <input type="number" min={0} max={30} className={field} value={form.everyDays} onChange={e => set({ everyDays: Number(e.target.value) })} />
              </label>
            </div>
          )}

          {form.timing === 'repeat' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="วันในสัปดาห์">
                {DAY_NAMES.map((name, day) => (
                  <button key={name} type="button" aria-pressed={form.days.includes(day)}
                    onClick={() => set({ days: form.days.includes(day) ? form.days.filter(d => d !== day) : [...form.days, day] })}
                    className={`size-10 rounded-lg border text-sm font-semibold ${form.days.includes(day) ? 'border-[#0B8A62] bg-[#0B8A62] text-white' : 'border-slate-200 text-slate-600'}`}>
                    {name}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm text-slate-600">เวลา
                  <input type="time" required className={field} value={form.time} onChange={e => set({ time: e.target.value })} />
                </label>
                <label className="text-sm text-slate-600">ครั้งละกี่บทความ
                  <input type="number" min={1} max={10} className={field} value={form.perRun} onChange={e => set({ perRun: Number(e.target.value) })} />
                </label>
              </div>
              <label className="block text-sm text-slate-600">เขียนจาก
                <select className={field} value={form.source} onChange={e => set({ source: e.target.value as typeof form.source })}>
                  <option value="keywords">คีย์เวิร์ดที่ใส่เอง</option>
                  <option value="news">ข่าวตามคำค้น</option>
                  <option value="rss">ลิงก์ RSS</option>
                </select>
              </label>
              <input className={field} aria-label="ชื่อตารางนี้" placeholder="ชื่อตารางนี้ (ไม่ใส่ก็ได้)" value={form.name} onChange={e => set({ name: e.target.value })} />
            </div>
          )}

          {news ? (
            <div>
              <label htmlFor="ab-query" className={label}>คำค้นข่าว</label>
              <input id="ab-query" required maxLength={100} className={field} placeholder="เช่น อีสปอร์ตไทย" value={form.query} onChange={e => set({ query: e.target.value })} />
              <p className="mt-1.5 text-xs text-slate-500">AI เขียนใหม่โดยอ้างอิงหน้าข่าว ควรตั้ง "รอตรวจ" ก่อนเผยแพร่</p>
            </div>
          ) : rss ? (
            <div>
              <label htmlFor="ab-feed" className={label}>ลิงก์ RSS</label>
              <input id="ab-feed" type="url" required className={field} value={form.feedUrl} onChange={e => set({ feedUrl: e.target.value })} />
            </div>
          ) : (
            <div>
              <label htmlFor="ab-keywords" className={label}>คีย์เวิร์ด บรรทัดละคำ {items.length > 0 && `(${items.length})`}</label>
              <textarea id="ab-keywords" className={`${field} h-32 py-2`} value={form.text} onChange={e => set({ text: e.target.value })}
                placeholder={'รับทำเว็บไซต์\nรับทำเว็บไซต์บริษัท | ชื่อบทความที่ต้องการ'} />
              <input type="file" accept=".csv,.txt" aria-label="นำเข้าไฟล์ CSV" className="mt-1.5 text-xs text-slate-500"
                onChange={async e => { const file = e.target.files?.[0]; if (file) set({ text: await file.text() }); e.target.value = ''; }} />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold text-slate-800">เว็บไซต์
              <select className={`${field} mt-1.5 font-normal`} value={form.siteId}
                onChange={e => set({ siteId: e.target.value, mode: e.target.value ? form.mode : 'review' })}>
                <option value="">ไม่ส่งขึ้นเว็บ</option>
                {sites.filter(s => !project.site_id || s.id === project.site_id).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label className="text-sm font-semibold text-slate-800">เขียนเสร็จแล้ว
              <select className={`${field} mt-1.5 font-normal`} value={form.mode} onChange={e => set({ mode: e.target.value as Mode })}>
                {(Object.keys(MODE_LABEL) as Mode[]).map(m => <option key={m} value={m} disabled={m !== 'review' && !form.siteId}>{MODE_LABEL[m]}</option>)}
              </select>
            </label>
          </div>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
          <button type="submit" className={`${primary} w-full`} disabled={saving || (!rss && items.length === 0) || (form.timing === 'repeat' && form.days.length === 0)}>
            {saving && <Loader2 className="size-4 animate-spin" />}
            {form.timing === 'repeat' ? 'ตั้งตารางทำซ้ำ' : items.length ? `เพิ่ม ${items.length} บทความ` : 'เพิ่มบทความ'}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type Filter = 'all' | 'unset' | 'set';

function Calendar({ jobs, covers, run, busy }: { jobs: Job[]; covers: Covers; run: Run; busy: boolean }) {
  const today = bkkDate(Date.now());
  const [month, setMonth] = useState(today.slice(0, 7));
  const [checked, setChecked] = useState<string[]>([]);
  const [over, setOver] = useState('');
  const [open, setOpen] = useState<string | null>(null); // บทความที่เปิดดูรายละเอียด
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [gap, setGap] = useState(1);
  const [time, setTime] = useState('09:00');
  const [autoOpen, setAutoOpen] = useState(false);
  const [autoDays, setAutoDays] = useState<number[]>([1, 4]);
  const [year, m] = month.split('-').map(Number);
  const days = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(year, m - 1, 1)).getUTCDay() + 6) % 7;
  const shift = (n: number) => setMonth(new Date(Date.UTC(year, m - 1 + n, 1)).toISOString().slice(0, 7));

  const pool = useMemo(() => jobs.filter(movable), [jobs]);
  const unscheduled = pool.filter(j => !j.run_at);
  const selected = checked.filter(id => pool.some(j => j.id === id));
  const holding = selected.length > 0;
  const counts = { all: pool.length, unset: unscheduled.length, set: pool.length - unscheduled.length };
  const needle = q.trim().toLowerCase();
  const shown = pool.filter(j => (filter === 'all' || (filter === 'unset') === !j.run_at) && (!needle || `${j.title} ${j.keyword}`.toLowerCase().includes(needle)));
  const allOn = shown.length > 0 && shown.every(j => selected.includes(j.id));
  const toggle = (id: string) => setChecked(c => (c.includes(id) ? c.filter(x => x !== id) : [...c, id]));

  // วางบทความตามลำดับตั้งแต่วันที่กำหนด เว้นระยะตามที่เลือก ข้ามวันที่ผ่านไปแล้ว (null = เอาออกจากปฏิทิน)
  const place = (ids: string[], start: string | null) => {
    const list = ids.map(id => jobs.find(j => j.id === id)).filter((j): j is Job => !!j && movable(j));
    if (!list.length) return Promise.resolve();
    return run(async () => {
      let d = start;
      for (const job of list) {
        if (d === null) { await moveJob(job.id, null); continue; }
        if (d < today) d = today;
        await moveJob(job.id, fromBkk(d, job.run_at ? bkkTime(job.run_at) : time));
        d = addStr(d, gap);
      }
      if (start) setMonth(start.slice(0, 7));
    });
  };
  const drop = (e: React.DragEvent, date: string | null) => {
    e.preventDefault(); setOver('');
    if (date && date < today) return;
    const ids = e.dataTransfer.getData('text/plain').split(',').filter(Boolean);
    if (ids.length) { place(ids, date); setChecked(c => c.filter(id => !ids.includes(id))); }
  };
  const clickDay = (date: string) => {
    if (!holding || date < today) return;
    place(selected, date);
    setChecked([]);
  };
  // จัดให้: วางบทความที่เลือก (ไม่เลือกก็ทุกบทความที่ยังไม่ตั้งวัน) ลงวันที่เลือกไว้ถัดจากวันนี้
  const autoFill = () => {
    const ids = selected.length ? selected : unscheduled.map(j => j.id);
    const slots: string[] = [];
    for (let i = 1; i <= 400 && slots.length < ids.length; i++) {
      const d = addStr(today, i);
      if (autoDays.includes(new Date(`${d}T00:00:00Z`).getUTCDay())) slots.push(d);
    }
    setAutoOpen(false);
    setChecked([]);
    run(async () => {
      for (let i = 0; i < slots.length; i++) {
        const job = jobs.find(j => j.id === ids[i]);
        if (job) await moveJob(job.id, fromBkk(slots[i], job.run_at ? bkkTime(job.run_at) : time));
      }
      if (slots[0]) setMonth(slots[0].slice(0, 7));
    });
  };

  const chip = (job: Job) => (
    <button key={job.id} type="button" draggable={movable(job)} onClick={e => { e.stopPropagation(); setOpen(open === job.id ? null : job.id); }}
      onDragStart={e => { e.dataTransfer.setData('text/plain', job.id); }}
      title={`${JOB_LABEL[job.status]} · ${job.keyword}`}
      className={`block w-full overflow-hidden rounded-md text-left text-[11px] font-medium leading-tight ${tone[job.status]} ${movable(job) ? 'cursor-grab active:cursor-grabbing' : ''} focus-visible:outline-2 focus-visible:outline-emerald-600`}>
      <span className="hidden aspect-video w-full sm:block"><Cover job={job} src={job.article_id ? covers[job.article_id] : undefined} iconSize="size-5" text={false} /></span>
      <span className="block truncate px-1.5 py-1">{job.run_at && `${bkkTime(job.run_at)} `}{job.title || job.keyword}</span>
    </button>
  );
  const selectedJob = jobs.find(j => j.id === open);
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-[26rem_minmax(0,1fr)] xl:grid-cols-[32rem_minmax(0,1fr)]">
        {/* ───── บทความ (รูปปก) ───── */}
        <section aria-label="เลือกบทความที่จะลง" className={`${panel} flex min-h-0 flex-col lg:sticky lg:top-4 lg:max-h-[calc(100vh-8rem)]`}
          onDragOver={e => e.preventDefault()} onDrop={e => drop(e, null)}
          onKeyDown={e => { if (e.key === 'Escape' && checked.length) setChecked([]); }}>
          <div className="space-y-3 border-b border-slate-100 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#10231B]">บทความรอลงเว็บ <span className="font-normal text-slate-500">{counts.all} บทความ</span></h2>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#10231B]">
                <input type="checkbox" checked={allOn} disabled={shown.length === 0}
                  onChange={() => setChecked(c => (allOn ? c.filter(id => !shown.some(j => j.id === id)) : [...new Set([...c, ...shown.map(j => j.id)])]))}
                  className="size-5 accent-[#0B8A62] focus-visible:outline-2 focus-visible:outline-emerald-600" />
                เลือกทั้งหมด
              </label>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input value={q} onChange={e => setQ(e.target.value)} placeholder="ค้นหาชื่อบทความหรือคีย์เวิร์ด" aria-label="ค้นหาบทความ" className={`${field} !pl-9`} />
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="กรองบทความ">
              {([['all', 'ทั้งหมด'], ['unset', 'ยังไม่ตั้งวัน'], ['set', 'ตั้งวันแล้ว']] as [Filter, string][]).map(([f, t]) => (
                <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f}
                  className={`h-8 rounded-full px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-emerald-600 ${filter === f ? 'bg-[#0C2A1E] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                  {t} <span className={filter === f ? 'text-white/70' : 'text-slate-500'}>{counts[f]}</span>
                </button>
              ))}
            </div>
          </div>

          <Paged items={shown} resetKey={`${q}|${filter}`} pagerClass="border-t border-slate-100 !justify-center">{rows => (
          <ul className="grid min-h-0 flex-1 grid-cols-2 content-start gap-3 overflow-y-auto p-3" aria-label="รายการบทความ">
            {rows.map(j => {
              const on = selected.includes(j.id);
              const src = j.article_id ? covers[j.article_id] : undefined;
              const date = j.run_at ? bkkDate(j.run_at) : '';
              return (
                <li key={j.id} className="min-w-0">
                  <div draggable
                    onDragStart={e => { const ids = on ? selected : [j.id]; e.dataTransfer.setData('text/plain', ids.join(',')); if (!on) setChecked(c => [...c, j.id]); }}
                    title={j.title || j.keyword}
                    className={`group relative flex h-full flex-col overflow-hidden rounded-xl border bg-white transition ${on ? 'border-[#0B8A62] ring-2 ring-[#0B8A62]/30' : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'}`}>
                    <div className="relative aspect-video w-full">
                      <button type="button" onClick={() => toggle(j.id)} aria-pressed={on} aria-label={`${on ? 'เอาออกจากที่เลือก' : 'เลือก'} ${j.title || j.keyword}`}
                        className="absolute inset-0 block cursor-pointer active:cursor-grabbing focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-600">
                        <Cover job={j} src={src} />
                      </button>
                      <span aria-hidden className={`pointer-events-none absolute left-2 top-2 grid size-6 place-items-center rounded-full border-2 ${on ? 'border-[#0B8A62] bg-[#0B8A62] text-white' : 'border-white/90 bg-black/20 text-transparent'}`}><Check className="size-3.5" /></span>
                      <span className="pointer-events-none absolute right-2 top-2 flex items-center gap-1">
                        {date && <span className="inline-flex items-center gap-1 rounded-full bg-[#0B8A62] px-2 py-0.5 text-[11px] font-bold text-white shadow"><CalendarDays className="size-3" />{shortDate(date)}</span>}
                        {j.status === 'failed' && <span className="rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white shadow">ไม่สำเร็จ</span>}
                      </span>
                      <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/40 to-transparent px-2.5 pb-2 pt-8 text-white opacity-0 transition motion-reduce:transition-none group-hover:opacity-100 group-focus-within:opacity-100">
                        <span className="block text-xs font-semibold leading-snug">{j.title || j.keyword}</span>
                        <span className="mt-0.5 block text-[11px] text-white/80">{date ? `ตั้งวันแล้ว ${bkkTime(j.run_at!)} น.` : 'ยังไม่ตั้งวัน'} · {MODE_LABEL[j.mode]}</span>
                      </span>
                      {date && <button type="button" disabled={busy} onClick={() => place([j.id], null)} aria-label={`เอา ${j.title || j.keyword} ออกจากปฏิทิน`} className="absolute bottom-2 right-2 grid size-7 place-items-center rounded-full bg-white/95 text-slate-600 shadow hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-emerald-600"><X className="size-4" /></button>}
                    </div>
                    <div className="flex flex-1 flex-col gap-2 p-2.5">
                      <p className="line-clamp-2 text-[13px] font-medium leading-snug text-[#10231B]">{j.title || j.keyword}</p>
                      {!date ? (
                        <button type="button" disabled={busy} onClick={() => place([j.id], addStr(today, 1))} className="mt-auto inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2 text-xs font-semibold text-slate-700 hover:border-[#0B8A62] hover:text-[#0B6B4C] focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-50"><CalendarDays className="size-3.5" />จัดลงวัน</button>
                      ) : src || !j.article_id ? (
                        <span className="mt-auto h-8 text-xs leading-8 text-slate-500">อยู่ในปฏิทินแล้ว</span>
                      ) : (
                        <Link to={`/article/${j.article_id}`} className="mt-auto inline-flex h-8 items-center justify-center rounded-lg bg-[#E6F4EE] px-2 text-xs font-semibold text-[#0B6B4C] hover:bg-[#d5ecdf] focus-visible:outline-2 focus-visible:outline-emerald-600">เพิ่มรูปปกในบทความ</Link>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
            {shown.length === 0 && (
              <li className="col-span-2 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center">
                <Mascot pose="meditate" className="mx-auto h-32" />
                <p className="mt-2 text-sm font-semibold text-[#10231B]">{pool.length === 0 ? 'ไม่มีบทความที่รอตั้งวัน' : 'ไม่พบบทความที่ตรงกัน'}</p>
                {pool.length > 0 && <button type="button" onClick={() => { setQ(''); setFilter('all'); }} className="mt-2 text-sm font-semibold text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-600">ล้างการค้นหา</button>}
              </li>
            )}
          </ul>
          )}</Paged>

          <div className="space-y-3 border-t border-slate-100 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="text-[#10231B]"><b>เลือกไว้ {selected.length}</b> <span className="text-slate-500">· ยังไม่ตั้งวัน {unscheduled.length}</span></p>
              {checked.length > 0 && <button type="button" onClick={() => setChecked([])} className="font-semibold text-slate-500 hover:text-slate-800 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-600">ล้างที่เลือก</button>}
            </div>
            <button type="button" onClick={() => setAutoOpen(o => !o)} aria-expanded={autoOpen} className={`${quiet} w-full justify-center`} disabled={busy || pool.length === 0}>
              <Sparkles className="size-4 text-[#0B8A62]" />ให้ระบบจัดวันให้
            </button>
            {autoOpen && (
              <div className="space-y-3 rounded-xl bg-[#E6F4EE] p-4">
                <p className="text-sm font-semibold text-[#10231B]">ลงทุกวัน… <span className="font-normal text-slate-600">({selected.length ? `เฉพาะ ${selected.length} บทความที่เลือก` : `ทุกบทความที่ยังไม่ตั้งวัน ${unscheduled.length}`})</span></p>
                <div className="flex flex-wrap gap-1.5">
                  {DAY_ORDER.map(d => (
                    <button key={d} type="button" onClick={() => setAutoDays(s => (s.includes(d) ? s.filter(x => x !== d) : [...s, d]))} aria-pressed={autoDays.includes(d)}
                      className={`h-9 min-w-10 rounded-lg px-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-emerald-600 ${autoDays.includes(d) ? 'bg-[#0B8A62] text-white' : 'bg-white text-slate-700'}`}>{DAY_NAMES[d]}</button>
                  ))}
                </div>
                <button type="button" onClick={autoFill} disabled={busy || autoDays.length === 0 || (selected.length === 0 && unscheduled.length === 0)} className={`${primary} w-full`}>จัดให้</button>
              </div>
            )}
          </div>
        </section>

        {/* ───── ปฏิทิน ───── */}
        <section className="min-w-0 space-y-3" aria-label="ปฏิทิน">
          {selectedJob && <ul className={panel}><JobRow key={selectedJob.id} job={selectedJob} run={run} busy={busy} /></ul>}
          <div className={`${panel} p-4 sm:p-6`}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-[#10231B]">{MONTHS[m - 1]} {year + 543}</h2>
                <div className="flex gap-1">
                  <button type="button" onClick={() => shift(-1)} aria-label="เดือนก่อน" className={`${quiet} w-9 px-0`}><ChevronLeft className="size-4" /></button>
                  <button type="button" onClick={() => shift(1)} aria-label="เดือนถัดไป" className={`${quiet} w-9 px-0`}><ChevronRight className="size-4" /></button>
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-600">เว้นระยะ
                <select value={gap} onChange={e => setGap(Number(e.target.value))} className={`${field} !h-9 w-40`} aria-label="เว้นระยะระหว่างบทความ">
                  <option value={1}>ทุกวัน</option><option value={2}>วันเว้นวัน</option><option value={3}>ทุก 3 วัน</option><option value={7}>สัปดาห์ละบทความ</option>
                </select>
              </label>
            </div>

            <div className={`mb-4 flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 text-sm ${holding ? 'bg-[#0C2A1E] text-white' : 'bg-slate-50 text-slate-600'}`} role="status" aria-live="polite">
              <MousePointerClick className={`size-5 shrink-0 ${holding ? 'text-[#F2A93B]' : 'text-slate-400'}`} />
              {holding
                ? <p className="flex-1"><b>กำลังวาง: {selected.length} บทความ</b> — คลิกวันที่ที่ต้องการ จะเรียงต่อไปทีละบทความ{gap > 1 ? ` (เว้น ${gap} วัน)` : ''}</p>
                : <p className="flex-1">ยังไม่ได้เลือกบทความ คลิกรูปปกทางซ้ายก่อน แล้วคลิกวันที่ที่ต้องการ หรือลากไปวางก็ได้</p>}
              {holding && <button type="button" onClick={() => setChecked([])} className="rounded-lg px-2 py-1 font-semibold text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white">ยกเลิก (Esc)</button>}
            </div>

            <div className="overflow-x-auto">
              <div className="grid min-w-[560px] grid-cols-7 gap-1 sm:gap-1.5">
                {DAY_ORDER.map((d, i) => <div key={d} className={`pb-1 text-center text-xs font-semibold ${i >= 5 ? 'text-slate-400' : 'text-slate-500'}`}>{DAY_NAMES[d]}.</div>)}
                {cells.map((date, i) => {
                  if (!date) return <div key={`b${i}`} />;
                  const list = jobs.filter(j => j.run_at && bkkDate(j.run_at) === date).sort((a, b) => a.run_at!.localeCompare(b.run_at!));
                  const past = date < today;
                  const weekend = i % 7 >= 5;
                  const target = holding && !past;
                  return (
                    <div key={date} role={target ? 'button' : undefined} tabIndex={target ? 0 : undefined} onClick={() => clickDay(date)}
                      aria-label={target ? `วาง ${selected.length} บทความตั้งแต่วันที่ ${Number(date.slice(8))} ${MONTHS[m - 1]}` : undefined}
                      onKeyDown={e => { if (target && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); clickDay(date); } }}
                      onDragOver={e => { if (!past) { e.preventDefault(); setOver(date); } }} onDragLeave={() => setOver('')} onDrop={e => drop(e, date)}
                      className={`group min-h-16 space-y-1 rounded-lg border p-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 sm:min-h-28 sm:p-2 ${over === date ? 'border-[#0B8A62] bg-[#E6F4EE]' : target ? 'cursor-pointer border-dashed border-slate-300 bg-white hover:border-[#0B8A62] hover:bg-[#E6F4EE]/60' : past ? 'border-transparent bg-slate-50 text-slate-400' : weekend ? 'border-slate-100 bg-slate-50/60' : list.length ? 'border-[#0B8A62]/40 bg-[#E6F4EE]/50' : 'border-slate-200 bg-white'}`}>
                      <span className={`grid size-6 place-items-center rounded-full text-xs font-semibold ${date === today ? 'bg-[#0C2A1E] text-white' : ''}`}>{Number(date.slice(8))}</span>
                      {list.map(chip)}
                      {target && list.length === 0 && <p className="hidden text-xs font-semibold text-[#0B8A62] group-hover:block">วางที่นี่</p>}
                    </div>
                  );
                })}
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-500">คลิกบทความในปฏิทินเพื่อดูรายละเอียด · ลากบทความไปวันอื่นเพื่อย้าย หรือลากกลับมาที่รายการเพื่อเอาออกจากปฏิทิน</p>
          </div>
        </section>
      </div>

      {holding && (
        <div className="max-md:!bottom-16 md:max-lg:!left-[5.25rem] fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur lg:left-[16rem]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3 sm:px-8">
            <p className="text-base font-semibold text-[#10231B]">เลือกไว้ {selected.length} บทความ</p>
            <label className="flex items-center gap-2 text-sm text-slate-600"><Clock className="size-4" />เวลาลง
              <input type="time" value={time} onChange={e => setTime(e.target.value)} className={`${field} !h-9 w-28`} />
            </label>
            <p className="text-sm text-slate-500">คลิกวันที่ในปฏิทินเพื่อวาง (เวลาไทย)</p>
            <button type="button" onClick={() => setChecked([])} className={`${quiet} ml-auto`}>ยกเลิกที่เลือก</button>
          </div>
        </div>
      )}
    </>
  );
}

export default function Autoblog() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const { project } = useProject();
  const [workspaceId, setWorkspaceId] = useState('');
  const [jobs, setJobs] = useState<Job[]>([]);
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [covers, setCovers] = useState<Covers>({});
  const tried = useRef(new Set<string>());
  const [tab, setTab] = useState<'queue' | 'calendar' | 'schedules'>('calendar');
  const [only, setOnly] = useState<Job['status'] | ''>('');
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    currentUser().then(({ data: { user } }) => (user ? setUser(user) : navigate('/', { replace: true })));
  }, [navigate]);

  const load = useCallback(async () => {
    try {
      const id = await getWorkspaceId();
      setWorkspaceId(id);
      const [data, siteList] = await Promise.all([loadAutoblog(id), listSites(id)]);
      setJobs(data.jobs.filter(j => inProject(j.campaign_id, project)));
      setBlogs(data.blogs.filter(b => inProject(b.campaign_id, project)));
      setSites(siteList);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, [user, load]);

  // ดึงรูปปกจากเนื้อหาบทความของงานที่เขียนแล้ว (ครั้งเดียวต่อบทความ)
  useEffect(() => {
    const ids = [...new Set(jobs.map(j => j.article_id).filter((id): id is string => !!id && !tried.current.has(id)))];
    if (!ids.length) return;
    ids.forEach(id => tried.current.add(id));
    (async () => {
      for (let i = 0; i < ids.length; i += 40) {
        try {
          const contents = await fetchArticleContents(ids.slice(i, i + 40));
          const found: Covers = {};
          for (const [id, content] of Object.entries(contents)) { const url = coverFromContent(content); if (url) found[id] = url; }
          setCovers(c => ({ ...c, ...found }));
        } catch { /* ไม่มีรูปปกก็แสดงภาพแทน */ }
      }
    })();
  }, [jobs]);

  const run: Run = async action => {
    setBusy(true);
    setError('');
    try {
      await action();
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!user) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="size-6 animate-spin" /></div>;

  const order: Job['status'][] = ['needs_review', 'failed', 'running', 'pending', 'done'];
  const queue = jobs.filter(j => !only || j.status === only).sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || (a.run_at || '9').localeCompare(b.run_at || '9'));

  return (
    <AppLayout user={user}>
      <div className="space-y-6 pb-20 text-[#10231B]">
        <PageHeader mascot="rocket" title="เผยแพร่" hint="เลือกบทความจากรูปปก วางลงปฏิทิน ระบบเขียนและส่งขึ้นเว็บตามวันที่ตั้ง">
          <button className={primary} onClick={() => setAdding(true)} disabled={!workspaceId}><Plus className="size-4" /> เพิ่มบทความ</button>
        </PageHeader>

        <div className={`${panel} grid grid-cols-2 gap-px overflow-hidden !bg-slate-100 sm:grid-cols-4`}>
          {([['needs_review', 'รอตรวจ', 'text-sky-700', StatEye], ['pending', 'รอเวลา', 'text-[#10231B]', StatClock], ['running', 'กำลังเขียน', 'text-amber-700', StatLoader2], ['failed', 'ไม่สำเร็จ', 'text-red-600', StatAlertTriangle]] as const).map(([value, text, color, Icon]) => {
            const count = jobs.filter(j => j.status === value).length;
            return (
              <button key={value} aria-pressed={only === value} onClick={() => { setOnly(only === value ? '' : value); setTab('queue'); }}
                className={`flex items-center gap-3 px-4 py-4 text-left sm:px-5 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-600 ${only === value ? 'bg-[#E6F4EE]' : 'bg-white hover:bg-slate-50'}`}>
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 ${count ? color : 'text-slate-400'}`}><Icon className="size-5" /></span>
                <span><span className={`block text-2xl font-bold leading-tight ${count ? color : 'text-slate-300'}`}>{count}</span>
                <span className="text-sm text-slate-500">{text}</span></span>
              </button>
            );
          })}
        </div>

        {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
        {notice && <p className="rounded-lg bg-[#E6F4EE] px-4 py-3 text-sm text-[#0C2A1E]" role="status">{notice}</p>}
        <div className={segment} role="tablist">
          {([['calendar', 'ปฏิทิน'], ['queue', 'รายการ'], ['schedules', `ตารางทำซ้ำ (${blogs.length})`]] as const).map(([value, text]) => (
            <button key={value} role="tab" aria-selected={tab === value} onClick={() => setTab(value)} className={segmentItem(tab === value)}>{text}</button>
          ))}
        </div>

        {loading ? (
          <p className="flex items-center gap-2 text-sm text-slate-500" role="status"><Loader2 className="size-4 animate-spin" /> กำลังโหลด…</p>
        ) : tab === 'calendar' ? (
          <Calendar jobs={jobs} covers={covers} run={run} busy={busy} />
        ) : tab === 'queue' ? (
          queue.length === 0
            ? <p className={`${panel} p-8 text-center text-sm text-slate-500`}>{only ? 'ไม่มีงานในสถานะนี้' : 'ยังไม่มีงาน กด "เพิ่มบทความ" เพื่อเริ่ม'}</p>
            : <Paged items={queue} resetKey={only} pagerClass="!px-1">{rows => <ul className={`${panel} divide-y divide-slate-100`}>{rows.map(job => <JobRow key={job.id} job={job} run={run} busy={busy} />)}</ul>}</Paged>
        ) : blogs.length === 0 ? (
          <p className={`${panel} p-8 text-center text-sm text-slate-500`}>ยังไม่มีตารางทำซ้ำ กด "เพิ่มบทความ" แล้วเลือก "ทำซ้ำ"</p>
        ) : (
          <Paged items={blogs} pagerClass="!px-1">{rows => (
          <ul className={`${panel} divide-y divide-slate-100`}>
            {rows.map(blog => (
              <li key={blog.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="font-medium text-[#10231B]">{blog.name}{blog.paused && <span className="ml-2 text-xs text-amber-700">หยุดอยู่</span>}</p>
                  <p className="text-xs text-slate-500">
                    ทุก {[...blog.days].sort().map(d => DAY_NAMES[d]).join(' ')} เวลา {blog.times.join(', ')} · ครั้งละ {blog.per_run} ·{' '}
                    {blog.source === 'rss' ? 'จาก RSS' : `เหลือ ${blog.keywords.length} คีย์เวิร์ด`} · {MODE_LABEL[blog.mode]}
                  </p>
                  {blog.last_error && <p className="mt-1 text-xs text-red-600">{blog.last_error}</p>}
                </div>
                <button className={quiet} disabled={busy} onClick={() => run(() => pauseSchedule(blog.id, !blog.paused))}>
                  {blog.paused ? <><Play className="size-4" /> เริ่มต่อ</> : <><Pause className="size-4" /> หยุดชั่วคราว</>}
                </button>
                <button className={quiet} disabled={busy} aria-label={`ลบตาราง ${blog.name}`}
                  onClick={() => {
                    const pending = jobs.filter(j => j.autoblog_id === blog.id && j.status === 'pending').length;
                    if (window.confirm(`ลบตาราง "${blog.name}"?\nคีย์เวิร์ดที่เหลือ ${blog.keywords.length} คำ และงานที่รออยู่ ${pending} งานจะถูกลบ`)) run(() => removeSchedule(blog.id));
                  }}>
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          )}</Paged>
        )}
      </div>
      <AddDialog open={adding} onClose={() => setAdding(false)} workspaceId={workspaceId} sites={sites}
        onAdded={message => { setNotice(message); load(); }} />
    </AppLayout>
  );
}
