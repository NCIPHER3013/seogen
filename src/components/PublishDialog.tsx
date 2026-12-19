// กล่องเผยแพร่บทความไป WordPress ทีละบทความหรือหลายบทความ (ใช้ในตัวแก้ไขและหน้ารายการบทความ)
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, ExternalLink, Loader2, Send, XCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  checkSite, getWorkspaceId, listPublications, listSites, publishArticle, STATUS_LABEL, uploadLocalImages,
  type Publication, type Site,
} from '@/lib/wordpress';
import { useProjectState } from '@/lib/project';

interface Props {
  /** ว่าง = ปิดกล่อง */
  articles: { id: string; title: string }[];
  /** ส่ง id ของบทความที่ลงสำเร็จกลับไปด้วย */
  onClose: (sentIds: string[]) => void;
  /** บันทึกการแก้ล่าสุดก่อนเผยแพร่ (ใช้ในตัวแก้ไข) */
  beforePublish?: () => Promise<void>;
}

const field = 'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-50';
const label = 'mb-1.5 block text-sm font-semibold text-slate-800';

type Result = { state: 'waiting' | 'sending' | 'ok' | 'error'; url?: string; status?: string; updated?: boolean; error?: string };

export default function PublishDialog({ articles, onClose, beforePublish }: Props) {
  const key = articles.map(a => a.id).join(',');
  const bulk = articles.length > 1;
  const projectSite = useProjectState()?.project?.site_id;
  const [results, setResults] = useState<Record<string, Result>>({});
  const [gapDays, setGapDays] = useState(1);
  const stop = useRef(false);
  const [sites, setSites] = useState<Site[] | null>(null);
  const [publications, setPublications] = useState<Publication[]>([]);
  const [siteId, setSiteId] = useState('');
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [categoryIds, setCategoryIds] = useState<number[]>([]);
  const [status, setStatus] = useState<'draft' | 'publish' | 'future'>('draft');
  const [date, setDate] = useState('');
  const [tags, setTags] = useState('');
  const [slug, setSlug] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!key) return;
    setSites(null); setError(''); setResults({}); setGapDays(1); setTags(''); setSlug(''); setExcerpt(''); setStatus('draft'); setDate('');
    (async () => {
      try {
        const workspaceId = await getWorkspaceId();
        const [list, history] = await Promise.all([listSites(workspaceId), listPublications(workspaceId, articles.map(a => a.id))]);
        setSites(list);
        setPublications(history);
        setSiteId(current => list.some(s => s.id === current) ? current : list.find(s => s.id === projectSite)?.id || list[0]?.id || '');
      } catch (e: any) {
        setSites([]);
        setError(e.message);
      }
    })();
  }, [key]);

  useEffect(() => {
    setCategories([]); setCategoryIds([]);
    if (!key || !siteId) return;
    let cancelled = false;
    setLoadingCategories(true);
    setError('');
    checkSite(siteId)
      .then(r => { if (!cancelled) setCategories(r.categories); })
      .catch(e => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoadingCategories(false); });
    return () => { cancelled = true; };
  }, [siteId, key]);

  // ปิดแท็บระหว่างส่ง = บทความที่เหลือไม่ถูกส่ง
  useEffect(() => {
    if (!publishing) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [publishing]);

  const onSite = publications.filter(p => p.site_id === siteId && p.wp_post_id && articles.some(a => a.id === p.article_id));
  const existing = bulk ? undefined : onSite[0];
  const started = Object.keys(results).length > 0;
  const sent = articles.filter(a => results[a.id]?.state === 'ok');
  const failed = articles.filter(a => results[a.id]?.state === 'error');
  const close = () => onClose(sent.map(a => a.id));
  const DAY = 24 * 60 * 60 * 1000;

  // ส่งทีละบทความ ไม่ยิงพร้อมกัน เว็บลูกค้าจะได้ไม่รับภาระหนักและไม่โดนบล็อก
  const run = async (queue: Props['articles']) => {
    const set = (id: string, result: Result) => setResults(r => ({ ...r, [id]: result }));
    setPublishing(true);
    stop.current = false;
    setResults(r => ({ ...r, ...Object.fromEntries(queue.map(a => [a.id, { state: 'waiting' as const }])) }));
    for (const article of queue) {
      if (stop.current) break;
      set(article.id, { state: 'sending' });
      // ตำแหน่งเดิมในรายการ ลองใหม่จึงได้วันเดิม
      const offset = articles.findIndex(a => a.id === article.id) * (bulk ? gapDays : 0) * DAY;
      try {
        await beforePublish?.();
        await uploadLocalImages(article.id);
        const post = await publishArticle({
          articleId: article.id,
          siteId,
          status,
          date: status === 'future' ? new Date(new Date(date).getTime() + offset).toISOString() : undefined,
          categoryIds,
          tags: tags.split(',').map(t => t.trim()).filter(Boolean),
          slug: (!bulk && slug.trim()) || undefined,
          excerpt: (!bulk && excerpt.trim()) || undefined,
        });
        set(article.id, { state: 'ok', ...post });
      } catch (err: any) {
        set(article.id, { state: 'error', error: err.message || 'เผยแพร่ไม่สำเร็จ' });
      }
    }
    setPublishing(false);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!articles.length || !siteId || publishing) return;
    setError('');
    if (status === 'future' && !(new Date(date).getTime() > Date.now())) {
      setError('กรุณาเลือกเวลาในอนาคต');
      return;
    }
    run(articles);
  };

  return (
    <Dialog open={articles.length > 0} onOpenChange={open => { if (!open && !publishing) close(); }}>
      <DialogContent className="sm:max-w-lg max-h-[90dvh] overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle>{bulk ? `เผยแพร่ ${articles.length} บทความไป WordPress` : 'เผยแพร่ไป WordPress'}</DialogTitle>
          <DialogDescription>ภาพปกและภาพในบทความจะถูกอัปโหลดเข้าคลังสื่อของเว็บปลายทาง</DialogDescription>
        </DialogHeader>

        {sites === null ? (
          <p className="flex items-center gap-2 py-6 text-sm text-slate-500" role="status">
            <Loader2 className="size-4 animate-spin" /> กำลังโหลด…
          </p>
        ) : started ? (
          <div className="space-y-4 py-2">
            <p className="font-semibold text-slate-900" role="status">
              {publishing ? 'กำลังส่ง อย่าปิดหน้านี้…' : `ส่งสำเร็จ ${sent.length} จาก ${articles.length} บทความ`}
              {!publishing && failed.length > 0 && <span className="text-red-600"> · ไม่สำเร็จ {failed.length}</span>}
            </p>
            <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
              {articles.map(a => {
                const r = results[a.id];
                return (
                  <li key={a.id} className="flex items-start gap-2 p-3 text-sm">
                    {r?.state === 'ok' ? <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-label="สำเร็จ" />
                      : r?.state === 'error' ? <XCircle className="size-4 shrink-0 text-red-600" aria-label="ไม่สำเร็จ" />
                      : r?.state === 'sending' ? <Loader2 className="size-4 shrink-0 animate-spin text-emerald-600" aria-label="กำลังส่ง" />
                      : <Circle className="size-4 shrink-0 text-slate-300" aria-label="ยังไม่ได้ส่ง" />}
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-slate-800">{a.title || 'ไม่มีชื่อเรื่อง'}</span>
                      {r?.error && <span className="block text-xs text-red-600">{r.error}</span>}
                      {r?.state === 'ok' && <span className="block text-xs text-slate-500">{r.updated ? 'อัปเดตโพสต์เดิม' : 'โพสต์ใหม่'} · {STATUS_LABEL[r.status!] || r.status}</span>}
                    </span>
                    {r?.url && <a href={r.url} target="_blank" rel="noopener noreferrer" aria-label="เปิดดูบนเว็บ" className="text-emerald-700"><ExternalLink className="size-4" /></a>}
                  </li>
                );
              })}
            </ul>
            {publishing ? (
              bulk && <button type="button" onClick={() => { stop.current = true; }} className="h-10 w-full rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50">หยุดหลังบทความที่กำลังส่ง</button>
            ) : (
              <div className="flex gap-2">
                {sent.length < articles.length && (
                  <button type="button" onClick={() => run(articles.filter(a => results[a.id]?.state !== 'ok'))} className="h-10 flex-1 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                    ส่งที่เหลืออีกครั้ง ({articles.length - sent.length})
                  </button>
                )}
                <button type="button" onClick={close} className="h-10 flex-1 rounded-lg bg-[#0B8A62] text-sm font-semibold text-white hover:bg-[#097552]">ปิด</button>
              </div>
            )}
          </div>
        ) : sites.length === 0 ? (
          <div className="space-y-3 py-2 text-sm text-slate-600">
            {error ? <p className="text-red-600">{error}</p> : <p>ยังไม่มีเว็บไซต์ที่เชื่อมไว้ เชื่อมก่อน หรือดาวน์โหลดเป็นไฟล์ Word จากหน้าแก้บทความแล้วโพสต์เอง</p>}
            <Link to="/sites" className="inline-flex h-10 items-center rounded-lg bg-[#0B8A62] px-4 font-semibold text-white hover:bg-[#097552]">เชื่อมเว็บ WordPress</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label htmlFor="pub-site" className={label}>เว็บไซต์</label>
              <select id="pub-site" className={field} value={siteId} onChange={e => setSiteId(e.target.value)} disabled={publishing}>
                {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              {bulk && onSite.length > 0 && (
                <p className="mt-1.5 text-xs text-amber-700">
                  มี {onSite.length} บทความอยู่บนเว็บนี้แล้ว จะอัปเดตโพสต์เดิมและเปลี่ยนสถานะตามที่เลือกด้านล่าง
                </p>
              )}
              {existing && (
                <p className="mt-1.5 text-xs text-slate-500">
                  บทความนี้อยู่บนเว็บนี้แล้ว การส่งอีกครั้งจะอัปเดตโพสต์เดิม
                  {existing.wp_url && <> · <a href={existing.wp_url} target="_blank" rel="noopener noreferrer" className="underline">ดูโพสต์</a></>}
                </p>
              )}
            </div>

            <fieldset>
              <legend className={label}>สถานะโพสต์</legend>
              <div className="flex flex-wrap gap-2">
                {([['draft', 'ฉบับร่าง'], ['publish', 'เผยแพร่ทันที'], ['future', 'ตั้งเวลา']] as const).map(([value, text]) => (
                  <label key={value} className={`cursor-pointer rounded-lg border px-3 py-2 text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-emerald-600 ${status === value ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-slate-200 text-slate-600'}`}>
                    <input type="radio" name="pub-status" value={value} checked={status === value} onChange={() => setStatus(value)} className="sr-only" />
                    {text}
                  </label>
                ))}
              </div>
              {status === 'future' && (
                <>
                  <input type="datetime-local" required aria-label={bulk ? 'วันและเวลาของบทความแรก' : 'วันและเวลาที่จะโพสต์'} value={date} onChange={e => setDate(e.target.value)} className={`${field} mt-2`} />
                  {bulk && (
                    <label className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                      บทความถัดไปห่างกัน
                      <input type="number" min={0} max={30} value={gapDays} onChange={e => setGapDays(Math.max(0, Math.min(30, Number(e.target.value) || 0)))} className={`${field} !w-20`} />
                      วัน (0 = พร้อมกัน)
                    </label>
                  )}
                </>
              )}
            </fieldset>

            <fieldset>
              <legend className={label}>หมวดหมู่</legend>
              {loadingCategories ? (
                <p className="flex items-center gap-2 text-sm text-slate-500"><Loader2 className="size-4 animate-spin" /> กำลังดึงจากเว็บ…</p>
              ) : categories.length === 0 ? (
                <p className="text-sm text-slate-500">ใช้หมวดเริ่มต้นของเว็บ</p>
              ) : (
                <div className="max-h-32 overflow-y-auto rounded-lg border border-slate-200 p-2">
                  {categories.map(c => (
                    <label key={c.id} className="flex items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-slate-50">
                      <input
                        type="checkbox"
                        className="accent-emerald-600"
                        checked={categoryIds.includes(c.id)}
                        onChange={e => setCategoryIds(ids => e.target.checked ? [...ids, c.id] : ids.filter(id => id !== c.id))}
                      />
                      {c.name}
                    </label>
                  ))}
                </div>
              )}
            </fieldset>

            <div>
              <label htmlFor="pub-tags" className={label}>แท็ก</label>
              <input id="pub-tags" className={field} value={tags} onChange={e => setTags(e.target.value)} placeholder="คั่นด้วยจุลภาค เช่น โฟล์คลิฟท์, คลังสินค้า" />
            </div>
            {!bulk && !existing && (
              <div>
                <label htmlFor="pub-slug" className={label}>ลิงก์ (slug)</label>
                <input id="pub-slug" className={field} value={slug} onChange={e => setSlug(e.target.value)} placeholder="เว้นว่าง = WordPress ตั้งจากชื่อบทความ" />
              </div>
            )}
            {!bulk && (
              <div>
                <label htmlFor="pub-excerpt" className={label}>คำโปรย</label>
                <textarea id="pub-excerpt" className={`${field} h-20 py-2`} maxLength={300} value={excerpt} onChange={e => setExcerpt(e.target.value)} placeholder="เว้นว่าง = ใช้ย่อหน้าแรกของบทความ" />
              </div>
            )}

            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}

            <button type="submit" disabled={publishing || !siteId} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0B8A62] text-sm font-bold text-white hover:bg-[#097552] disabled:opacity-60">
              <Send className="size-4" /> {bulk ? `ส่ง ${articles.length} บทความ` : existing ? 'อัปเดตโพสต์' : 'ส่งไป WordPress'}
            </button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
