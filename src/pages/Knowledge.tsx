// ข้อมูลธุรกิจ: /knowledge = รายการเว็บ (หนึ่งเว็บ = หนึ่งไฟล์ มีคะแนนของตัวเอง) · /knowledge/:siteId = แดชบอร์ดของเว็บนั้น
import Mascot from '@/components/Mascot';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Loader2, Plus, X } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { SetupSteps } from '@/components/ProjectFlow';
import Dashboard, { type SiteInfo } from '@/components/knowledge/Dashboard';
import { AddSiteModal, CopySiteModal, type AddRequest } from '@/components/knowledge/Modals';
import { EmptyLanding, SiteCard, type Card } from '@/components/knowledge/SiteList';
import ScanView from '@/components/knowledge/ScanView';
import {
  EMPTY, IDS, TOPICS, buildPayload, draftFrom, emptyWork, hostOf, initStatus, isEmpty, newId, pctOf, pick, proposalOf, statusFor, tinfo, waitCountOf,
  type Draft, type Payload, type Status, type TopicId, type Work,
} from '@/components/knowledge/model';
import { updateProject, scopeFor } from '@/lib/campaignSync';
import { addToCampaign } from '@/lib/topicalCampaign';
import { siteList, type SiteFile } from '@/lib/knowledge';
import { inProject, useProject } from '@/lib/project';
import { supabase, currentUser } from '@/lib/supabase';
import { getWorkspaceId } from '@/lib/wordpress';
import { pdfText } from '@/lib/pdf';
import { panel } from '@/lib/ui';
import { brandProfile, deleteKnowledge, listKnowledge, saveKnowledge, updateKnowledge, type BrandProfile, type Knowledge as Item, type ProfileKeyword, type SeoProfile } from '@/lib/tools';

const SCAN_TIMEOUT_MS = 180_000;
const MAX_SITES = 12;

interface ScanOpts { id: string; isNew: boolean; kind: 'web' | 'pdf'; name: string; url?: string; input: () => Promise<{ url: string } | { text: string }>; projectIds: string[] }
interface ScanState { opts: ScanOpts; started: number; error?: string }

const toBrand = (p: NonNullable<SiteFile['profile']>): BrandProfile => ({
  business: p.business || '', price: p.price || '', contact: p.contact || '', audience: p.audience || '', area: p.area || '',
  strengths: p.strengths || [], services: (p.services || []).map(s => ({ name: s.name, kind: s.kind })),
  keywords: (p.keywords || []) as unknown as ProfileKeyword[], pages: 0,
});
/** เว็บรุ่นเก่า (settings.sources มีแต่ profile) → แปลงเป็นไฟล์ที่มีร่างคำตอบ */
const normalize = (s: SiteFile): SiteFile => {
  if (s.draft || !s.profile) return s;
  const d = proposalOf(toBrand(s.profile));
  return { ...s, draft: d as SiteFile['draft'], status: statusFor(d) };
};
const countFound = (p: BrandProfile) => [p.business, p.price, p.strengths.length, p.contact, p.services.length, p.keywords.length, p.audience || p.area].filter(Boolean).length;
const sameSite = (a: SiteFile, b: SiteFile) => a.id === b.id || (a.kind === 'web' && b.kind === 'web' && !!a.url && !!b.url && hostOf(a.url) === hostOf(b.url));
const upsert = (list: SiteFile[], e: SiteFile) => (list.some(x => sameSite(x, e)) ? list.map(x => (sameSite(x, e) ? e : x)) : [e, ...list]).slice(0, MAX_SITES);
const fullUrl = (t: string) => (/^https?:\/\//i.test(t.trim()) ? t.trim() : `https://${t.trim()}`);

export default function Knowledge() {
  const { project, projects, userId, workspaceId: wsId, reload } = useProject();
  const navigate = useNavigate();
  const { search } = useLocation();
  const [params] = useSearchParams();
  const siteId = (useParams()['*'] || '').split('/')[0];
  const [user, setUser] = useState<any>(null);
  const [workspaceId, setWorkspaceId] = useState('');
  const [items, setItems] = useState<Item[] | null>(null);
  const [sites, setSites] = useState<SiteFile[]>([]);
  const [works, setWorks] = useState<Record<string, Work>>({});
  const [scans, setScans] = useState<Record<string, ScanState>>({});
  const [now, setNow] = useState(Date.now());
  const [mainOn, setMainOn] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [copyId, setCopyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const hydratedFor = useRef('');
  const ctls = useRef(new Map<string, AbortController>());
  const sitesRef = useRef<SiteFile[]>([]);
  const itemsRef = useRef<Item[] | null>(null); itemsRef.current = items;
  const worksRef = useRef(works); worksRef.current = works;
  const others = projects.filter(p => p.id !== project.id);

  useEffect(() => { currentUser().then(({ data: { user } }) => (user ? setUser(user) : navigate('/', { replace: true }))); }, [navigate]);
  useEffect(() => () => { ctls.current.forEach(c => c.abort()); ctls.current.clear(); }, []);
  const scanning = Object.keys(scans).length > 0;
  useEffect(() => { if (!scanning) return; const t = window.setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [scanning]);

  const load = useCallback(async () => {
    try {
      const id = await getWorkspaceId();
      setWorkspaceId(id);
      const list = (await listKnowledge(id)).filter(i => inProject(i.campaign_id, project));
      setItems(list);
      if (hydratedFor.current !== project.id) {
        hydratedFor.current = project.id;
        const saved = siteList(project.settings).map(normalize);
        sitesRef.current = saved; setSites(saved); setWorks({}); setMainOn(false);
      }
    } catch (e: any) { setError(e.message); setItems([]); }
  }, [project]);
  useEffect(() => { if (user) load(); }, [user, load]);

  const sp: SeoProfile | undefined = project.settings?.seoProfile;
  const pool: ProfileKeyword[] = Array.isArray(project.settings?.keywordPool) ? project.settings.keywordPool : [];
  const mainScan = project.settings?.mainScan as { at?: string; found?: number; url?: string; name?: string; kind?: 'web' | 'pdf' | 'self'; pageList?: { url: string; title: string }[] } | undefined;
  const topicItems = (items || []).filter(i => TOPICS.some(t => t.k === i.title));
  const others2 = (items || []).filter(i => !TOPICS.some(t => t.k === i.title));
  const hasMain = mainOn || !!mainScan || topicItems.some(i => i.content.trim()) || !!sp?.services?.length || !!sp?.keywords?.length;
  const mainUrl = project.settings?.website || mainScan?.url || '';
  const mainName = mainUrl ? hostOf(mainUrl) : mainScan?.name || 'ข้อมูลที่กรอกไว้ (ยังไม่ได้ผูกเว็บ)';
  const nextUrl = (() => { const next = params.get('next'); return next?.startsWith('/') && !next.startsWith('//') ? next : '/sites?setup=1'; })();
  const go = (id?: string) => navigate(id ? `/knowledge/${id}${search}` : `/knowledge${search}`);

  const getWork = (id: string): Work => {
    if (works[id]) return works[id];
    if (id === 'main') {
      const status = initStatus();
      TOPICS.forEach(t => { if ((items || []).find(i => i.title === t.k)?.content.trim()) status[t.id] = 'ok'; });
      return { draft: draftFrom(items || [], sp, pool), status, dirty: new Set(), prev: {} };
    }
    const s = sites.find(x => x.id === id);
    return s ? { draft: { ...EMPTY, ...(s.draft as Partial<Draft>) }, status: { ...initStatus(), ...(s.status as Partial<Record<TopicId, Status>>) }, dirty: new Set(), prev: {} } : emptyWork();
  };
  const setWorkOf = (id: string) => (fn: (w: Work) => Work) => setWorks(ws => ({ ...ws, [id]: fn(ws[id] ?? getWork(id)) }));

  /* ── บันทึก ── */
  const saveSites = async (next: SiteFile[]) => {
    sitesRef.current = next; setSites(next);
    const legacy = Array.isArray(project.settings?.sources) && project.settings.sources.length > 0;
    try { await updateProject(project.id, project.name, { sites: next, ...(legacy ? { sources: [] } : {}) }); await reload(); }
    catch { setError('บันทึกรายการเว็บไม่สำเร็จ ข้อมูลยังอยู่บนหน้านี้ ลองอีกครั้ง'); }
  };
  /** เขียนคีย์ sites ของโปรเจ็กต์อื่น (อ่านค่าสดก่อน ไม่แตะคีย์อื่น) */
  const writeOther = async (target: { id: string; name: string }, fn: (l: SiteFile[]) => SiteFile[]) => {
    const { data, error: err } = await supabase.from('campaigns').select('settings').eq('id', target.id).single();
    if (err) throw err;
    const settings = data?.settings || {};
    const cur = siteList(settings).map(normalize); const next = fn(cur);
    const legacy = Array.isArray(settings.sources) && settings.sources.length > 0;
    if (JSON.stringify(next) !== JSON.stringify(cur) || legacy) await updateProject(target.id, target.name, { sites: next, ...(legacy ? { sources: [] } : {}) });
  };
  const persistMain = async (ids: TopicId[], d: Draft) => {
    const entries = ids.map(id => ({ topic: tinfo(id), payload: buildPayload(id, d) })).filter((x): x is { topic: ReturnType<typeof tinfo>; payload: Payload } => !!x.payload);
    if (!entries.length) return;
    const ws = workspaceId || wsId;
    const base = itemsRef.current || [];
    setItems(list => {
      let next = list || [];
      entries.forEach(({ topic, payload }) => {
        const old = next.find(i => i.title === topic.k);
        next = old ? next.map(i => (i.id === old.id ? { ...i, content: payload.text } : i)) : [...next, { id: `new-${topic.id}`, campaign_id: project.id, title: topic.k, content: payload.text }];
      });
      return next;
    });
    try {
      for (const { topic, payload } of entries) {
        const old = base.find(i => i.title === topic.k);
        if (old && !old.id.startsWith('new-')) await updateKnowledge(old.id, payload.text);
        else await saveKnowledge({ workspace_id: ws, campaign_id: project.id, title: topic.k, content: payload.text });
      }
      const profile = entries.reduce<Partial<SeoProfile>>((acc, x) => ({ ...acc, ...x.payload.profile }), {});
      const top = entries.reduce<Record<string, any>>((acc, x) => ({ ...acc, ...x.payload.top }), {});
      if (Object.keys(profile).length || Object.keys(top).length) {
        await updateProject(project.id, project.name, { ...top, ...(Object.keys(profile).length ? { seoProfile: { ...(project.settings?.seoProfile || {}), ...profile } } : {}) });
        await reload();
      }
      await load();
    } catch (e: any) { setError(`${e.message} ลองกดบันทึกอีกครั้ง`); await load(); }
  };
  /** เว็บหลัก = เขียนลงข้อมูลเดิม (หน้าอื่นอ่านต่อได้) เว็บอื่น = เขียนลงไฟล์ของเว็บนั้น เฉพาะเรื่องที่ยืนยันแล้ว */
  const saveSite = (id: string, ids: TopicId[], draft: Draft, status: Record<TopicId, Status>) => {
    if (id === 'main') { if (ids.length) persistMain(ids, draft); return; }
    const base = sitesRef.current.find(s => s.id === id); if (!base) return;
    const dirty = getWork(id).dirty;
    const merged: Draft = { ...EMPTY, ...(base.draft as Partial<Draft>) };
    ids.forEach(t => Object.assign(merged, pick(t, draft)));
    const savedStatus = { ...initStatus(), ...(base.status as Partial<Record<TopicId, Status>>) };
    const nextStatus = Object.fromEntries(IDS.map(t => [t, ids.includes(t) || !dirty.has(t) ? status[t] : savedStatus[t]])) as Record<TopicId, Status>;
    saveSites(sitesRef.current.map(s => (s.id === id ? { ...s, draft: merged as SiteFile['draft'], status: nextStatus } : s)));
  };

  /* ── สแกน (หลายเว็บพร้อมกันได้ ยกเลิกได้ มีเวลาจำกัด) ── */
  const applyProposal = (id: string, p: BrandProfile) => {
    const prop = proposalOf(p); const cur = getWork(id);
    const next: Draft = { ...cur.draft };
    IDS.forEach(t => { if (!isEmpty(t, prop)) Object.assign(next, pick(t, prop)); });
    const changed = IDS.filter(t => JSON.stringify(pick(t, next)) !== JSON.stringify(pick(t, cur.draft)));
    const prev = { ...cur.prev }; const status = { ...cur.status }; const dirty = new Set(cur.dirty);
    changed.forEach(t => { prev[t] = cur.prev[t] ?? { values: pick(t, cur.draft), status: cur.status[t], dirty: cur.dirty.has(t) }; status[t] = 'wait'; dirty.add(t); });
    setWorks(ws => ({ ...ws, [id]: { draft: next, status, dirty, prev } }));
    return changed.length;
  };
  const finishScan = async (o: ScanOpts, profile: BrandProfile) => {
    const at = new Date().toISOString(); const found = countFound(profile);
    if (!o.isNew) {
      const n = applyProposal(o.id, profile);
      if (o.id === 'main') { await updateProject(project.id, project.name, { mainScan: { ...(mainScan || {}), at, found, url: o.url || mainScan?.url, kind: 'web', pageList: profile.pageList || mainScan?.pageList } }); await reload(); }
      else await saveSites(sitesRef.current.map(s => (s.id === o.id ? { ...s, at, found, profile: profile as SiteFile['profile'] } : s)));
      setNotice(n ? `สแกน ${o.name} เสร็จ ได้ข้อมูลใหม่ ${n} เรื่อง ของเดิมยังไม่ถูกแก้จนกว่าคุณกดถูกต้อง` : `สแกน ${o.name} เสร็จ ผลตรงกับข้อมูลเดิม ไม่มีอะไรเปลี่ยน`);
      return;
    }
    const draft = proposalOf(profile); const status = statusFor(draft);
    const entry: SiteFile = { id: o.id === 'main' ? newId() : o.id, kind: o.kind, name: o.name, url: o.url, at, found, use: true, status, draft: draft as SiteFile['draft'], profile: profile as SiteFile['profile'] };
    if (o.projectIds.includes(project.id)) {
      if (o.id === 'main') {
        setWorks(ws => ({ ...ws, main: { draft, status, dirty: new Set(), prev: {} } })); setMainOn(true);
        await updateProject(project.id, project.name, { mainScan: { at, found, url: o.url, name: o.name, kind: o.kind, pageList: profile.pageList } });
        await persistMain(IDS.filter(t => !isEmpty(t, draft)), draft);
      } else await saveSites([entry, ...sitesRef.current].slice(0, MAX_SITES));
    }
    for (const p of others.filter(x => o.projectIds.includes(x.id))) await writeOther(p, l => upsert(l, { ...entry, id: entry.id }));
    setNotice(`สแกน ${o.name} เสร็จแล้ว เปิดการ์ดเพื่อตรวจ${o.projectIds.includes(project.id) ? '' : ' (เก็บไว้ในโปรเจ็กต์อื่นที่เลือก)'}`);
  };
  const runScan = async (o: ScanOpts) => {
    if (ctls.current.has(o.id)) return;
    setError(''); setNotice('');
    const ctl = new AbortController(); ctls.current.set(o.id, ctl);
    setScans(s => ({ ...s, [o.id]: { opts: o, started: Date.now() } })); setNow(Date.now());
    let timedOut = false;
    const timer = window.setTimeout(() => { timedOut = true; ctl.abort(); }, SCAN_TIMEOUT_MS);
    try {
      const target = await o.input();
      const { profile } = await brandProfile(target, ctl.signal);
      if (ctls.current.get(o.id) !== ctl) return;
      await finishScan(o, profile);
      setScans(s => { const n = { ...s }; delete n[o.id]; return n; });
    } catch (e: any) {
      if (ctls.current.get(o.id) !== ctl) return;
      const why = timedOut ? 'สแกนนานเกิน 3 นาทีจึงหยุดให้ เว็บอาจช้าหรือไม่ให้อ่าน' : e?.name === 'AbortError' ? 'ยกเลิกแล้ว' : (e?.message || 'อ่านไม่สำเร็จ');
      setScans(s => ({ ...s, [o.id]: { ...(s[o.id] || { opts: o, started: Date.now() }), error: `${why} ลองลิงก์หน้า "เกี่ยวกับเรา" หรือใช้ PDF แทน` } }));
    } finally {
      clearTimeout(timer);
      if (ctls.current.get(o.id) === ctl) ctls.current.delete(o.id);
    }
  };
  const cancelScan = (id: string) => {
    ctls.current.get(id)?.abort(); ctls.current.delete(id);
    setScans(s => { const n = { ...s }; delete n[id]; return n; });
    setNotice('ยกเลิกการสแกนแล้ว ข้อมูลเดิมไม่เปลี่ยน');
  };
  const dismissScan = (id: string) => setScans(s => { const n = { ...s }; delete n[id]; return n; });

  const addSite = async (r: AddRequest) => {
    setAddOpen(false); setError('');
    const mine = r.projectIds.includes(project.id);
    const asMain = !hasMain && mine && !scans.main;
    if (mine && !asMain && sitesRef.current.length >= MAX_SITES) { setError(`เก็บเว็บเพิ่มเติมได้สูงสุด ${MAX_SITES} แห่ง ลบอันที่ไม่ใช้ก่อน`); return; }
    if (r.mode === 'self') {
      const at = new Date().toISOString();
      const entry: SiteFile = { id: newId(), kind: 'self', name: r.name || 'กรอกเอง', at, found: 0, use: true, status: initStatus(), draft: { ...EMPTY } as SiteFile['draft'] };
      try {
        if (mine && asMain) { await updateProject(project.id, project.name, { mainScan: { at, found: 0, name: entry.name, kind: 'self' } }); setMainOn(true); await reload(); }
        else if (mine) await saveSites([entry, ...sitesRef.current].slice(0, MAX_SITES));
        for (const p of others.filter(x => r.projectIds.includes(x.id))) await writeOther(p, l => upsert(l, entry));
        if (mine) go(asMain ? 'main' : entry.id);
      } catch { setError('สร้างไม่สำเร็จ ลองอีกครั้ง'); }
      return;
    }
    const id = asMain ? 'main' : newId();
    if (r.mode === 'web') { const url = fullUrl(r.url || ''); void runScan({ id, isNew: true, kind: 'web', name: hostOf(url), url, input: async () => ({ url }), projectIds: r.projectIds }); go(id); }
    else if (r.file) { const f = r.file; void runScan({ id, isNew: true, kind: 'pdf', name: f.name, input: async () => ({ text: await pdfText(f, 30000) }), projectIds: r.projectIds }); go(id); }
  };
  const rescan = (id: string) => {
    const url = id === 'main' ? mainUrl : sites.find(s => s.id === id)?.url;
    if (!url) return;
    void runScan({ id, isNew: false, kind: 'web', name: hostOf(url), url: fullUrl(url), input: async () => ({ url: fullUrl(url) }), projectIds: [] });
  };

  /* ── ใช้ต่อ / สำเนา / ลบ ── */
  const writeTerms = async (terms: string[]) => {
    if (!terms.length) return;
    const n = await addToCampaign({ userId, workspaceId: wsId, campaignId: project.id, scope: scopeFor(userId, project) }, terms.map(keyword => ({ keyword, title: '' })));
    navigate('/campaign/new', { state: { added: n } });
  };
  const toggleUse = (id: string) => saveSites(sitesRef.current.map(s => (s.id === id ? { ...s, use: !s.use } : s)));
  const removeSite = (id: string) => {
    const s = sitesRef.current.find(x => x.id === id);
    if (!s || !window.confirm(`ลบเว็บ "${s.name}" ออกจากโปรเจ็กต์นี้? สำเนาในโปรเจ็กต์อื่นไม่ถูกลบ`)) return;
    saveSites(sitesRef.current.filter(x => x.id !== id)); setWorks(ws => { const n = { ...ws }; delete n[id]; return n; }); go();
  };
  const removeOther = async (item: Item) => {
    if (!window.confirm(`ลบ "${item.title}"?`)) return;
    try { await deleteKnowledge(item.id); await load(); } catch (e: any) { setError(e.message); }
  };
  const infoOf = (id: string): SiteInfo | null => {
    if (id === 'main') return hasMain ? { id, name: mainName, url: mainUrl || undefined, kind: mainScan?.kind || (mainUrl ? 'web' : 'self'), isMain: true, use: true, at: mainScan?.at, canRescan: !!mainUrl, pages: mainScan?.pageList } : null;
    const s = sites.find(x => x.id === id);
    return s ? { id, name: s.name, url: s.url, kind: s.kind, isMain: false, use: s.use, at: s.at, canRescan: s.kind === 'web' && !!s.url, pages: (s.profile as { pageList?: { url: string; title: string }[] } | undefined)?.pageList } : null;
  };
  const copySite = async (id: string, ids: string[]) => {
    const info = infoOf(id); if (!info) return;
    const w = getWork(id);
    const entry: SiteFile = { id: info.isMain ? `main-${project.id}` : id, kind: info.kind, name: info.name, url: info.url, at: info.at || new Date().toISOString(), found: 0, use: true, status: w.status, draft: w.draft as SiteFile['draft'] };
    for (const p of others.filter(x => ids.includes(x.id))) await writeOther(p, l => upsert(l, entry));
    setCopyId(''); setNotice(`ทำสำเนา "${info.name}" ไป ${ids.length} โปรเจ็กต์แล้ว (เป็นไฟล์แยก แก้คนละที่)`); reload();
  };
  const copiesOf = (info: { id: string; url?: string; isMain: boolean }) => others.filter(p => siteList(p.settings).some(x => x.id === (info.isMain ? `main-${project.id}` : info.id) || (info.url && x.url && hostOf(x.url) === hostOf(info.url))));

  if (!user || items === null) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="size-6 animate-spin" aria-label="กำลังโหลด" /></div>;

  /* ── หน้าจอ ── */
  const cardOf = (id: string): Card | null => {
    const info = infoOf(id); const sc = scans[id];
    if (!info && !sc) return null;
    const w = getWork(id);
    const base = info || { id, name: sc!.opts.name, url: sc!.opts.url, kind: sc!.opts.kind, isMain: id === 'main', use: true, at: undefined };
    return {
      id, name: base.name, url: base.url, kind: base.kind, isMain: base.isMain, at: base.at, use: base.use,
      pct: pctOf(w.draft, w.status), services: w.draft.services.filter(s => s.name.trim()).length, keywords: w.draft.keywords.length, wait: waitCountOf(w.draft, w.status),
      usedBy: info ? ['โปรเจ็กต์นี้', ...copiesOf(info).map(p => p.name)] : [],
      scanning: sc && !sc.error ? { elapsed: Math.max(0, Math.floor((now - sc.started) / 1000)) } : undefined, error: sc?.error,
    };
  };
  const cardIds = [...(hasMain || scans.main ? ['main'] : []), ...sites.map(s => s.id), ...Object.keys(scans).filter(k => k !== 'main' && !sites.some(s => s.id === k))];
  const cards = cardIds.map(cardOf).filter((c): c is Card => !!c);
  const info = siteId ? infoOf(siteId) : null;
  const siteOptions = cards.filter(c => infoOf(c.id)).map(c => ({ id: c.id, name: c.name }));

  return (
    <AppLayout user={user}>
      <div className="w-full space-y-5">
        {params.get('setup') === '1' && <SetupSteps current={1} />}
        {error && <p className="flex items-start justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert"><span>{error}</span><button type="button" onClick={() => setError('')} aria-label="ปิดข้อความ" className="shrink-0"><X className="size-4" /></button></p>}
        {notice && <p className="flex items-start justify-between gap-3 rounded-xl bg-[#E6F4EE] px-4 py-3 text-sm text-[#0C2A1E]" role="status"><span>{notice}</span><button type="button" onClick={() => setNotice('')} aria-label="ปิดข้อความ" className="shrink-0"><X className="size-4" /></button></p>}

        {info ? (
          <Dashboard
            key={siteId} site={info} siteOptions={siteOptions} work={getWork(siteId)} setWork={setWorkOf(siteId)}
            scan={scans[siteId] && !scans[siteId].error ? { elapsed: Math.max(0, Math.floor((now - scans[siteId].started) / 1000)) } : undefined}
            others={siteId === 'main' ? others2 : []} onRemoveOther={removeOther} otherProjects={others} nextUrl={nextUrl}
            onBack={() => go()} onSwitch={id => go(id)} onRescan={() => rescan(siteId)} onCancelScan={() => cancelScan(siteId)}
            onSave={(ids, draft, status) => saveSite(siteId, ids, draft, status)} onToggleUse={() => toggleUse(siteId)} onDelete={() => removeSite(siteId)}
            onCopySite={() => setCopyId(siteId)} onWrite={writeTerms} onChanged={m => setNotice(m)}
          />
        ) : siteId && scans[siteId] ? (
          <ScanView
            name={scans[siteId].opts.name} url={scans[siteId].opts.url} kind={scans[siteId].opts.kind}
            elapsed={Math.max(0, Math.floor((now - scans[siteId].started) / 1000))} error={scans[siteId].error}
            onBack={() => go()} onCancel={() => { cancelScan(siteId); go(); }}
            onRetry={() => { const o = scans[siteId].opts; dismissScan(siteId); void runScan(o); }}
          />
        ) : cards.length === 0 ? (
          <div>
            <EmptyLanding
              onUrl={u => addSite({ mode: 'web', url: u, projectIds: [project.id] })}
              onPdf={f => addSite({ mode: 'pdf', file: f, projectIds: [project.id] })}
              onSelf={() => addSite({ mode: 'self', name: project.name, projectIds: [project.id] })}
            />
          </div>
        ) : (
          <>
            <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex min-w-0 items-center gap-4">
                <Mascot pose="reading" className="size-20 shrink-0 sm:size-28" />
                <div className="min-w-0">
                <p className="mb-1.5 inline-flex h-6 items-center gap-1.5 rounded-full bg-white px-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200"><span className="size-1.5 rounded-full bg-[#0B8A62]" />{project.name}</p>
                <h1 className="text-2xl font-bold text-[#10231B]">ข้อมูลธุรกิจ</h1>
                <p className="mt-1 max-w-2xl text-sm text-slate-600">หนึ่งเว็บ = หนึ่งไฟล์ข้อมูล มีคะแนนของตัวเอง กดการ์ดเพื่อกลับมาดูและแก้ได้ตลอด</p>
              </div>
              </div>
              <button type="button" onClick={() => setAddOpen(true)} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#0B8A62] px-5 text-sm font-semibold text-white hover:bg-[#097552] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"><Plus className="size-4" />เพิ่มเว็บ</button>
            </header>
            {siteId && <p className={`${panel} px-5 py-4 text-sm text-slate-600`}>ไม่พบเว็บนี้ในโปรเจ็กต์ เลือกจากรายการด้านล่าง</p>}
            <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
              {cards.map(c => (
                <SiteCard key={c.id} card={c} onOpen={() => go(c.id)} onToggleUse={() => toggleUse(c.id)} onCancel={() => cancelScan(c.id)}
                  onRetry={() => scans[c.id] && (dismissScan(c.id), void runScan(scans[c.id].opts))} onDismiss={() => dismissScan(c.id)} />
              ))}
            </div>
          </>
        )}
      </div>
      {addOpen && <AddSiteModal current={project} others={others} onClose={() => setAddOpen(false)} onSubmit={addSite} />}
      {copyId && infoOf(copyId) && (
        <CopySiteModal siteName={infoOf(copyId)!.name} others={others} onClose={() => setCopyId('')} onConfirm={ids => copySite(copyId, ids)}
          existing={Object.fromEntries(copiesOf(infoOf(copyId)!).map(p => [p.id, 'มีสำเนาแล้ว จะอัปเดตทับสำเนานั้น']))} />
      )}
    </AppLayout>
  );
}
