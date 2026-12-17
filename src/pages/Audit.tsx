// ตรวจเว็บ: คะแนน SEO, สุขภาพเว็บ และปัญหาที่ต้องแก้
import React, { useEffect, useState } from 'react';
import Mascot from '@/components/Mascot';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ChevronDown, ExternalLink, FileDown, Gauge, Info, Loader2, ScanSearch, XCircle } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import AuditReport from '@/components/AuditReport';
import CountUp from '@/components/reactbits/CountUp';
import { scoreColor } from '@/components/ScoreRing';
import { supabase } from '@/lib/supabase';
import { getWorkspaceId, listSites, type Site } from '@/lib/wordpress';
import { auditSite, type AuditResult } from '@/lib/tools';
import { field, panel, primary, quiet } from '@/lib/ui';

const readable = (url: string) => { try { return decodeURI(url); } catch { return url; } };
const LEVEL = {
  error: { text: 'ต้องแก้ด่วน', icon: XCircle, tone: 'bg-red-50 text-red-700' },
  warn: { text: 'ควรแก้', icon: AlertTriangle, tone: 'bg-amber-50 text-amber-700' },
  info: { text: 'ปรับให้ดีขึ้น', icon: Info, tone: 'bg-sky-50 text-sky-700' },
};

export default function Audit() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [user, setUser] = useState<any>(null);
  const [sites, setSites] = useState<Site[] | null>(null);
  const [siteId, setSiteId] = useState('');
  const [result, setResult] = useState<AuditResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [agency, setAgency] = useState(() => localStorage.getItem('report_agency') || '');
  const [client, setClient] = useState('');

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => (user ? setUser(user) : navigate('/', { replace: true })));
  }, [navigate]);

  useEffect(() => {
    if (!user) return;
    getWorkspaceId().then(listSites).then(list => {
      setSites(list);
      const wanted = params.get('site');
      setSiteId(list.find(s => s.id === wanted)?.id || list[0]?.id || '');
    }).catch(e => { setSites([]); setError(e.message); });
  }, [user, params]);

  const run = async () => {
    setBusy(true); setError(''); setResult(null);
    try { setResult(await auditSite(siteId)); } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };

  const site = sites?.find(s => s.id === siteId)?.url || '';
  const savePdf = () => {
    localStorage.setItem('report_agency', agency);
    const title = document.title;
    // ชื่อไฟล์ PDF ที่เบราว์เซอร์เสนอมาจากชื่อหน้า
    document.title = `ตรวจเว็บ ${site.replace(/^https?:\/\//, '').replace(/\/$/, '')} ${new Date().toISOString().slice(0, 10)}`;
    window.print();
    document.title = title;
  };

  if (!user) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="size-6 animate-spin" /></div>;

  const counts = (level: 'error' | 'warn' | 'info') => result?.summary.filter(s => s.level === level).reduce((n, s) => n + s.pages.length, 0) || 0;

  return (
    <AppLayout user={user}>
      {result && <AuditReport result={result} site={site} agency={agency} client={client} />}
      <div className="space-y-6 print:hidden">
        <section className="relative overflow-hidden rounded-3xl bg-[#0C2A1E] p-5 text-white sm:p-8">
          <Mascot pose="dash" className="absolute right-4 top-2 hidden h-24 md:block" />
          <h1 className="text-3xl font-bold tracking-tight">ตรวจสุขภาพเว็บ</h1>
          <p className="mt-2 text-sm text-emerald-100/80">อ่านเว็บแบบเดียวกับที่ Google อ่าน แล้วบอกว่าควรแก้อะไรก่อน ไม่แก้อะไรบนเว็บของคุณ</p>
          {sites && sites.length > 0 && (
            <div className="mt-6 overflow-hidden rounded-2xl bg-white text-slate-900">
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-100 p-2.5">
                <span className="hidden gap-1.5 px-2 sm:flex" aria-hidden><i className="size-2.5 rounded-full bg-red-400" /><i className="size-2.5 rounded-full bg-amber-400" /><i className="size-2.5 rounded-full bg-emerald-500" /></span>
                <select className="h-11 min-w-0 flex-1 rounded-full border border-slate-200 bg-white px-4 text-sm" aria-label="เว็บไซต์" value={siteId} onChange={e => { setSiteId(e.target.value); setResult(null); }}>
                  {sites.map(x => <option key={x.id} value={x.id}>{x.url.replace(/^https?:\/\//, '')}</option>)}
                </select>
                <button className={`${primary} !rounded-full`} disabled={busy || !siteId} onClick={run}>
                  {busy ? <Loader2 className="size-4 animate-spin" /> : <ScanSearch className="size-4" />} {result ? 'ตรวจอีกครั้ง' : 'เริ่มตรวจ'}
                </button>
              </div>
              {!result && (
                <div className="relative space-y-3 p-6" aria-hidden={!busy} role={busy ? 'status' : undefined} aria-label={busy ? 'กำลังตรวจ' : undefined}>
                  {busy && <div className="scan-beam absolute inset-x-0 h-[3px] bg-emerald-500 shadow-[0_0_24px_8px_rgb(16_185_129/0.45)]" />}
                  <div className="h-7 w-2/3 rounded bg-slate-200" />
                  <div className="h-3 w-full rounded bg-slate-100" /><div className="h-3 w-5/6 rounded bg-slate-100" />
                  <div className="grid grid-cols-3 gap-3"><div className="h-20 rounded-lg bg-slate-100" /><div className="h-20 rounded-lg bg-slate-100" /><div className="h-20 rounded-lg bg-slate-100" /></div>
                  <p className="text-center text-sm font-semibold text-slate-500">{busy ? 'กำลังอ่านหน้าเว็บทีละหน้า…' : 'กด "เริ่มตรวจ" เพื่อสแกนสูงสุด 25 หน้า'}</p>
                </div>
              )}
            </div>
          )}
        </section>

        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
        {sites?.length === 0 && <p className={`${panel} p-10 text-center text-sm text-slate-500`}>ยังไม่มีเว็บไซต์ <Link to="/sites" className="font-semibold text-emerald-700 underline">เชื่อมเว็บก่อน</Link></p>}

        {result && (
          <>
            <section className={`${panel} flex flex-wrap items-end gap-3 p-4`} aria-label="ส่งรายงานให้ลูกค้า">
              <label className="min-w-48 flex-1 text-sm font-semibold text-slate-700">ชื่อบริษัทของคุณ
                <input className={`${field} mt-1 font-normal`} value={agency} maxLength={80} onChange={e => setAgency(e.target.value)} placeholder="แสดงที่หัวรายงาน" />
              </label>
              <label className="min-w-48 flex-1 text-sm font-semibold text-slate-700">ชื่อลูกค้า
                <input className={`${field} mt-1 font-normal`} value={client} maxLength={80} onChange={e => setClient(e.target.value)} placeholder="ไม่บังคับ" />
              </label>
              <button type="button" className={primary} onClick={savePdf}><FileDown className="size-4" /> บันทึกรายงาน PDF</button>
              <p className="w-full text-xs text-slate-500">ในหน้าต่างพิมพ์ เลือกปลายทางเป็น "บันทึกเป็น PDF"</p>
            </section>
            <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
              <section className={`${panel} p-6`} aria-label="คะแนน SEO">
                <div className="relative mx-auto max-w-xs">
                  <svg viewBox="0 0 200 112" className="w-full" aria-hidden>
                    <path d="M14 100 A86 86 0 0 1 186 100" fill="none" stroke="#E2E8F0" strokeWidth="18" strokeLinecap="round" />
                    <path d="M14 100 A86 86 0 0 1 186 100" fill="none" stroke={scoreColor(result.score)} strokeWidth="18" strokeLinecap="round" pathLength="100" strokeDasharray={`${result.score} 100`} />
                  </svg>
                  <p className="absolute inset-x-0 bottom-0 text-center">
                    <CountUp to={result.score} duration={1.2} trigger="load" className="text-5xl font-bold text-slate-900" />
                    <span className="block text-sm font-semibold text-slate-500">{result.score >= 80 ? 'แข็งแรง' : result.score >= 50 ? 'พอใช้ ยังดีขึ้นได้อีก' : 'ต้องรีบดูแล'}</span>
                  </p>
                </div>
                {([['เนื้อหารายหน้า', result.onPage], ['สุขภาพเว็บ', result.technical]] as const).map(([name, value]) => (
                  <div key={name} className="mt-4">
                    <p className="flex justify-between text-sm font-semibold text-slate-700"><span>{name}</span><span>{value}</span></p>
                    <div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full" style={{ width: `${value}%`, background: scoreColor(value) }} /></div>
                  </div>
                ))}
                <div className="mt-5 flex justify-around border-t border-slate-100 pt-4 text-center">
                  {(['error', 'warn', 'info'] as const).map(level => (
                    <p key={level}><b className="block text-2xl text-slate-900">{counts(level)}</b><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${LEVEL[level].tone}`}>{LEVEL[level].text}</span></p>
                  ))}
                </div>
              </section>
              {result.summary.length > 0 && (
                <section className="rounded-2xl bg-amber-50 p-5 lg:col-span-2 xl:col-span-1 xl:order-none" aria-label="ทำก่อน">
                  <h2 className="font-semibold text-slate-900">ทำ {Math.min(3, result.summary.length)} เรื่องนี้ก่อน</h2>
                  <ol className="mt-3 space-y-3">
                    {result.summary.slice(0, 3).map((issue, i) => (
                      <li key={issue.title} className="flex gap-3">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#F2A93B] font-bold text-[#3b2503]">{i + 1}</span>
                        <span><span className="block font-semibold text-slate-900">{issue.title} ({issue.pages.length} หน้า)</span><span className="block text-sm text-slate-600">{issue.fix}</span></span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
              <section className={`${panel} p-5`} aria-label="สุขภาพเว็บ">
                <h2 className="mb-3 font-semibold text-slate-900">สุขภาพเว็บ</h2>
                <ul className="divide-y divide-slate-100">
                  {result.checks.map(c => (
                    <li key={c.label} className="flex items-start gap-2.5 py-2.5 text-sm">
                      {c.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-label="ผ่าน" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-red-600" aria-label="ไม่ผ่าน" />}
                      <span><span className="block font-medium text-slate-800">{c.label}</span><span className="text-xs text-slate-500">{c.detail}</span></span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs text-slate-500">HTML หน้าแรก {result.htmlKb} KB ตอบใน {(result.responseMs / 1000).toFixed(2)} วินาที</p>
              </section>
            </div>

            <div>
              <section className="space-y-3" aria-label="สิ่งที่ต้องแก้">
                <h2 className="font-semibold text-slate-900">สิ่งที่ต้องแก้ เรียงตามความสำคัญ</h2>
                {result.summary.length === 0 && <p className={`${panel} flex items-center gap-2 p-6 text-sm text-emerald-700`}><CheckCircle2 className="size-5" /> ไม่พบปัญหาในรายการที่ตรวจ</p>}
                {result.summary.map(issue => {
                  const { icon: Icon, tone } = LEVEL[issue.level];
                  return (
                    <details key={issue.title} className={`${panel} group overflow-hidden`}>
                      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 hover:bg-slate-50">
                        <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${tone}`}><Icon className="size-5" /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-slate-900">{issue.title}</span>
                          <span className="block text-sm text-slate-500">{issue.fix}</span>
                        </span>
                        <span className="shrink-0 text-sm font-bold text-slate-700">{issue.pages.length} หน้า</span>
                        <ChevronDown className="size-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                      </summary>
                      <ul className="divide-y divide-slate-100 border-t border-slate-100 bg-slate-50/60 text-sm">
                        {issue.pages.map(url => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 break-all px-4 py-2 text-emerald-700 hover:underline">{readable(url)} <ExternalLink className="size-3.5 shrink-0" /></a></li>)}
                      </ul>
                    </details>
                  );
                })}
              </section>

            </div>

            <section className={`${panel} overflow-hidden`} aria-label="คะแนนรายหน้า">
              <div className="flex items-center justify-between border-b border-slate-100 p-4">
                <h2 className="font-semibold text-slate-900">คะแนนรายหน้า</h2>
                <span className="text-xs text-slate-500">ตรวจ {result.pages.length} หน้า · ลิงก์ {result.checkedLinks} ลิงก์{result.skippedPages ? ` · ยังไม่ได้ตรวจ ${result.skippedPages} หน้า` : ''}</span>
              </div>
              <ul className="divide-y divide-slate-100">
                {[...result.pages].sort((a, b) => a.score - b.score).map(page => (
                  <li key={page.url}>
                    <details className="group">
                      <summary className="flex cursor-pointer list-none items-center gap-4 px-4 py-3 hover:bg-slate-50">
                        <span className="w-10 shrink-0 text-center text-lg font-bold" style={{ color: scoreColor(page.score) }}>{page.score}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-slate-900">{page.title || 'ไม่มี title'}</span>
                          <span className="block truncate text-xs text-slate-500">{readable(page.url)}</span>
                        </span>
                        <span className="shrink-0 text-xs text-slate-500">{page.issues.length} ข้อ</span>
                        <ChevronDown className="size-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="space-y-2 bg-slate-50/70 px-4 py-3 pl-[4.5rem] text-sm">
                        <ul className="list-disc space-y-1 pl-4 text-slate-700">{page.issues.map((issue, i) => <li key={i} className="break-all">{issue}</li>)}</ul>
                        <a href={page.url} target="_blank" rel="noopener noreferrer" className={quiet}><ExternalLink className="size-4" /> เปิดหน้านี้</a>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </div>
    </AppLayout>
  );
}
