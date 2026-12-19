// แท็บ "คำที่ติดตาม": จัดเป็นบันไดตามอันดับใน Google (ข้อมูลอันดับมาจากไฟล์ Search Console ที่นำเข้าเท่านั้น)
import { Paged } from '@/components/Pager';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Loader2, Network, Search, X } from 'lucide-react';
import Mascot from '@/components/Mascot';
import { findClash, type Known } from '@/lib/keywordMatch';
import { primary } from '@/lib/ui';
import type { Tracked, TrackedApi } from './model';
import { BTN, BTN2, Basket, CARD, IntentBadge, SideCard, SkipClash, Tick, ring } from './parts';

const ROW = 'grid grid-cols-[1.5rem_3.5rem_minmax(0,1fr)_2rem] @2xl:grid-cols-[1.5rem_3.5rem_minmax(0,1fr)_12rem_2rem] items-center gap-x-4';
const SRC: Record<string, string> = { ai: 'จาก AI', gsc: 'จาก Search Console', own: 'พิมพ์เอง', profile: 'จากข้อมูลธุรกิจ' };

export default function Ladder({ t, known, busy, goFind, sendArticles, goTopical }: {
  t: TrackedApi; known: Known[]; busy: boolean; goFind: () => void;
  sendArticles: (words: string[], skipClash: boolean, extra: Tracked[]) => Promise<void>;
  goTopical: (words: string[]) => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const [skip, setSkip] = useState(true);
  const clashOf = (w: string) => findClash(w, known);
  const bands: { id: string; title: string; hint: string; dot: string; of: (i: Tracked) => boolean }[] = [
    { id: 'a', title: 'ใกล้หน้าแรก', hint: 'อันดับ 10 หรือดีกว่า · ดันอีกนิดก็ขึ้นหน้าแรก', dot: 'bg-emerald-500', of: i => i.pos !== undefined && i.pos <= 10 },
    { id: 'b', title: 'หน้าสอง', hint: 'อันดับ 11–20 · เขียนเสริมให้ขึ้น', dot: 'bg-amber-400', of: i => i.pos !== undefined && i.pos > 10 },
    { id: 'c', title: 'ยังไม่มีข้อมูลอันดับ', hint: 'นำเข้า Queries.csv จาก Search Console เพื่อดูอันดับจริง', dot: 'bg-slate-300', of: i => i.pos === undefined },
  ];
  const dup = picked.filter(w => clashOf(w)).length;

  if (!t.items.length) {
    return (
      <div className={`${CARD} flex flex-col items-center gap-2 px-6 py-20 text-center`}>
        <Mascot pose="think" className="w-20" />
        <h2 className="text-lg font-bold text-[#10231B]">ยังไม่มีคำที่ติดตาม</h2>
        <p className="max-w-md text-sm text-slate-500">คำที่เลือกจากการค้นหาจะมารวมกันที่นี่ แล้วจัดตามอันดับให้เห็นว่าคำไหนใกล้หน้าแรก</p>
        <button className={`${primary} mt-3 !rounded-full`} onClick={goFind}><Search className="size-4" />ไปค้นหาคำแรก</button>
      </div>
    );
  }
  const near = t.items.filter(i => i.pos !== undefined && i.pos <= 10).length;
  const second = t.items.filter(i => i.pos !== undefined && i.pos > 10).length;
  const nSent = t.items.filter(i => i.sent).length;
  const sendPicked = async () => { await sendArticles(picked, skip, t.items.filter(i => picked.includes(i.word))); setPicked([]); };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { k: 'ทั้งหมด', v: t.items.length, c: 'text-[#10231B]', bar: 'bg-slate-300' },
          { k: 'ใกล้หน้าแรก', v: near, c: 'text-emerald-700', bar: 'bg-emerald-500' },
          { k: 'หน้าสอง', v: second, c: 'text-amber-700', bar: 'bg-amber-400' },
          { k: 'ส่งไปสร้างบทความแล้ว', v: nSent, c: 'text-[#10231B]', bar: 'bg-[#0B8A62]' },
        ].map(s => (
          <div key={s.k} className={`${CARD} relative overflow-hidden p-4`}>
            <span aria-hidden className={`absolute inset-x-0 top-0 h-1 ${s.bar}`} />
            <p className="text-sm text-slate-500">{s.k}</p>
            <p className={`mt-1 text-3xl font-bold tabular-nums ${s.c}`}>{s.v}<span className="ml-1 text-sm font-normal text-slate-400">คำ</span></p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 pb-28 lg:grid-cols-[minmax(0,1fr)_22rem] lg:pb-8">
        <div className="min-w-0 space-y-7">
          {t.sent !== null && (
            <p className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#E6F4EE] px-4 py-3 text-sm text-emerald-900" role="status"><Check className="size-4" />ส่ง {t.sent} คำไปสร้างบทความแล้ว (ยังไม่เริ่มเขียน)<Link to="/campaign/new" className="ml-auto font-semibold underline">ไปสร้างบทความ →</Link><button aria-label="ปิด" onClick={() => t.setSent(null)}><X className="size-4" /></button></p>
          )}
          <div className="@container space-y-7">
            <Paged items={bands.flatMap(b => t.items.filter(b.of).sort((a, z) => (a.pos ?? 99) - (z.pos ?? 99)))} pagerClass="!px-0">{rows => <>{bands.map(b => {
              const list = rows.filter(b.of);
              if (!list.length) return null;
              return (
                <section key={b.id} aria-label={b.title}>
                  <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 px-1">
                    <span className={`size-2.5 rounded-full ${b.dot}`} aria-hidden />
                    <h2 className="text-lg font-semibold text-[#10231B]">{b.title}</h2>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-600">{t.items.filter(b.of).length}</span>
                    <p className="text-sm text-slate-400">{b.hint}</p>
                  </div>
                  <ul className="space-y-3">
                    {list.map(r => {
                      const on = picked.includes(r.word);
                      const clash = clashOf(r.word);
                      const chip = r.pos === undefined ? 'bg-slate-50 text-slate-400' : r.pos <= 10 ? 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200' : 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200';
                      return (
                        <li key={r.word} className={`${ROW} min-h-[72px] rounded-2xl px-4 py-3 ring-1 transition duration-150 hover:-translate-y-px hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none ${on ? 'bg-[#F0F9F4] ring-emerald-300' : 'bg-white ring-slate-200'}`}>
                          <button className={`rounded-md ${ring}`} role="checkbox" aria-checked={on} aria-label={`เลือก ${r.word}`} onClick={() => setPicked(p => (p.includes(r.word) ? p.filter(x => x !== r.word) : [...p, r.word]))}>{r.sent ? <Check className="size-5 text-emerald-700" /> : <Tick on={on} />}</button>
                          <div className={`flex h-12 w-14 flex-col items-center justify-center rounded-xl ${chip}`} title={r.pos !== undefined ? `อันดับเฉลี่ย ${r.pos.toFixed(1)}` : 'ยังไม่มีอันดับ'}>
                            <span className="text-[10px] leading-none opacity-70">อันดับ</span>
                            <span className="text-base font-bold leading-tight tabular-nums">{r.pos !== undefined ? r.pos.toFixed(1) : '—'}</span>
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[15px] font-semibold text-[#10231B]">{r.word}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                              <IntentBadge intent={r.intent} />
                              <span className="text-xs text-slate-400">{SRC[r.src] ?? ''}</span>
                              {clash && <Link to={`/article/${clash.article.id}`} className="text-xs font-medium text-amber-700 underline">{clash.kind === 'same' ? 'เขียนไว้แล้ว' : 'มีบทความใกล้เคียง'}</Link>}
                              {r.sent && <Link to="/campaign/new" className="text-xs font-medium text-emerald-800 underline">ส่งไปสร้างบทความแล้ว</Link>}
                            </div>
                          </div>
                          {r.pos !== undefined ? (
                            <div className="hidden @2xl:block" title={`อันดับ ${r.pos.toFixed(1)} · เห็น ${r.imp ?? 0} · คลิก ${r.clicks ?? 0}`}>
                              <div className="flex justify-between text-xs text-slate-500"><span>เห็น {(r.imp ?? 0).toLocaleString()}</span><span>คลิก {(r.clicks ?? 0).toLocaleString()}</span></div>
                              <span className="relative mt-2 block h-1.5 rounded-full bg-slate-100"><span className="absolute inset-y-0 left-0 w-[31%] rounded-l-full bg-emerald-100" /><span className={`absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow ${r.pos <= 10 ? 'bg-[#0B8A62]' : 'bg-slate-400'}`} style={{ left: `${(Math.min(r.pos, 30) - 1) / 29 * 100}%` }} /></span>
                            </div>
                          ) : <span className="hidden text-xs text-slate-400 @2xl:block">ยังไม่มีข้อมูลอันดับ</span>}
                          <button className={`grid size-8 place-items-center rounded-full text-slate-300 hover:bg-slate-100 hover:text-slate-700 ${ring}`} aria-label={`เอา ${r.word} ออก`} onClick={() => { t.remove(r.word); setPicked(p => p.filter(x => x !== r.word)); }}><X className="size-4" /></button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}</>}</Paged>
          </div>
        </div>

        <aside className="min-w-0 space-y-4 lg:sticky lg:top-6 lg:self-start" aria-label="แผงข้าง">
          <Basket words={picked} onRemove={w => setPicked(p => p.filter(x => x !== w))} onClear={() => setPicked([])}
            empty="ติ๊กคำทางซ้ายเพื่อส่งไปสร้างบทความหรือ Topical Map ทีละหลายคำ" extra={<SkipClash n={dup} on={skip} set={setSkip} />}>
            <button className={BTN} disabled={!picked.length || busy} onClick={sendPicked}>{busy && <Loader2 className="size-4 animate-spin" />}ส่งไปสร้างบทความ<ArrowRight className="size-4" /></button>
            <button className={BTN2} disabled={!picked.length} onClick={() => goTopical(picked)}><Network className="size-4" />ส่งไป Topical Map</button>
          </Basket>
          <SideCard title="ขั้นต่อไป (เลือกทำเมื่อพร้อม)">
            <ul className="space-y-1 text-sm">
              <li><button onClick={goFind} className={`w-full rounded-lg px-2 py-2 text-left text-emerald-800 hover:bg-[#E6F4EE] ${ring}`}>← ค้นหาคำเพิ่ม</button></li>
              <li><Link to="/topical-map" className="block rounded-lg px-2 py-2 text-emerald-800 hover:bg-[#E6F4EE]">ดู Topical Map</Link></li>
              <li><Link to="/campaign/new" className="block rounded-lg px-2 py-2 text-emerald-800 hover:bg-[#E6F4EE]">ไปสร้างบทความ →</Link></li>
            </ul>
          </SideCard>
        </aside>

        {picked.length > 0 && (
          <div className="max-md:!bottom-16 md:max-lg:!left-[5.25rem] fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 shadow-[0_-8px_24px_-16px_rgb(0_0_0/0.3)] backdrop-blur lg:hidden">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 sm:px-6">
              <span className="font-semibold text-[#10231B]">เลือก {picked.length} คำ</span>
              {dup > 0 && <label className="flex items-center gap-2 text-sm text-amber-800"><input type="checkbox" className="size-4 accent-[#F2A93B]" checked={skip} onChange={e => setSkip(e.target.checked)} />ข้าม {dup} คำที่มีบทความแล้ว</label>}
              <button className={`rounded text-sm text-slate-500 underline ${ring}`} onClick={() => setPicked([])}>ล้าง</button>
              <div className="ml-auto flex gap-2">
                <button className={primary} disabled={busy} onClick={sendPicked}>สร้างบทความ<ArrowRight className="size-4" /></button>
                <button className={`${primary} !bg-white !text-emerald-900 ring-1 ring-slate-200 hover:!bg-slate-50`} onClick={() => goTopical(picked)}>Topical Map</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
