// คีย์เวิร์ด: ค้นหาคำ (AI / พิมพ์เอง / ไฟล์ Search Console) → ติดตามเป็นบันไดอันดับ → ส่งไปสร้างบทความหรือ Topical Map
import Mascot from '@/components/Mascot';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Network, X } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { inProject, useProject } from '@/lib/project';
import { fetchArticleList } from '@/lib/articles';
import { listKnowledge, type Knowledge } from '@/lib/tools';
import { scopeFor } from '@/lib/campaignSync';
import { addToCampaign } from '@/lib/topicalCampaign';
import { findClash, type Known } from '@/lib/keywordMatch';
import { quiet } from '@/lib/ui';
import Finder from '@/components/keywords/Finder';
import Ladder from '@/components/keywords/Ladder';
import { buildSites, useTracked, type Tracked, type TopicalHandoff } from '@/components/keywords/model';
import { ring } from '@/components/keywords/parts';

export default function Keywords() {
  const navigate = useNavigate();
  const { project, userId, workspaceId } = useProject();
  const t = useTracked(project.id);
  const [view, setView] = useState<'find' | 'tracked'>('find');
  const [flash, setFlash] = useState('');
  const [busy, setBusy] = useState(false);
  const [known, setKnown] = useState<Known[]>([]);
  const [items, setItems] = useState<Knowledge[]>([]);

  useEffect(() => {
    let live = true;
    fetchArticleList(userId).then(list => { if (live) setKnown(list.filter(a => inProject(a.campaign_id, project))); }).catch(() => {});
    listKnowledge(workspaceId).then(l => { if (live) setItems(l); }).catch(() => {});
    return () => { live = false; };
  }, [userId, workspaceId, project.id]);

  const sites = useMemo(() => buildSites(project, items), [project, items]);

  /** ส่งคำไปคิว "สร้างบทความ" ของโปรเจ็กต์ (ไม่เริ่มเขียนเอง) */
  const sendArticles = async (words: string[], skipClash: boolean, extra: Tracked[]) => {
    const list = skipClash ? words.filter(w => !findClash(w, known)) : words;
    const skipped = words.length - list.length;
    if (!list.length) { setFlash('คำที่เลือกมีบทความอยู่แล้วทั้งหมด จึงไม่ได้ส่งไปสร้างบทความ'); return; }
    setBusy(true);
    try {
      const added = await addToCampaign({ userId, workspaceId, campaignId: project.id, scope: scopeFor(userId, project) }, list.map(keyword => ({ keyword, title: '' })));
      t.markSent(list, extra);
      setFlash(`ส่ง ${added} คำไปสร้างบทความแล้ว (ยังไม่เริ่มเขียน)${added < list.length ? ` · ${list.length - added} คำอยู่ในคิวแล้ว` : ''}${skipped ? ` · ข้าม ${skipped} คำที่มีบทความแล้ว` : ''}`);
    } catch (e: any) {
      setFlash(`ส่งไปสร้างบทความไม่สำเร็จ: ${e.message || 'ลองใหม่อีกครั้ง'}`);
    } finally { setBusy(false); }
  };

  /** คำแรกเป็นคำหลักของ plan ที่เหลือเป็นคำที่เกี่ยวข้อง — หน้า Topical Map ยังไม่สร้างอะไรจนกว่าผู้ใช้กดสร้างเอง */
  const goTopical = (words: string[]) => {
    if (!words.length) return;
    const state: { fromKeywords: TopicalHandoff } = { fromKeywords: { seed: words[0], related: words.slice(1) } };
    navigate('/topical-map', { state });
  };

  return (
    <AppLayout>
      <div className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className="min-w-0 truncate text-sm text-slate-500"><span className="font-semibold text-slate-700">{project.name}</span></p>
          <div className="grid w-full grid-cols-2 gap-2 text-sm sm:flex sm:w-auto sm:items-center sm:gap-3">
            <div className="col-span-2 grid grid-cols-2 gap-0.5 rounded-full bg-white p-1 ring-1 ring-slate-200 sm:inline-flex" role="tablist" aria-label="มุมมอง">
              {([['find', 'ค้นหาคำ'], ['tracked', `คำที่ติดตาม ${t.items.length}`]] as const).map(([v, l]) => (
                <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`h-8 rounded-full px-4 text-sm font-medium transition ${ring} ${view === v ? 'bg-[#0B8A62] text-white' : 'text-slate-600 hover:text-slate-900'}`}>{l}</button>
              ))}
            </div>
            <Link to="/topical-map" className={quiet}><Network className="size-4" />Topical Map</Link>
            <Link to="/campaign/new" className={quiet}>สร้างบทความ<ArrowRight className="size-4" /></Link>
          </div>
        </header>

        {flash && (
          <p className="flex items-center gap-2 rounded-2xl bg-[#E6F4EE] px-4 py-2.5 text-sm text-emerald-900" role="status"><Check className="size-4" />{flash}
            <button className="ml-auto font-semibold underline" onClick={() => { setView('tracked'); setFlash(''); }}>ดูรายการ</button>
            <button aria-label="ปิด" onClick={() => setFlash('')}><X className="size-4" /></button>
          </p>
        )}

        {view === 'find'
          ? <Finder t={t} sites={sites} known={known} busy={busy} onFlash={setFlash} openTracked={() => setView('tracked')} sendArticles={sendArticles} goTopical={goTopical} />
          : (
            <>
              <div className="flex min-w-0 items-center gap-4">
                <Mascot pose="star" className="size-20 shrink-0 sm:size-28" />
                <div>
                <h1 className="text-2xl font-bold tracking-tight text-[#10231B]">คำที่ติดตาม</h1>
                <p className="mt-1 text-sm text-slate-500">จัดตามอันดับใน Google — เห็นว่าคำไหนใกล้หน้าแรก แล้วส่งไปสร้างบทความหรือวางผัง Topical Map ได้ทีละหลายคำ</p>
              </div>
              </div>
              <Ladder t={t} known={known} busy={busy} goFind={() => setView('find')} sendArticles={sendArticles} goTopical={goTopical} />
            </>
          )}
      </div>
    </AppLayout>
  );
}
