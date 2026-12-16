// กล่องเผยแพร่บทความไป WordPress (ใช้ในตัวแก้ไขและหน้ารายการบทความ)
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ExternalLink, Loader2, Send } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  checkSite, getWorkspaceId, listPublications, listSites, publishArticle, STATUS_LABEL, uploadLocalImages,
  type Publication, type Site,
} from '@/lib/wordpress';

interface Props {
  articleId: string | null;
  onClose: () => void;
  /** บันทึกการแก้ล่าสุดก่อนเผยแพร่ (ใช้ในตัวแก้ไข) */
  beforePublish?: () => Promise<void>;
}

const field = 'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-50';
const label = 'mb-1.5 block text-sm font-semibold text-slate-800';

export default function PublishDialog({ articleId, onClose, beforePublish }: Props) {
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
  const [done, setDone] = useState<{ url: string; status: string; updated: boolean } | null>(null);

  useEffect(() => {
    if (!articleId) return;
    setSites(null); setError(''); setDone(null); setTags(''); setSlug(''); setExcerpt(''); setStatus('draft'); setDate('');
    (async () => {
      try {
        const workspaceId = await getWorkspaceId();
        const [list, history] = await Promise.all([listSites(workspaceId), listPublications(workspaceId, articleId)]);
        setSites(list);
        setPublications(history);
        setSiteId(current => list.some(s => s.id === current) ? current : list[0]?.id || '');
      } catch (e: any) {
        setSites([]);
        setError(e.message);
      }
    })();
  }, [articleId]);

  useEffect(() => {
    setCategories([]); setCategoryIds([]);
    if (!articleId || !siteId) return;
    let cancelled = false;
    setLoadingCategories(true);
    setError('');
    checkSite(siteId)
      .then(r => { if (!cancelled) setCategories(r.categories); })
      .catch(e => { if (!cancelled) setError(e.message); })
      .finally(() => { if (!cancelled) setLoadingCategories(false); });
    return () => { cancelled = true; };
  }, [siteId, articleId]);

  const existing = publications.find(p => p.site_id === siteId && p.wp_post_id);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!articleId || !siteId || publishing) return;
    setError('');
    if (status === 'future' && !(new Date(date).getTime() > Date.now())) {
      setError('กรุณาเลือกเวลาในอนาคต');
      return;
    }
    setPublishing(true);
    try {
      await beforePublish?.();
      await uploadLocalImages(articleId);
      setDone(await publishArticle({
        articleId,
        siteId,
        status,
        date: status === 'future' ? new Date(date).toISOString() : undefined,
        categoryIds,
        tags: tags.split(',').map(t => t.trim()).filter(Boolean),
        slug: slug.trim() || undefined,
        excerpt: excerpt.trim() || undefined,
      }));
    } catch (err: any) {
      setError(err.message || 'เผยแพร่ไม่สำเร็จ');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <Dialog open={!!articleId} onOpenChange={open => { if (!open && !publishing) onClose(); }}>
      <DialogContent className="sm:max-w-lg max-h-[90dvh] overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle>เผยแพร่ไป WordPress</DialogTitle>
          <DialogDescription>ภาพปกและภาพในบทความจะถูกอัปโหลดเข้าคลังสื่อของเว็บปลายทาง</DialogDescription>
        </DialogHeader>

        {sites === null ? (
          <p className="flex items-center gap-2 py-6 text-sm text-slate-500" role="status">
            <Loader2 className="size-4 animate-spin" /> กำลังโหลด…
          </p>
        ) : done ? (
          <div className="space-y-4 py-2">
            <p className="flex items-center gap-2 font-semibold text-emerald-700">
              <CheckCircle2 className="size-5" /> {done.updated ? 'อัปเดตโพสต์เดิมแล้ว' : 'ส่งไป WordPress แล้ว'} ({STATUS_LABEL[done.status] || done.status})
            </p>
            <a href={done.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 break-all text-sm text-emerald-700 underline underline-offset-2">
              เปิดดูบนเว็บ <ExternalLink className="size-4 shrink-0" />
            </a>
            <button type="button" onClick={onClose} className="h-10 w-full rounded-lg bg-[#0B8A62] text-sm font-semibold text-white hover:bg-[#097552]">ปิด</button>
          </div>
        ) : sites.length === 0 ? (
          <div className="space-y-3 py-2 text-sm text-slate-600">
            {error ? <p className="text-red-600">{error}</p> : <p>ยังไม่มีเว็บไซต์ที่เชื่อมไว้</p>}
            <Link to="/sites" className="inline-flex h-10 items-center rounded-lg bg-[#0B8A62] px-4 font-semibold text-white hover:bg-[#097552]">เชื่อมเว็บ WordPress</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label htmlFor="pub-site" className={label}>เว็บไซต์</label>
              <select id="pub-site" className={field} value={siteId} onChange={e => setSiteId(e.target.value)} disabled={publishing}>
                {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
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
                <input type="datetime-local" required aria-label="วันและเวลาที่จะโพสต์" value={date} onChange={e => setDate(e.target.value)} className={`${field} mt-2`} />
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
            {!existing && (
              <div>
                <label htmlFor="pub-slug" className={label}>ลิงก์ (slug)</label>
                <input id="pub-slug" className={field} value={slug} onChange={e => setSlug(e.target.value)} placeholder="เว้นว่าง = WordPress ตั้งจากชื่อบทความ" />
              </div>
            )}
            <div>
              <label htmlFor="pub-excerpt" className={label}>คำโปรย</label>
              <textarea id="pub-excerpt" className={`${field} h-20 py-2`} maxLength={300} value={excerpt} onChange={e => setExcerpt(e.target.value)} placeholder="เว้นว่าง = ใช้ย่อหน้าแรกของบทความ" />
            </div>

            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}

            <button type="submit" disabled={publishing || !siteId} className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0B8A62] text-sm font-bold text-white hover:bg-[#097552] disabled:opacity-60">
              {publishing ? <><Loader2 className="size-4 animate-spin" /> กำลังส่ง อย่าปิดหน้านี้…</> : <><Send className="size-4" /> {existing ? 'อัปเดตโพสต์' : 'ส่งไป WordPress'}</>}
            </button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
