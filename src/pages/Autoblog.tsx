// หน้า Autoblog: เพิ่มบทความเข้าคิว ตรวจก่อนเผยแพร่ ปฏิทิน และตารางทำซ้ำ
import React, { useCallback, useEffect, useState } from 'react';
import Mascot from '@/components/Mascot';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Loader2, Pause, Play, Plus, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import AppLayout from '@/components/AppLayout';
import { supabase } from '@/lib/supabase';
import { getWorkspaceId, listSites, type Site } from '@/lib/wordpress';
import {
  addJobs, addSchedule, approveJob, bkkDate, bkkTime, DAY_NAMES, fromBkk, JOB_LABEL, listProjects, loadAutoblog,
  MODE_LABEL, moveJob, parseKeywords, pauseSchedule, removeJob, removeSchedule,
  type Autoblog as Blog, type Job, type Mode,
} from '@/lib/autoblog';
import PageHeader from '@/components/PageHeader';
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

const when = (job: Job) => job.run_at
  ? `${new Date(job.run_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' })} ${bkkTime(job.run_at)}`
  : 'ยังไม่ตั้งเวลา';

function JobRow({ job, run, busy }: { job: Job; run: Run; busy: boolean }) {
  const [at, setAt] = useState('');
  return (
    <li className="flex flex-wrap items-center gap-3 p-4">
      <span className={`rounded-md px-2 py-1 text-xs font-semibold ${tone[job.status]}`}>{JOB_LABEL[job.status]}</span>
      <div className="min-w-0 flex-1 basis-56">
        <p className="break-words font-medium text-slate-900">{job.title || job.keyword}</p>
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
            onClick={() => { if (window.confirm(`ลบ "${job.keyword}" ออกจากคิว?\nบทความที่เจนแล้วยังอยู่`)) run(() => removeJob(job.id)); }}>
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
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [form, setForm] = useState({
    text: '', campaignId: '', siteId: '', mode: 'review' as Mode, timing: 'schedule' as Timing,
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
    listProjects(workspaceId).then(list => {
      setProjects(list);
      setForm(f => ({ ...f, campaignId: list.some(p => p.id === f.campaignId) ? f.campaignId : list[0]?.id || '' }));
    }).catch(e => setError(e.message));
  }, [open, workspaceId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const base = { workspaceId, campaignId: form.campaignId, siteId: form.siteId || null, mode: form.mode, items };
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
              <label key={value} className={`cursor-pointer rounded-lg border px-3 py-2 text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-emerald-600 ${form.timing === value ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-slate-200 text-slate-600'}`}>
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
                    className={`size-10 rounded-lg border text-sm font-semibold ${form.days.includes(day) ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 text-slate-600'}`}>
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

          <label className="block text-sm font-semibold text-slate-800">ใช้การตั้งค่าของโปรเจ็กต์
            <select className={`${field} mt-1.5 font-normal`} value={form.campaignId} onChange={e => set({ campaignId: e.target.value })}>
              {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold text-slate-800">เว็บไซต์
              <select className={`${field} mt-1.5 font-normal`} value={form.siteId}
                onChange={e => set({ siteId: e.target.value, mode: e.target.value ? form.mode : 'review' })}>
                <option value="">ไม่ส่งขึ้นเว็บ</option>
                {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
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

function Calendar({ jobs, run, busy }: { jobs: Job[]; run: Run; busy: boolean }) {
  const today = bkkDate(Date.now());
  const [month, setMonth] = useState(today.slice(0, 7));
  const [picked, setPicked] = useState<string | null>(null);
  const [year, m] = month.split('-').map(Number);
  const days = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const offset = new Date(Date.UTC(year, m - 1, 1)).getUTCDay();
  const shift = (n: number) => setMonth(new Date(Date.UTC(year, m - 1 + n, 1)).toISOString().slice(0, 7));
  const movable = (j: Job) => j.status === 'pending' || j.status === 'failed';
  const unscheduled = jobs.filter(j => !j.run_at && movable(j));

  const drop = (e: React.DragEvent, date: string | null) => {
    e.preventDefault();
    const job = jobs.find(j => j.id === e.dataTransfer.getData('text/plain'));
    if (!job || !movable(job)) return;
    run(() => moveJob(job.id, date && fromBkk(date, job.run_at ? bkkTime(job.run_at) : '09:00')));
  };
  const chip = (job: Job) => (
    <button key={job.id} type="button" draggable={movable(job)} onClick={() => setPicked(job.id)}
      onDragStart={e => e.dataTransfer.setData('text/plain', job.id)}
      title={`${JOB_LABEL[job.status]} · ${job.keyword}`}
      className={`block w-full truncate rounded px-1.5 py-1 text-left text-xs ${tone[job.status]} ${movable(job) ? 'cursor-grab' : ''}`}>
      {job.run_at && `${bkkTime(job.run_at)} `}{job.title || job.keyword}
    </button>
  );
  const selected = jobs.find(j => j.id === picked);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button className={quiet} onClick={() => shift(-1)} aria-label="เดือนก่อน"><ChevronLeft className="size-4" /></button>
        <p className="min-w-40 text-center font-semibold text-slate-900">
          {new Date(Date.UTC(year, m - 1, 1)).toLocaleDateString('th-TH', { month: 'long', year: 'numeric', timeZone: 'UTC' })}
        </p>
        <button className={quiet} onClick={() => shift(1)} aria-label="เดือนถัดไป"><ChevronRight className="size-4" /></button>
      </div>
      {selected && <ul className={panel}><JobRow key={selected.id} job={selected} run={run} busy={busy} /></ul>}
      <div className="overflow-x-auto">
        <div className={`${panel} grid min-w-[640px] grid-cols-7 overflow-hidden`}>
          {DAY_NAMES.map(d => <div key={d} className="border-b border-slate-200 p-2 text-center text-xs font-semibold text-slate-500">{d}</div>)}
          {Array.from({ length: offset }, (_, i) => <div key={`x${i}`} className="border-b border-r border-slate-100 bg-slate-50/60" />)}
          {Array.from({ length: days }, (_, i) => {
            const date = `${month}-${String(i + 1).padStart(2, '0')}`;
            const list = jobs.filter(j => j.run_at && bkkDate(j.run_at) === date).sort((a, b) => a.run_at!.localeCompare(b.run_at!));
            return (
              <div key={date} onDragOver={e => e.preventDefault()} onDrop={e => drop(e, date)}
                className="min-h-24 space-y-1 border-b border-r border-slate-100 p-1.5">
                <p className={`text-xs ${date === today ? 'inline-block rounded bg-[#0B8A62] px-1.5 font-bold text-white' : 'text-slate-500'}`}>{i + 1}</p>
                {list.map(chip)}
              </div>
            );
          })}
        </div>
      </div>
      <div className={`${panel} p-4`} onDragOver={e => e.preventDefault()} onDrop={e => drop(e, null)}>
        <p className="mb-2 text-sm font-semibold text-slate-800">ยังไม่ตั้งเวลา ({unscheduled.length})</p>
        <p className="mb-2 text-xs text-slate-500">ลากไปวางบนวันในปฏิทินเพื่อตั้งเวลา หรือลากจากปฏิทินมาวางที่นี่</p>
        <div className="grid gap-1.5 sm:grid-cols-3">{unscheduled.map(chip)}</div>
      </div>
    </div>
  );
}

export default function Autoblog() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [workspaceId, setWorkspaceId] = useState('');
  const [jobs, setJobs] = useState<Job[]>([]);
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [tab, setTab] = useState<'queue' | 'calendar' | 'schedules'>('queue');
  const [only, setOnly] = useState<Job['status'] | ''>('');
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => (user ? setUser(user) : navigate('/', { replace: true })));
  }, [navigate]);

  const load = useCallback(async () => {
    try {
      const id = await getWorkspaceId();
      setWorkspaceId(id);
      const [data, siteList] = await Promise.all([loadAutoblog(id), listSites(id)]);
      setJobs(data.jobs);
      setBlogs(data.blogs);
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
      <div className="space-y-6">
        <PageHeader mascot="gear" title="Autoblog" hint="ตั้งคิวไว้ ระบบเขียนและส่งขึ้นเว็บตามเวลา">
          <button className={primary} onClick={() => setAdding(true)} disabled={!workspaceId}><Plus className="size-4" /> เพิ่มบทความ</button>
        </PageHeader>

        <div className={`${panel} grid grid-cols-2 gap-px overflow-hidden !bg-slate-100 sm:grid-cols-4`}>
          {([['needs_review', 'รอตรวจ', 'text-sky-700'], ['pending', 'รอเวลา', 'text-slate-900'], ['running', 'กำลังเขียน', 'text-amber-700'], ['failed', 'ไม่สำเร็จ', 'text-red-600']] as const).map(([value, text, color]) => {
            const count = jobs.filter(j => j.status === value).length;
            return (
              <button key={value} aria-pressed={only === value} onClick={() => { setOnly(only === value ? '' : value); setTab('queue'); }}
                className={`px-5 py-4 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-600 ${only === value ? 'bg-emerald-50' : 'bg-white hover:bg-slate-50'}`}>
                <span className={`block text-2xl font-bold ${count ? color : 'text-slate-300'}`}>{count}</span>
                <span className="text-sm text-slate-500">{text}</span>
              </button>
            );
          })}
        </div>

        {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
        {notice && <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{notice}</p>}
        <div className={segment} role="tablist">
          {([['queue', 'คิว'], ['calendar', 'ปฏิทิน'], ['schedules', `ตารางทำซ้ำ (${blogs.length})`]] as const).map(([value, text]) => (
            <button key={value} role="tab" aria-selected={tab === value} onClick={() => setTab(value)} className={segmentItem(tab === value)}>{text}</button>
          ))}
        </div>

        {loading ? (
          <p className="flex items-center gap-2 text-sm text-slate-500" role="status"><Loader2 className="size-4 animate-spin" /> กำลังโหลด…</p>
        ) : tab === 'calendar' ? (
          <Calendar jobs={jobs} run={run} busy={busy} />
        ) : tab === 'queue' ? (
          queue.length === 0
            ? <p className={`${panel} p-8 text-center text-sm text-slate-500`}>{only ? 'ไม่มีงานในสถานะนี้' : 'ยังไม่มีงานในคิว กด "เพิ่มบทความ" เพื่อเริ่ม'}</p>
            : <ul className={`${panel} divide-y divide-slate-100`}>{queue.map(job => <JobRow key={job.id} job={job} run={run} busy={busy} />)}</ul>
        ) : blogs.length === 0 ? (
          <p className={`${panel} p-8 text-center text-sm text-slate-500`}>ยังไม่มีตารางทำซ้ำ กด "เพิ่มบทความ" แล้วเลือก "ทำซ้ำ"</p>
        ) : (
          <ul className={`${panel} divide-y divide-slate-100`}>
            {blogs.map(blog => (
              <li key={blog.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="font-medium text-slate-900">{blog.name}{blog.paused && <span className="ml-2 text-xs text-amber-700">หยุดอยู่</span>}</p>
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
                    if (window.confirm(`ลบตาราง "${blog.name}"?\nคีย์เวิร์ดที่เหลือ ${blog.keywords.length} คำ และงานรอคิว ${pending} งานจะถูกลบ`)) run(() => removeSchedule(blog.id));
                  }}>
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <AddDialog open={adding} onClose={() => setAdding(false)} workspaceId={workspaceId} sites={sites}
        onAdded={message => { setNotice(message); load(); }} />
    </AppLayout>
  );
}
