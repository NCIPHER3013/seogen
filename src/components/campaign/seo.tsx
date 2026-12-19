// การตั้งค่าบทความ: ใช้ทั้งหน้าสร้างบทความจริง (popup และแท็บ "การตั้งค่า") และหน้าตัวอย่างดีไซน์
import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowDown, ArrowUp, BadgeCheck, BookOpen, Check, ChevronDown, FileText, Flag, GraduationCap, Heading, HeartHandshake, Image, Images, KeyRound,
  Languages, LayoutTemplate, Link2, Loader2, Megaphone, MessageCircle, Minus, MousePointerClick, Palette, PartyPopper, Plus, Puzzle, Ratio, Route, Ruler,
  ShieldBan, ShieldCheck, Sparkles, Type, Users, Volume2, X, type LucideIcon,
} from 'lucide-react';
import Mascot from '@/components/Mascot';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { apiFetch } from '@/lib/api';
import type { ArticleConfig } from '@/services/articleCore';

export type Values = Partial<ArticleConfig> & { imageStyle?: string; reviewed?: boolean };
export interface ArticleItem { id: string; keyword: string; title: string; language: string; overrides?: Values }
export type Key = keyof Values;

/* ---------- ตัวเลือกเป็นภาษาคน ---------- */
type Opt<T = string> = [T, string, string?];
export const TONES: Opt[] = [
  ['professional', 'ทางการ น่าเชื่อถือ', 'บริการของเราดำเนินงานตามมาตรฐานที่ตรวจสอบได้'],
  ['conversational', 'เป็นกันเอง อ่านง่าย', 'มาดูกันว่าเรื่องนี้ต้องรู้อะไรบ้าง'],
  ['persuasive', 'ชวนซื้อ ชวนติดต่อ', 'ปล่อยให้เป็นหน้าที่เรา ทักมารับราคาได้เลย'],
  ['friendly', 'อบอุ่น ให้คำแนะนำ', 'ไม่ต้องกังวล เราแนะนำทีละขั้นให้'],
  ['academic', 'วิชาการ อ้างอิงเหตุผล', 'ข้อมูลชี้ว่าปัจจัยสำคัญมีสามประการ'],
  ['funny', 'สนุก มีอารมณ์ขัน', 'เรื่องนี้ไม่ยาก ยากกว่าคือเลือกว่าจะเริ่มตรงไหน'],
];
export const POVS: Opt[] = [['first', 'เรา'], ['second', 'คุณ'], ['third', 'คนกลาง']];
export const LANGS: Opt[] = [['thai', 'ไทย'], ['english', 'อังกฤษ']];
export const COUNTRIES: Opt[] = [['thailand', 'ประเทศไทย'], ['united_states', 'สหรัฐอเมริกา']];
export const LENGTHS: Opt<number>[] = [[1000, 'สั้น', 'ราว 1,000 คำ'], [1500, 'กลาง', 'ราว 1,500 คำ'], [2000, 'ยาว', 'ราว 2,000 คำ']];
export const FRAMES: Opt[] = [['standard', 'ปกติ'], ['PAS', 'ปัญหาแล้วทางแก้'], ['AIDA', 'ชวนให้ซื้อ (AIDA)'], ['auto', 'AI เลือกเอง']];
export const PARTS: [Key, string][] = [['keyTakeaways', 'สรุปประเด็นต้นบทความ'], ['faqs', 'คำถามที่พบบ่อย'], ['conclusion', 'บทสรุปท้าย'], ['aeo', 'ย่อหน้าตอบคำถามตรงๆ (ให้ AI ค้นหาหยิบไปตอบ)']];
export const FORMATS: [Key, string][] = [['formattingBold', 'ตัวหนา'], ['formattingLists', 'รายการเป็นข้อ'], ['formattingTables', 'ตาราง'], ['formattingQuotes', 'กล่องคำพูด'], ['formattingItalics', 'ตัวเอียง']];
export const AUDIENCES = ['คนที่กำลังหาผู้ให้บริการ', 'คนที่กำลังหาข้อมูล', 'คนที่กำลังจะซื้อสินค้า', 'เจ้าของธุรกิจ', 'ฝ่ายจัดซื้อขององค์กร', 'มือใหม่ที่เพิ่งเริ่มศึกษา', 'ผู้เชี่ยวชาญในสายงาน', 'บุคคลทั่วไป'];
export const label = (list: Opt<any>[], v: unknown) => list.find(o => o[0] === v)?.[1] ?? String(v ?? '');

/** ค่าที่ระบบเลือกให้จากคีย์เวิร์ดและข้อมูลของโปรเจ็กต์ เมื่อผู้ใช้ไม่ได้ตั้งเอง (ไม่แต่งลิงก์หรือคำที่ไม่มีจริง) */
export function analyze(keyword: string, links: string[] = []): Values {
  const en = !!keyword && !/[ก-๙]/.test(keyword);
  const buy = /ราคา|รับ|จ้าง|บริการ|ซื้อ|บริษัท|price|buy|service/i.test(keyword);
  const how = /คือ|วิธี|อย่างไร|ไหม|how|what/i.test(keyword);
  return {
    language: en ? 'english' : 'thai', targetCountry: en ? 'united_states' : 'thailand',
    tone: buy ? 'persuasive' : how ? 'conversational' : 'professional',
    pov: buy ? 'second' : 'third', copywritingFramework: buy ? 'PAS' : 'standard',
    lengthWords: how ? 2000 : 1500, audience: buy ? AUDIENCES[0] : AUDIENCES[1],
    secondaryKeywords: [], outline: [], cta: '',
    keyTakeaways: true, faqs: true, conclusion: true, aeo: true,
    formattingBold: true, formattingLists: true, formattingTables: true, formattingQuotes: true, formattingItalics: true,
    sitemaps: [], includeLinks: links, linksPerH2: 2,
    autoExternalLinks: true, includeSources: [], excludeSources: [],
    coverToggle: true, aspectRatio: '16:9', inlineCount: 3, imageStyle: '',
  };
}

/** ส่งคำสั่งสั้นๆ ให้ AI ของระบบ แล้วคืนเป็นทีละบรรทัด */
async function askAI(prompt: string): Promise<string[]> {
  const res = await apiFetch('/api/proxy/completions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', content: `${prompt}\nตอบทีละบรรทัด บรรทัดละหนึ่งรายการ ไม่ต้องมีคำอธิบายอื่น` }] }) });
  if (!res.ok) throw new Error('AI ไม่ตอบ ลองใหม่อีกครั้ง');
  let out = '';
  for (const line of (await res.text()).split('\n')) {
    if (!line.startsWith('data: ') || line.includes('[DONE]')) continue;
    let data: any;
    try { data = JSON.parse(line.slice(6)); } catch { continue; }
    if (data.error) throw new Error('AI ไม่ตอบ ลองใหม่อีกครั้ง');
    out += data.choices?.[0]?.delta?.content || '';
  }
  const list = out.split('\n').map(l => l.replace(/^\s*(?:[-*•#]+|\d+[.)])\s*/, '').replace(/^["“]|["”]$|\*\*/g, '').trim()).filter(Boolean);
  if (!list.length) throw new Error('AI ไม่ตอบ ลองใหม่อีกครั้ง');
  return list.slice(0, 8);
}

/* ---------- สถานะของค่า: ที่ผู้ใช้ตั้งเอง ทับค่าที่ระบบเลือก ---------- */
export interface Ctx { auto: Values; own: Values; set: (k: Key, v: any) => void; get: (k: Key) => any }
export const makeCtx = (auto: Values, own: Values, setOwn: (fn: (o: Values) => Values) => void): Ctx => ({
  auto, own,
  get: k => (own as any)[k] ?? (auto as any)[k],
  set: (k, v) => setOwn(o => { const next: any = { ...o }; if (v === undefined) delete next[k]; else next[k] = v; return next; }),
});

/* ---------- ตัวควบคุม ---------- */
export const ring = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A62] focus-visible:ring-offset-2';
export const field = `w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-[#10231B] placeholder:text-slate-400 ${ring}`;

const GREEN = 'bg-[#E6F4EE] text-[#0B8A62]', AMBER = 'bg-amber-100 text-amber-700', SKY = 'bg-sky-100 text-sky-700';
const ICONS: Record<string, [LucideIcon, string]> = {
  'คีย์เวิร์ดหลัก': [KeyRound, GREEN], 'ชื่อบทความ': [Type, GREEN], 'คีย์เวิร์ดแทรก': [BadgeCheck, GREEN], 'โครงหัวข้อ': [Heading, GREEN],
  'น้ำเสียง': [Volume2, AMBER], 'เรียกตัวเองและคนอ่านว่า': [MessageCircle, AMBER], 'คนอ่านคือใคร': [Users, AMBER], 'ภาษา': [Languages, AMBER], 'ประเทศ': [Flag, AMBER],
  'ความยาว': [Ruler, AMBER], 'วิธีเล่าเรื่อง': [Route, AMBER], 'ส่วนประกอบในบทความ': [Puzzle, AMBER], 'การจัดหน้า': [LayoutTemplate, AMBER], 'ปุ่มชวนติดต่อท้ายบทความ': [MousePointerClick, AMBER],
  'ลิงก์ไปหน้าในเว็บคุณ': [Link2, SKY], 'Sitemap ให้ AI หาหน้าเพิ่ม': [FileText, SKY], 'ใส่ลิงก์กี่อันต่อหัวข้อ': [Plus, SKY], 'อ้างอิงเว็บข้างนอก': [BookOpen, SKY],
  'เว็บที่อยากให้อ้าง': [ShieldCheck, SKY], 'เว็บที่ห้ามอ้าง': [ShieldBan, SKY], 'ภาพปก': [Image, SKY], 'รูปในบทความ': [Images, SKY], 'สัดส่วนภาพ': [Ratio, SKY], 'สไตล์ภาพ': [Palette, SKY],
};
const TONE_ICONS: Record<string, LucideIcon> = { professional: BadgeCheck, conversational: MessageCircle, persuasive: Megaphone, friendly: HeartHandshake, academic: GraduationCap, funny: PartyPopper };

/** หัวข้อหนึ่งเรื่อง: บอกว่าตอนนี้ระบบเลือกให้ หรือผู้ใช้ตั้งเอง */
export function Block({ title, k, ctx, extra, children }: { title: string; k?: Key | Key[]; ctx: Ctx; extra?: ReactNode; children: ReactNode }) {
  const keys = k === undefined ? [] : Array.isArray(k) ? k : [k];
  const mine = keys.some(x => (ctx.own as any)[x] !== undefined);
  const [Icon, tint] = ICONS[title] ?? [Sparkles, GREEN];
  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={`flex size-8 items-center justify-center rounded-lg ${tint}`}><Icon className="size-4" /></span>
        <h4 className="text-sm font-bold text-[#10231B]">{title}</h4>
        {keys.length > 0 && (mine
          ? <button type="button" className={`cursor-pointer text-xs font-semibold text-amber-700 underline underline-offset-4 ${ring}`} onClick={() => keys.forEach(x => ctx.set(x, undefined))}>กลับเป็นอัตโนมัติ</button>
          : <span className="text-xs text-[#0B8A62]">ระบบเลือกให้</span>)}
        <span className="ml-auto">{extra}</span>
      </div>
      {children}
    </div>
  );
}

export function Pick<T extends string | number>({ options, value, onChange, cols = 'flex flex-wrap' }: { options: Opt<T>[]; value: T; onChange: (v: T) => void; cols?: string }) {
  return (
    <div className={`${cols} gap-2`} role="radiogroup">
      {options.map(([v, name, note]) => {
        const on = v === value;
        const Icon = TONE_ICONS[String(v)];
        return (
          <button key={String(v)} type="button" role="radio" aria-checked={on} onClick={() => onChange(v)}
            className={`relative flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 text-left text-sm ${ring} ${on ? 'border-[#0B8A62] bg-[#E6F4EE] text-[#10231B] ring-1 ring-[#0B8A62]' : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'}`}>
            {Icon && <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${on ? 'bg-[#0B8A62] text-white' : 'bg-slate-100 text-slate-500'}`}><Icon className="size-4" /></span>}
            <span className="min-w-0">
              <span className="block font-semibold">{name}</span>
              {note && <span className="mt-0.5 block text-xs text-slate-500">{note}</span>}
            </span>
            {on && <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-[#0B8A62] text-white"><Check className="size-3" strokeWidth={3} /></span>}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({ on, onChange, children }: { key?: string; on: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className={`flex w-full cursor-pointer items-center justify-between gap-4 rounded-lg py-1.5 text-left text-sm text-[#10231B] ${ring}`}>
      <span>{children}</span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? 'bg-[#0B8A62]' : 'bg-slate-300'}`}>
        <span className={`absolute top-1 size-4 rounded-full bg-white transition-all ${on ? 'left-6' : 'left-1'}`} />
      </span>
    </button>
  );
}

function Stepper({ value, min, max, onChange, unit }: { value: number; min: number; max: number; onChange: (v: number) => void; unit: string }) {
  const b = `flex size-10 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-30 ${ring}`;
  return (
    <div className="flex items-center gap-3">
      <button type="button" className={b} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label="ลด"><Minus className="size-4" /></button>
      <span className="w-20 text-center text-sm font-bold">{value} {unit}</span>
      <button type="button" className={b} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label="เพิ่ม"><Plus className="size-4" /></button>
    </div>
  );
}

const addBtn = `inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0B8A62] px-4 text-sm font-bold text-white hover:bg-[#0A7A57] ${ring}`;

function Items({ list, onChange, placeholder }: { list: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [draft, setDraft] = useState('');
  const add = () => { if (draft.trim()) { onChange([...list, draft.trim()]); setDraft(''); } };
  return (
    <div>
      {list.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2">
          {list.map((x, i) => (
            <li key={i} className="flex items-center gap-1.5 rounded-lg bg-slate-100 py-1.5 pl-3 pr-2 text-sm">
              {x}<button type="button" className={`cursor-pointer text-slate-400 hover:text-rose-600 ${ring}`} aria-label={`เอา ${x} ออก`} onClick={() => onChange(list.filter((_, n) => n !== i))}><X className="size-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input className={field} value={draft} placeholder={placeholder} aria-label={placeholder} onChange={e => setDraft(e.target.value)} onBlur={add} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
        <button type="button" className={addBtn} onClick={add}><Plus className="size-4" /> เพิ่ม</button>
      </div>
    </div>
  );
}

const SUGGEST = ['คืออะไร', 'ข้อดี', 'วิธีเลือก', 'ราคา', 'ข้อควรระวัง'];
function Outline({ list, onChange, keyword }: { list: string[]; onChange: (v: string[]) => void; keyword: string }) {
  const [draft, setDraft] = useState('');
  const add = () => { if (draft.trim()) { onChange([...list, draft.trim()]); setDraft(''); } };
  const swap = (i: number, j: number) => { const a = [...list]; [a[i], a[j]] = [a[j], a[i]]; onChange(a); };
  const tool = `cursor-pointer rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#10231B] disabled:cursor-default disabled:opacity-20 ${ring}`;
  return (
    <div className="space-y-2">
      {list.length === 0 && <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">ยังไม่กำหนดหัวข้อ AI จะวางโครงให้เอง</p>}
      {list.map((raw, i) => {
        const sub = raw.startsWith('### ');
        const textValue = sub ? raw.slice(4) : raw;
        const put = (t: string, s: boolean) => onChange(list.map((x, n) => n === i ? (s ? '### ' : '') + t : x));
        return (
          <div key={i} className={`flex items-center gap-1 ${sub ? 'pl-8' : ''}`}>
            <button type="button" className={`${tool} w-10 text-xs font-bold`} onClick={() => put(textValue, !sub)} title="สลับหัวข้อหลัก / หัวข้อย่อย">{sub ? 'H3' : 'H2'}</button>
            <input className={field} value={textValue} aria-label={`หัวข้อที่ ${i + 1}`} onChange={e => put(e.target.value, sub)} />
            <button type="button" className={tool} disabled={i === 0} onClick={() => swap(i, i - 1)} aria-label="เลื่อนขึ้น"><ArrowUp className="size-4" /></button>
            <button type="button" className={tool} disabled={i === list.length - 1} onClick={() => swap(i, i + 1)} aria-label="เลื่อนลง"><ArrowDown className="size-4" /></button>
            <button type="button" className={tool} onClick={() => onChange(list.filter((_, n) => n !== i))} aria-label="ลบหัวข้อ"><X className="size-4" /></button>
          </div>
        );
      })}
      <div className="flex gap-2">
        <input className={field} value={draft} placeholder="พิมพ์หัวข้อของคุณเอง" aria-label="หัวข้อใหม่" onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
        <button type="button" className={addBtn} onClick={add}><Plus className="size-4" /> เพิ่มหัวข้อ</button>
      </div>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {SUGGEST.map(s => <button key={s} type="button" className={`cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-[#0B8A62] hover:text-[#0B8A62] ${ring}`} onClick={() => onChange([...list, `${keyword} ${s}`.trim()])}>+ {s}</button>)}
      </div>
    </div>
  );
}

const aiBtnClass = `inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#E6F4EE] px-3 py-1.5 text-xs font-bold text-[#0B8A62] hover:bg-[#d6ece3] disabled:cursor-wait disabled:opacity-60 ${ring}`;

function AiButton({ children, prompt, onResult }: { children: string; prompt: string; onResult: (list: string[]) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <span className="flex items-center gap-2">
      {error && <span role="alert" className="text-xs text-rose-600">{error}</span>}
      <button type="button" className={aiBtnClass} disabled={busy} onClick={async () => {
        setBusy(true); setError('');
        try { onResult(await askAI(prompt)); } catch (e: any) { setError(e.message); } finally { setBusy(false); }
      }}>
        {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />} {children}
      </button>
    </span>
  );
}

/* ---------- เนื้อหา 6 ส่วน ---------- */
export interface Item { keyword: string; title: string; setKeyword: (v: string) => void; setTitle: (v: string) => void }
function Audience({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [typing, setTyping] = useState(false);
  const other = typing || (!!value && !AUDIENCES.includes(value));
  return (
    <div className="space-y-2">
      <select className={`${field} cursor-pointer`} aria-label="คนอ่านคือใคร" value={other ? '_other' : value}
        onChange={e => { const v = e.target.value; setTyping(v === '_other'); onChange(v === '_other' ? '' : v); }}>
        {AUDIENCES.map(a => <option key={a} value={a}>{a}</option>)}
        <option value="_other">อื่นๆ (พิมพ์เอง)</option>
      </select>
      {other && <input className={field} value={value} placeholder="เช่น เจ้าของร้านกาแฟที่เพิ่งเปิด" aria-label="ระบุคนอ่าน" onChange={e => onChange(e.target.value)} />}
    </div>
  );
}

type P = { ctx: Ctx; item?: Item; rest?: boolean }; // rest = ซ่อนข้อที่ popup หน้าเดียวโชว์ไว้ข้างบนแล้ว

export function Basics({ ctx, item }: P) {
  const [ideas, setIdeas] = useState<string[]>([]);
  return (
    <>
      {item && (
        <>
          <Block title="คีย์เวิร์ดหลัก" ctx={ctx}><input className={field} value={item.keyword} onChange={e => item.setKeyword(e.target.value)} /></Block>
          <Block title="ชื่อบทความ" ctx={ctx} extra={<AiButton prompt={`คิดชื่อบทความ SEO 3 ชื่อ สำหรับคีย์เวิร์ด "${item.keyword}" ใช้ภาษาเดียวกับคีย์เวิร์ด`} onResult={l => setIdeas(l.slice(0, 3))}>ให้ AI คิดชื่อ</AiButton>}>
            <input className={field} value={item.title} placeholder="เว้นว่างไว้ AI ตั้งให้ตอนเขียน" onChange={e => item.setTitle(e.target.value)} />
            {ideas.map(t => <button key={t} type="button" className={`mt-2 block w-full cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-left text-sm hover:border-[#0B8A62] hover:bg-[#E6F4EE] ${ring}`} onClick={() => { item.setTitle(t); setIdeas([]); }}>{t}</button>)}
          </Block>
        </>
      )}
      <Block title="คีย์เวิร์ดแทรก" k="secondaryKeywords" ctx={ctx} extra={item && <AiButton prompt={`แนะนำคีย์เวิร์ดรอง 6 คำที่ควรแทรกในบทความเรื่อง "${item.keyword}" ใช้ภาษาเดียวกับคีย์เวิร์ด`} onResult={l => ctx.set('secondaryKeywords', [...new Set([...(ctx.get('secondaryKeywords') || []), ...l.slice(0, 6)])])}>ให้ AI แนะนำ</AiButton>}>
        <Items list={ctx.get('secondaryKeywords') || []} onChange={v => ctx.set('secondaryKeywords', v)} placeholder="พิมพ์คีย์เวิร์ดที่อยากแทรก" />
      </Block>
    </>
  );
}

export function Voice({ ctx, rest }: P) {
  return (
    <>
      {!rest && <Block title="น้ำเสียง" k="tone" ctx={ctx}><Pick options={TONES} value={ctx.get('tone')} onChange={v => ctx.set('tone', v)} cols="grid sm:grid-cols-2" /></Block>}
      <Block title="เรียกตัวเองและคนอ่านว่า" k="pov" ctx={ctx}><Pick options={POVS} value={ctx.get('pov')} onChange={v => ctx.set('pov', v)} /></Block>
      <Block title="คนอ่านคือใคร" k="audience" ctx={ctx}><Audience value={ctx.get('audience') || ''} onChange={v => ctx.set('audience', v)} /></Block>
      <div className="grid gap-x-6 sm:grid-cols-2 [&>*]:!pt-4">
        <Block title="ภาษา" k="language" ctx={ctx}><Pick options={LANGS} value={ctx.get('language')} onChange={v => ctx.set('language', v)} /></Block>
        <Block title="ประเทศ" k="targetCountry" ctx={ctx}><Pick options={COUNTRIES} value={ctx.get('targetCountry')} onChange={v => ctx.set('targetCountry', v)} /></Block>
      </div>
    </>
  );
}

export function Shape({ ctx, rest }: P) {
  return (
    <>
      {!rest && <Block title="ความยาว" k="lengthWords" ctx={ctx}><Pick options={LENGTHS} value={ctx.get('lengthWords')} onChange={v => ctx.set('lengthWords', v)} cols="grid grid-cols-3" /><input type="range" min={500} max={3000} step={100} value={ctx.get('lengthWords')} onChange={e => ctx.set('lengthWords', +e.target.value)} aria-label="จำนวนคำ" className="mt-3 w-full cursor-pointer accent-[#0B8A62]" /><p className="text-xs text-slate-500">ประมาณ {ctx.get('lengthWords')} คำ</p></Block>}
      <Block title="วิธีเล่าเรื่อง" k="copywritingFramework" ctx={ctx}><Pick options={FRAMES} value={ctx.get('copywritingFramework')} onChange={v => ctx.set('copywritingFramework', v)} /></Block>
      <Block title="ส่วนประกอบในบทความ" k={PARTS.map(p => p[0])} ctx={ctx}>
        {PARTS.map(([k, name]) => <Toggle key={k} on={!!ctx.get(k)} onChange={v => ctx.set(k, v)}>{name}</Toggle>)}
      </Block>
      <Block title="การจัดหน้า" k={FORMATS.map(f => f[0])} ctx={ctx}>
        <div className="flex flex-wrap gap-2">
          {FORMATS.map(([k, name]) => (
            <button key={k} type="button" aria-pressed={!!ctx.get(k)} onClick={() => ctx.set(k, !ctx.get(k))}
              className={`cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-semibold ${ring} ${ctx.get(k) ? 'border-[#0B8A62] bg-[#E6F4EE] text-[#10231B]' : 'border-slate-300 bg-white text-slate-400'}`}>{name}</button>
          ))}
        </div>
      </Block>
      <Block title="ปุ่มชวนติดต่อท้ายบทความ" k="cta" ctx={ctx}><input className={field} value={ctx.get('cta') || ''} placeholder="ลิงก์หรือข้อความชวนติดต่อ เช่น https://line.me/… (เว้นว่าง = ไม่ใส่)" onChange={e => ctx.set('cta', e.target.value)} /></Block>
    </>
  );
}

export function Headings({ ctx, item }: P) {
  const keyword = item?.keyword || '';
  return (
    <Block title="โครงหัวข้อ" k="outline" ctx={ctx} extra={item && <AiButton prompt={`ร่างหัวข้อหลัก (H2) 5 หัวข้อ สำหรับบทความ SEO คีย์เวิร์ด "${keyword}" ใช้ภาษาเดียวกับคีย์เวิร์ด ไม่ต้องมีบทนำและบทสรุป`} onResult={l => ctx.set('outline', l.slice(0, 8))}>ให้ AI ร่างให้</AiButton>}>
      <Outline list={ctx.get('outline') || []} onChange={v => ctx.set('outline', v)} keyword={keyword} />
    </Block>
  );
}

export function Links({ ctx }: P) {
  return (
    <>
      <Block title="ลิงก์ไปหน้าในเว็บคุณ" k="includeLinks" ctx={ctx}><Items list={ctx.get('includeLinks') || []} onChange={v => ctx.set('includeLinks', v)} placeholder="วาง URL แล้วกด Enter" /></Block>
      <Block title="Sitemap ให้ AI หาหน้าเพิ่ม" k="sitemaps" ctx={ctx}><Items list={ctx.get('sitemaps') || []} onChange={v => ctx.set('sitemaps', v)} placeholder="https://เว็บของคุณ/sitemap.xml" /></Block>
      <Block title="ใส่ลิงก์กี่อันต่อหัวข้อ" k="linksPerH2" ctx={ctx}><Stepper value={ctx.get('linksPerH2')} min={0} max={5} unit="ลิงก์" onChange={v => ctx.set('linksPerH2', v)} /></Block>
      <Block title="อ้างอิงเว็บข้างนอก" k="autoExternalLinks" ctx={ctx}><Toggle on={!!ctx.get('autoExternalLinks')} onChange={v => ctx.set('autoExternalLinks', v)}>ให้ AI หาแหล่งอ้างอิงที่น่าเชื่อถือ</Toggle></Block>
      <div className="grid gap-x-6 sm:grid-cols-2 [&>*]:!pt-4">
        <Block title="เว็บที่อยากให้อ้าง" k="includeSources" ctx={ctx}><Items list={ctx.get('includeSources') || []} onChange={v => ctx.set('includeSources', v)} placeholder="เช่น wikipedia.org" /></Block>
        <Block title="เว็บที่ห้ามอ้าง" k="excludeSources" ctx={ctx}><Items list={ctx.get('excludeSources') || []} onChange={v => ctx.set('excludeSources', v)} placeholder="เช่น เว็บคู่แข่ง" /></Block>
      </div>
    </>
  );
}

const STYLES = ['ภาพถ่ายจริง', 'ภาพวาดเรียบง่าย', '3 มิติ'];
export function Media({ ctx }: P) {
  return (
    <>
      <Block title="ภาพปก" k="coverToggle" ctx={ctx}><Toggle on={!!ctx.get('coverToggle')} onChange={v => ctx.set('coverToggle', v)}>ให้ AI สร้างภาพปก</Toggle></Block>
      <Block title="รูปในบทความ" k="inlineCount" ctx={ctx}><Stepper value={ctx.get('inlineCount')} min={0} max={5} unit="รูป" onChange={v => ctx.set('inlineCount', v)} /></Block>
      <Block title="สัดส่วนภาพ" k="aspectRatio" ctx={ctx}><Pick options={[['16:9', 'แนวนอน 16:9'], ['1:1', 'จัตุรัส 1:1']]} value={ctx.get('aspectRatio')} onChange={v => ctx.set('aspectRatio', v)} /></Block>
      <Block title="สไตล์ภาพ" k="imageStyle" ctx={ctx}>
        <input className={field} value={ctx.get('imageStyle') || ''} placeholder="เว้นว่าง = AI เลือกให้เข้ากับเนื้อหา" onChange={e => ctx.set('imageStyle', e.target.value)} />
        <div className="mt-2 flex flex-wrap gap-2">{STYLES.map(s => <button key={s} type="button" className={`cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-[#0B8A62] ${ring}`} onClick={() => ctx.set('imageStyle', s)}>{s}</button>)}</div>
      </Block>
    </>
  );
}

/* ---------- ตัวอย่างหน้าบทความ เปลี่ยนตามที่ตั้ง ---------- */
const Bar = ({ w }: { w: string }) => <span className={`block h-2 rounded bg-slate-200 ${w}`} />;
export function Preview({ ctx, keyword, title }: { ctx: Ctx; keyword: string; title: string }) {
  const g = ctx.get;
  const heads: string[] = g('outline')?.length ? g('outline') : [`${keyword} คืออะไร`, 'วิธีเลือกให้เหมาะ', 'ราคาและสิ่งที่ได้'];
  const pics = g('inlineCount') as number;
  const sample = TONES.find(t => t[0] === g('tone'))?.[2];
  const pic = (t: string) => <div className="flex h-12 items-center justify-center rounded-lg bg-[#E6F4EE] text-xs font-semibold text-[#0B8A62]">{t}</div>;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5" aria-label="ตัวอย่างหน้าบทความ">
      <div className="space-y-3">
        {g('coverToggle') && <div className={`flex items-center justify-center rounded-xl bg-[#0C2A1E] text-xs font-semibold text-emerald-100 ${g('aspectRatio') === '1:1' ? 'mx-auto size-36' : 'aspect-video w-full'}`}>ภาพปก{g('imageStyle') ? `: ${g('imageStyle')}` : ''}</div>}
        <p className="font-heading text-lg font-bold leading-snug text-[#10231B]">{title || `ชื่อบทความเรื่อง ${keyword}`}</p>
        <p className="text-sm leading-relaxed text-slate-600">{sample}</p>
        {g('keyTakeaways') && <div className="space-y-1.5 rounded-lg border border-slate-200 p-3"><p className="text-xs font-bold">สรุปประเด็น</p><Bar w="w-4/5" /><Bar w="w-3/5" /></div>}
        {heads.slice(0, 6).map((h, i) => (
          <div key={i} className={`space-y-1.5 ${h.startsWith('### ') ? 'pl-4' : ''}`}>
            <p className={`font-bold text-[#10231B] ${h.startsWith('### ') ? 'text-xs' : 'text-sm'}`}>{h.replace(/^### /, '')}</p>
            <Bar w="w-full" /><Bar w="w-11/12" />
            {i === 0 && g('includeLinks')?.length > 0 && <p className="text-xs font-semibold text-[#0B8A62] underline">ลิงก์ไป {g('includeLinks')[0]}</p>}
            {i === 0 && g('formattingLists') && <ul className="space-y-1.5 pl-1">{[0, 1].map(n => <li key={n} className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-slate-400" /><Bar w="w-1/2" /></li>)}</ul>}
            {i === 1 && g('formattingTables') && <div className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-slate-200 bg-slate-200">{Array.from({ length: 6 }, (_, n) => <span key={n} className={`h-4 ${n < 3 ? 'bg-slate-100' : 'bg-white'}`} />)}</div>}
            {i < pics && pic(`รูปที่ ${i + 1}`)}
          </div>
        ))}
        {pics > Math.min(heads.length, 6) && pic(`อีก ${pics - Math.min(heads.length, 6)} รูป`)}
        {g('faqs') && <p className="text-sm font-bold">คำถามที่พบบ่อย</p>}
        {g('conclusion') && <div className="space-y-1.5"><p className="text-sm font-bold">สรุป</p><Bar w="w-10/12" /></div>}
        {g('cta') && <p className="rounded-xl bg-[#0B8A62] px-4 py-3 text-center text-sm font-bold text-white">{g('cta')}</p>}
      </div>
    </div>
  );
}

/* ---------- popup ปรับแต่งรายละเอียด SEO 3 แบบ ---------- */
export interface PopupProps { item: ArticleItem | null; auto: Values; onClose: () => void; onSave: (item: ArticleItem) => void }

function useDraft({ item, auto }: PopupProps) {
  const [keyword, setKeyword] = useState('');
  const [title, setTitle] = useState('');
  const [own, setOwn] = useState<Values>({});
  useEffect(() => { if (!item) return; setKeyword(item.keyword); setTitle(item.title); const { reviewed, ...rest } = (item.overrides || {}) as any; setOwn(rest); }, [item]);
  const ctx = makeCtx(auto, own, setOwn);
  const result = (): ArticleItem => ({ ...item!, keyword, title, overrides: Object.keys(own).length ? { ...own, reviewed: true } : undefined });
  return { ctx, item: { keyword, title, setKeyword, setTitle } as Item, result };
}

function Shell({ p, width, result, ctx, hero, children }: { hero?: boolean; p: PopupProps; width: string; result: () => ArticleItem; ctx: Ctx; children: ReactNode }) {
  const n = Object.keys(ctx.own).length;
  return (
    <Dialog open={!!p.item} onOpenChange={o => !o && p.onClose()}>
      <DialogContent className={`${hero ? '[&>button]:!text-white [&>button:hover]:!bg-white/15' : ''} flex h-[90vh] w-[96vw] flex-col gap-0 overflow-hidden !rounded-3xl bg-white p-0 sm:p-0 ${width}`}>
        <div className={`flex shrink-0 items-center gap-4 px-7 pr-16 ${hero ? 'bg-[#0C2A1E] py-4' : 'border-b border-slate-200 py-5'}`}>
          {hero && <Mascot pose="gear" className="hidden h-16 sm:block" />}
          <div>
            <DialogTitle className={`font-heading text-2xl font-bold ${hero ? 'text-white' : 'text-[#10231B]'}`}>ปรับแต่งรายละเอียด SEO</DialogTitle>
            <DialogDescription className={`mt-1 text-sm ${hero ? 'text-emerald-100/80' : 'text-slate-500'}`}>ระบบเลือกค่าให้ครบแล้ว แก้เฉพาะข้อที่อยากเปลี่ยน</DialogDescription>
          </div>
        </div>
        {children}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-7 py-4">
          <span className="text-sm text-slate-500">{n ? `คุณแก้เอง ${n} ข้อ` : 'ใช้ค่าอัตโนมัติทั้งหมด'}</span>
          <div className="flex gap-2">
            <button type="button" className={`cursor-pointer rounded-xl px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-200/60 ${ring}`} onClick={p.onClose}>ยกเลิก</button>
            <button type="button" className={`cursor-pointer rounded-xl bg-[#0B8A62] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#0A7A57] ${ring}`} onClick={() => p.onSave(result())}>บันทึกและอัปเดต</button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const SECTIONS = [
  { name: 'ชื่อและคำ', C: Basics, sum: (c: Ctx, i: Item) => i.title || 'AI ตั้งชื่อให้' },
  { name: 'โครงหัวข้อ', C: Headings, sum: (c: Ctx) => c.get('outline')?.length ? `${c.get('outline').length} หัวข้อ` : 'AI วางให้' },
  { name: 'น้ำเสียงและคนอ่าน', C: Voice, sum: (c: Ctx) => label(TONES, c.get('tone')) },
  { name: 'ความยาวและหน้าตา', C: Shape, sum: (c: Ctx) => `${label(LENGTHS, c.get('lengthWords'))} ราว ${c.get('lengthWords')} คำ` },
  { name: 'ลิงก์', C: Links, sum: (c: Ctx) => `ในเว็บ ${c.get('includeLinks')?.length || 0}, ข้างนอก${c.get('autoExternalLinks') ? 'เปิด' : 'ปิด'}` },
  { name: 'รูปภาพ', C: Media, sum: (c: Ctx) => `${c.get('coverToggle') ? 'มีปก, ' : ''}${c.get('inlineCount')} รูป` },
];

/** แบบ 1: เมนูซ้ายแบบต้นฉบับ แต่บอกค่าที่จะใช้ใต้ชื่อเมนูเลย */
export function PopupMenu(p: PopupProps) {
  const d = useDraft(p);
  const [at, setAt] = useState(0);
  useEffect(() => setAt(0), [p.item?.id]);
  const Body = SECTIONS[at].C;
  return (
    <Shell p={p} width="!max-w-[1000px]" ctx={d.ctx} result={d.result}>
      <div className="flex min-h-0 flex-1 flex-col bg-slate-50 md:flex-row">
        <nav className="flex shrink-0 gap-1.5 overflow-x-auto p-4 md:w-64 md:flex-col md:overflow-y-auto">
          {SECTIONS.map((s, i) => (
            <button key={s.name} type="button" aria-current={i === at ? 'page' : undefined} onClick={() => setAt(i)}
              className={`shrink-0 cursor-pointer rounded-xl px-4 py-2.5 text-left ${ring} ${i === at ? 'bg-[#0B8A62] text-white' : 'text-[#10231B] hover:bg-white'}`}>
              <span className="block text-sm font-bold">{s.name}</span>
              <span className={`block max-w-52 truncate text-xs ${i === at ? 'text-emerald-100' : 'text-slate-500'}`}>{s.sum(d.ctx, d.item)}</span>
            </button>
          ))}
        </nav>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 md:pl-0">
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white p-6"><Body ctx={d.ctx} item={d.item} /></div>
        </div>
      </div>
    </Shell>
  );
}

const MORE = [
  SECTIONS[1],
  { name: 'คนอ่านและภาษา', C: Voice, sum: (c: Ctx) => `${label(LANGS, c.get('language'))}, เรียกคนอ่านว่า “${label(POVS, c.get('pov'))}”` },
  { name: 'หน้าตาบทความ', C: Shape, sum: (c: Ctx) => `${PARTS.filter(x => c.get(x[0])).length} ส่วนประกอบ` },
  ...SECTIONS.slice(4),
];

/** แบบ 2: หน้าเดียว เรื่องที่แก้บ่อยเปิดไว้ ที่เหลือพับโดยเห็นค่า */
export function PopupOnePage(p: PopupProps) {
  const d = useDraft(p);
  const [open, setOpen] = useState('');
  useEffect(() => setOpen(''), [p.item?.id]);
  return (
    <Shell p={p} width="!max-w-[760px]" ctx={d.ctx} result={d.result}>
      <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50 p-4 sm:p-5">
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white p-6">
          <Basics ctx={d.ctx} item={d.item} />
          <Block title="น้ำเสียง" k="tone" ctx={d.ctx}><Pick options={TONES.map(t => [t[0], t[1]] as Opt)} value={d.ctx.get('tone')} onChange={v => d.ctx.set('tone', v)} /></Block>
          <Block title="ความยาว" k="lengthWords" ctx={d.ctx}><Pick options={LENGTHS} value={d.ctx.get('lengthWords')} onChange={v => d.ctx.set('lengthWords', v)} cols="grid grid-cols-3" /></Block>
        </div>
        <div className="mt-4 divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {MORE.map(s => {
            const on = open === s.name;
            const Body = s.C;
            return (
              <div key={s.name}>
                <button type="button" aria-expanded={on} onClick={() => setOpen(on ? '' : s.name)} className={`flex w-full cursor-pointer items-center gap-4 px-6 py-4 text-left hover:bg-slate-50 ${ring}`}>
                  <span className="text-sm font-bold text-[#10231B]">{s.name}</span>
                  <span className="ml-auto truncate text-sm text-slate-500">{s.sum(d.ctx, d.item)}</span>
                  <ChevronDown className={`size-4 shrink-0 text-slate-400 transition-transform ${on ? 'rotate-180' : ''}`} />
                </button>
                {on && <div className="divide-y divide-slate-100 border-t border-slate-100 px-6 py-5"><Body ctx={d.ctx} item={d.item} rest /></div>}
              </div>
            );
          })}
        </div>
      </div>
    </Shell>
  );
}

/** แบบ 3: ตั้งค่าซ้าย เห็นหน้าตาบทความขวา */
export function PopupPreview(p: PopupProps) {
  const d = useDraft(p);
  const tabs = [
    ['เนื้อหา', [Basics, Headings], FileText, 'ชื่อ คำ โครงหัวข้อ', 'bg-[#0B8A62]', GREEN],
    ['สำนวนและหน้าตา', [Voice, Shape], Palette, 'น้ำเสียง ความยาว', 'bg-amber-500', AMBER],
    ['ลิงก์และรูป', [Links, Media], Images, 'ลิงก์ และรูปภาพ', 'bg-sky-600', SKY],
  ] as const;
  const [at, setAt] = useState(0);
  useEffect(() => setAt(0), [p.item?.id]);
  return (
    <Shell hero p={p} width="!max-w-[1180px]" ctx={d.ctx} result={d.result}>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        <div className="flex min-w-0 flex-1 flex-col lg:min-h-0">
          <div className="grid shrink-0 grid-cols-3 gap-3 border-b border-slate-200 p-4" role="tablist">
            {tabs.map(([name, , Icon, note, solid, soft], i) => (
              <button key={name} type="button" role="tab" aria-selected={at === i} onClick={() => setAt(i)}
                className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3 text-left ${ring} ${at === i ? `${solid} border-transparent text-white shadow-md` : 'border-slate-200 bg-white text-[#10231B] hover:border-slate-400'}`}>
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${at === i ? 'bg-white/20' : soft}`}><Icon className="size-5" /></span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold leading-tight">{name}</span>
                  <span className={`hidden truncate text-xs sm:block ${at === i ? 'text-white/85' : 'text-slate-500'}`}>{note}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="divide-y divide-slate-100 p-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {tabs[at][1].map((Body, i) => <Body key={`${at}-${i}`} ctx={d.ctx} item={d.item} />)}
          </div>
        </div>
        <aside className="shrink-0 border-t border-slate-200 bg-slate-100 p-4 lg:w-[420px] lg:overflow-y-auto lg:border-l lg:border-t-0">
          <p className="mb-3 text-sm font-bold text-[#10231B]">บทความจะออกมาประมาณนี้</p>
          <Preview ctx={d.ctx} keyword={d.item.keyword} title={d.item.title} />
        </aside>
      </div>
    </Shell>
  );
}

/* ---------- แท็บ "การตั้งค่า" (ใช้กับทุกบทความของโปรเจ็กต์) ---------- */
const GROUPS = [
  { name: 'น้ำเสียงและคนอ่าน', C: Voice }, { name: 'ความยาวและหน้าตา', C: Shape },
  { name: 'คีย์เวิร์ดแทรก', C: Basics }, { name: 'ลิงก์', C: Links }, { name: 'รูปภาพ', C: Media },
];
export function SeoSettings({ auto, manual, set, sample }: { auto: Values; manual: Values; set: (k: Key, v: any) => void; sample: string }) {
  const [at, setAt] = useState(0);
  const ctx: Ctx = { auto, own: manual, set, get: k => (manual as any)[k] ?? (auto as any)[k] };
  const Body = GROUPS[at].C;
  return (
    <div className="grid w-full items-start gap-5 lg:grid-cols-[230px_minmax(0,1fr)] xl:grid-cols-[230px_minmax(0,1fr)_380px]">
      <nav className="flex gap-1 overflow-x-auto lg:flex-col">
        {GROUPS.map((g, i) => (
          <button key={g.name} type="button" aria-current={at === i ? 'page' : undefined} onClick={() => setAt(i)}
            className={`shrink-0 cursor-pointer rounded-xl px-4 py-3 text-left text-sm font-semibold ${ring} ${at === i ? 'bg-[#0B8A62] text-white' : 'text-[#10231B] hover:bg-white'}`}>{g.name}</button>
        ))}
        <p className="mt-3 hidden px-4 text-xs leading-relaxed text-slate-500 lg:block">ไม่ต้องตั้งก็สร้างได้ ข้อที่แก้ที่นี่จะใช้กับทุกบทความ</p>
      </nav>
      <section className="rounded-2xl border border-slate-200 bg-white">
        <h2 className="border-b border-slate-100 px-7 py-4 font-heading text-xl font-bold text-[#10231B]">{GROUPS[at].name}</h2>
        <div className="divide-y divide-slate-100 px-7 py-5"><Body ctx={ctx} /></div>
      </section>
      <aside className="hidden xl:block">
        <p className="mb-3 text-sm font-bold text-[#10231B]">ตัวอย่างจากคำว่า “{sample}”</p>
        <Preview ctx={ctx} keyword={sample} title="" />
      </aside>
    </div>
  );
}
