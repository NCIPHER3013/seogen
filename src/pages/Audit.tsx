// ตรวจเว็บ: หน้าเริ่ม → กำลังตรวจ → แดชบอร์ดผลตรวจ (คะแนน SEO, สุขภาพเว็บ, สิ่งที่ต้องแก้)
import Mascot from '@/components/Mascot';
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileDown, Globe, Loader2, RotateCcw, X } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import AuditReport from '@/components/AuditReport';
import ResultView from '@/components/audit/ResultView';
import { ScanView, StartView } from '@/components/audit/StartScan';
import { cleanHost, loadHistory, ring, saveHistory, type HistoryEntry } from '@/components/audit/model';
import { supabase, currentUser } from '@/lib/supabase';
import { getWorkspaceId, listSites } from '@/lib/wordpress';
import { useProject } from '@/lib/project';
import { auditSite, type AuditResult } from '@/lib/tools';
import { field, label, panel, primary, quiet } from '@/lib/ui';

export default function Audit() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [user, setUser] = useState<any>(null);
  const { project } = useProject();
  const [address, setAddress] = useState<string>(project.settings?.website || '');
  const [site, setSite] = useState('');
  const [linked, setLinked] = useState<{ id: string; url: string } | null>(null);
  const [result, setResult] = useState<AuditResult | null>(null);
  const [prev, setPrev] = useState<HistoryEntry[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory(project.id));
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState(0);
  const [error, setError] = useState('');
  const [pdfOpen, setPdfOpen] = useState(false);
  const [agency, setAgency] = useState(() => localStorage.getItem('report_agency') || '');
  const [client, setClient] = useState<string>(project.settings?.brand || '');

  useEffect(() => {
    if (!busy) { setPhase(0); return; }
    const t = window.setInterval(() => setPhase(p => Math.min(p + 1, 3)), 4000);
    return () => window.clearInterval(t);
  }, [busy]);

  useEffect(() => { setHistory(loadHistory(project.id)); }, [project.id]);

  useEffect(() => {
    currentUser().then(({ data: { user } }) => (user ? setUser(user) : navigate('/', { replace: true })));
  }, [navigate]);

  useEffect(() => {
    if (!user) return;
    getWorkspaceId().then(listSites).then(list => {
      const found = list.find(s => s.id === (params.get('site') || project.site_id));
      if (!found) return;
      setLinked(found);
      setAddress(current => current || found.url);
    }).catch(() => {});
  }, [user, params]);

  const run = async (typedRaw: string) => {
    const typed = typedRaw.trim();
    if (!typed) return;
    const url = /^https?:\/\//i.test(typed) ? typed : `https://${typed}`;
    setAddress(typed);
    setBusy(true); setError(''); setResult(null); setSite(url); setPdfOpen(false);
    // เว็บที่เชื่อมไว้ได้รายชื่อหน้าครบกว่าอ่านจาก sitemap
    try {
      const res = await auditSite(linked && cleanHost(linked.url) === cleanHost(url) ? { siteId: linked.id } : { url });
      const host = cleanHost(url);
      setPrev(loadHistory(project.id).filter(h => h.host === host));
      setHistory(saveHistory(project.id, host, res));
      setResult(res);
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  };

  const savePdf = () => {
    localStorage.setItem('report_agency', agency);
    const title = document.title;
    // ชื่อไฟล์ PDF ที่เบราว์เซอร์เสนอมาจากชื่อหน้า
    document.title = `ตรวจเว็บ ${cleanHost(site)} ${new Date().toISOString().slice(0, 10)}`;
    window.print();
    document.title = title;
  };

  if (!user) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="size-6 animate-spin" /></div>;

  const stage = busy ? 'scan' : result ? 'done' : 'start';
  const host = cleanHost(site || address || project.settings?.website || '');

  return (
    <AppLayout user={user}>
      {result && <AuditReport result={result} site={site} agency={agency} client={client} />}
      <div className="space-y-5 print:hidden">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Mascot pose="search" className="size-20 shrink-0 sm:size-28" />
            <div className="min-w-0 space-y-1.5">
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-slate-500">
              <span className="font-semibold text-[#0C2A1E]">{project.name}</span>
              {host && <><span aria-hidden>·</span><span className="inline-flex items-center gap-1"><Globe className="size-3.5" />{host}</span></>}
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#10231B]">{stage === 'done' ? 'ผลตรวจสุขภาพเว็บ' : stage === 'scan' ? 'กำลังตรวจเว็บ' : 'ตรวจเว็บ'}</h1>
            <p className="max-w-2xl text-slate-600">
              {stage === 'done' && result ? <>ตรวจ {result.pages.length} หน้า เมื่อสักครู่ · เริ่มจาก "สิ่งที่ควรแก้ก่อน" แล้วค่อยดูรายหน้า</>
                : stage === 'scan' ? 'ระบบกำลังไล่เปิดหน้าและให้คะแนนทีละหน้า รออยู่หน้านี้ได้เลย'
                : 'ระบบอ่านเว็บแบบเดียวกับที่ Google อ่าน ให้คะแนนสุขภาพ SEO และบอกว่าควรแก้อะไรก่อน'}
            </p>
          </div>
          </div>
          {stage === 'done' && (
            <div className="relative flex flex-wrap gap-2">
              <button type="button" onClick={() => { setResult(null); setError(''); setPdfOpen(false); }} className={`${quiet} !h-11`}><RotateCcw className="size-4" /> ตรวจใหม่</button>
              <button type="button" onClick={() => setPdfOpen(v => !v)} aria-expanded={pdfOpen} className={primary}><FileDown className="size-4" /> ส่งออก PDF</button>
              {pdfOpen && (
                <div className={`${panel} absolute right-0 top-full z-30 mt-2 w-80 space-y-3 p-4 shadow-xl`} role="dialog" aria-label="ตั้งค่ารายงาน PDF">
                  <div className="flex items-start justify-between"><h2 className="font-bold text-[#10231B]">รายงาน PDF ส่งลูกค้า</h2><button type="button" aria-label="ปิด" onClick={() => setPdfOpen(false)} className={`rounded p-1 text-slate-500 hover:bg-slate-100 ${ring}`}><X className="size-4" /></button></div>
                  <div><label htmlFor="e-ag" className={label}>ชื่อบริษัทของคุณ</label><input id="e-ag" className={field} value={agency} maxLength={80} onChange={e => setAgency(e.target.value)} placeholder="แสดงที่หัวรายงาน" /></div>
                  <div><label htmlFor="e-cl" className={label}>ชื่อลูกค้า</label><input id="e-cl" className={field} value={client} maxLength={80} onChange={e => setClient(e.target.value)} placeholder="ไม่บังคับ" /></div>
                  <button type="button" onClick={savePdf} className={`${primary} w-full`}>บันทึกเป็น PDF</button>
                  <p className="text-xs text-slate-500">ในหน้าต่างพิมพ์ เลือกปลายทางเป็น "บันทึกเป็น PDF"</p>
                </div>
              )}
            </div>
          )}
        </header>

        {stage === 'start' && <StartView linkedUrl={linked?.url || null} address={address} setAddress={setAddress} onRun={run} history={history} error={error} />}
        {stage === 'scan' && <ScanView host={cleanHost(site)} phase={phase} />}
        {stage === 'done' && result && <ResultView key={`${site}-${history.length}`} result={result} prev={prev} />}
      </div>
    </AppLayout>
  );
}
