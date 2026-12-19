import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, FileText, Globe, Pencil, Plus, Search, Send, Trash2, Webhook, X, ArrowRight } from 'lucide-react';
import Mascot from '@/components/Mascot';
import { primary, quiet, field, panel, segment, segmentItem } from '@/lib/ui';

export const styles: string[] = ['ตารางสะอาด', 'บอร์ดตามสถานะ', 'แกลเลอรีพร้อมพรีวิว'];

type Status = 'draft' | 'ready' | 'published';
interface Art { id: string; title: string; keyword: string; status: Status; score: number; words: number; date: string; excerpt: string }

const ST: Record<Status, { label: string; dot: string; chip: string; hint: string }> = {
  draft: { label: 'ฉบับร่าง', dot: 'bg-slate-400', chip: 'bg-slate-100 text-slate-700', hint: 'ยังต้องอ่านและแก้' },
  ready: { label: 'พร้อมเผยแพร่', dot: 'bg-amber-400', chip: 'bg-amber-100 text-amber-900', hint: 'ตรวจแล้ว รอส่งขึ้นเว็บ' },
  published: { label: 'เผยแพร่แล้ว', dot: 'bg-emerald-600', chip: 'bg-emerald-100 text-emerald-800', hint: 'ขึ้นเว็บเรียบร้อย' },
};
const ORDER: Status[] = ['draft', 'ready', 'published'];

const SEED: Art[] = [
  { id: 'a1', title: 'ยิงเลเซอร์โลโก้บนสแตนเลส ต้องรู้อะไรก่อนสั่งงาน', keyword: 'ยิงเลเซอร์โลโก้', status: 'published', score: 92, words: 1850, date: '12 ธ.ค.', excerpt: 'สแตนเลสเป็นวัสดุที่ยิงโลโก้ได้คมและทนที่สุด แต่ก่อนสั่งงานควรรู้เรื่องไฟล์ ขนาด และความหนาของชิ้นงานก่อน…' },
  { id: 'a2', title: 'ราคายิงเลเซอร์โลโก้ คิดจากอะไรบ้าง', keyword: 'ยิงเลเซอร์โลโก้ ราคา', status: 'ready', score: 86, words: 1620, date: '17 ธ.ค.', excerpt: 'ราคาไม่ได้ดูแค่จำนวนชิ้น แต่ขึ้นกับวัสดุ ขนาดลาย ความลึก และเวลาที่เครื่องทำงานต่อชิ้น…' },
  { id: 'a4', title: 'งานกัดลึกคืออะไร เหมาะกับงานแบบไหน', keyword: 'งานกัดลึก คืออะไร', status: 'draft', score: 74, words: 1400, date: '16 ธ.ค.', excerpt: 'งานกัดลึกคือการใช้เลเซอร์ขูดผิววัสดุให้เป็นร่องลึก เหมาะกับแม่พิมพ์ ตรายาง และป้ายที่ต้องสัมผัสได้…' },
  { id: 'a5', title: 'เลเซอร์ต่างจากสกรีนอย่างไร เลือกแบบไหนดี', keyword: 'เลเซอร์ต่างจากสกรีนอย่างไร', status: 'ready', score: 88, words: 1710, date: '15 ธ.ค.', excerpt: 'สกรีนคือการทาหมึกลงบนผิว ส่วนเลเซอร์คือการเปลี่ยนผิววัสดุ ทำให้ลายไม่หลุดลอกแม้ใช้งานหนัก…' },
  { id: 'a6', title: 'ตัดอะคริลิกด้วยเลเซอร์ ความหนาเท่าไรดี', keyword: 'ตัดอะคริลิก', status: 'draft', score: 68, words: 980, date: '14 ธ.ค.', excerpt: 'อะคริลิกหนา 3 มม. เหมาะกับป้ายและพวงกุญแจ ส่วนงานโมเดลควรเลือก 5 มม. ขึ้นไปเพื่อความแข็งแรง…' },
  { id: 'a7', title: 'ยิงเลเซอร์ชื่อบนปากกา ทำได้ไหม ราคาเท่าไร', keyword: 'ยิงเลเซอร์ชื่อบนปากกา', status: 'published', score: 90, words: 1560, date: '10 ธ.ค.', excerpt: 'ปากกาโลหะยิงชื่อได้คมชัด สั่งขั้นต่ำเพียงด้ามเดียว เหมาะเป็นของขวัญและของที่ระลึกองค์กร…' },
  { id: 'a8', title: 'ป้ายชื่อสแตนเลสสั่งทำกี่วันได้รับ', keyword: 'ป้ายชื่อสแตนเลส', status: 'ready', score: 81, words: 1320, date: '9 ธ.ค.', excerpt: 'งานป้ายชื่อส่วนใหญ่ใช้เวลา 3–5 วันทำการ หากส่งไฟล์ครบตั้งแต่แรกจะเร็วขึ้นอย่างเห็นได้ชัด…' },
];

const scoreTone = (n: number) => (n >= 85 ? 'text-emerald-800' : n >= 70 ? 'text-amber-800' : 'text-slate-600');

/* ───────── ตัวช่วยร่วม ───────── */
function useArticles() {
  const [list, setList] = useState<Art[]>(SEED);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Status | 'all'>('all');
  const [sel, setSel] = useState<string[]>([]);
  const [toast, setToast] = useState('');
  const [askDelete, setAskDelete] = useState<string[] | null>(null);

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3200); return () => clearTimeout(t); }, [toast]);

  const shown = useMemo(() => list.filter(a =>
    (filter === 'all' || a.status === filter) && (a.title + a.keyword).toLowerCase().includes(q.trim().toLowerCase())), [list, q, filter]);
  const count = (s: Status | 'all') => (s === 'all' ? list.length : list.filter(a => a.status === s).length);
  const toggle = (id: string) => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  const setMany = (ids: string[], on: boolean) => setSel(s => (on ? [...new Set([...s, ...ids])] : s.filter(x => !ids.includes(x))));
  const toSite = (ids: string[]) => {
    setList(l => l.map(a => (ids.includes(a.id) ? { ...a, status: 'published' } : a)));
    setSel([]); setToast(`ส่งขึ้น laser-sample.co.th แล้ว ${ids.length} บทความ`);
  };
  const toHook = (ids: string[]) => { setSel([]); setToast(`ส่งไป Webhook แล้ว ${ids.length} บทความ`); };
  const doDelete = () => {
    if (!askDelete) return;
    setList(l => l.filter(a => !askDelete.includes(a.id))); setSel(s => s.filter(x => !askDelete.includes(x)));
    setToast(`ลบแล้ว ${askDelete.length} บทความ`); setAskDelete(null);
  };
  const clear = () => { setQ(''); setFilter('all'); };
  return { list, setList, q, setQ, filter, setFilter, sel, setSel, shown, count, toggle, setMany, toSite, toHook, askDelete, setAskDelete, doDelete, toast, clear };
}
type Ctx = ReturnType<typeof useArticles>;

function Shell({ c, children, showStats = false }: { c: Ctx; children: ReactNode; showStats?: boolean }) {
  const [empty, setEmpty] = useState(false);
  const none = empty || c.list.length === 0;
  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-28">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#10231B]">บทความ</h1>
          <p className="mt-1.5 text-base text-slate-600">บทความทั้งหมดของโปรเจ็กต์ เลือกแล้วส่งขึ้นเว็บได้เลย</p>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setEmpty(e => !e)} className="text-sm text-slate-500 underline-offset-2 hover:text-slate-700 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-600">
            {empty ? 'กลับไปดูตัวอย่างที่มีบทความ' : 'ดูตอนยังไม่มีบทความ'}
          </button>
          {!none && <Link to="/campaign/new" className={primary}><Plus className="size-4" />เขียนบทความใหม่</Link>}
        </div>
      </header>
      {none ? <Empty /> : (
        <>
          {showStats && <Stats c={c} />}
          <Toolbar c={c} />
          {children}
        </>
      )}
      <BulkBar c={c} />
      {c.askDelete && <DeleteDialog c={c} />}
      {c.toast && (
        <div role="status" className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#0C2A1E] px-4 py-2.5 text-sm font-medium text-white shadow-lg lg:ml-32">
          <Check className="size-4 text-emerald-300" />{c.toast}
        </div>
      )}
    </div>
  );
}

function Empty() {
  return (
    <div className={`${panel} flex flex-col items-center gap-4 px-6 py-16 text-center`}>
      <Mascot pose="laptop" className="h-36" />
      <div>
        <h2 className="text-xl font-bold text-[#10231B]">ยังไม่มีบทความ</h2>
        <p className="mx-auto mt-2 max-w-md text-base text-slate-600">บอก AI ว่าอยากได้คำค้นอะไร แล้วบทความฉบับแรกจะมาอยู่ที่นี่ ให้คุณอ่านและส่งขึ้นเว็บ</p>
      </div>
      <Link to="/campaign/new" className={primary}>เขียนบทความแรก<ArrowRight className="size-4" /></Link>
    </div>
  );
}

function Stats({ c }: { c: Ctx }) {
  const avg = Math.round(c.list.reduce((s, a) => s + a.score, 0) / Math.max(1, c.list.length));
  const words = c.list.reduce((s, a) => s + a.words, 0);
  const items: [string, string][] = [
    ['บทความทั้งหมด', String(c.list.length)], ['รอส่งขึ้นเว็บ', String(c.count('ready'))],
    ['คะแนน SEO เฉลี่ย', String(avg)], ['คำรวม', words.toLocaleString('th-TH')],
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4">
      {items.map(([k, v]) => (
        <div key={k}><dt className="text-sm text-slate-500">{k}</dt><dd className="mt-0.5 text-3xl font-bold tabular-nums text-[#10231B]">{v}</dd></div>
      ))}
    </dl>
  );
}

function Toolbar({ c, noFilter = false }: { c: Ctx; noFilter?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="relative min-w-56 flex-1 sm:max-w-sm">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <input value={c.q} onChange={e => c.setQ(e.target.value)} placeholder="ค้นหาชื่อบทความหรือคีย์เวิร์ด" aria-label="ค้นหาบทความ" className={`${field} pl-10`} />
      </div>
      {!noFilter && (
        <div className={segment} role="group" aria-label="กรองตามสถานะ">
          {(['all', ...ORDER] as const).map(s => (
            <button key={s} type="button" aria-pressed={c.filter === s} onClick={() => c.setFilter(s)} className={segmentItem(c.filter === s)}>
              {s === 'all' ? 'ทั้งหมด' : ST[s].label} <span className="ml-1 text-xs opacity-60">{c.count(s)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function NoResult({ c }: { c: Ctx }) {
  return (
    <div className="py-16 text-center">
      <p className="text-base text-slate-600">ไม่พบบทความที่ตรงกับที่ค้นหา</p>
      <button type="button" onClick={c.clear} className={`${quiet} mt-4`}>ล้างการค้นหา</button>
    </div>
  );
}

function Chip({ s }: { s: Status }) {
  return <span className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-sm font-medium ${ST[s].chip}`}><span className={`size-1.5 rounded-full ${ST[s].dot}`} />{ST[s].label}</span>;
}

function Check1({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return <input type="checkbox" checked={on} onChange={onChange} aria-label={label} className="size-4.5 cursor-pointer accent-[#0B8A62] focus-visible:outline-2 focus-visible:outline-emerald-600" />;
}

function BulkBar({ c }: { c: Ctx }) {
  if (c.sel.length === 0) return null;
  const hasPub = c.sel.every(id => c.list.find(a => a.id === id)?.status === 'published');
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:left-[16rem]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3">
        <span className="text-base font-semibold text-[#10231B]">เลือกแล้ว {c.sel.length} บทความ</span>
        <button type="button" onClick={() => c.setSel([])} className="text-sm text-slate-500 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-600">ยกเลิกการเลือก</button>
        <div className="ml-auto flex flex-wrap gap-2">
          <button type="button" onClick={() => c.setAskDelete(c.sel)} className={`${quiet} text-red-700`}><Trash2 className="size-4" />ลบ</button>
          <button type="button" onClick={() => c.toHook(c.sel)} className={quiet}><Webhook className="size-4" />ส่งไป Webhook</button>
          <button type="button" disabled={hasPub} onClick={() => c.toSite(c.sel)} className={`${primary} !h-9 rounded-lg`}><Send className="size-4" />ส่งขึ้นเว็บ</button>
        </div>
      </div>
    </div>
  );
}

function DeleteDialog({ c }: { c: Ctx }) {
  const n = c.askDelete!.length;
  const one = n === 1 ? c.list.find(a => a.id === c.askDelete![0]) : null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#10231B]/40 p-4" onClick={() => c.setAskDelete(null)}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="del-t" onClick={e => e.stopPropagation()} className={`${panel} w-full max-w-md p-6`}>
        <h2 id="del-t" className="text-lg font-bold text-[#10231B]">ลบ {n === 1 ? 'บทความนี้' : `${n} บทความ`} ใช่ไหม</h2>
        <p className="mt-2 text-base text-slate-600">{one ? `“${one.title}” ` : ''}จะหายจากรายการและกู้คืนไม่ได้ บทความที่ขึ้นเว็บไปแล้วจะยังอยู่บนเว็บ</p>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" autoFocus onClick={() => c.setAskDelete(null)} className={`${quiet} h-11 px-4`}>ไม่ลบ</button>
          <button type="button" onClick={c.doDelete} className="inline-flex h-11 items-center gap-2 rounded-xl bg-red-700 px-5 text-sm font-semibold text-white hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700">
            <Trash2 className="size-4" />ลบเลย
          </button>
        </div>
      </div>
    </div>
  );
}

const RowActions = ({ c, a }: { c: Ctx; a: Art }) => (
  <div className="flex items-center justify-end gap-1">
    <Link to={`/articles/${a.id}`} className={quiet}><Pencil className="size-3.5" />เปิดแก้ไข</Link>
    <button type="button" onClick={() => c.setAskDelete([a.id])} aria-label={`ลบ ${a.title}`} className="inline-flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-red-600"><Trash2 className="size-4" /></button>
  </div>
);

/* ───────── ดีไซน์ 1: ตารางสะอาด + สถิติ ───────── */
function V1() {
  const c = useArticles();
  const ids = c.shown.map(a => a.id);
  const allOn = ids.length > 0 && ids.every(id => c.sel.includes(id));
  return (
    <Shell c={c} showStats>
      <div className={`${panel} overflow-hidden`}>
        {c.shown.length === 0 ? <NoResult c={c} /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-left">
              <thead>
                <tr className="border-b border-slate-100 text-sm text-slate-500">
                  <th className="w-12 py-3 pl-5 font-medium"><Check1 on={allOn} onChange={() => c.setMany(ids, !allOn)} label="เลือกทั้งหมดที่เห็น" /></th>
                  <th className="py-3 font-medium">บทความ</th>
                  <th className="py-3 font-medium">สถานะ</th>
                  <th className="py-3 text-right font-medium">SEO</th>
                  <th className="py-3 text-right font-medium">คำ</th>
                  <th className="py-3 pl-6 font-medium">วันที่</th>
                  <th className="py-3 pr-4"><span className="sr-only">จัดการ</span></th>
                </tr>
              </thead>
              <tbody>
                {c.shown.map(a => (
                  <tr key={a.id} className={`border-b border-slate-50 last:border-0 hover:bg-slate-50/70 ${c.sel.includes(a.id) ? 'bg-emerald-50/50' : ''}`}>
                    <td className="py-4 pl-5"><Check1 on={c.sel.includes(a.id)} onChange={() => c.toggle(a.id)} label={`เลือก ${a.title}`} /></td>
                    <td className="max-w-md py-4 pr-4">
                      <Link to={`/articles/${a.id}`} className="text-base font-semibold text-[#10231B] hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-600">{a.title}</Link>
                      <p className="mt-0.5 text-sm text-slate-500">{a.keyword}</p>
                    </td>
                    <td className="py-4"><Chip s={a.status} /></td>
                    <td className={`py-4 text-right text-base font-bold tabular-nums ${scoreTone(a.score)}`}>{a.score}</td>
                    <td className="py-4 text-right text-base tabular-nums text-slate-600">{a.words.toLocaleString('th-TH')}</td>
                    <td className="whitespace-nowrap py-4 pl-6 text-base text-slate-600">{a.date}</td>
                    <td className="py-4 pr-4"><RowActions c={c} a={a} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Shell>
  );
}

/* ───────── ดีไซน์ 2: บอร์ดตามสถานะ ───────── */
function V2() {
  const c = useArticles();
  return (
    <Shell c={c}>
      <div className="-mt-4"><Toolbar c={c} noFilter /></div>
      <div className="grid gap-5 lg:grid-cols-3">
        {ORDER.map(s => {
          const items = c.shown.filter(a => a.status === s);
          const ids = items.map(a => a.id);
          const allOn = ids.length > 0 && ids.every(id => c.sel.includes(id));
          return (
            <section key={s} aria-label={ST[s].label} className="rounded-2xl bg-slate-200/40 p-3">
              <div className="flex items-center gap-2 px-2 pb-3 pt-1">
                <span className={`size-2.5 rounded-full ${ST[s].dot}`} />
                <h2 className="text-base font-bold text-[#10231B]">{ST[s].label}</h2>
                <span className="text-sm text-slate-500">{items.length}</span>
                {items.length > 0 && s !== 'published' && (
                  <button type="button" onClick={() => c.setMany(ids, !allOn)} className="ml-auto text-sm font-medium text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-600">
                    {allOn ? 'ไม่เลือกทั้งคอลัมน์' : 'เลือกทั้งคอลัมน์'}
                  </button>
                )}
              </div>
              <p className="px-2 pb-3 text-sm text-slate-500">{ST[s].hint}</p>
              <ul className="space-y-3">
                {items.map(a => {
                  const on = c.sel.includes(a.id);
                  return (
                    <li key={a.id} className={`rounded-xl border bg-white p-4 shadow-sm transition-colors ${on ? 'border-emerald-600 ring-2 ring-emerald-600/15' : 'border-slate-200/80'}`}>
                      <div className="flex items-start gap-3">
                        <div className="pt-1"><Check1 on={on} onChange={() => c.toggle(a.id)} label={`เลือก ${a.title}`} /></div>
                        <div className="min-w-0 flex-1">
                          <Link to={`/articles/${a.id}`} className="text-base font-semibold leading-snug text-[#10231B] hover:text-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-600">{a.title}</Link>
                          <p className="mt-2 text-sm text-slate-500"><span className={`font-bold ${scoreTone(a.score)}`}>SEO {a.score}</span> · {a.words.toLocaleString('th-TH')} คำ · {a.date}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-end gap-1 border-t border-slate-100 pt-3">
                        <Link to={`/articles/${a.id}`} className={quiet}><Pencil className="size-3.5" />แก้ไข</Link>
                        {s === 'draft' && (
                          <button type="button" onClick={() => c.setList(l => l.map(x => (x.id === a.id ? { ...x, status: 'ready' } : x)))} className={quiet}>ตรวจแล้ว</button>
                        )}
                        {s !== 'published' && <button type="button" onClick={() => c.toSite([a.id])} className={quiet}><Send className="size-3.5" />ส่งขึ้นเว็บ</button>}
                        <button type="button" onClick={() => c.setAskDelete([a.id])} aria-label={`ลบ ${a.title}`} className="inline-flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-red-600"><Trash2 className="size-4" /></button>
                      </div>
                    </li>
                  );
                })}
                {items.length === 0 && <li className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">ไม่มีบทความในช่องนี้</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </Shell>
  );
}

/* ───────── ดีไซน์ 3: แกลเลอรีพร้อมพรีวิว ───────── */
function V3() {
  const c = useArticles();
  const [openId, setOpenId] = useState<string | null>(null);
  const open = c.list.find(a => a.id === openId) ?? null;
  return (
    <Shell c={c}>
      {c.shown.length === 0 ? <NoResult c={c} /> : (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {c.shown.map(a => {
            const on = c.sel.includes(a.id);
            return (
              <li key={a.id} className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-white transition-shadow hover:shadow-md ${on ? 'border-emerald-600 ring-2 ring-emerald-600/15' : 'border-slate-200/80'}`}>
                <button type="button" onClick={() => setOpenId(a.id)} className="flex flex-1 flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-600" aria-label={`ดูตัวอย่าง ${a.title}`}>
                  <div className="h-28 border-b border-slate-100 bg-[#F3F7F5] px-5 pt-4">
                    <div className="space-y-1.5 rounded-t-lg bg-white px-4 py-3 shadow-sm">
                      <div className="h-2 w-2/3 rounded bg-slate-300" />
                      <div className="h-1.5 w-full rounded bg-slate-200" /><div className="h-1.5 w-11/12 rounded bg-slate-200" /><div className="h-1.5 w-3/4 rounded bg-slate-200" />
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-5">
                    <Chip s={a.status} />
                    <h2 className="text-base font-semibold leading-snug text-[#10231B]">{a.title}</h2>
                    <p className="line-clamp-2 text-sm text-slate-600">{a.excerpt}</p>
                    <p className="mt-auto pt-2 text-sm text-slate-500"><span className={`font-bold ${scoreTone(a.score)}`}>SEO {a.score}</span> · {a.words.toLocaleString('th-TH')} คำ · {a.date}</p>
                  </div>
                </button>
                <label className="absolute right-3 top-3 flex size-9 cursor-pointer items-center justify-center rounded-lg bg-white/90 shadow-sm">
                  <Check1 on={on} onChange={() => c.toggle(a.id)} label={`เลือก ${a.title}`} />
                </label>
              </li>
            );
          })}
        </ul>
      )}
      {open && (
        <div className="fixed inset-0 z-40 flex justify-end bg-[#10231B]/30" onClick={() => setOpenId(null)}>
          <aside role="dialog" aria-modal="true" aria-label="ตัวอย่างบทความ" onClick={e => e.stopPropagation()} className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-6">
              <div className="space-y-2">
                <Chip s={open.status} />
                <h2 className="text-xl font-bold leading-snug text-[#10231B]">{open.title}</h2>
                <p className="text-sm text-slate-500">คีย์เวิร์ด: {open.keyword}</p>
              </div>
              <button type="button" autoFocus onClick={() => setOpenId(null)} aria-label="ปิด" className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-600"><X className="size-5" /></button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              <div className="flex gap-8">
                <div><p className="text-sm text-slate-500">คะแนน SEO</p><p className={`text-3xl font-bold tabular-nums ${scoreTone(open.score)}`}>{open.score}</p></div>
                <div><p className="text-sm text-slate-500">จำนวนคำ</p><p className="text-3xl font-bold tabular-nums text-[#10231B]">{open.words.toLocaleString('th-TH')}</p></div>
                <div><p className="text-sm text-slate-500">วันที่</p><p className="text-3xl font-bold text-[#10231B]">{open.date}</p></div>
              </div>
              <p className="text-base leading-loose text-slate-700">{open.excerpt}</p>
              <p className="flex items-center gap-2 text-sm text-slate-500"><FileText className="size-4" />อ่านครบทั้งบทความได้ในหน้าแก้ไข</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 p-4">
              <button type="button" onClick={() => { c.setAskDelete([open.id]); setOpenId(null); }} className={`${quiet} text-red-700`}><Trash2 className="size-4" />ลบ</button>
              <div className="ml-auto flex gap-2">
                <Link to={`/articles/${open.id}`} className={quiet}><Pencil className="size-4" />เปิดแก้ไข</Link>
                {open.status !== 'published'
                  ? <button type="button" onClick={() => { c.toSite([open.id]); setOpenId(null); }} className={`${primary} !h-9 rounded-lg`}><Globe className="size-4" />ส่งขึ้นเว็บ</button>
                  : <span className="inline-flex h-9 items-center gap-1.5 text-sm font-medium text-emerald-800"><Check className="size-4" />อยู่บนเว็บแล้ว</span>}
              </div>
            </div>
          </aside>
        </div>
      )}
    </Shell>
  );
}

export const variants: ComponentType[] = [V1, V2, V3];
