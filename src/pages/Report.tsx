// รายงานรายเดือนบน "กระดาษ" ที่ส่งลูกค้าได้ และลองถาม AI ว่ารู้จักแบรนด์ไหม
import { Paged } from '@/components/Pager';
import React, { useEffect, useState } from 'react';
import Mascot from '@/components/Mascot';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, Printer, Send } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import CountUp from '@/components/reactbits/CountUp';
import { supabase, currentUser } from '@/lib/supabase';
import { getWorkspaceId, listPublications } from '@/lib/wordpress';
import { fetchArticleList, type Article } from '@/lib/articles';
import { inProject, useProject } from '@/lib/project';
import { checkMentions, type Mention } from '@/lib/tools';
import { field, label, panel, primary } from '@/lib/ui';

const month = (d: string) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' }).slice(0, 7);
const day = (d: string) => new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' });
const monthName = (m: string, style: 'long' | 'short') => new Date(`${m}-15`).toLocaleDateString('th-TH', { month: style, year: style === 'long' ? 'numeric' : undefined });
const saved = () => { try { return JSON.parse(localStorage.getItem('report_brand') || '{}'); } catch { return {}; } };
const lastMonths = () => {
  const [year, m] = month(new Date().toISOString()).split('-').map(Number);
  return Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(year, m - 6 + i, 15)).toISOString().slice(0, 7));
};

export default function Report() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [tab, setTab] = useState<'report' | 'ai'>('report');
  const { project } = useProject();
  const [brand, setBrand] = useState<{ agency?: string; client?: string }>(() => ({ agency: saved().agency, client: project.settings?.brand || project.name }));
  const [period, setPeriod] = useState(() => month(new Date().toISOString()));
  const [articles, setArticles] = useState<Article[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [published, setPublished] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [questions, setQuestions] = useState('');
  const [mentions, setMentions] = useState<Mention[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    currentUser().then(({ data: { user } }) => (user ? setUser(user) : navigate('/', { replace: true })));
  }, [navigate]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const [list, pubs] = await Promise.all([fetchArticleList(user.id), getWorkspaceId().then(id => listPublications(id))]);
        setArticles(list.filter(a => inProject(a.campaign_id, project)));
        setPublished(pubs.filter(p => inProject(p.articles?.campaign_id, project)));
        setLoaded(true);
      } catch (e: any) {
        setError(e.message);
      }
    })();
  }, [user]);

  const update = (patch: typeof brand) => {
    const next = { ...brand, ...patch };
    setBrand(next);
    localStorage.setItem('report_brand', JSON.stringify(next));
  };

  if (!user) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="size-6 animate-spin" /></div>;

  const months = lastMonths();
  const counts = months.map(m => articles.filter(a => month(a.created_at) === m).length);
  const peak = Math.max(1, ...counts);
  const written = articles.filter(a => month(a.created_at) === period);
  const live = published.filter(p => p.status === 'publish' && p.published_at && month(p.published_at) === period);
  const title = (id: string) => articles.find(a => a.id === id)?.title || 'บทความ';

  return (
    <AppLayout user={user}>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 print:hidden">
          <div className="flex items-center gap-4">
            <Mascot pose="chart" className="size-20 shrink-0 sm:size-28" />
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-[#10231B]">รายงาน</h1>
              <p className="mt-1 text-sm text-slate-500">ส่งผลงานให้ลูกค้า และลองดูว่า AI รู้จักแบรนด์แค่ไหน</p>
            </div>
          </div>
          <div className="flex rounded-full bg-[#0C2A1E] p-1" role="tablist">
            {([['report', 'รายงานลูกค้า'], ['ai', 'ถาม AI ถึงแบรนด์']] as const).map(([value, text]) => (
              <button key={value} role="tab" aria-selected={tab === value} onClick={() => setTab(value)}
                className={`h-9 rounded-full px-4 text-sm font-semibold ${tab === value ? 'bg-emerald-400 text-[#06231A]' : 'text-emerald-50'}`}>{text}</button>
            ))}
          </div>
        </header>
        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 print:hidden" role="alert">{error}</p>}

        {tab === 'report' && loaded && !articles.length ? (
          <div className={`${panel} p-10 text-center`}>
            <p className="font-semibold text-slate-900">ยังไม่มีผลงานให้รายงาน</p>
            <p className="mt-1 text-sm text-slate-500">เขียนบทความแรกของโปรเจ็กต์นี้ แล้วรายงานจะขึ้นที่นี่</p>
            <Link to="/campaign/new" className={`${primary} mt-4`}>ไปสร้างบทความ</Link>
          </div>
        ) : tab === 'report' ? (
          <div className="grid items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)] print:block">
            <aside className="space-y-4 print:hidden">
              <section className={`${panel} p-5`}>
                <h2 className="mb-1 font-semibold text-slate-900">เลือกเดือน</h2>
                <p className="mb-4 text-xs text-slate-500">ความสูงคือจำนวนบทความที่เขียน</p>
                <div className="flex h-32 items-end gap-2">
                  {months.map((m, i) => (
                    <button key={m} type="button" aria-pressed={period === m} aria-label={`${monthName(m, 'long')} ${counts[i]} บทความ`} onClick={() => setPeriod(m)} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                      <span className="text-xs font-bold text-slate-700">{counts[i]}</span>
                      <span className={`w-full rounded-md ${period === m ? 'bg-emerald-600' : 'bg-emerald-100 hover:bg-emerald-300'}`} style={{ height: `${Math.max(6, counts[i] / peak * 72)}%` }} />
                      <span className={`text-xs ${period === m ? 'font-bold text-emerald-800' : 'text-slate-500'}`}>{monthName(m, 'short')}</span>
                    </button>
                  ))}
                </div>
              </section>
              <section className={`${panel} space-y-3 p-5`}>
                <label className={label}>ชื่อเอเจนซี<input className={`${field} mt-1.5 font-normal`} placeholder="หัวกระดาษของคุณ" value={brand.agency || ''} onChange={e => update({ agency: e.target.value })} /></label>
                <label className={label}>ชื่อลูกค้า<input className={`${field} mt-1.5 font-normal`} value={brand.client || ''} onChange={e => update({ client: e.target.value })} /></label>
                <button className={`${primary} w-full`} onClick={() => window.print()}><Printer className="size-4" /> พิมพ์ / บันทึก PDF</button>
              </section>
              <Mascot pose="trophy" className="mx-auto h-36" />
            </aside>

            <div className="rounded-3xl bg-slate-200/70 p-4 sm:p-10 print:bg-white print:p-0">
              <article className="mx-auto min-h-[900px] max-w-[760px] bg-white shadow-2xl print:min-h-0 print:shadow-none">
                <div className="h-3 bg-[#0B8A62] [print-color-adjust:exact]" />
                <div className="space-y-8 p-8 sm:p-12">
                  <header className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-slate-900 pb-4">
                    <div>
                      <p className="font-semibold text-emerald-700">{brand.agency || 'ชื่อเอเจนซี'}</p>
                      <h2 className="text-3xl font-bold text-slate-900">รายงานคอนเทนต์</h2>
                      <p className="text-slate-600">{brand.client || 'ชื่อลูกค้า'}</p>
                    </div>
                    <p className="text-lg font-semibold text-slate-900">{monthName(period, 'long')}</p>
                  </header>
                  <div className="grid grid-cols-2 gap-6">
                    {([['บทความที่เขียน', written.length], ['โพสต์ขึ้นเว็บแล้ว', live.length]] as const).map(([text, n]) => (
                      <p key={text}><CountUp key={`${period}-${n}`} to={n} duration={0.8} trigger="load" className="text-6xl font-bold text-slate-900" /><span className="block text-sm text-slate-500">{text}</span></p>
                    ))}
                  </div>
                  <section>
                    <h3 className="mb-2 font-bold text-slate-900">เผยแพร่แล้ว</h3>
                    {live.length === 0 ? <p className="text-sm text-slate-500">ไม่มีในเดือนนี้</p> : (
                      <Paged items={live} resetKey={period} pagerClass="!px-0">{(_, r) => <ul className="divide-y divide-slate-100 text-sm">{live.map((p, i) => (
                        <li key={p.article_id + p.site_id} className={`${i >= r.start && i < r.end ? 'flex' : 'hidden print:flex'} gap-4 py-2.5`}><span className="w-14 shrink-0 text-slate-500">{day(p.published_at)}</span><span className="min-w-0">{title(p.article_id)}<a className="block break-all text-xs text-emerald-700" href={p.wp_url}>{p.wp_url}</a></span></li>
                      ))}</ul>}</Paged>
                    )}
                  </section>
                  <section>
                    <h3 className="mb-2 font-bold text-slate-900">บทความที่เขียน</h3>
                    {written.length === 0 ? <p className="text-sm text-slate-500">ไม่มีในเดือนนี้</p> : (
                      <Paged items={written} resetKey={period} pagerClass="!px-0">{(_, r) => <ul className="divide-y divide-slate-100 text-sm">{written.map((a, i) => <li key={a.id} className={`${i >= r.start && i < r.end ? 'flex' : 'hidden print:flex'} gap-4 py-2.5`}><span className="w-14 shrink-0 text-slate-500">{day(a.created_at)}</span><span className="min-w-0">{a.title}</span></li>)}</ul>}</Paged>
                    )}
                  </section>
                </div>
              </article>
            </div>
          </div>
        ) : (
          <section className={`${panel} flex min-h-[560px] flex-col overflow-hidden`} aria-label="ถาม AI ถึงแบรนด์">
            <div className="flex-1 space-y-4 bg-slate-50 p-4 sm:p-6" aria-live="polite">
              <p className="max-w-xl rounded-2xl rounded-tl-sm bg-white p-4 text-sm text-slate-700 shadow-sm">ลองถามแบบที่ลูกค้าจะถาม แล้วดูว่าคำตอบพูดถึงแบรนด์ของคุณไหม ถามโมเดลเขียนบทความของระบบเท่านั้น ไม่ใช่ ChatGPT หรือ Gemini ที่ค้นเว็บได้</p>
              {mentions && <p className="text-center text-sm font-semibold text-slate-700">พูดถึงแบรนด์ {mentions.filter(m => m.mentioned).length} จาก {mentions.length} คำถาม</p>}
              {mentions?.map(m => (
                <div key={m.question} className="space-y-2">
                  <p className="ml-auto w-fit max-w-xl rounded-2xl rounded-tr-sm bg-emerald-600 px-4 py-3 text-sm text-white">{m.question}</p>
                  <div className="max-w-2xl rounded-2xl rounded-tl-sm bg-white p-4 text-sm shadow-sm">
                    <span className={`mb-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${m.mentioned ? 'bg-emerald-100 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{m.mentioned ? 'พูดถึงแบรนด์' : 'ไม่พูดถึงแบรนด์'}</span>
                    <p className="whitespace-pre-wrap leading-relaxed text-slate-700">{m.answer}</p>
                  </div>
                </div>
              ))}
              {busy && <p className="flex w-fit items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm text-slate-500 shadow-sm"><Loader2 className="size-4 animate-spin" /> AI กำลังตอบ…</p>}
            </div>
            <form className="grid gap-3 border-t border-slate-200 p-4 md:grid-cols-[220px_1fr_auto] md:items-end" onSubmit={async e => {
              e.preventDefault(); setBusy(true); setError(''); setMentions(null);
              try { setMentions((await checkMentions(name, questions.split('\n'))).results); } catch (err: any) { setError(err.message); } finally { setBusy(false); }
            }}>
              <label className={label}>ชื่อแบรนด์<input required className={`${field} mt-1.5 font-normal`} value={name} onChange={e => setName(e.target.value)} /></label>
              <label className={label}>คำถาม (บรรทัดละข้อ สูงสุด 5)
                <textarea required rows={2} className={`${field} mt-1.5 !h-20 py-2.5 font-normal`} placeholder="แนะนำร้านยิงเลเซอร์โลโก้ในกรุงเทพหน่อย" value={questions} onChange={e => setQuestions(e.target.value)} />
              </label>
              <button className={primary} disabled={busy}><Send className="size-4" /> ถาม</button>
            </form>
          </section>
        )}
      </div>
    </AppLayout>
  );
}
