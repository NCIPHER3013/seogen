import React, { useState, useEffect } from 'react';
import Mascot from '@/components/Mascot';
import { 
  FileText, LayoutDashboard, Sparkles, Plus, User, LogOut,
  Search, Edit3, Trash2, Loader2, FileCheck, FileClock,
  ChevronLeft, ChevronRight, Send
} from 'lucide-react';
import { sendWebhook } from '@/lib/tools';
import PageHeader from '@/components/PageHeader';
import { panel, primary, quiet, segment, segmentItem } from '@/lib/ui';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAdmin } from '@/hooks/useAdmin';
import { fetchArticleList, fetchArticleContents, Article, deleteArticle } from '@/lib/articles';
import AppLayout from '@/components/AppLayout';
import PublishDialog from '@/components/PublishDialog';

export default function Articles() {
  const [user, setUser] = useState<any>(null);
  const { isAdmin } = useAdmin();
  const navigate = useNavigate();
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [publishList, setPublishList] = useState<Article[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const MAX_BULK = 50; // ให้พอดีกับเพดานคำขอของ /api/wp
  const ITEMS_PER_PAGE = 10;
  const [contents, setContents] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setUser(user);
        loadArticles(user.id);
      } else {
        navigate('/');
      }
    });
  }, [navigate]);

  const loadArticles = async (userId: string) => {
    setLoading(true);
    const dbArticles = await fetchArticleList(userId).catch((e: Error) => { setLoadError(e.message); return [] as Article[]; });

    // Fetch legacy articles from localStorage
    let localArticles: Article[] = [];
    try {
      const localData = localStorage.getItem(`campaign_config_${user?.id}_generatedArticles`);
      if (localData) {
        const parsed = JSON.parse(localData);
        if (Array.isArray(parsed)) {
          localArticles = parsed.map((a: any) => ({
            id: a.id,
            user_id: user?.id || '',
            title: a.title || 'Untitled',
            content: a.content || '',
            status: 'Completed' as const,
            seo_score: 0,
            created_at: new Date(a.date || Date.now()).toISOString(),
            updated_at: new Date(a.date || Date.now()).toISOString(),
          }));
        }
      }
    } catch(e) {
      console.error('Failed to parse local articles', e);
    }

    // Merge and deduplicate
    const merged = [...dbArticles];
    localArticles.forEach(la => {
      if (!merged.find(da => da.id === la.id)) {
        merged.push(la);
      }
    });

    // Sort by created_at descending
    merged.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    setArticles(merged);
    setLoading(false);
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('ลบบทความนี้? กู้คืนไม่ได้')) {
      const success = await deleteArticle(id);
      if (success) {
        setArticles(articles.filter(a => a.id !== id));
        select([id], false);
      }
    }
  };

  const [hook, setHook] = useState('');
  const sendToHook = async () => {
    const url = localStorage.getItem('webhook_url');
    if (!url) return setHook('ยังไม่ได้ใส่ลิงก์ Webhook ที่หน้า "เว็บไซต์"');
    if (!window.confirm(`ส่ง ${selected.size} บทความไปที่ ${new URL(url).host}?`)) return;
    let sent = 0;
    try {
      for (const id of selected) { setHook(`กำลังส่ง ${sent + 1}/${selected.size}…`); await sendWebhook(id, url); sent++; }
      setHook(`ส่งแล้ว ${sent} บทความ`);
      setSelected(new Set());
    } catch (e: any) {
      setHook(`ส่งได้ ${sent} บทความ แล้วหยุด: ${e.message}`);
    }
  };

  const statusOf = (a: Article) => {
    const s = a.status?.toLowerCase();
    return s === 'completed' || s === 'published' || s === 'generating' ? s : 'draft';
  };
  const query = searchQuery.toLowerCase();
  const filteredArticles = articles.filter(a =>
    (status === 'all' || statusOf(a) === status) &&
    (a.title?.toLowerCase().includes(query) || a.keyword?.toLowerCase().includes(query)),
  );
  const tabs = [['all', 'ทั้งหมด'], ['completed', 'เสร็จแล้ว'], ['published', 'เผยแพร่แล้ว'], ['draft', 'ร่าง']];

  // Reset to first page when search query changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, status]);

  const totalPages = Math.ceil(filteredArticles.length / ITEMS_PER_PAGE);
  const paginatedArticles = filteredArticles.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const pageIds = paginatedArticles.map(a => a.id).filter(id => contents[id] === undefined).join(',');
  useEffect(() => {
    // บทความเก่าในเครื่องมีเนื้อหาติดมาแล้ว และ id ไม่ใช่ UUID จึงไม่ต้องถาม DB
    const ids = pageIds.split(',').filter(id => /^[0-9a-f-]{36}$/i.test(id));
    if (ids.length) fetchArticleContents(ids).then(found => setContents(prev => ({ ...prev, ...found })));
  }, [pageIds]);

  const select = (ids: string[], on: boolean) => setSelected(prev => {
    const next = new Set(prev);
    for (const id of ids) {
      if (!on) next.delete(id);
      else if (next.size < MAX_BULK) next.add(id);
    }
    return next;
  });
  const pickable = paginatedArticles.filter(a => a.status?.toLowerCase() !== 'generating').map(a => a.id);
  const allPicked = pickable.length > 0 && pickable.every(id => selected.has(id));

  const STATUS: Record<string, [string, string]> = {
    completed: ['เสร็จแล้ว', 'bg-emerald-50 text-emerald-800'],
    published: ['เผยแพร่แล้ว', 'bg-sky-50 text-sky-800'],
    generating: ['กำลังสร้าง', 'bg-amber-50 text-amber-800'],
    draft: ['ร่าง', 'bg-slate-100 text-slate-700'],
  };
  // ตัวอย่างเนื้อหาแบบข้อความล้วน ไม่โชว์เครื่องหมาย Markdown หรือลิงก์รูป
  const excerpt = (md = '') => md.slice(0, 3000)
    .replace(/!\[[^\]]*\]\([^)]*\)?/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+.*$/gm, '').replace(/[*_>`|#]/g, '').replace(/\s+/g, ' ').trim().slice(0, 110);
  // คำอธิบายที่เด้งให้เห็นทันทีตอนชี้หรือโฟกัสปุ่ม
  const tip = 'relative after:pointer-events-none after:absolute after:right-0 after:bottom-full after:z-20 after:mb-1 after:hidden after:whitespace-nowrap after:rounded-md after:bg-slate-900 after:px-2 after:py-1 after:text-xs after:font-medium after:text-white after:content-[attr(data-tip)] hover:after:block focus-visible:after:block';
  const iconButton = 'flex size-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-emerald-50 hover:text-emerald-700 focus-visible:outline-2 focus-visible:outline-emerald-600';

  if(!user) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin" /></div>;

  return (
    <AppLayout user={user}>
      <div className="space-y-6">
        <PageHeader mascot="laptop" title="บทความ" hint="บทความทั้งหมดที่ AI เขียนให้ เปิดแก้ หรือส่งขึ้นเว็บได้จากที่นี่">
          <button className={primary} onClick={() => navigate('/campaign/new')}><Plus className="size-4" /> เขียนบทความใหม่</button>
        </PageHeader>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className={segment} role="group" aria-label="กรองตามสถานะ">
            {tabs.map(([value, text]) => (
              <button key={value} aria-pressed={status === value} className={segmentItem(status === value)} onClick={() => setStatus(value)}>
                {text} <span className="font-normal text-slate-400">{value === 'all' ? articles.length : articles.filter(a => statusOf(a) === value).length}</span>
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input type="search" placeholder="ค้นหาบทความ" aria-label="ค้นหาบทความ" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm focus-visible:outline-3 focus-visible:outline-emerald-600/20" />
          </div>
        </div>

        {hook && <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900" role="status">{hook}</p>}

        {loadError && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{loadError}</p>}

        <div className={panel}>
          {selected.size > 0 && (
            <div className="flex flex-wrap items-center gap-3 rounded-t-[inherit] border-b border-emerald-100 bg-emerald-50 px-4 py-3 text-sm" role="status">
              <span className="font-semibold text-emerald-900">เลือกแล้ว {selected.size} บทความ</span>
              {selected.size >= MAX_BULK && <span className="text-xs text-amber-700">เลือกได้สูงสุด {MAX_BULK} ต่อครั้ง</span>}
              <div className="ml-auto flex gap-2">
                <button className={quiet} onClick={() => setSelected(new Set())}>ล้างการเลือก</button>
                <button className={quiet} onClick={sendToHook}>ส่งไป Webhook</button>
                {/* บทความเก่าสุดก่อน เวลาตั้งเวลาเรียงกันจะได้ตามลำดับที่เขียน */}
                <button className={`${quiet} !border-emerald-600 !bg-emerald-600 !text-white`} onClick={() => setPublishList(articles.filter(a => selected.has(a.id)).reverse())}>
                  <Send className="size-4" /> เผยแพร่ที่เลือก
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <p className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500" role="status"><Loader2 className="size-5 animate-spin" /> กำลังโหลดบทความ…</p>
          ) : filteredArticles.length === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500">
              <Mascot pose={articles.length ? 'think' : 'stuck'} className="mx-auto mb-3 h-32" />
              <p className="font-semibold text-slate-900">{articles.length ? 'ไม่พบบทความตามที่กรอง' : 'ยังไม่มีบทความ'}</p>
              <p className="mt-1">{articles.length ? 'ลองเปลี่ยนคำค้นหาหรือสถานะ' : 'เพิ่มคีย์เวิร์ดในหน้าแคมเปญ บทความที่เขียนเสร็จจะมาอยู่ที่นี่'}</p>
              {!articles.length && <button className={`${primary} mt-4`} onClick={() => navigate('/campaign/new')}><Plus className="size-4" /> เพิ่มคีย์เวิร์ด</button>}
            </div>
          ) : (
            <>
              <label className="flex items-center gap-3 border-b border-slate-100 px-4 py-2.5 text-xs text-slate-500">
                <input type="checkbox" className="size-4 accent-[#0B8A62]" checked={allPicked} disabled={pickable.length === 0}
                  onChange={e => select(pickable, e.target.checked)} />
                เลือกทุกบทความในหน้านี้
              </label>
              <ul className="divide-y divide-slate-100">
                {paginatedArticles.map(article => {
                  const [text, tone] = STATUS[statusOf(article)];
                  const name = article.title || 'บทความไม่มีชื่อ';
                  return (
                    <li key={article.id} className={`flex items-center gap-3 px-4 py-3.5 transition-colors ${selected.has(article.id) ? 'bg-emerald-50/50' : 'hover:bg-slate-50'}`}>
                      <input type="checkbox" className="size-4 shrink-0 accent-[#0B8A62]" checked={selected.has(article.id)} disabled={!pickable.includes(article.id)}
                        onChange={e => select([article.id], e.target.checked)} aria-label={`เลือก ${name}`} />
                      <Link to={`/article/${article.id}`} className="min-w-0 flex-1 rounded focus-visible:outline-2 focus-visible:outline-emerald-600">
                        <p className="truncate font-semibold text-slate-900">{name}</p>
                        <p className="truncate text-xs text-slate-500">{excerpt(contents[article.id] ?? article.content) || (contents[article.id] === undefined && article.content === undefined ? '…' : 'ยังไม่มีเนื้อหา')}</p>
                      </Link>
                      <span className={`hidden shrink-0 rounded-md px-2 py-1 text-xs font-semibold sm:inline-block ${tone}`}>{text}</span>
                      <span className="hidden w-24 shrink-0 text-right text-xs text-slate-500 md:block">
                        {new Date(article.created_at).toLocaleDateString('th-TH', { year: '2-digit', month: 'short', day: 'numeric' })}
                      </span>
                      <div className="flex shrink-0">
                        <button className={`${iconButton} ${tip}`} onClick={() => navigate(`/article/${article.id}`)} data-tip="เปิดแก้ไขบทความ" aria-label={`แก้ไข ${name}`}><Edit3 className="size-4" /></button>
                        <button className={`${iconButton} ${tip}`} onClick={() => setPublishList([article])} data-tip="ส่งบทความนี้ขึ้นเว็บ WordPress" aria-label={`เผยแพร่ ${name}`}><Send className="size-4" /></button>
                        <button className={`${iconButton} hover:!bg-red-50 hover:!text-red-600 ${tip}`} onClick={() => handleDelete(article.id)} data-tip="ลบบทความ" aria-label={`ลบ ${name}`}><Trash2 className="size-4" /></button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {!loading && filteredArticles.length > ITEMS_PER_PAGE && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 p-3 text-sm text-slate-500">
              <span>{(currentPage - 1) * ITEMS_PER_PAGE + 1}–{Math.min(currentPage * ITEMS_PER_PAGE, filteredArticles.length)} จาก {filteredArticles.length}</span>
              <div className="flex items-center gap-2">
                <button className={quiet} disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)}><ChevronLeft className="size-4" /> ก่อนหน้า</button>
                <span className="font-medium text-slate-700">{currentPage} / {totalPages}</span>
                <button className={quiet} disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)}>ถัดไป <ChevronRight className="size-4" /></button>
              </div>
            </div>
          )}
        </div>
      </div>
      <PublishDialog articles={publishList} onClose={sent => { setPublishList([]); select(sent, false); }} />
    </AppLayout>
  );
}
