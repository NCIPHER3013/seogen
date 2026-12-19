// ตรวจเว็บ: หน้าผลลัพธ์ ป้อนจากผลตรวจจริง (AuditResult) เท่านั้น
import { Paged } from '@/components/Pager';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2, ChevronDown, Clock, ExternalLink, Gauge, Link2, ListChecks, Smartphone, PenLine, Search, ShieldCheck, Sparkles,
  TrendingUp, XCircle, Zap, FileText,
} from 'lucide-react';
import type { AuditResult } from '@/lib/tools';
import { field, panel, primary, quiet, segment, segmentItem } from '@/lib/ui';
import { Bar, BigGauge, Delta, Donut, Ring, SegBar, Spark } from './charts';
import {
  LEVELS, SEV, SECTIONS, issueTotal, levelHits, longDate, pageLevels, pathOf, rankIssues, ring, shortDate, tone,
  type HistoryEntry, type Level,
} from './model';

const NEW_ARTICLE = '/campaign/new';

export default function ResultView({ result, prev }: { result: AuditResult; prev: HistoryEntry[] }) {
  const [active, setActive] = useState('a-ov');
  const [cmpAt, setCmpAt] = useState<number | null>(prev.length ? prev[prev.length - 1].at : null);
  const [openFix, setOpenFix] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [sevF, setSevF] = useState<'all' | Level>('all');
  const [weak, setWeak] = useState(false);
  const [sort, setSort] = useState<'score' | 'path'>('score');
  const [openRow, setOpenRow] = useState<string | null>(null);

  useEffect(() => {
    const els = SECTIONS.map(([id]) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(es => { const v = es.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setActive(v.target.id); }, { rootMargin: '-20% 0px -65% 0px' });
    els.forEach(e => io.observe(e));
    return () => io.disconnect();
  }, []);

  const total = issueTotal(result);
  const nPages = result.pages.length;
  const weakN = result.pages.filter(p => p.score < 60).length;
  const ranked = useMemo(() => rankIssues(result), [result]);
  const levels = useMemo(() => pageLevels(result), [result]);
  const cmp = prev.find(h => h.at === cmpAt) || null;
  const trend = useMemo(() => {
    if (!prev.length) return [];
    return [...prev.slice(-4).map(h => ({ d: shortDate(h.at), s: h.score })), { d: 'วันนี้', s: result.score }];
  }, [prev, result.score]);
  const passN = result.checks.filter(c => c.ok).length;
  const goodPages = result.pages.filter(p => p.score >= 60).length;
  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  const slow = result.responseMs > 1500;

  const cats = result.categories || [];
  const CAT_ICON: Record<string, ReactNode> = {
    google: <ShieldCheck className="size-4" />, onpage: <Search className="size-4" />, content: <FileText className="size-4" />,
    mobile: <Smartphone className="size-4" />, speed: <Zap className="size-4" />, links: <Link2 className="size-4" />,
  };
  const CAT_TO: Record<string, string> = { google: 'a-chk', onpage: 'a-fix', content: 'a-fix', mobile: 'a-chk', speed: 'a-pages', links: 'a-fix' };
  const rules = result.rules || [];
  const rulesPassed = rules.filter(r => r.passed === r.total).length;
  const site = result.site;
  const robotsText = { ok: 'มี robots.txt และเปิดให้ Google เข้า', missing: 'ไม่พบ robots.txt', blocks: 'robots.txt บล็อกทั้งเว็บ' };

  const dist = useMemo(() => [[0, 39], [40, 59], [60, 79], [80, 100]].map(([lo, hi]) => ({ lo, hi, n: result.pages.filter(p => p.score >= lo && p.score <= hi).length })), [result.pages]);
  const distMax = Math.max(1, ...dist.map(d => d.n));
  const topIssues = ranked.slice().sort((a, b) => b.pages.length - a.pages.length).slice(0, 5);

  const rows = useMemo(() => result.pages.filter(pg =>
    (!weak || pg.score < 60) && (!q.trim() || (pg.title || '').toLowerCase().includes(q.trim().toLowerCase()) || pg.url.toLowerCase().includes(q.trim().toLowerCase())) &&
    (sevF === 'all' || levels.get(pg.url) === sevF),
  ).sort((a, b) => (sort === 'score' ? a.score - b.score : a.url.localeCompare(b.url))), [result.pages, weak, q, sevF, sort, levels]);

  const hasMetrics = result.pages.some(p => p.status !== undefined);
  const cols = hasMetrics ? 8 : 4;
  const heroStats: [string, string, string][] = [
    ['หน้าที่ตรวจ', `${nPages}`, result.skippedPages ? `ยังไม่ได้ตรวจอีก ${result.skippedPages} หน้า` : 'ครบทุกหน้าที่พบ'],
    ['หน้าที่คะแนนต่ำกว่า 60', `${weakN}`, weakN ? 'ควรดูแลก่อน' : 'ไม่มีหน้าที่อ่อน'],
    ['เวลาตอบหน้าแรก', `${(result.responseMs / 1000).toFixed(2)} วิ`, 'เป้าหมายไม่เกิน 1.5 วิ'],
  ];

  return (
    <div className="space-y-5">
      <nav aria-label="ข้ามไปยังหัวข้อ" className="sticky top-0 z-20 -mx-1 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white/90 px-2 py-1.5 shadow-sm backdrop-blur">
        <ul className="flex min-w-max items-center gap-1">
          {SECTIONS.map(([id, t]) => (
            <li key={id}><a href={`#${id}`} onClick={e => { e.preventDefault(); setActive(id); goTo(id); }} aria-current={active === id ? 'true' : undefined} className={`inline-flex h-9 items-center rounded-lg px-3.5 text-sm font-semibold ${ring} ${active === id ? 'bg-[#0C2A1E] text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{t}</a></li>
          ))}
          <li className="ml-auto hidden items-center gap-2 pl-4 text-xs text-slate-500 md:flex"><Clock className="size-3.5" />ตรวจเมื่อสักครู่ · {nPages} หน้า</li>
        </ul>
      </nav>

      {/* 1 ภาพรวม */}
      <section id="a-ov" aria-label="ภาพรวม" className="scroll-mt-20 overflow-hidden rounded-3xl bg-[#0C2A1E] text-white shadow-[0_24px_60px_-30px_rgb(12_42_30/0.8)]">
        <div className="grid gap-px bg-white/10 lg:grid-cols-[22rem_minmax(0,1fr)_21rem]">
          <div className="space-y-4 bg-[#0C2A1E] p-6 sm:p-8">
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-300"><Gauge className="size-4" /> คะแนนสุขภาพเว็บ</p>
            <BigGauge value={result.score} />
            <p className="text-center text-sm text-emerald-100/85">
              {result.score >= 80 ? 'เว็บอยู่ในเกณฑ์ดี รักษามาตรฐานนี้ไว้' : total > 0 ? <>แก้ <b className="text-[#F2A93B]">{Math.min(3, ranked.length)} เรื่องแรก</b> ในหัวข้อ "สิ่งที่ควรแก้ก่อน" เพื่อให้คะแนนขึ้น</> : 'ไม่พบปัญหาในรายการที่ตรวจ'}
            </p>
          </div>

          <div className="space-y-6 bg-[#0C2A1E] p-6 sm:p-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-bold">ปัญหาที่พบ <span className="font-normal text-emerald-100/70">{total} จุดใน {nPages} หน้า</span></h2>
              {cmp && <span className="text-sm text-emerald-100/80">เทียบครั้งก่อน <Delta dark d={total - cmp.issues} goodWhenUp={false} /> จุด</span>}
            </div>
            <SegBar h="h-4" parts={LEVELS.map(l => ({ v: levelHits(result, l), c: SEV[l].hex, l: SEV[l].label }))} />
            <ul className="grid gap-3 sm:grid-cols-3">
              {LEVELS.map(l => (
                <li key={l} className="rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10">
                  <p className="flex items-center gap-2 text-sm text-emerald-100/85"><i className="size-2.5 rounded-full" style={{ background: SEV[l].hex }} />{SEV[l].label} <span className="text-xs text-white/40">{SEV[l].en}</span></p>
                  <b className="mt-1 block text-4xl leading-none">{levelHits(result, l)}</b>
                  <p className="mt-1.5 text-xs text-emerald-100/70">{result.summary.filter(s => s.level === l).length} เรื่อง</p>
                </li>
              ))}
            </ul>
            <div className="grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-3">
              {heroStats.map(([a, b, c]) => <div key={a}><p className="text-xs text-emerald-100/70">{a}</p><b className="text-2xl">{b}</b><p className="text-xs text-white/45">{c}</p></div>)}
            </div>
          </div>

          <div className="space-y-3 bg-[#0C2A1E] p-6 sm:p-8">
            {cmp ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 font-bold"><TrendingUp className="size-4 text-emerald-300" /> เทียบกับครั้งก่อน</h2>
                  <select aria-label="เลือกครั้งที่จะเทียบ" value={cmp.at} onChange={e => setCmpAt(Number(e.target.value))} className="h-8 rounded-lg border border-white/20 bg-white/10 px-2 text-xs text-white focus-visible:outline-2 focus-visible:outline-emerald-400">
                    {[...prev].reverse().map(h => <option key={h.at} value={h.at} className="text-slate-900">{longDate(h.at)}</option>)}
                  </select>
                </div>
                <p className="flex items-baseline gap-2"><b className="text-4xl">{result.score - cmp.score >= 0 ? '+' : '−'}{Math.abs(result.score - cmp.score)}</b><span className="text-sm text-emerald-100/80">คะแนนจาก {cmp.score} → {result.score}</span></p>
                <Spark dark data={trend} />
                <p className="rounded-xl bg-white/[0.06] p-3 text-xs leading-relaxed text-emerald-50/90"><Sparkles className="mr-1 inline size-3.5 text-[#F2A93B]" />เนื้อหารายหน้า {cmp.onPage} → {result.onPage} · สุขภาพเว็บ {cmp.technical} → {result.technical}</p>
              </>
            ) : (
              <>
                <h2 className="flex items-center gap-2 font-bold"><Gauge className="size-4 text-emerald-300" /> คะแนนแยกส่วน</h2>
                {([['เนื้อหารายหน้า', result.onPage], ['สุขภาพเว็บ', result.technical]] as const).map(([n, v]) => (
                  <div key={n}><p className="flex justify-between text-sm"><span className="text-emerald-100/85">{n}</span><b>{v}</b></p><div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{ width: `${v}%`, background: v >= 80 ? '#34D399' : v >= 60 ? '#F2A93B' : '#F87171' }} /></div></div>
                ))}
                <p className="rounded-xl bg-white/[0.06] p-3 text-xs leading-relaxed text-emerald-50/90"><Sparkles className="mr-1 inline size-3.5 text-[#F2A93B]" />นี่คือการตรวจครั้งแรกของเว็บนี้ ครั้งหน้าจะเทียบคะแนนและแสดงแนวโน้มให้</p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* 2 หมวด */}
      <section id="a-cat" aria-label="คะแนนตามหมวด" className="scroll-mt-20">
        <h2 className="mb-3 text-lg font-bold text-[#10231B]">คะแนนตามหมวด <span className="text-sm font-normal text-slate-500">ดูว่าจุดอ่อนอยู่ตรงไหน</span></h2>
        {cats.length === 0 ? (
          <p className={`${panel} p-4 text-sm text-slate-600`}>ผลตรวจครั้งนี้ถูกบันทึกก่อนมีคะแนนแยกหมวด ตรวจใหม่อีกครั้งเพื่อดูคะแนนตามหมวด</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {cats.map(c => (
              <li key={c.id}>
                <button type="button" onClick={() => goTo(CAT_TO[c.id] || 'a-chk')} className={`${panel} block h-full w-full space-y-3 p-4 text-left transition-colors hover:border-emerald-600 ${ring}`}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-[#E6F4EE] text-[#0B8A62]">{CAT_ICON[c.id] || <ListChecks className="size-4" />}</span>
                    <Ring value={c.score} size={52}><span className="text-sm">{c.score}</span></Ring>
                  </span>
                  <span className="block"><b className="block text-[#10231B]">{c.label}</b>{c.note && <span className="text-xs text-slate-500">{c.note}</span>}</span>
                  <span className="flex items-center justify-between gap-2 text-xs text-slate-600"><span>ผ่าน {c.passed} · ไม่ผ่าน {c.failed} ข้อ</span></span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 3 ลำดับแก้ */}
      <section id="a-fix" aria-label="สิ่งที่ควรแก้ก่อน" className={`${panel} scroll-mt-20 overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-5 sm:px-6">
          <div><h2 className="text-lg font-bold text-[#10231B]">สิ่งที่ควรแก้ก่อน</h2><p className="text-sm text-slate-600">เรียงจากเรื่องที่ร้ายแรงและกระทบหลายหน้าที่สุด · กดแต่ละเรื่องเพื่อดูวิธีแก้และหน้าที่โดน</p></div>
          <Link to={NEW_ARTICLE} className={quiet}><PenLine className="size-4" /> ส่งไปสร้างบทความ</Link>
        </div>
        {ranked.length === 0 && <p className="flex items-center gap-2 p-6 text-sm text-emerald-700"><CheckCircle2 className="size-5" /> ไม่พบปัญหาในรายการที่ตรวจ</p>}
        <ol className="divide-y divide-slate-100">
          {ranked.map((i, n) => {
            const open = openFix === i.title;
            const share = nPages ? Math.round((i.pages.length / nPages) * 100) : 0;
            return (
              <li key={i.title}>
                <button type="button" aria-expanded={open} onClick={() => setOpenFix(open ? null : i.title)} className={`flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-slate-50 sm:px-6 ${ring}`}>
                  <span className="hidden w-5 text-sm text-slate-400 sm:block">{n + 1}</span>
                  <i className={`size-2.5 shrink-0 rounded-full ${SEV[i.level].dot}`} />
                  <span className="min-w-0 flex-1"><b className="block truncate font-semibold text-[#10231B]">{i.title}</b><span className="text-xs text-slate-500">{i.pages.length} หน้า</span></span>
                  <span className="hidden flex-wrap items-center justify-end gap-1.5 md:flex">
                    <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${SEV[i.level].chip}`}>{SEV[i.level].label}</span>
                    <span className="rounded-full bg-[#E6F4EE] px-2 py-0.5 text-xs font-semibold text-emerald-800">กระทบ {share}% ของหน้า</span>
                  </span>
                  <ChevronDown className={`size-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
                </button>
                {open && (
                  <div className="grid gap-5 border-t border-dashed border-slate-200 bg-slate-50/70 px-5 py-4 text-sm sm:px-6 lg:grid-cols-[1fr_minmax(0,1fr)]">
                    <div><p className="mb-1 font-bold text-slate-800">วิธีแก้</p><p className="rounded-lg bg-[#E6F4EE] p-3 text-emerald-950">{i.fix}</p></div>
                    <div className="space-y-2">
                      <p className="font-bold text-slate-800">หน้าที่ได้รับผลกระทบ</p>
                      <ul className="max-h-48 space-y-1 overflow-y-auto">
                        {i.pages.slice(0, 12).map(url => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 break-all text-emerald-800 hover:underline">{pathOf(url)} <ExternalLink className="size-3.5 shrink-0" /></a></li>)}
                      </ul>
                      {i.pages.length > 12 && <p className="text-xs text-slate-500">และอีก {i.pages.length - 12} หน้า (ดูครบในหัวข้อ "รายหน้า")</p>}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {/* 4 แนวโน้ม + การกระจาย */}
      <section id="a-trend" aria-label="แนวโน้มและการกระจาย" className="scroll-mt-20">
        <h2 className="mb-3 text-lg font-bold text-[#10231B]">แนวโน้มและการกระจาย</h2>
        <div className={`grid gap-5 md:grid-cols-2 ${trend.length ? 'xl:grid-cols-4' : 'xl:grid-cols-3'}`}>
          {trend.length > 0 && (
            <div className={`${panel} space-y-4 p-5`}>
              <div><h3 className="font-bold text-[#10231B]">คะแนนทุกครั้งที่ตรวจ</h3><p className="text-xs text-slate-500">เฉพาะเว็บนี้ ที่ตรวจจากเบราว์เซอร์นี้</p></div>
              <Spark data={trend} w={300} h={120} />
            </div>
          )}
          <div className={`${panel} space-y-4 p-5`}>
            <div><h3 className="font-bold text-[#10231B]">คะแนนของแต่ละหน้ากระจายอย่างไร</h3><p className="text-xs text-slate-500">จำนวนหน้าในแต่ละช่วงคะแนน</p></div>
            <svg viewBox="0 0 300 130" className="w-full" role="img" aria-label={dist.map(d => `${d.lo}-${d.hi}: ${d.n} หน้า`).join(', ')}>
              {dist.map((d, i) => { const bh = (d.n / distMax) * 80, x = 14 + i * 71; return (
                <g key={d.lo}>
                  <rect x={x} y={100 - bh} width="52" height={Math.max(bh, 2)} rx="6" fill={tone(d.lo + 5)} opacity={d.n ? 0.9 : 0.25} />
                  {d.n > 0 && <text x={x + 26} y={95 - bh} textAnchor="middle" fontSize="11" fontWeight="700" fill="#10231B">{d.n}</text>}
                  <text x={x + 26} y="116" textAnchor="middle" fontSize="9" fill="#64748B">{d.lo}-{d.hi}</text>
                </g>
              ); })}
              <line x1="0" x2="300" y1="100" y2="100" stroke="#E2E8F0" />
            </svg>
          </div>
          <div className={`${panel} space-y-4 p-5`}>
            <div><h3 className="font-bold text-[#10231B]">ปัญหาแยกตามความร้ายแรง</h3><p className="text-xs text-slate-500">สัดส่วนจุดที่ควรแก้ทั้งหมด {total} จุด</p></div>
            <div className="flex items-center gap-5">
              <Donut size={124} parts={LEVELS.map(l => ({ v: levelHits(result, l), c: SEV[l].hex, l: SEV[l].label }))} centre={<><b className="block text-2xl text-[#10231B]">{total}</b><span className="text-[10px] text-slate-500">จุด</span></>} />
              <ul className="min-w-0 flex-1 space-y-1.5 text-xs">
                {LEVELS.map(l => <li key={l} className="flex items-center gap-2"><i className="size-2.5 shrink-0 rounded-sm" style={{ background: SEV[l].hex }} /><span className="min-w-0 flex-1 truncate text-slate-700">{SEV[l].label}</span><b className="text-slate-900">{levelHits(result, l)}</b></li>)}
              </ul>
            </div>
          </div>
          <div className={`${panel} space-y-4 p-5`}>
            <div><h3 className="font-bold text-[#10231B]">เรื่องที่เจอบ่อยที่สุด</h3><p className="text-xs text-slate-500">จำนวนหน้าที่เจอปัญหานั้น</p></div>
            {topIssues.length === 0 ? <p className="text-sm text-slate-500">ไม่พบปัญหา</p> : (
              <ul className="space-y-3">
                {topIssues.map(i => (
                  <li key={i.title} className="text-xs"><p className="flex justify-between gap-2"><span className="truncate text-slate-700">{i.title}</span><b className="shrink-0 text-slate-900">{i.pages.length}</b></p>
                    <span className="mt-1 block h-2 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full" style={{ width: `${nPages ? (i.pages.length / nPages) * 100 : 0}%`, background: SEV[i.level].hex }} /></span></li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* 5 เช็กลิสต์ */}
      <section id="a-chk" aria-label="เช็กลิสต์" className={`${panel} scroll-mt-20 space-y-5 p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#10231B]"><ListChecks className="size-5 text-[#0B8A62]" /> เช็กลิสต์ตามกฎที่ตรวจ</h2>
          {rules.length > 0 && <div className="flex min-w-56 items-center gap-3 text-sm"><span className="font-semibold text-slate-700">ผ่านครบทุกหน้า {rulesPassed} จาก {rules.length} ข้อ</span><span className="w-32"><SegBar parts={[{ v: rulesPassed, c: '#0B8A62', l: 'ผ่าน' }, { v: rules.length - rulesPassed, c: '#EF4444', l: 'ไม่ผ่าน' }]} h="h-2.5" /></span></div>}
        </div>
        {site && (
          <div className="rounded-2xl bg-[#E6F4EE] p-4">
            <p className="mb-2 text-sm font-bold text-[#10231B]">ข้อมูลระดับเว็บ</p>
            <ul className="grid gap-2 text-sm sm:grid-cols-3">
              {([[site.robots === 'ok', robotsText[site.robots]], [site.sitemap, site.sitemap ? 'พบ sitemap.xml' : 'ไม่พบ sitemap.xml'], [site.https, site.https ? 'ใช้ HTTPS' : 'ไม่ได้ใช้ HTTPS']] as [boolean, string][]).map(([ok, t]) => (
                <li key={t} className="flex items-center gap-2 text-slate-800">{ok ? <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-label="ผ่าน" /> : <XCircle className="size-4 shrink-0 text-red-600" aria-label="ไม่ผ่าน" />}{t}</li>
              ))}
            </ul>
          </div>
        )}
        {rules.length > 0 ? cats.map(c => {
          const mine = rules.filter(r => r.category === c.id).sort((a, b) => Number(a.passed === a.total) - Number(b.passed === b.total));
          return mine.length ? (
            <div key={c.id}>
              <h3 className="mb-2 text-sm font-bold text-slate-800">{c.label}{c.note && <span className="ml-2 text-xs font-normal text-slate-500">{c.note}</span>}</h3>
              <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {mine.map(r => { const ok = r.passed === r.total; return (
                  <li key={r.id} className={`flex items-start gap-3 rounded-xl border p-3.5 text-sm ${ok ? 'border-slate-200 bg-white' : 'border-red-200 bg-red-50/50'}`}>
                    {ok ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-label="ผ่าน" /> : <XCircle className="mt-0.5 size-5 shrink-0 text-red-600" aria-label="ไม่ผ่าน" />}
                    <span><b className="block font-semibold text-slate-800">{r.title}</b><span className="text-xs text-slate-500">{r.scope === 'site' ? (ok ? 'ผ่าน' : 'ไม่ผ่าน') : `ผ่าน ${r.passed} จาก ${r.total} หน้า`}</span></span>
                  </li>
                ); })}
              </ul>
            </div>
          ) : null;
        }) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {[...result.checks].sort((a, b) => Number(a.ok) - Number(b.ok)).map(c => (
              <li key={c.label} className={`flex items-start gap-3 rounded-xl border p-3.5 text-sm ${c.ok ? 'border-slate-200 bg-white' : 'border-red-200 bg-red-50/50'}`}>
                {c.ok ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-label="ผ่าน" /> : <XCircle className="mt-0.5 size-5 shrink-0 text-red-600" aria-label="ไม่ผ่าน" />}
                <span><b className="block font-semibold text-slate-800">{c.label}</b><span className="text-xs text-slate-500">{c.detail}</span></span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-slate-500">ความเร็วและขนาดหน้าวัดจากเซิร์ฟเวอร์ของเรา ไม่ใช่คะแนน Google PageSpeed · HTML หน้าแรก {result.htmlKb} KB ตอบใน {(result.responseMs / 1000).toFixed(2)} วินาที</p>
      </section>

      {/* 6 รายหน้า */}
      <section id="a-pages" aria-label="รายหน้า" className={`${panel} scroll-mt-20 overflow-hidden`}>
        <div className="space-y-3 border-b border-slate-100 p-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[#10231B]">คะแนนรายหน้า <span className="text-sm font-normal text-slate-500">{rows.length} จาก {nPages} หน้า · ลิงก์ {result.checkedLinks}{result.skippedPages ? ` · ยังไม่ได้ตรวจ ${result.skippedPages} หน้า` : ''}</span></h2>
            {(q || sevF !== 'all' || weak) && <button type="button" onClick={() => { setQ(''); setSevF('all'); setWeak(false); }} className="text-sm font-semibold text-emerald-800 hover:underline">ล้างตัวกรอง</button>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-48 flex-1"><Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><input aria-label="ค้นหาหน้า" className={`${field} !h-9 !pl-8`} placeholder="ค้นหาชื่อหรือที่อยู่หน้า" value={q} onChange={e => setQ(e.target.value)} /></div>
            <div className={segment} role="group" aria-label="กรองตามระดับ">
              {(['all', ...LEVELS] as const).map(s => <button key={s} type="button" aria-pressed={sevF === s} onClick={() => setSevF(s)} className={segmentItem(sevF === s)}>{s === 'all' ? 'ทุกระดับ' : SEV[s].label}</button>)}
            </div>
            <label className="flex h-9 items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={weak} onChange={e => setWeak(e.target.checked)} className="size-4 accent-[#0B8A62]" />ต่ำกว่า 60</label>
            <select aria-label="เรียงลำดับ" value={sort} onChange={e => setSort(e.target.value as 'score' | 'path')} className={`${field} !h-9 !w-auto`}><option value="score">คะแนนต่ำสุดก่อน</option><option value="path">เรียงตามที่อยู่</option></select>
          </div>
        </div>
        <Paged items={rows} resetKey={`${q}|${sevF}|${weak}|${sort}`} pagerClass="border-t border-slate-100">{page => (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[48rem] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500"><tr>
              <th className="px-6 py-2.5 font-semibold">หน้า</th><th className="w-56 px-3 py-2.5 font-semibold">คะแนน</th>{hasMetrics && <><th className="px-3 py-2.5 font-semibold">สถานะ</th><th className="px-3 py-2.5 font-semibold" title="วัดจากเซิร์ฟเวอร์เรา">ความเร็ว (ms)</th><th className="px-3 py-2.5 font-semibold">ขนาด (KB)</th><th className="px-3 py-2.5 font-semibold">คำ</th></>}<th className="px-3 py-2.5 font-semibold">ปัญหา</th><th className="w-10 px-3" />
            </tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={cols} className="px-6 py-14 text-center text-slate-500">ไม่พบหน้าที่ตรงเงื่อนไข ลองล้างตัวกรอง</td></tr>}
              {page.map(pg => {
                const open = openRow === pg.url, lv = levels.get(pg.url);
                return [
                  <tr key={pg.url} className={`cursor-pointer border-t border-slate-100 ${open ? 'bg-[#E6F4EE]/60' : 'hover:bg-slate-50/70'}`} onClick={() => setOpenRow(open ? null : pg.url)}>
                    <td className="max-w-md px-6 py-3"><button type="button" aria-expanded={open} className={`block max-w-full text-left ${ring}`} onClick={e => { e.stopPropagation(); setOpenRow(open ? null : pg.url); }}><b className="block truncate font-medium text-[#10231B]">{pg.title || 'ไม่มี title'}</b><code className="block truncate text-xs text-slate-500">{pathOf(pg.url)}</code></button></td>
                    <td className="px-3 py-3"><span className="flex items-center gap-2"><b className="w-7 text-right" style={{ color: tone(pg.score) }}>{pg.score}</b><span className="flex-1"><Bar value={pg.score} h="h-2" /></span></span></td>
                    {hasMetrics && <>
                      <td className="px-3 py-3 text-xs"><span className={pg.status === 200 ? 'text-emerald-700' : 'font-bold text-red-600'}>{pg.status ?? '—'}</span></td>
                      <td className="px-3 py-3 text-xs" style={{ color: pg.ms === undefined ? undefined : pg.ms > 1500 ? '#DC2626' : pg.ms > 800 ? '#B7791F' : undefined }}>{pg.ms ?? '—'}</td>
                      <td className="px-3 py-3 text-xs" style={{ color: pg.kb !== undefined && pg.kb > 500 ? '#DC2626' : undefined }}>{pg.kb ?? '—'}</td>
                      <td className="px-3 py-3 text-xs" style={{ color: pg.words !== undefined && pg.words < 200 ? '#B7791F' : undefined }}>{pg.words ?? '—'}</td>
                    </>}
                    <td className="px-3 py-3"><span className="flex items-center gap-2">{lv && <span className={`inline-flex h-6 items-center rounded-full border px-2 text-xs font-bold ${SEV[lv].chip}`}>{SEV[lv].label}</span>}<span className="text-xs text-slate-500">{pg.issues.length} ข้อ</span></span></td>
                    <td className="px-3 py-3"><ChevronDown className={`size-4 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} /></td>
                  </tr>,
                  open && (
                    <tr key={`${pg.url}-d`} className="bg-slate-50/70">
                      <td colSpan={cols} className="px-6 py-4">
                        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_16rem]">
                          {pg.issues.length === 0 ? <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 className="size-4" /> ไม่พบปัญหาในหน้านี้</p> : (
                            <ul className="grid gap-2 md:grid-cols-2">{pg.issues.map((t, i) => <li key={i} className="break-all rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-700">{t}</li>)}</ul>
                          )}
                          <div className="space-y-2 text-sm">
                            <a href={pg.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline">เปิดหน้านี้ <ExternalLink className="size-3.5" /></a>
                            <Link to={NEW_ARTICLE} className={`${primary} w-full`}><PenLine className="size-4" /> ส่งไปสร้างบทความ</Link>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ),
                ];
              })}
            </tbody>
          </table>
        </div>
        )}</Paged>
      </section>
    </div>
  );
}
