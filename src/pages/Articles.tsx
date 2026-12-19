import { useState, useEffect, useMemo } from 'react';
import Pager, { usePaged } from '@/components/Pager';
import Mascot from '@/components/Mascot';
import { Check, Loader2, Pencil, Plus, Search, Send, Trash2, Webhook, ArrowRight, FileText, Gauge, Globe } from 'lucide-react';
import { sendWebhook } from '@/lib/tools';
import { panel, primary, quiet, field, segment, segmentItem } from '@/lib/ui';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, currentUser } from '@/lib/supabase';
import { fetchArticleList, fetchArticleContents, Article, deleteArticle } from '@/lib/articles';
import AppLayout from '@/components/AppLayout';
import PublishDialog from '@/components/PublishDialog';
import { inProject, readWebhook, useProject } from '@/lib/project';

// สถานะในดีไซน์ → สถานะจริงใน DB: ฉบับร่าง = draft, พร้อมเผยแพร่ = completed, เผยแพร่แล้ว = published
// generating (กำลังสร้าง) เป็นสถานะจริงของระบบ แสดงเป็นชิปแต่ไม่มีแท็บกรอง
type Status = 'draft' | 'ready' | 'published' | 'generating';
const ST: Record<Status, { label: string; dot: string; chip: string }> = {
  draft: { label: 'ฉบับร่าง', dot: 'bg-slate-400', chip: 'bg-slate-100 text-slate-700' },
  ready: { label: 'พร้อมเผยแพร่', dot: 'bg-amber-400', chip: 'bg-amber-100 text-amber-900' },
  published: { label: 'เผยแพร่แล้ว', dot: 'bg-emerald-600', chip: 'bg-emerald-100 text-emerald-800' },
  generating: { label: 'กำลังสร้าง', dot: 'bg-sky-500', chip: 'bg-sky-100 text-sky-800' },
};
const ORDER: Status[] = ['draft', 'ready', 'published'];
const MAX_BULK = 50; // ให้พอดีกับเพดานคำขอของ /api/wp

const statusOf = (a: Article): Status => {
  const s = a.status?.toLowerCase();
  return s === 'completed' ? 'ready' : s === 'published' ? 'published' : s === 'generating' ? 'generating' : 'draft';
};
const scoreTone = (n: number) => (n >= 85 ? 'text-emerald-800' : n >= 70 ? 'text-amber-800' : 'text-slate-600');
const wordCount = (md = '') => {
  const t = md.replace(/[#*_>`|\[\]()!-]/g, ' ');
  try { return [...new Intl.Segmenter('th', { granularity: 'word' }).segment(t)].filter(x => x.isWordLike).length; } catch { return t.split(/\s+/).filter(Boolean).length; }
};

function Chip({ s }: { s: Status }) {
  return <span className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-sm font-medium ${ST[s].chip}`}><span className={`size-1.5 rounded-full ${ST[s].dot}`} />{ST[s].label}</span>;
}

function Check1({ on, onChange, label, disabled }: { on: boolean; onChange: () => void; label: string; disabled?: boolean }) {
  return <input type="checkbox" checked={on} disabled={disabled} onChange={onChange} aria-label={label} className="size-4.5 cursor-pointer accent-[#0B8A62] focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-40" />;
}

export default function Articles() {
  const [user, setUser] = useState<any>(null);
  const { project } = useProject();
  const navigate = useNavigate();
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Status | 'all'>('all');
  const [publishList, setPublishList] = useState<Article[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [contents, setContents] = useState<Record<string, string>>({});
  const [askDelete, setAskDelete] = useState<string[] | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    currentUser().then(({ data: { user } }) => {
      if (user) {
        setUser(user);
        loadArticles(user.id);
      } else {
        navigate('/');
      }
    });
  }, [navigate]);

  useEffect(() => {
    if (!toast || toast.startsWith('กำลังส่ง')) return;
    const t = setTimeout(() => setToast(''), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  const loadArticles = async (userId: string) => {
    setLoading(true);
    const dbArticles = await fetchArticleList(userId).catch((e: Error) => { setLoadError(e.message); return [] as Article[]; });

    // บทความเก่าในเครื่อง (legacy localStorage)
    let localArticles: Article[] = [];
    try {
      // บทความเก่าในเครื่องเป็นของโปรเจ็กต์แรก
      const localData = project.is_default ? localStorage.getItem(`campaign_config_${userId}_generatedArticles`) : null;
      if (localData) {
        const parsed = JSON.parse(localData);
        if (Array.isArray(parsed)) {
          localArticles = parsed.map((a: any) => ({
            id: a.id,
            user_id: userId,
            title: a.title || 'Untitled',
            content: a.content || '',
            status: 'Completed' as const,
            seo_score: 0,
            created_at: new Date(a.date || Date.now()).toISOString(),
            updated_at: new Date(a.date || Date.now()).toISOString(),
          }));
        }
      }
    } catch (e) {
      console.error('Failed to parse local articles', e);
    }

    const merged = dbArticles.filter(a => inProject(a.campaign_id, project));
    localArticles.forEach(la => {
      if (!merged.find(da => da.id === la.id)) merged.push(la);
    });
    merged.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    setArticles(merged);
    setLoading(false);
  };

  const select = (ids: string[], on: boolean) => setSelected(prev => {
    const next = new Set(prev);
    for (const id of ids) {
      if (!on) next.delete(id);
      else if (next.size < MAX_BULK) next.add(id);
    }
    return next;
  });

  const doDelete = async () => {
    if (!askDelete) return;
    const ids = askDelete;
    setAskDelete(null);
    const removed: string[] = [];
    for (const id of ids) {
      if (await deleteArticle(id)) removed.push(id);
    }
    if (removed.length) {
      setArticles(prev => prev.filter(a => !removed.includes(a.id)));
      select(removed, false);
    }
    setToast(removed.length === ids.length ? `ลบแล้ว ${removed.length} บทความ` : `ลบได้ ${removed.length} จาก ${ids.length} บทความ`);
  };

  const sendToHook = async () => {
    const url = readWebhook(project);
    if (!url) return setToast('ยังไม่ได้ใส่ลิงก์ Webhook ที่หน้า "เว็บไซต์"');
    if (!window.confirm(`ส่ง ${selected.size} บทความไปที่ ${new URL(url).host}?`)) return;
    let sent = 0;
    try {
      for (const id of selected) { setToast(`กำลังส่ง ${sent + 1}/${selected.size}…`); await sendWebhook(id, url); sent++; }
      setToast(`ส่งไป Webhook แล้ว ${sent} บทความ`);
      setSelected(new Set());
    } catch (e: any) {
      setToast(`ส่งได้ ${sent} บทความ แล้วหยุด: ${e.message}`);
    }
  };

  const count = (s: Status | 'all') => (s === 'all' ? articles.length : articles.filter(a => statusOf(a) === s).length);
  const shown = useMemo(() => {
    const query = q.trim().toLowerCase();
    return articles.filter(a =>
      (filter === 'all' || statusOf(a) === filter) &&
      ((a.title || '').toLowerCase().includes(query) || (a.keyword || '').toLowerCase().includes(query)));
  }, [articles, q, filter]);

  const scored = articles.filter(a => a.seo_score > 0);
  const avgScore = scored.length ? Math.round(scored.reduce((s, a) => s + a.seo_score, 0) / scored.length) : 0;

  const pager = usePaged(shown, `${q}|${filter}`);
  const paginated = pager.rows;

  const pageIds = paginated.map(a => a.id).filter(id => contents[id] === undefined).join(',');
  useEffect(() => {
    // บทความเก่าในเครื่องมีเนื้อหาติดมาแล้ว และ id ไม่ใช่ UUID จึงไม่ต้องถาม DB
    const ids = pageIds.split(',').filter(id => /^[0-9a-f-]{36}$/i.test(id));
    if (ids.length) fetchArticleContents(ids).then(found => setContents(prev => ({ ...prev, ...found })));
  }, [pageIds]);

  const pickable = paginated.filter(a => statusOf(a) !== 'generating').map(a => a.id);
  const allOn = pickable.length > 0 && pickable.every(id => selected.has(id));
  const selectedArticles = articles.filter(a => selected.has(a.id));
  const allPublished = selectedArticles.length > 0 && selectedArticles.every(a => statusOf(a) === 'published');
  const askOne = askDelete && askDelete.length === 1 ? articles.find(a => a.id === askDelete[0]) : null;

  if (!user) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin" /></div>;

  const none = !loading && articles.length === 0;

  return (
    <AppLayout user={user}>
      <div className="space-y-8 pb-28">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Mascot pose="heart" className="size-20 shrink-0 sm:size-28" />
            <div>
            <h1 className="text-2xl font-bold text-[#10231B]">บทความ</h1>
            <p className="mt-1.5 text-base text-slate-600">บทความทั้งหมดของโปรเจ็กต์ {project.name} เลือกแล้วส่งขึ้นเว็บได้เลย</p>
          </div>
          </div>
          {!none && <Link to="/campaign/new" className={primary}><Plus className="size-4" />เขียนบทความใหม่</Link>}
        </header>

        {loadError && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{loadError}</p>}

        {loading ? (
          <p className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500" role="status"><Loader2 className="size-5 animate-spin" /> กำลังโหลดบทความ…</p>
        ) : none ? (
          <div className={`${panel} flex flex-col items-center gap-4 px-6 py-16 text-center`}>
            <Mascot pose="laptop" className="h-36" />
            <div>
              <h2 className="text-xl font-bold text-[#10231B]">ยังไม่มีบทความ</h2>
              <p className="mx-auto mt-2 max-w-md text-base text-slate-600">บอก AI ว่าอยากได้คำค้นอะไร แล้วบทความฉบับแรกจะมาอยู่ที่นี่ ให้คุณอ่านและส่งขึ้นเว็บ</p>
            </div>
            <Link to="/campaign/new" className={primary}>เขียนบทความแรก<ArrowRight className="size-4" /></Link>
          </div>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {([
                ['บทความทั้งหมด', String(articles.length), FileText, 'bg-[#E6F4EE] text-[#0B8A62]'],
                ['รอส่งขึ้นเว็บ', String(count('ready')), Send, 'bg-amber-100 text-amber-700'],
                ['คะแนน SEO เฉลี่ย', avgScore ? String(avgScore) : '—', Gauge, 'bg-sky-100 text-sky-700'],
                ['เผยแพร่แล้ว', String(count('published')), Globe, 'bg-emerald-100 text-emerald-700'],
              ] as const).map(([k, v, Icon, tint]) => (
                <div key={k} className={`${panel} flex items-center gap-3 p-4`}>
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tint}`}><Icon className="size-5" /></span>
                  <div className="min-w-0"><dt className="text-xs leading-snug text-slate-500 sm:text-sm">{k}</dt><dd className="text-2xl font-bold tabular-nums text-[#10231B]">{v}</dd></div>
                </div>
              ))}
            </dl>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-56 flex-1 sm:max-w-sm">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <input value={q} onChange={e => setQ(e.target.value)} placeholder="ค้นหาชื่อบทความหรือคีย์เวิร์ด" aria-label="ค้นหาบทความ" className={`${field} pl-10`} />
              </div>
              <div className={`${segment} !grid w-full grid-cols-2 sm:!inline-flex sm:w-auto`} role="group" aria-label="กรองตามสถานะ">
                {(['all', ...ORDER] as const).map(s => (
                  <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)} className={segmentItem(filter === s)}>
                    {s === 'all' ? 'ทั้งหมด' : ST[s].label} <span className="ml-1 text-xs opacity-60">{count(s)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className={`${panel} overflow-hidden`}>
              {shown.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="text-base text-slate-600">ไม่พบบทความที่ตรงกับที่ค้นหา</p>
                  <button type="button" onClick={() => { setQ(''); setFilter('all'); }} className={`${quiet} mt-4`}>ล้างการค้นหา</button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="block w-full text-left xl:table xl:min-w-[56rem]">
                    <thead className="block xl:table-header-group">
                      <tr className="flex items-center border-b border-slate-100 text-sm text-slate-500 xl:table-row">
                        <th className="w-12 py-3 pl-5 font-medium"><Check1 on={allOn} disabled={pickable.length === 0} onChange={() => select(pickable, !allOn)} label="เลือกทั้งหมดที่เห็น" /></th>
                        <th className="py-3 font-medium">บทความ</th>
                        <th className="hidden xl:table-cell py-3 font-medium">สถานะ</th>
                        <th className="hidden xl:table-cell py-3 text-right font-medium">SEO</th>
                        <th className="hidden xl:table-cell py-3 text-right font-medium">คำ</th>
                        <th className="hidden xl:table-cell py-3 pl-6 font-medium">วันที่</th>
                        <th className="hidden xl:table-cell py-3 pr-4"><span className="sr-only">จัดการ</span></th>
                      </tr>
                    </thead>
                    <tbody className="block xl:table-row-group">
                      {paginated.map(a => {
                        const name = a.title || 'บทความไม่มีชื่อ';
                        const body = contents[a.id] ?? a.content;
                        const on = selected.has(a.id);
                        return (
                          <tr key={a.id} className={`grid grid-cols-[3rem_minmax(0,1fr)] border-b xl:table-row border-slate-50 last:border-0 hover:bg-slate-50/70 ${on ? 'bg-emerald-50/50' : ''}`}>
                            <td className="row-span-3 py-4 pl-5"><Check1 on={on} disabled={!pickable.includes(a.id)} onChange={() => select([a.id], !on)} label={`เลือก ${name}`} /></td>
                            <td className="max-w-md pb-2 pr-4 pt-4 xl:py-4">
                              <Link to={`/article/${a.id}`} className="text-base font-semibold text-[#10231B] hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-600">{name}</Link>
                              {a.keyword && <p className="mt-0.5 text-sm text-slate-500">{a.keyword}</p>}
                            </td>
                            <td className="col-start-2 xl:py-4"><Chip s={statusOf(a)} /></td>
                            <td className={`hidden py-4 text-right xl:table-cell text-base font-bold tabular-nums ${a.seo_score > 0 ? scoreTone(a.seo_score) : 'text-slate-400'}`}>{a.seo_score > 0 ? a.seo_score : '—'}</td>
                            <td className="hidden py-4 text-right text-base tabular-nums xl:table-cell text-slate-600">{body ? wordCount(body).toLocaleString('th-TH') : '—'}</td>
                            <td className="hidden whitespace-nowrap py-4 pl-6 xl:table-cell text-base text-slate-600">{new Date(a.created_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</td>
                            <td className="col-start-2 pb-4 pr-4 pt-2 xl:py-4">
                              <div className="flex items-center gap-1 xl:justify-end">
                                <Link to={`/article/${a.id}`} className={quiet}><Pencil className="size-3.5" />เปิดแก้ไข</Link>
                                <button type="button" onClick={() => setPublishList([a])} aria-label={`ส่งขึ้นเว็บ ${name}`} title="ส่งขึ้นเว็บ" className="inline-flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-emerald-50 hover:text-emerald-700 focus-visible:outline-2 focus-visible:outline-emerald-600"><Send className="size-4" /></button>
                                <button type="button" onClick={() => setAskDelete([a.id])} aria-label={`ลบ ${name}`} className="inline-flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-red-600"><Trash2 className="size-4" /></button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <Pager p={pager} className="border-t border-slate-100" />
            </div>
            <Mascot pose="lounge" className="ml-auto h-32 sm:h-40" />
          </>
        )}
      </div>

      {selected.size > 0 && (
        <div role="region" aria-label="การทำงานกับรายการที่เลือก" className="max-md:!bottom-16 md:max-lg:!left-[5.25rem] fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:left-[16rem]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-base font-semibold text-[#10231B]">เลือกแล้ว {selected.size} บทความ</span>
            {selected.size >= MAX_BULK && <span className="text-xs text-amber-700">เลือกได้สูงสุด {MAX_BULK} ต่อครั้ง</span>}
            <button type="button" onClick={() => setSelected(new Set())} className="text-sm text-slate-500 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-600">ยกเลิกการเลือก</button>
            <div className="grid w-full grid-cols-3 gap-2 sm:ml-auto sm:w-auto [&>*]:w-full [&>*]:whitespace-nowrap">
              <button type="button" onClick={() => setAskDelete([...selected])} className={`${quiet} text-red-700`}><Trash2 className="size-4" />ลบ</button>
              <button type="button" onClick={sendToHook} className={quiet}><Webhook className="size-4" />ส่งไป Webhook</button>
              {/* บทความเก่าสุดก่อน เวลาตั้งเวลาเรียงกันจะได้ตามลำดับที่เขียน */}
              <button type="button" disabled={allPublished} onClick={() => setPublishList([...selectedArticles].reverse())} className={`${primary} !h-9 !rounded-lg !px-3`}><Send className="size-4" />ส่งขึ้นเว็บ</button>
            </div>
          </div>
        </div>
      )}

      {askDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#10231B]/40 p-4" onClick={() => setAskDelete(null)}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="del-t" onClick={e => e.stopPropagation()} className={`${panel} w-full max-w-md p-6`}>
            <h2 id="del-t" className="text-lg font-bold text-[#10231B]">ลบ {askDelete.length === 1 ? 'บทความนี้' : `${askDelete.length} บทความ`} ใช่ไหม</h2>
            <p className="mt-2 text-base text-slate-600">{askOne ? `“${askOne.title}” ` : ''}จะหายจากรายการและกู้คืนไม่ได้ บทความที่ขึ้นเว็บไปแล้วจะยังอยู่บนเว็บ</p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" autoFocus onClick={() => setAskDelete(null)} className={`${quiet} h-11 px-4`}>ไม่ลบ</button>
              <button type="button" onClick={doDelete} className="inline-flex h-11 items-center gap-2 rounded-xl bg-red-700 px-5 text-sm font-semibold text-white hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700">
                <Trash2 className="size-4" />ลบเลย
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div role="status" className="max-md:!bottom-40 fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#0C2A1E] px-4 py-2.5 text-sm font-medium text-white shadow-lg lg:ml-32">
          <Check className="size-4 text-emerald-300" />{toast}
        </div>
      )}

      <PublishDialog articles={publishList} onClose={sent => { setPublishList([]); select(sent, false); }} />
    </AppLayout>
  );
}
