import React, { useState, useEffect } from 'react';
import { 
  FileText, LayoutDashboard, Sparkles, Plus, User, LogOut,
  Search, Edit3, Trash2, Loader2, FileCheck, FileClock,
  ChevronLeft, ChevronRight, Send
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAdmin } from '@/hooks/useAdmin';
import { fetchUserArticles, Article, deleteArticle } from '@/lib/articles';
import AppLayout from '@/components/AppLayout';
import PublishDialog from '@/components/PublishDialog';

export default function Articles() {
  const [user, setUser] = useState<any>(null);
  const { isAdmin } = useAdmin();
  const navigate = useNavigate();
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [publishList, setPublishList] = useState<Article[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const MAX_BULK = 50; // ให้พอดีกับเพดานคำขอของ /api/wp
  const ITEMS_PER_PAGE = 20;

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setUser(user);
        loadArticles();
      } else {
        navigate('/');
      }
    });
  }, [navigate]);

  const loadArticles = async () => {
    setLoading(true);
    const dbArticles = await fetchUserArticles();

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
    if (confirm('Are you sure you want to delete this article?')) {
      const success = await deleteArticle(id);
      if (success) {
        setArticles(articles.filter(a => a.id !== id));
        select([id], false);
      }
    }
  };

  const filteredArticles = articles.filter(a => 
    a.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    a.content?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Reset to first page when search query changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const totalPages = Math.ceil(filteredArticles.length / ITEMS_PER_PAGE);
  const paginatedArticles = filteredArticles.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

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

  const getStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'completed': return <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-0"><FileCheck className="w-3 h-3 mr-1" /> เสร็จสิ้น</Badge>;
      case 'published': return <Badge className="bg-sky-100 text-sky-800 hover:bg-sky-100 border-0">เผยแพร่แล้ว</Badge>;
      case 'generating': return <Badge className="bg-amber-100 text-amber-700 hover:bg-amber-100 border-0"><Loader2 className="w-3 h-3 mr-1 animate-spin" /> กำลังสร้าง</Badge>;
      default: return <Badge className="bg-slate-50 text-slate-700 hover:bg-slate-50 border-0"><FileClock className="w-3 h-3 mr-1" /> ร่าง</Badge>;
    }
  };

  if(!user) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin" /></div>;

  return (
    <AppLayout user={user}>
      <div className="flex-1 w-full">
        
        {/* Main Content Area */}
        <main className="relative z-10">
          <div className="max-w-6xl mx-auto space-y-6">
            
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h1 className="font-heading text-3xl font-bold tracking-tight text-slate-900">บทความของคุณ</h1>
                <p className="text-slate-500 mt-1">จัดการและดูประวัติบทความที่ถูกสร้างโดย AI ทั้งหมดของคุณที่นี่</p>
              </div>
              <Button onClick={() => navigate('/campaign/new')} size="lg">
                <Plus className="w-4 h-4" /> สร้างบทความใหม่
              </Button>
            </div>

            <Card className="overflow-hidden py-0 gap-0">
              <div className="p-4 border-b border-slate-100 flex items-center gap-2 bg-slate-50/50">
                <div className="relative flex-1 max-w-sm">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input 
                    type="text" 
                    placeholder="ค้นหาชื่อบทความ..." 
                    className="well w-full h-10 pl-9 pr-4 rounded-lg text-sm"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
              {selected.size > 0 && (
                <div className="flex flex-wrap items-center gap-3 border-b border-emerald-100 bg-emerald-50 px-4 py-3 text-sm" role="status">
                  <span className="font-semibold text-emerald-900">เลือกแล้ว {selected.size} บทความ</span>
                  {selected.size >= MAX_BULK && <span className="text-xs text-amber-700">เลือกได้สูงสุด {MAX_BULK} ต่อครั้ง</span>}
                  <div className="ml-auto flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setSelected(new Set())}>ล้างการเลือก</Button>
                    {/* บทความเก่าสุดก่อน เวลาตั้งเวลาเรียงกันจะได้ตามลำดับที่เขียน */}
                    <Button size="sm" onClick={() => setPublishList(articles.filter(a => selected.has(a.id)).reverse())}>
                      <Send className="w-4 h-4" /> เผยแพร่ที่เลือก
                    </Button>
                  </div>
                </div>
              )}
              <CardContent className="p-0">
                {loading ? (
                  <div className="py-20 flex flex-col items-center justify-center text-slate-500">
                    <Loader2 className="w-8 h-8 animate-spin text-emerald-500 mb-4" />
                    <p>กำลังโหลดบทความ...</p>
                  </div>
                ) : filteredArticles.length === 0 ? (
                  <div className="py-20 flex flex-col items-center justify-center text-slate-500">
                    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4 border border-slate-100 shadow-inner">
                      <FileText className="w-8 h-8 text-slate-700" />
                    </div>
                    <p className="text-lg font-semibold text-slate-900 mb-1">{searchQuery ? 'ไม่พบบทความที่ตรงกับคำค้นหา' : 'ยังไม่มีบทความ'}</p>
                    <p className="text-sm text-center max-w-sm">{searchQuery ? 'ลองเปลี่ยนคำค้นหา หรือล้างช่องค้นหา' : 'เริ่มจากเพิ่มคีย์เวิร์ดในหน้าแคมเปญ แล้วบทความที่สร้างเสร็จจะมาอยู่ที่นี่'}</p>
                    {!searchQuery && <Button onClick={() => navigate('/campaign/new')} className="mt-5"><Plus className="w-4 h-4" /> ไปเพิ่มคีย์เวิร์ด</Button>}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-slate-50/80">
                        <TableRow className="hover:bg-transparent border-slate-100">
                          <TableHead className="w-10 py-4 pl-6">
                            <input type="checkbox" className="size-4 accent-[#0B8A62]" checked={allPicked} disabled={pickable.length === 0}
                              onChange={e => select(pickable, e.target.checked)} aria-label="เลือกทุกบทความในหน้านี้" />
                          </TableHead>
                          <TableHead className="font-semibold text-slate-500 py-4">ชื่อบทความ</TableHead>
                          <TableHead className="font-semibold text-slate-500 py-4 w-32">สถานะ</TableHead>
                          <TableHead className="font-semibold text-slate-500 py-4 w-40">สร้างเมื่อ</TableHead>
                          <TableHead className="font-semibold text-slate-500 py-4 w-24 text-right pr-6">จัดการ</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginatedArticles.map((article) => (
                          <TableRow key={article.id} className="hover:bg-slate-50/80 transition-colors border-slate-100 group">
                            <TableCell className="pl-6 py-4">
                              <input type="checkbox" className="size-4 accent-[#0B8A62]" checked={selected.has(article.id)} disabled={!pickable.includes(article.id)}
                                onChange={e => select([article.id], e.target.checked)} aria-label={`เลือก ${article.title || 'บทความไม่มีชื่อ'}`} />
                            </TableCell>
                            <TableCell className="py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center border border-emerald-900/50 flex-shrink-0 group-hover:bg-emerald-100 transition-colors">
                                  <FileText className="w-5 h-5 text-emerald-600" />
                                </div>
                                <div className="min-w-0">
                                  <p className="font-medium text-slate-900 truncate">{article.title || 'ไม่มีชื่อเรื่อง (Untitled)'}</p>
                                  <p className="text-xs text-slate-500 truncate mt-0.5 max-w-[200px] sm:max-w-sm">{(article.content || '').substring(0, 80)}...</p>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="py-4">
                              {getStatusBadge(article.status)}
                            </TableCell>
                            <TableCell className="py-4 text-sm text-slate-500">
                              {new Date(article.created_at).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' })}
                            </TableCell>
                            <TableCell className="pr-6 py-4 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Button variant="ghost" size="icon" onClick={() => navigate(`/article/${article.id}`)} className="text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 h-8 w-8">
                                  <Edit3 className="w-4 h-4" />
                                </Button>
                                <Button variant="ghost" size="icon" onClick={() => setPublishList([article])} title="เผยแพร่ไป WordPress" aria-label="เผยแพร่ไป WordPress" className="text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 h-8 w-8">
                                  <Send className="w-4 h-4" />
                                </Button>
                                <Button variant="ghost" size="icon" onClick={() => handleDelete(article.id)} className="text-slate-500 hover:text-red-600 hover:bg-red-50 h-8 w-8">
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
              
              {!loading && filteredArticles.length > ITEMS_PER_PAGE && (
                <div className="p-4 border-t border-slate-100 flex items-center justify-between bg-slate-50/50 text-sm">
                  <div className="text-slate-500">
                    แสดง {(currentPage - 1) * ITEMS_PER_PAGE + 1} ถึง {Math.min(currentPage * ITEMS_PER_PAGE, filteredArticles.length)} จากทั้งหมด {filteredArticles.length} รายการ
                  </div>
                  <div className="flex items-center gap-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                      className="h-8 gap-1 shadow-lg shadow-slate-200/50 text-slate-500"
                    >
                      <ChevronLeft className="w-4 h-4" /> ก่อนหน้า
                    </Button>
                    <div className="flex items-center justify-center min-w-[32px] font-medium text-slate-700">
                      {currentPage} / {totalPages}
                    </div>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      disabled={currentPage === totalPages}
                      onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                      className="h-8 gap-1 shadow-lg shadow-slate-200/50 text-slate-500"
                    >
                      ถัดไป <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </main>
      </div>
      <PublishDialog articles={publishList} onClose={sent => { setPublishList([]); select(sent, false); }} />
    </AppLayout>
  );
}
