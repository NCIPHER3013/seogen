import React, { useEffect, useState } from 'react';
import Mascot from '@/components/Mascot';
import { Map, Plus, FileText, Sparkles, Activity, ArrowRight, BarChart3, CheckCircle2, Circle, Clock } from 'lucide-react';
import { supabase, currentUser } from '@/lib/supabase';
import { useNavigate, Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui/button';
import DotGrid from '@/components/DotGrid';
import TiltCard from '@/components/TiltCard';
import { CountUp, SpotlightCard, Reveal, StarBorder, ShinyText, Magnet } from '@/components/ReactBitsKit';
import { fetchArticleList, Article } from '@/lib/articles';
import { inProject, useProject } from '@/lib/project';
import { listSites } from '@/lib/wordpress';
import { useBrandReady } from '@/components/ProjectFlow';
import AppLayout from '@/components/AppLayout';

export default function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const { project } = useProject();
  const brandReady = useBrandReady();
  const hasSite = !!project.site_id;
  const [recent, setRecent] = useState<Article[]>([]);
  const [stats, setStats] = useState({ total: 0, completed: 0, published: 0 });

  useEffect(() => {
    currentUser().then(({ data: { user }, error }) => {
      if (user) {
        setUser(user);
        loadStats(user.id);
      } else {
        navigate('/');
      }
    }).catch(() => {});

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        navigate('/');
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const loadStats = async (uid: string) => {
    try {
      const dbArticles = await fetchArticleList(uid);
      let localArticles: Article[] = [];
      // บทความเก่าในเครื่องเป็นของโปรเจ็กต์แรก
      const localData = project.is_default ? localStorage.getItem(`campaign_config_${uid}_generatedArticles`) : null;
      if (localData) {
        const parsed = JSON.parse(localData);
        if (Array.isArray(parsed)) {
          localArticles = parsed.map((a: any) => ({
            id: a.id,
            user_id: '',
            title: a.title,
            content: a.content,
            status: 'Completed' as const,
            seo_score: 0,
            created_at: a.date ? new Date(a.date).toISOString() : new Date().toISOString(),
            updated_at: new Date().toISOString()
          }));
        }
      }

      const merged = dbArticles.filter(a => inProject(a.campaign_id, project));
      localArticles.forEach(la => {
        if (!merged.find(da => da.id === la.id)) {
          merged.push(la);
        }
      });

      setRecent([...merged].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).slice(0, 5));
      setStats({
        total: merged.length,
        completed: merged.filter(a => a.status === 'Completed' || a.status === 'Published').length,
        published: merged.filter(a => a.status === 'Published').length
      });
    } catch (e) {
      console.error('Failed to load stats', e);
    }
  };

  const name = user?.email?.split('@')[0] || 'คุณ';
  const steps = [
    { done: !!brandReady, label: 'ใส่ข้อมูลธุรกิจ', to: '/knowledge' },
    { done: hasSite, label: 'เชื่อมเว็บไซต์', to: '/sites' },
    { done: false, optional: true, label: 'ตรวจสุขภาพเว็บ', to: '/audit' },
    { done: stats.total > 0, label: 'วางแผนและเขียนบทความแรก', to: '/topical-map' },
    { done: stats.published > 0, label: 'เผยแพร่บทความ', to: '/articles' },
  ].filter(x => !x.optional);
  const nextStep = steps.find(x => !x.done);
  const doneCount = steps.filter(x => x.done).length;
  const fmt = (d: string) => new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });

  return (
    <AppLayout user={user}>
      <div className="w-full relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Hero */}
        <section className="lg:col-span-8 relative overflow-hidden rounded-2xl bg-[#0B8A62] text-white p-8 sm:p-10">
          <div className="absolute inset-0"><DotGrid dotSize={3} gap={22} baseColor="#2f9f7a" activeColor="#ffffff" proximity={120} tension={0} clickShock={false} glow={0.3} /></div>
          <Mascot pose="pompom" className="absolute bottom-2 right-3 hidden w-48 xl:block" />
          <div className="relative pointer-events-none [&_a]:pointer-events-auto">
          <p className="text-sm font-medium text-white/80 mb-3">สวัสดี {name}</p>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight leading-[1.25] mb-4 max-w-xl">
            {project.name}
          </h1>
          <p className="text-base text-white/85 mb-7 max-w-lg">{nextStep ? `ขั้นต่อไป: ${nextStep.label}` : 'ตั้งค่าครบแล้ว เขียนและเผยแพร่ต่อได้เลย'}</p>
          <div className="flex flex-wrap gap-3">
            <Magnet><StarBorder color="#ffffff"><Link to={nextStep?.to || '/campaign/new'} className="inline-flex h-12 w-52 items-center justify-center gap-2 rounded-[0.6rem] bg-white px-6 text-base font-semibold text-[#0B6B4C] hover:bg-[#E6F4EE] transition-colors">
              <Plus className="size-5" /> <span className="rb-shiny [--shine-base:#0B6B4C] [--shine-hi:#34d399]">{nextStep ? 'ทำขั้นต่อไป' : 'เขียนบทความ'}</span>
            </Link></StarBorder></Magnet>
            <Link to="/articles" className="inline-flex h-12 w-52 items-center justify-center gap-2 rounded-lg px-5 text-base font-semibold text-white border border-white/40 hover:bg-white/10 transition-colors">
              ดูบทความทั้งหมด <ArrowRight className="size-4" />
            </Link>
          </div>
          </div>
        </section>

        {/* สถิติ */}
        <section className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-5" aria-label="สถิติ">
          {[
            { label: 'บทความทั้งหมด', value: stats.total, icon: BarChart3, tone: 'bg-[#E6F4EE] text-[#0B6B4C]' },
            { label: 'สร้างสำเร็จ', value: stats.completed, icon: CheckCircle2, tone: 'bg-[#E6F4EE] text-[#0B6B4C]' },
          ].map(c => (
            <TiltCard key={c.label} max={5} className="plate rounded-3xl p-4 sm:p-6 flex items-center justify-between gap-2">
              <div>
                <p className="whitespace-nowrap text-xs sm:text-sm font-medium text-slate-500">{c.label}</p>
                <p className="mt-1 text-4xl sm:text-5xl font-heading font-bold text-slate-900"><CountUp to={c.value} /></p>
              </div>
              <span className={`size-10 sm:size-12 shrink-0 rounded-2xl flex items-center justify-center ${c.tone}`}><c.icon className="size-5" /></span>
            </TiltCard>
          ))}
        </section>

        {/* ทางลัด */}
        {[
          { to: '/campaign/new', icon: Plus, title: 'สร้างบทความ', desc: 'ใส่คีย์เวิร์ดแล้วเขียนเป็นชุด', grad: 'bg-[#E6F4EE] text-[#0B6B4C]' },
          { to: '/articles', icon: FileText, title: 'บทความของฉัน', desc: 'ดู แก้ไข และส่งออก Word', grad: 'bg-[#E6F4EE] text-[#0B6B4C]' },
          { to: '/topical-map', icon: Map, title: 'Topical Map', desc: 'วางแผนหัวข้อทั้งเว็บไซต์', grad: 'bg-[#E6F4EE] text-[#0B6B4C]' },
        ].map(t => (
          <SpotlightCard as={Link} key={t.to} to={t.to} glow="rgb(11 138 98 / 0.14)" className="lg:col-span-4 plate rounded-3xl p-5 flex items-center gap-4 group hover:-translate-y-1 transition-transform">
            <span className={`size-14 shrink-0 rounded-xl flex items-center justify-center ${t.grad}`}>
              <t.icon className="size-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-heading text-lg font-semibold text-slate-900">{t.title}</span>
              <span className="block text-sm text-slate-500 truncate">{t.desc}</span>
            </span>
            <ArrowRight className="size-5 text-slate-300 group-hover:text-emerald-600 group-hover:translate-x-1 transition" />
          </SpotlightCard>
        ))}

        {/* บทความล่าสุด */}
        <section className="lg:col-span-8 plate rounded-3xl p-6 sm:p-8">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-heading text-xl font-bold text-slate-900">บทความล่าสุด</h2>
              <p className="text-sm text-slate-500 mt-0.5">5 รายการล่าสุดที่ AI สร้างให้คุณ</p>
            </div>
            <Link to="/articles" className={buttonVariants({ variant: 'outline', className: 'shrink-0' })}>ดูทั้งหมด <ArrowRight className="size-4" /></Link>
          </div>
          {recent.length === 0 ? (
            <div className="well rounded-2xl text-center py-12 px-4">
              <Mascot pose="think" className="mx-auto mb-3 h-32" />
              <h3 className="text-lg font-semibold text-slate-900 mb-1">ยังไม่มีบทความ</h3>
              <p className="text-slate-500 mb-6">เพิ่มคีย์เวิร์ดในหน้าสร้างบทความเพื่อให้ AI เริ่มร่าง</p>
              <Link to="/campaign/new" className={buttonVariants({ size: 'lg' })}><Plus className="size-5" /> ไปสร้างบทความ</Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recent.map((a, i) => (
                <Reveal as="li" key={a.id} delay={i * 0.07}>
                  <Link to={`/article/${a.id}`} className="flex items-center gap-4 py-3.5 px-2 -mx-2 rounded-xl hover:bg-slate-50 transition-colors group">
                    <span className="size-10 shrink-0 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center"><FileText className="size-4" /></span>
                    <span className="min-w-0 flex-1 font-medium text-slate-900 truncate">{a.title || 'ไม่มีชื่อ'}</span>
                    <span className="hidden sm:flex items-center gap-1.5 text-sm text-slate-400 shrink-0"><Clock className="size-3.5" />{fmt(a.created_at)}</span>
                    <ArrowRight className="size-4 text-slate-300 group-hover:text-emerald-600 transition" />
                  </Link>
                </Reveal>
              ))}
            </ul>
          )}
        </section>

        {/* เริ่มต้นใช้งาน */}
        <section className="lg:col-span-4 plate rounded-3xl p-6 sm:p-8">
          <div className="flex items-baseline justify-between mb-1">
            <h2 className="font-heading text-xl font-bold text-slate-900">เริ่มต้นใช้งาน</h2>
            <span className="text-sm font-semibold text-emerald-700">{doneCount}/{steps.length}</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden mb-5">
            <div className="h-full rounded-full bg-[#0B8A62] transition-all duration-700" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
          </div>
          <ul className="space-y-1">
            {steps.map(x => (
              <li key={x.label}>
                <Link to={x.to} className="flex items-center gap-3 py-2.5 px-2 -mx-2 rounded-xl hover:bg-slate-50 transition-colors">
                  {x.done ? <CheckCircle2 className="size-5 text-emerald-600 shrink-0" /> : <Circle className="size-5 text-slate-300 shrink-0" />}
                  <span className={`text-sm ${x.done ? 'text-slate-400 line-through' : 'text-slate-700 font-medium'}`}>{x.label}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Mascot pose="welcome" className="mx-auto mt-4 h-36" />
        </section>
      </div>
    </AppLayout>
  );
}
