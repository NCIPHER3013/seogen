// ตัวอย่างดีไซน์หน้า "สร้างบทความ": โครงเดียวกับเว็บจริง (4 แท็บ) ต่างกันที่ popup ปรับแต่งรายละเอียด SEO 3 แบบ
import { useEffect, useState, type ComponentType } from 'react';
import { AlertTriangle, Check, Download, Eye, FileText, Loader2, Pencil, PlaySquare, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import Mascot from '@/components/Mascot';
import { useProjectState } from '@/lib/project';
import { AddKeywordsDialog, type ArticleItem } from './popups';
import {
  analyze, label, SeoSettings, PopupMenu, PopupOnePage, PopupPreview,
  COUNTRIES, LENGTHS, TONES, type PopupProps, type Values,
} from '@/components/campaign/seo';

type Row = ArticleItem & { phase?: 'working' };
type State = 'review' | 'scheduled' | 'published';
interface Article { id: string; keyword: string; title: string; date: string; state: State; when?: string }

const SEED: Row[] = [
  { id: 'a', keyword: 'บริษัททำความสะอาด', title: '', language: 'thai' },
  { id: 'b', keyword: 'รับทำเว็บไซต์สำเร็จรูป', title: 'รับทำเว็บไซต์สำเร็จรูป ข้อดีข้อเสีย', language: 'thai', overrides: { reviewed: true, tone: 'friendly' } },
  { id: 'c', keyword: 'บริษัทรับทำเว็บไซต์', title: '', language: 'thai' },
];
const HISTORY: Article[] = [
  { id: 'h1', keyword: 'บริษัทรับทำเว็บไซต์', title: 'บริษัทรับทำเว็บไซต์ เลือกอย่างไรให้คุ้ม', date: '17 ธ.ค. 17:17', state: 'review' },
  { id: 'h2', keyword: 'ยิงเลเซอร์โลโก้ลงโลหะจะลอกหรือซีด', title: 'ยิงเลเซอร์โลโก้ลงโลหะจะลอกหรือซีดเมื่อใช้งานนานๆ ไหม', date: '17 ธ.ค. 16:24', state: 'published' },
];
const STATE: Record<State, [string, string]> = { review: ['รอตรวจ', 'bg-amber-100 text-amber-800'], scheduled: ['ตั้งเวลาแล้ว', 'bg-sky-100 text-sky-800'], published: ['เผยแพร่แล้ว', 'bg-[#E6F4EE] text-[#0B8A62]'] };
const same = (a: string, b: string) => a.replace(/\s/g, '').toLowerCase() === b.replace(/\s/g, '').toLowerCase();

const base = 'inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A62] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40';
const green = `${base} bg-[#0B8A62] px-5 py-2.5 text-sm text-white hover:bg-[#0A7A57]`;
const line = `${base} border border-slate-300 bg-white px-4 py-2 text-sm text-[#10231B] hover:bg-slate-50`;
const text = `${base} px-2 py-1.5 text-sm text-slate-600 underline-offset-4 hover:text-[#0B8A62] hover:underline`;
const icon = `${base} size-9 text-slate-400 hover:bg-slate-100 hover:text-[#10231B]`;
const panel = 'rounded-2xl border border-slate-200 bg-white';

/** ค่าที่ใช้จริงของบทความ: ตั้งเฉพาะบทความ > ตั้งของโปรเจ็กต์ > ระบบเลือก */
const effective = (r: Row, manual: Values): any => ({ ...analyze(r.keyword), ...manual, ...r.overrides });
const SUMMARY: [string, (v: any) => string][] = [
  ['น้ำเสียง', v => label(TONES, v.tone)],
  ['ความยาว', v => `${label(LENGTHS, v.lengthWords)} ราว ${v.lengthWords} คำ`],
  ['ประเทศ', v => label(COUNTRIES, v.targetCountry)],
  ['รูปภาพ', v => `${v.coverToggle ? 'ปก + ' : ''}${v.inlineCount} รูป`],
  ['ลิงก์ในเว็บ', v => v.includeLinks?.join(', ') || 'ไม่ใส่'],
  ['อ้างอิงข้างนอก', v => v.autoExternalLinks ? 'เปิด' : 'ปิด'],
];

/* ---------- หน้า ---------- */
function CreatePage({ Popup }: { Popup: ComponentType<PopupProps> }) {
  const projectName = useProjectState()?.project?.name || 'โปรเจ็กต์แรก';
  const [tab, setTab] = useState(0);
  const [rows, setRows] = useState<Row[]>(SEED);
  const [history, setHistory] = useState<Article[]>(HISTORY);
  const [manual, setManual] = useState<Values>({});
  const [sel, setSel] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [checking, setChecking] = useState<string[]>([]);
  const [reading, setReading] = useState<Article | null>(null);
  const [when, setWhen] = useState('');

  const working = rows.find(r => r.phase === 'working');
  useEffect(() => {
    if (!working) return;
    const t = setTimeout(() => {
      setRows(list => list.filter(r => r.id !== working.id));
      setHistory(h => [{ id: working.id, keyword: working.keyword, title: working.title || working.keyword, date: 'สักครู่นี้', state: 'review' }, ...h]);
    }, 2000);
    return () => clearTimeout(t);
  }, [working?.id]);

  const picked = rows.filter(r => checking.includes(r.id));
  const values = picked.map(r => effective(r, manual));
  // หลายบทความ: ข้อที่ค่าเหมือนกันโชว์ครั้งเดียว ที่เหลือโชว์รายบทความ
  const shared = SUMMARY.filter(([, f]) => values.every(v => f(v) === f(values[0])));
  const differs = SUMMARY.filter(s => !shared.includes(s));
  const made = (keyword: string) => history.find(a => same(a.keyword, keyword));
  const dupes = picked.filter(r => made(r.keyword)).length;
  const idle = rows.filter(r => !r.phase);
  const tabs: [string, number?][] = [['คีย์เวิร์ด', rows.length], ['ประวัติสร้าง', history.length], ['เผยแพร่'], ['การตั้งค่า']];
  const sent = history.filter(a => a.state !== 'review');
  const move = (id: string, state: State, at?: string) => { setHistory(h => h.map(a => a.id === id ? { ...a, state, when: at } : a)); setReading(null); };
  const dl = (list: typeof SUMMARY, v: any) => (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
      {list.map(([name, f]) => <div key={name}><dt className="text-slate-400">{name}</dt><dd className="font-semibold text-[#10231B]">{f(v)}</dd></div>)}
    </dl>
  );

  return (
    <div>
      <section className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl bg-[#0C2A1E] px-6 py-4 text-white">
        <Mascot pose="checklist" className="h-16" />
        <div className="mr-auto">
          <p className="text-xs text-emerald-100/70">โปรเจ็กต์ที่กำลังทำ</p>
          <p className="font-heading text-xl font-bold">{projectName}</p>
        </div>
        <button type="button" className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/25 px-4 py-1.5 text-sm font-semibold hover:bg-white/10"><Pencil className="size-4" /> ข้อมูลธุรกิจของโปรเจ็กต์</button>
      </section>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold text-[#10231B]">แคมเปญบทความ</h1>
          <p className="mt-1 text-sm text-slate-500">เพิ่มคีย์เวิร์ดแล้วกดสร้างได้เลย ระบบเลือกการตั้งค่าให้เอง</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={text}><FileText className="size-4" /> คู่มือ</button>
          <button type="button" className={text}><PlaySquare className="size-4" /> วิดีโอสอน</button>
          <button type="button" className={green} onClick={() => setAdding(true)}><Plus className="size-4" /> เพิ่มคีย์เวิร์ด</button>
        </div>
      </div>

      <div className="mt-5 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200" role="tablist">
        {tabs.map(([name, n], i) => (
          <button key={name} type="button" role="tab" aria-selected={tab === i} onClick={() => setTab(i)}
            className={`-mb-px flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-5 py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A62] ${tab === i ? 'border-[#0B8A62] text-[#10231B]' : 'border-transparent text-slate-500 hover:text-[#10231B]'}`}>
            {name}{n !== undefined && <span className="rounded-md bg-[#E6F4EE] px-2 py-0.5 text-xs text-[#0B8A62]">{n}</span>}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {tab === 0 && (!rows.length ? (
          <div className={`${panel} py-16 text-center`}>
            <p className="mb-4 text-slate-500">ยังไม่มีคีย์เวิร์ดรอสร้าง</p>
            <button type="button" className={green} onClick={() => setAdding(true)}><Plus className="size-4" /> เพิ่มคีย์เวิร์ด</button>
          </div>
        ) : (
          <div className={`${panel} overflow-hidden`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3">
              <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold text-[#10231B]">
                <input type="checkbox" className="size-4 accent-[#0B8A62]" checked={!!idle.length && idle.every(r => sel.includes(r.id))} onChange={e => setSel(e.target.checked ? idle.map(r => r.id) : [])} />
                {rows.length} คีย์เวิร์ด
              </label>
              {sel.length > 0
                ? <button type="button" className={green} onClick={() => setChecking(sel)}><Sparkles className="size-4" /> สร้างที่เลือก ({sel.length})</button>
                : <span className="text-sm text-slate-500">ติ๊กเลือกหลายรายการเพื่อสร้างพร้อมกัน</span>}
            </div>
            <ul className="divide-y divide-slate-100">
              {rows.map(r => (
                <li key={r.id} className="flex items-center gap-4 px-5 py-4">
                  <input type="checkbox" className="size-4 cursor-pointer accent-[#0B8A62]" aria-label={`เลือก ${r.keyword}`} disabled={!!r.phase} checked={sel.includes(r.id)} onChange={e => setSel(e.target.checked ? [...sel, r.id] : sel.filter(x => x !== r.id))} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[#10231B]">{r.keyword}
                      {r.overrides && <span className="ml-2 rounded-md bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">ตั้งค่าเฉพาะ</span>}
                      {made(r.keyword) && <span className="ml-2 rounded-md bg-rose-100 px-1.5 py-0.5 text-xs text-rose-700">เคยสร้างแล้ว</span>}
                    </p>
                    <p className="truncate text-sm text-slate-500">{r.title || 'ให้ AI ตั้งชื่อให้อัตโนมัติ'}</p>
                  </div>
                  <button type="button" className={icon} disabled={!!r.phase} aria-label={`แก้ไข ${r.keyword}`} onClick={() => setEditing(r)}><Pencil className="size-4" /></button>
                  <button type="button" className={icon} disabled={!!r.phase} aria-label={`ลบ ${r.keyword}`} onClick={() => { setRows(list => list.filter(x => x.id !== r.id)); setSel(s => s.filter(x => x !== r.id)); }}><Trash2 className="size-4" /></button>
                  <button type="button" className={`${green} w-32`} disabled={!!r.phase} onClick={() => setChecking([r.id])}>
                    {r.phase ? <><Loader2 className="size-4 motion-safe:animate-spin" /> กำลังสร้าง</> : <><Sparkles className="size-4" /> สร้าง</>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}

        {tab === 1 && (
          <ul className={`${panel} divide-y divide-slate-100`}>
            {!history.length && <li className="py-16 text-center text-sm text-slate-500">ยังไม่มีบทความ</li>}
            {history.map(a => (
              <li key={a.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <span className={`w-28 rounded-full py-1 text-center text-xs font-bold ${STATE[a.state][1]}`}>{STATE[a.state][0]}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-[#10231B]">{a.title}</p>
                  <p className="text-sm text-slate-500">สร้างเมื่อ {a.date}{a.when && `, ขึ้นเว็บ ${a.when}`}</p>
                </div>
                <button type="button" className={`${a.state === 'review' ? green : line} w-36`} onClick={() => setReading(a)}><Eye className="size-4" /> {a.state === 'review' ? 'อ่านตรวจ' : 'ดูบทความ'}</button>
                <span className="flex">
                  <button type="button" className={icon} aria-label="สร้างใหม่"><RefreshCw className="size-4" /></button>
                  <button type="button" className={icon} aria-label="ดาวน์โหลด"><Download className="size-4" /></button>
                  <button type="button" className={icon} aria-label="ลบ" onClick={() => setHistory(h => h.filter(x => x.id !== a.id))}><Trash2 className="size-4" /></button>
                </span>
              </li>
            ))}
          </ul>
        )}

        {tab === 2 && (!sent.length ? (
          <div className={`${panel} py-16 text-center text-sm text-slate-500`}>ยังไม่มีบทความที่ส่งขึ้นเว็บ กด "อ่านตรวจ" ในประวัติสร้างแล้วเผยแพร่ได้เลย</div>
        ) : (
          <ul className={`${panel} divide-y divide-slate-100`}>
            {sent.map(a => (
              <li key={a.id} className="flex items-center gap-4 px-5 py-4">
                <span className={`w-28 rounded-full py-1 text-center text-xs font-bold ${STATE[a.state][1]}`}>{STATE[a.state][0]}</span>
                <p className="min-w-0 flex-1 truncate font-semibold text-[#10231B]">{a.title}</p>
                <span className="text-sm text-slate-500">{a.when || a.date}</span>
              </li>
            ))}
          </ul>
        ))}

        {tab === 3 && <SeoSettings auto={analyze('บริษัททำความสะอาด')} manual={manual} sample="บริษัททำความสะอาด"
          set={(k, v) => setManual(m => { const next: any = { ...m }; if (v === undefined) delete next[k]; else next[k] = v; return next; })} />}
      </div>

      <AddKeywordsDialog open={adding} onOpenChange={setAdding}
        onAdd={list => {
          const added = list.map((x, i) => ({ id: `${Date.now()}-${i}`, keyword: x.keyword, title: x.title, language: 'thai' }));
          setRows(cur => [...cur, ...added]); setTab(0);
          setChecking(added.map(r => r.id)); // "สร้างบทความเลย" = ไปหน้าตรวจก่อนสร้าง
        }} />
      <Popup item={editing} auto={{ ...analyze(editing?.keyword || ''), ...manual }} onClose={() => setEditing(null)}
        onSave={item => { setRows(cur => cur.map(r => r.id === item.id ? item : r)); setEditing(null); }} />

      {/* ตรวจการตั้งค่าก่อนสร้าง */}
      <Dialog open={picked.length > 0 && !editing} onOpenChange={o => !o && setChecking([])}>
        <DialogContent className="flex max-h-[88vh] w-[95vw] !max-w-3xl flex-col gap-0 overflow-hidden !rounded-3xl bg-white p-0 sm:p-0">
          <div className="border-b border-slate-200 px-8 py-6 pr-14">
            <DialogTitle className="font-heading text-2xl font-bold text-[#10231B]">ตรวจการตั้งค่าก่อนสร้าง</DialogTitle>
            <DialogDescription className="mt-1 text-sm text-slate-500">ระบบเลือกค่าให้แล้ว ถ้าถูกต้องกดยืนยันได้เลย</DialogDescription>
          </div>
          <div className="flex-1 overflow-y-auto px-8 py-5">
            {dupes > 0 && <p className="mb-4 flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"><AlertTriangle className="size-4 shrink-0" /> มี {dupes} คำที่เคยสร้างแล้ว สร้างซ้ำจะเสียโทเคนและบทความแย่งอันดับกันเอง</p>}
            {picked.length > 1 && shared.length > 0 && <div className="mb-4 rounded-2xl bg-slate-50 p-4"><p className="mb-2 text-sm font-bold">ใช้เหมือนกันทั้ง {picked.length} บทความ</p>{dl(shared, values[0])}</div>}
            <ul className="divide-y divide-slate-100">
              {picked.map((r, i) => {
                const old = made(r.keyword);
                const list = picked.length > 1 ? differs : SUMMARY;
                return (
                  <li key={r.id} className="py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold text-[#10231B]">{r.keyword}</p>
                        <p className="text-sm text-slate-500">{r.title || 'ชื่อบทความ: AI คิดให้'}</p>
                      </div>
                      <button type="button" className={line} onClick={() => setEditing(r)}><Pencil className="size-4" /> แก้ไข</button>
                    </div>
                    {old && (
                      <p className="mt-1 flex flex-wrap items-center gap-1 text-sm text-rose-700">เคยสร้างเมื่อ {old.date}
                        <button type="button" className={`${text} !text-rose-700 underline`} onClick={() => { setChecking([]); setReading(old); }}>เปิดบทความเก่า</button>
                        <button type="button" className={`${text} !text-rose-700 underline`} onClick={() => setChecking(c => c.filter(x => x !== r.id))}>ไม่สร้างซ้ำ</button>
                      </p>
                    )}
                    {list.length > 0 && <div className="mt-2">{dl(list, values[i])}</div>}
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-8 py-4">
            <button type="button" className={text} onClick={() => setChecking([])}>ยกเลิก</button>
            <button type="button" className={green} onClick={() => { setRows(cur => cur.map(r => checking.includes(r.id) ? { ...r, phase: 'working' } : r)); setChecking([]); setSel([]); }}>ยืนยันสร้าง {picked.length} บทความ</button>
          </div>
        </DialogContent>
      </Dialog>

      {/* อ่านตรวจ แล้วเผยแพร่ต่อได้เลย */}
      <Dialog open={!!reading} onOpenChange={o => !o && setReading(null)}>
        <DialogContent className="w-[95vw] !max-w-2xl !rounded-3xl bg-white">
          <DialogTitle className="pr-8 font-heading text-xl font-bold text-[#10231B]">{reading?.title}</DialogTitle>
          <DialogDescription className="text-sm leading-7 text-slate-600">ตัวอย่าง: หน้าจริงแสดงเนื้อหาบทความเต็มเหมือนเดิม พร้อมปุ่มแก้ไข</DialogDescription>
          {reading && reading.state !== 'published' && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <input type="datetime-local" aria-label="วันเวลาที่จะเผยแพร่" value={when} onChange={e => setWhen(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                <button type="button" className={line} disabled={!when} onClick={() => move(reading.id, 'scheduled', when.replace('T', ' '))}>ตั้งเวลา</button>
              </div>
              <button type="button" className={green} onClick={() => move(reading.id, 'published', 'สักครู่นี้')}><Check className="size-4" /> เผยแพร่เลย</button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export const styles = ['popup เมนูซ้าย', 'popup หน้าเดียว', 'popup เห็นตัวอย่าง'];
export const variants: ComponentType[] = [
  () => <CreatePage key="menu" Popup={PopupMenu} />,
  () => <CreatePage key="one" Popup={PopupOnePage} />,
  () => <CreatePage key="preview" Popup={PopupPreview} />,
];
