// คีย์เวิร์ด: เริ่มจากช่องค้นหา เห็นตำแหน่งบนเส้นอันดับ แล้วเลือกส่งเข้าคิว Autoblog
import React, { useEffect, useState } from 'react';
import Mascot from '@/components/Mascot';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Loader2, Plus, Search, Upload } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import SpotlightCard from '@/components/reactbits/SpotlightCard';
import { supabase } from '@/lib/supabase';
import { getWorkspaceId } from '@/lib/wordpress';
import { addJobs, listProjects } from '@/lib/autoblog';
import { keywordIdeas } from '@/lib/tools';
import { opportunities, type Query } from '@/lib/gsc';
import { field, panel, primary } from '@/lib/ui';

const EXAMPLES = ['ยิงเลเซอร์โลโก้', 'รับทำเว็บไซต์', 'คลินิกทำฟัน'];
const RULER = 30;
const at = (position: number) => `${(Math.min(position, RULER) - 1) / (RULER - 1) * 100}%`;

export default function Keywords() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [tab, setTab] = useState<'ideas' | 'gsc'>('ideas');
  const [rows, setRows] = useState<Query[] | null>(null);
  const [seed, setSeed] = useState('');
  const [ideas, setIdeas] = useState<{ keyword: string; intent: string }[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [hover, setHover] = useState('');
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [workspaceId, setWorkspaceId] = useState('');
  const [campaignId, setCampaignId] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => (user ? setUser(user) : navigate('/', { replace: true })));
  }, [navigate]);

  useEffect(() => {
    if (!user) return;
    getWorkspaceId().then(async id => {
      setWorkspaceId(id);
      const list = await listProjects(id);
      setProjects(list);
      setCampaignId(list[0]?.id || '');
    }).catch(e => setError(e.message));
  }, [user]);

  const work = async (name: string, job: () => Promise<void>) => {
    setBusy(name); setError(''); setSent('');
    try { await job(); } catch (e: any) { setError(e.message); } finally { setBusy(''); }
  };

  const toggle = (word: string) => setPicked(p => {
    const next = new Set(p);
    if (!next.delete(word)) next.add(word);
    return next;
  });

  const queue = () => work('queue', async () => {
    const { warnings } = await addJobs({
      workspaceId, campaignId, siteId: null, mode: 'review', runAt: null, everyDays: 1,
      items: [...picked].map(keyword => ({ keyword })),
    });
    setSent(`เพิ่ม ${picked.size} คำเข้าคิวแล้ว (ยังไม่ตั้งเวลา)${warnings.length ? ` · อาจชนกับบทความเดิม: ${warnings.join(', ')}` : ''}`);
    setPicked(new Set());
  });

  const switchTab = (value: 'ideas' | 'gsc') => { setTab(value); setPicked(new Set()); };

  if (!user) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="size-6 animate-spin" /></div>;

  const groups = [...new Set(ideas.map(i => i.intent))];
  const maxImpressions = Math.max(1, ...(rows || []).map(r => r.impressions));

  return (
    <AppLayout user={user}>
      <div className="space-y-6">
        <section className="relative rounded-3xl bg-[#0C2A1E] px-5 py-10 text-center text-white sm:py-14">
          <Mascot pose="search" className="absolute bottom-3 left-3 hidden w-40 xl:block" />
          <Mascot pose="think" className="absolute bottom-3 right-3 hidden w-32 xl:block" />
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">ลูกค้าของคุณพิมพ์อะไรหา</h1>
          <p className="mt-2 text-sm text-emerald-100/80">เลือกคำที่ใช่ แล้วให้ Autoblog เขียนบทความดักไว้</p>

          <div className="mx-auto mt-7 inline-flex rounded-full bg-white/10 p-1" role="tablist">
            {([['ideas', 'ยังไม่มีข้อมูล ให้ AI คิด'], ['gsc', 'ใช้ข้อมูล Search Console']] as const).map(([value, text]) => (
              <button key={value} role="tab" aria-selected={tab === value} onClick={() => switchTab(value)}
                className={`h-9 rounded-full px-4 text-sm font-semibold ${tab === value ? 'bg-emerald-400 text-[#06231A]' : 'text-emerald-50 hover:bg-white/10'}`}>{text}</button>
            ))}
          </div>

          {tab === 'ideas' ? (
            <>
              <form className="mx-auto mt-5 flex max-w-3xl items-center gap-2 rounded-full bg-white p-2 pl-5 text-slate-900 shadow-2xl focus-within:ring-4 focus-within:ring-emerald-400/40"
                onSubmit={e => { e.preventDefault(); work('ideas', async () => { setIdeas((await keywordIdeas(seed)).ideas); setPicked(new Set()); }); }}>
                <Search className="size-5 shrink-0 text-slate-400" />
                <input required maxLength={200} className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none" aria-label="สินค้าหรือบริการของคุณ" placeholder="พิมพ์สินค้าหรือบริการของคุณ" value={seed} onChange={e => setSeed(e.target.value)} />
                <button className={`${primary} !rounded-full`} disabled={!!busy}>{busy === 'ideas' && <Loader2 className="size-4 animate-spin" />} หาคำ</button>
              </form>
              <p className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm text-emerald-100/80">
                ลองกด
                {EXAMPLES.map(x => <button key={x} type="button" onClick={() => setSeed(x)} className="rounded-full border border-white/20 px-3 py-1 hover:bg-white/10">{x}</button>)}
              </p>
              <p className="mt-3 text-xs text-emerald-100/60">เป็นไอเดียจาก AI ไม่มีตัวเลขปริมาณการค้นหาจริง</p>
            </>
          ) : (
            <>
              <label className="mx-auto mt-5 flex max-w-3xl cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-emerald-300/50 px-5 py-7 hover:bg-white/5">
                <Upload className="size-7 text-emerald-300" />
                <span className="font-semibold">เลือกไฟล์ Queries.csv</span>
                <span className="text-xs text-emerald-100/70">Search Console → ประสิทธิภาพ → ส่งออก → CSV แล้วแตก zip · ไฟล์อ่านในเครื่องคุณ ไม่ถูกส่งออกไปไหน</span>
                <input type="file" accept=".csv" className="sr-only" onChange={async e => {
                  const file = e.target.files?.[0];
                  if (file) { setRows(opportunities(await file.text())); setPicked(new Set()); }
                  e.target.value = '';
                }} />
              </label>
            </>
          )}
        </section>

        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
        {sent && <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">{sent} <Link to="/autoblog" className="font-semibold underline">ดูคิว</Link></p>}

        {((tab === 'ideas' && !ideas.length) || (tab === 'gsc' && !rows)) && (
          <ol className="grid gap-4 md:grid-cols-3">
            {(tab === 'ideas'
              ? [['พิมพ์สิ่งที่คุณขาย', 'เช่น บริการ สินค้า หรือปัญหาที่คุณแก้ให้ลูกค้า'], ['ติ๊กคำที่อยากติดอันดับ', 'คำจะแยกตามความตั้งใจของคนค้นให้'], ['กดเพิ่มเข้าคิว', 'Autoblog เขียนบทความจากคำเหล่านั้น คุณตรวจก่อนเผยแพร่']]
              : [['ส่งออกไฟล์จาก Google', 'ได้คำที่คนค้นแล้วเจอเว็บคุณจริง'], ['ดูบนเส้นอันดับ', 'คำที่เกือบถึงหน้าแรกคือโอกาสที่ง่ายที่สุด'], ['กดเพิ่มเข้าคิว', 'ให้ Autoblog เขียนเสริมคำเหล่านั้น']]
            ).map(([title, text], i) => (
              <li key={title}>
                <SpotlightCard theme="light" spotlightColor="#0B8A62" className="h-full !rounded-2xl !p-5">
                  <span className="flex size-9 items-center justify-center rounded-full bg-[#F2A93B] font-bold text-[#3b2503]">{i + 1}</span>
                  <p className="mt-3 font-semibold text-slate-900">{title}</p>
                  <p className="mt-1 text-sm text-slate-500">{text}</p>
                </SpotlightCard>
              </li>
            ))}
          </ol>
        )}

        {tab === 'ideas' && ideas.length > 0 && (
          <div className="grid items-start gap-4 grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))]">
            {groups.map(group => (
              <section key={group} className={`${panel} overflow-hidden`}>
                <h2 className="border-b border-slate-100 bg-slate-50 px-4 py-3 font-semibold text-slate-900">{group} <span className="text-sm font-normal text-slate-500">({ideas.filter(i => i.intent === group).length})</span></h2>
                <ul className="space-y-1.5 p-3">
                  {ideas.filter(i => i.intent === group).map(i => (
                    <li key={i.keyword}>
                      <button type="button" aria-pressed={picked.has(i.keyword)} onClick={() => toggle(i.keyword)}
                        className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-colors ${picked.has(i.keyword) ? 'border-emerald-600 bg-emerald-50 text-emerald-900' : 'border-slate-200 text-slate-800 hover:border-emerald-400'}`}>
                        {picked.has(i.keyword) ? <Check className="size-4 shrink-0" /> : <Plus className="size-4 shrink-0 text-slate-400" />} {i.keyword}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        {tab === 'gsc' && rows && (rows.length === 0
          ? <p className={`${panel} p-8 text-center text-sm text-slate-500`}>ไม่พบคำที่เข้าเกณฑ์ หรือไฟล์ไม่ใช่ Queries.csv</p>
          : <>
              <section className={`${panel} p-5`} aria-label="เส้นอันดับ">
                <h2 className="font-semibold text-slate-900">คำของคุณอยู่ตรงไหน</h2>
                <p className="text-sm text-slate-500">จุดใหญ่คือคนเห็นบ่อย กดจุดเพื่อเลือกคำ {hover && <b className="text-slate-800">· {hover}</b>}</p>
                <div className="relative mx-3 mt-4 h-28">
                  <div className="absolute inset-y-0 left-0 rounded-lg bg-emerald-100/70" style={{ width: at(10.5) }}><span className="absolute left-2 top-1 text-xs font-semibold text-emerald-800">หน้าแรก Google</span></div>
                  <div className="absolute inset-x-0 bottom-6 h-px bg-slate-300" />
                  {rows.slice(0, 60).map((r, i) => {
                    const size = 10 + Math.sqrt(r.impressions / maxImpressions) * 18;
                    return (
                      <button key={r.query} type="button" aria-label={`${r.query} อันดับ ${r.position.toFixed(1)}`} title={`${r.query} · อันดับ ${r.position.toFixed(1)}`}
                        onClick={() => toggle(r.query)} onMouseEnter={() => setHover(r.query)} onFocus={() => setHover(r.query)}
                        className={`absolute -translate-x-1/2 rounded-full border-2 border-white shadow ${picked.has(r.query) ? 'z-10 bg-[#F2A93B]' : 'bg-emerald-600/80 hover:bg-emerald-700'}`}
                        style={{ left: at(r.position), width: size, height: size, bottom: 14 + (i % 4) * 13 }} />
                    );
                  })}
                  {[1, 10, 20, 30].map(n => <span key={n} className="absolute bottom-0 -translate-x-1/2 text-xs text-slate-500" style={{ left: at(n) }}>{n === 30 ? '30+' : n}</span>)}
                </div>
              </section>
              <ul className={`${panel} divide-y divide-slate-100 overflow-hidden`}>
                {rows.map(r => (
                  <li key={r.query}>
                    <label className={`flex cursor-pointer items-center gap-4 px-4 py-3 ${hover === r.query ? 'bg-emerald-50' : 'hover:bg-slate-50'}`}>
                      <input type="checkbox" className="size-4 shrink-0 accent-[#0B8A62]" checked={picked.has(r.query)} onChange={() => toggle(r.query)} />
                      <span className={`flex w-14 shrink-0 flex-col items-center rounded-lg py-1 ${r.position <= 10 ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}><b>{r.position.toFixed(1)}</b><span className="text-[10px]">อันดับ</span></span>
                      <span className="min-w-0 flex-1"><span className="block break-words font-semibold text-slate-900">{r.query}</span><span className="block text-xs text-emerald-700">{r.reason}</span></span>
                      <span className="shrink-0 text-right text-xs text-slate-500">เห็น {r.impressions.toLocaleString()}<br />คลิก {r.clicks.toLocaleString()}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </>)}

        {picked.size > 0 && (
          <div className="sticky bottom-4 z-30 flex flex-wrap items-center gap-3 rounded-2xl bg-[#0C2A1E] p-3 pl-5 text-sm text-white shadow-xl">
            <span className="font-semibold">เลือก {picked.size} คำ</span>
            <select className={`${field} !w-52 text-slate-900`} aria-label="ใช้การตั้งค่าของโปรเจ็กต์" value={campaignId} onChange={e => setCampaignId(e.target.value)}>
              {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <button className={`${primary} ml-auto`} disabled={!!busy || !campaignId} onClick={queue}>{busy === 'queue' && <Loader2 className="size-4 animate-spin" />} เพิ่มเข้าคิว</button>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
