// ดีไซน์หน้า Topical Map รอบ 3 (ข้อมูลจำลอง ไม่เรียก API)
// 1) เข้าหน้านี้มาเจอ "เลือก plan" ก่อน (หรือสร้างใหม่) ยังไม่มีอย่างอื่นให้เห็น
// 2) เปิด plan แล้วเป็นพื้นที่ทำงานสงบ: แท็บ ผัง / รายการ / ตั้งค่า + แผงข้างเดียวที่พับได้ + ปุ่มหลักปุ่มเดียว
import { useEffect, useMemo, useRef, useState, type ComponentType, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Building2, Check, ChevronDown, ChevronRight, Clock, Copy, FileText, Globe, Lightbulb, List, Loader2,
  Maximize2, Minus, MoreHorizontal, Network, PanelRightClose, PanelRightOpen, Plus, RotateCcw, Save, Scan, Search, Send,
  Settings, Sparkles, Target, Trash2, X,
} from 'lucide-react';
import Mascot from '../../components/Mascot';
import { JOURNEY, MOCK, nextOf } from './kit';
import { field, label, panel, primary, quiet, segment, segmentItem } from '../../lib/ui';

export const styles: string[] = ['เลือก plan ก่อน แล้วเข้าพื้นที่ทำงานสงบ'];

/* ================= ข้อมูลจำลอง ================= */
const SVC = MOCK.services;
const BIZ = { brand: MOCK.project, type: 'โรงงานรับยิงเลเซอร์ ตัดและกัดลึก ทั้งโลหะและอะคริลิก', audience: 'เจ้าของร้านค้า SME, คนทำของที่ระลึก', filled: 5, total: 8 };
const BIZ_WORDS = ['ยิงเลเซอร์โลโก้', 'งานกัดลึก', 'ตัดอะคริลิก', 'ยิงเลเซอร์โลโก้ ราคา'];

interface Form { name: string; keyword: string; brand: string; businessType: string; mainProduct: string; audience: string; extra: string }
const BLANK: Form = { name: '', keyword: '', brand: BIZ.brand, businessType: BIZ.type, mainProduct: SVC.join(', '), audience: BIZ.audience, extra: '' };
const missingOf = (f: Form) => [!f.name.trim() && 'ชื่อ plan', !f.keyword.trim() && 'คีย์เวิร์ดหลัก', !f.brand.trim() && 'ชื่อแบรนด์', !f.businessType.trim() && 'ประเภทธุรกิจ'].filter(Boolean) as string[];

type Status = 'ready' | 'draft' | 'generating';
interface Plan { id: string; form: Form; status: Status; topics: number; done: number; edited: string }
const PLANS0: Plan[] = [
  { id: 'pl1', form: { ...BLANK, name: 'แผน SEO ยิงเลเซอร์โลโก้', keyword: 'ยิงเลเซอร์โลโก้' }, status: 'ready', topics: 36, done: 6, edited: 'วันนี้ 10:42' },
  { id: 'pl3', form: { ...BLANK, name: 'แผนตัดอะคริลิก', keyword: 'ตัดอะคริลิก' }, status: 'ready', topics: 36, done: 14, edited: '3 สัปดาห์ก่อน' },
  { id: 'pl2', form: { ...BLANK, name: 'แผนงานกัดลึก (ร่าง)', keyword: 'งานกัดลึก' }, status: 'draft', topics: 0, done: 0, edited: 'เมื่อวาน' },
];
const STATUS: Record<Status, { t: string; c: string }> = {
  ready: { t: 'พร้อมใช้', c: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  draft: { t: 'ร่าง ยังไม่มีผัง', c: 'bg-slate-100 text-slate-600 ring-slate-200' },
  generating: { t: 'กำลังสร้าง', c: 'bg-amber-50 text-amber-900 ring-amber-200' },
};
const Chip = ({ s }: { s: Status }) => <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${STATUS[s].c}`}>{s === 'generating' && <Loader2 className="size-3 animate-spin" />}{STATUS[s].t}</span>;

/* ผัง: 6 กลุ่มตามความตั้งใจของคนค้น (เหมือนผังจริง) */
type BKey = 'info' | 'comm' | 'nav' | 'trans' | 'local' | 'faq';
const BR: { key: BKey; label: string; why: string }[] = [
  { key: 'info', label: 'หาข้อมูล', why: 'คนที่ยังหาข้อมูล ยังไม่ตัดสินใจ บทความที่ตอบคำถามดีจะพาเขาเข้ามารู้จักร้านก่อนใคร' },
  { key: 'comm', label: 'เปรียบเทียบ', why: 'คนที่กำลังชั่งใจเลือกวิธีหรือร้าน ถ้าอธิบายข้อดีข้อเสียตรงๆ เขามักเลือกคุณ' },
  { key: 'nav', label: 'หาแบรนด์', why: 'คนที่รู้จักร้านอยู่แล้ว ทำให้เขาเจอข้อมูลที่ถูกต้องและเชื่อใจได้ทันที' },
  { key: 'trans', label: 'พร้อมซื้อ', why: 'คนที่ตัดสินใจเกือบเสร็จ หัวข้อกลุ่มนี้ปิดการขายได้เร็วที่สุด' },
  { key: 'local', label: 'ค้นในพื้นที่', why: 'คนที่หาร้านใกล้ตัว ช่วยให้ร้านขึ้นในผลค้นหาของพื้นที่คุณ' },
  { key: 'faq', label: 'คำถามที่พบบ่อย', why: 'ตอบข้อสงสัยก่อนสั่ง ลดคำถามซ้ำ และทำให้ลูกค้าตัดสินใจง่ายขึ้น' },
];
const COLORS = [
  { line: '#3F7D63', side: '#27503F', soft: '#EFF5F1', ink: '#24503D' }, { line: '#4A6E8F', side: '#2F475E', soft: '#EFF3F7', ink: '#2F4C68' },
  { line: '#B4694A', side: '#7C4530', soft: '#F9F0EC', ink: '#80432A' }, { line: '#96782F', side: '#655019', soft: '#F7F3E7', ink: '#6A5316' },
  { line: '#7C5C7E', side: '#533C55', soft: '#F4EFF4', ink: '#5A3F5C' }, { line: '#2F7C80', side: '#1D5154', soft: '#ECF5F5', ink: '#1D5A5D' },
];
const bIdx = (k: BKey) => BR.findIndex(b => b.key === k);

interface Leaf { id: string; branch: BKey; kw: string; titles: string[]; seed?: 'w' | 's' }
type Row = [BKey, string, string[], ('w' | 's')?];
const ROWS: Row[] = [
  ['info', 'ยิงเลเซอร์โลโก้ คืออะไร', ['ยิงเลเซอร์โลโก้ คืออะไร ทำอะไรได้บ้าง']],
  ['info', 'งานกัดลึก คืออะไร', ['งานกัดลึกคืออะไร เหมาะกับงานแบบไหน', 'งานกัดลึกกัดได้ลึกสุดกี่มิลลิเมตร'], 's'],
  ['info', 'เลเซอร์ต่างจากสกรีน', ['เลเซอร์ต่างจากสกรีนอย่างไร เลือกแบบไหนดี']],
  ['info', 'ไฟล์ยิงเลเซอร์ ใช้ไฟล์อะไร', ['ไฟล์แบบไหนใช้ยิงเลเซอร์ได้ (AI, DXF, PDF)']],
  ['info', 'อะคริลิกหนาเท่าไรตัดได้', ['อะคริลิกหนาเท่าไรที่เลเซอร์ตัดได้']],
  ['info', 'ยิงเลเซอร์สแตนเลส', ['ยิงเลเซอร์โลโก้บนสแตนเลส ต้องรู้อะไรก่อนสั่งงาน'], 'w'],
  ['comm', 'เลเซอร์ หรือ กัดกรด', ['เลเซอร์หรือกัดกรด แบบไหนคุ้มกว่ากัน']],
  ['comm', 'เลเซอร์ไฟเบอร์ vs CO2', ['เลเซอร์ไฟเบอร์กับ CO2 ต่างกันอย่างไร']],
  ['comm', 'อะคริลิกใส สีทึบ สีกระจก', ['อะคริลิกใส สีทึบ สีกระจก เลือกแบบไหนดี']],
  ['comm', 'งานกัดลึก vs แกะสลักมือ', ['งานกัดลึกต่างจากแกะสลักมืออย่างไร']],
  ['comm', 'ราคาต่อชิ้น vs สั่งเป็นล็อต', ['ยิงเลเซอร์โลโก้ ราคาต่อชิ้น เทียบกับสั่งเป็นล็อต']],
  ['comm', 'เลือกร้านยิงเลเซอร์', ['เลือกร้านยิงเลเซอร์อย่างไรไม่ให้พลาด']],
  ['nav', 'ร้านเลเซอร์ตัวอย่าง', ['ร้านเลเซอร์ตัวอย่าง ใครเราคือใครและรับงานอะไร']],
  ['nav', 'ร้านเลเซอร์ตัวอย่าง รีวิว', ['เสียงจากลูกค้า ร้านเลเซอร์ตัวอย่าง']],
  ['nav', 'ผลงาน ร้านเลเซอร์ตัวอย่าง', ['ผลงานยิงเลเซอร์โลโก้ที่ผ่านมา']],
  ['nav', 'ติดต่อ ร้านเลเซอร์ตัวอย่าง', ['ช่องทางติดต่อและเวลาทำการ']],
  ['nav', 'ร้านเลเซอร์ตัวอย่าง ราคา', ['ร้านเลเซอร์ตัวอย่าง ราคาเริ่มต้นเท่าไร']],
  ['nav', 'งานตัดอะคริลิก ร้านเลเซอร์ตัวอย่าง', ['บริการตัดอะคริลิกของร้านเลเซอร์ตัวอย่าง']],
  ['trans', 'ยิงเลเซอร์โลโก้ ราคา', ['ราคายิงเลเซอร์โลโก้ คิดจากอะไรบ้าง', 'ยิงเลเซอร์โลโก้ ราคาเริ่มต้นและตัวอย่างใบเสนอราคา'], 's'],
  ['trans', 'สั่งยิงเลเซอร์ ขั้นต่ำ', ['สั่งยิงเลเซอร์ ขั้นต่ำกี่ชิ้น ชิ้นเดียวก็รับ'], 'w'],
  ['trans', 'ตัดอะคริลิก ราคา', ['ตัดอะคริลิกตามแบบ ราคาคิดอย่างไร']],
  ['trans', 'ป้ายอะคริลิก ตัวอักษร', ['ป้ายอะคริลิกตัวอักษรตัดเลเซอร์ ทำอย่างไร']],
  ['trans', 'รับยิงเลเซอร์ ด่วน', ['รับยิงเลเซอร์งานด่วน รอรับได้ภายในกี่วัน']],
  ['trans', 'สั่งทำงานกัดลึก', ['สั่งทำงานกัดลึก ต้องเตรียมไฟล์อะไรบ้าง']],
  ['local', 'ยิงเลเซอร์โลโก้ เชียงใหม่', ['ยิงเลเซอร์โลโก้ เชียงใหม่ รับงานชิ้นเดียว'], 's'],
  ['local', 'ร้านยิงเลเซอร์ ใกล้ฉัน', ['ร้านรับยิงเลเซอร์ ใกล้ฉัน เลือกอย่างไรให้ไม่พลาด']],
  ['local', 'ยิงเลเซอร์ ส่งต่างจังหวัด', ['รับยิงเลเซอร์ส่งต่างจังหวัด แพ็กอย่างไรไม่เสียหาย']],
  ['local', 'ตัดอะคริลิก เชียงใหม่', ['ร้านตัดอะคริลิก เชียงใหม่ ตัดตามแบบ']],
  ['local', 'งานกัดลึก เชียงใหม่', ['รับงานกัดลึก เชียงใหม่ ทำชิ้นเดียวได้ไหม']],
  ['local', 'ยิงเลเซอร์ ลำพูน', ['ยิงเลเซอร์โลโก้ ลำพูน ส่งงานได้ภายในวันเดียว']],
  ['faq', 'ยิงเลเซอร์ ชิ้นเดียวรับไหม', ['ยิงเลเซอร์ชิ้นเดียวรับไหม คำตอบและราคา']],
  ['faq', 'ยิงเลเซอร์ ใช้เวลากี่วัน', ['ยิงเลเซอร์ใช้เวลากี่วัน ตั้งแต่ส่งไฟล์ถึงรับของ']],
  ['faq', 'ยิงเลเซอร์ สีลอกไหม', ['ยิงเลเซอร์บนอลูมิเนียม สีไม่ลอกจริงไหม'], 'w'],
  ['faq', 'ยิงเลเซอร์ รับประกัน', ['งานยิงเลเซอร์มีรับประกันไหม ถ้าเสียหายทำอย่างไร']],
  ['faq', 'ตัดอะคริลิก ส่งไฟล์ยังไง', ['ส่งไฟล์ตัดอะคริลิกอย่างไร ต้องตั้งค่าอะไร']],
  ['faq', 'ยิงเลเซอร์ บนพลาสติก', ['ยิงเลเซอร์บนพลาสติก ABS ควรระวังอะไร']],
];
const LEAVES: Leaf[] = ROWS.map((r, i) => ({ id: `l${i}`, branch: r[0], kw: r[1], titles: r[2], seed: r[3] }));
const GOOGLE = ['ยิงเลเซอร์โลโก้ สแตนเลส', 'ยิงเลเซอร์โลโก้ บนกระเป๋า', 'ยิงเลเซอร์โลโก้ ขั้นต่ำ', 'ยิงเลเซอร์โลโก้ บนแก้ว'];
const ANALYSIS = [
  { id: 's2', title: 'วิเคราะห์ธุรกิจ', lines: [`ประเภทธุรกิจ: ${BIZ.type}`, `บริการหลัก: ${SVC.join(' · ')}`, `กลุ่มเป้าหมาย: ${BIZ.audience}`, 'ความท้าทาย: คนยังไม่รู้ว่าเลเซอร์ทำงานบนวัสดุอะไรได้บ้าง'] },
  { id: 's3', title: 'คีย์เวิร์ดและกลุ่มความตั้งใจ', lines: ['รวม 100 คำ จัดเป็น 6 กลุ่มตามสิ่งที่คนค้นต้องการ', 'คำที่ค้นบ่อย: ยิงเลเซอร์โลโก้ ราคา, ยิงเลเซอร์สแตนเลส'] },
  { id: 's6', title: 'ชื่อบทความแม่และลูก', lines: ['ทุกหัวข้อมีคีย์เวิร์ด 1 คำจากชุด 36 คำของผัง', 'แบ่งเป็นบทความแม่ (Pillar) 1 เรื่อง และบทความลูกตามกลุ่ม'] },
  { id: 's7', title: 'บรีฟเนื้อหา', lines: ['โครงหัวข้อ ลิงก์ภายใน และแนวทาง SEO ของบทความแม่และลูก'] },
];
const GEN_STEPS = ['วิเคราะห์ธุรกิจ', 'หาคีย์เวิร์ดที่คนค้นจริง', 'จัดกลุ่มตามความตั้งใจของคนค้น', 'ตั้งชื่อบทความ', 'เขียนบรีฟเนื้อหา', 'วาดผังหัวข้อ'];

/* ================= ชิ้นส่วนเล็ก ================= */
function Menu({ items, align = 'right', labelText = 'ตัวเลือกเพิ่มเติม' }: { items: { icon: ReactNode; text: string; onClick: () => void; danger?: boolean }[]; align?: 'right' | 'left'; labelText?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [open]);
  return (
    <div ref={ref} className="relative" onKeyDown={(e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)}>
      <button type="button" aria-label={labelText} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)} className={`${quiet} !w-9 !px-0`}><MoreHorizontal className="size-4" /></button>
      {open && (
        <ul role="menu" className={`absolute z-30 mt-1.5 w-52 rounded-xl border border-slate-200 bg-white p-1 shadow-lg ${align === 'right' ? 'right-0' : 'left-0'}`}>
          {items.map(it => (
            <li key={it.text} role="none">
              <button type="button" role="menuitem" onClick={() => { setOpen(false); it.onClick(); }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-emerald-600 ${it.danger ? 'text-red-700 hover:bg-red-50' : 'text-slate-700 hover:bg-slate-50'}`}>
                {it.icon}{it.text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Fold({ title, note, children, open: init = false }: { title: string; note?: string; children: ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(init);
  return (
    <div className="border-t border-slate-100 pt-3">
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="flex w-full items-center gap-2 rounded-lg py-1.5 text-left text-sm font-semibold text-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-600">
        <ChevronRight className={`size-4 text-slate-400 transition-transform motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} />
        {title}{note && <span className="text-xs font-normal text-slate-400">{note}</span>}
      </button>
      {open && <div className="mt-3 grid gap-4">{children}</div>}
    </div>
  );
}

function Field({ id, title, value, onChange, placeholder, required, area }: { id: string; title: string; value: string; onChange: (v: string) => void; placeholder?: string; required?: boolean; area?: boolean }) {
  return (
    <div>
      <label htmlFor={id} className={`${label} flex items-center justify-between`}>{title}{required ? (value.trim() ? <Check className="size-4 text-emerald-600" aria-label="กรอกแล้ว" /> : <span className="rounded-full bg-amber-100 px-2 text-xs font-semibold text-amber-800">ต้องกรอก</span>) : <span className="text-xs font-normal text-slate-400">ไม่บังคับ</span>}</label>
      {area
        ? <textarea id={id} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className={`${field} !h-24 resize-y py-2.5`} />
        : <input id={id} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className={field} />}
    </div>
  );
}

/** ฟอร์มจริง 7 ช่อง: จำเป็นก่อน ที่เหลือพับไว้ */
function PlanForm({ form, set, idp }: { form: Form; set: (f: Form) => void; idp: string }) {
  const up = (k: keyof Form) => (v: string) => set({ ...form, [k]: v });
  const [edit, setEdit] = useState(false);
  return (
    <div className="grid gap-5">
      <Field id={`${idp}-name`} title="ชื่อ plan" value={form.name} onChange={up('name')} placeholder="เช่น แผน SEO ยิงเลเซอร์โลโก้" required />
      <div>
        <label htmlFor={`${idp}-kw`} className={`${label} flex items-center justify-between`}>คีย์เวิร์ดหลัก {form.keyword.trim() ? <Check className="size-4 text-emerald-600" aria-label="กรอกแล้ว" /> : <span className="rounded-full bg-amber-100 px-2 text-xs font-semibold text-amber-800">ต้องกรอก</span>}</label>
        <div className="flex items-center gap-3 rounded-xl border-2 border-emerald-600/30 bg-emerald-50/30 px-3.5 focus-within:border-emerald-600">
          <Search className="size-4 shrink-0 text-emerald-700" />
          <input id={`${idp}-kw`} value={form.keyword} onChange={e => up('keyword')(e.target.value)} placeholder="เช่น ยิงเลเซอร์โลโก้" className="h-12 min-w-0 flex-1 bg-transparent text-base font-semibold outline-none placeholder:font-normal" />
        </div>
        <p className="mt-2 text-xs text-slate-500">ทุกหัวข้อในผังจะแตกออกจากคำนี้ · คำจากข้อมูลธุรกิจ กดเพื่อใช้</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {BIZ_WORDS.map(w => <button key={w} type="button" onClick={() => up('keyword')(w)} className={`rounded-full border px-3 py-1 text-sm font-medium focus-visible:outline-2 focus-visible:outline-emerald-600 ${form.keyword === w ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>{w}</button>)}
        </div>
      </div>

      <div className="rounded-xl bg-slate-50 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <Building2 className="size-4 text-slate-500" />
          <p className="min-w-0 flex-1 text-sm"><b className="text-slate-900">{form.brand || 'ยังไม่มีชื่อแบรนด์'}</b><span className="text-slate-500"> · {form.businessType ? 'ใช้ข้อมูลจากข้อมูลธุรกิจ' : 'ยังไม่มีประเภทธุรกิจ'}</span></p>
          <button type="button" onClick={() => setEdit(e => !e)} aria-expanded={edit} className="text-sm font-semibold text-emerald-800 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-emerald-600">{edit ? 'ซ่อน' : 'แก้ไข'}</button>
        </div>
        {edit && (
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field id={`${idp}-brand`} title="ชื่อแบรนด์ / บริษัท" value={form.brand} onChange={up('brand')} placeholder="เช่น บริษัท ABC" required />
            <Field id={`${idp}-type`} title="ประเภทธุรกิจ" value={form.businessType} onChange={up('businessType')} placeholder="เช่น ร้านกาแฟ, คลินิกทำฟัน" required />
          </div>
        )}
      </div>

      <Fold title="ตัวเลือกเพิ่มเติม" note="เว้นว่างได้ AI คิดให้">
        <Field id={`${idp}-prod`} title="สินค้า / บริการหลัก" value={form.mainProduct} onChange={up('mainProduct')} placeholder="เช่น อเมริกาโน่, จัดฟันใส" />
        <Field id={`${idp}-aud`} title="กลุ่มลูกค้า" value={form.audience} onChange={up('audience')} placeholder="เว้นว่างให้ AI คิดให้" />
        <Field id={`${idp}-extra`} title="จุดเด่น / พื้นที่บริการ / โปรโมชัน" value={form.extra} onChange={up('extra')} placeholder="เช่น ส่งฟรีทั่วกรุงเทพ, เปิดมา 10 ปี" area />
      </Fold>
    </div>
  );
}

const Header = ({ title, hint, children }: { title: ReactNode; hint: ReactNode; children?: ReactNode }) => (
  <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
    <div className="min-w-0">
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-slate-500"><span className="font-semibold text-slate-700">{MOCK.project}</span><Globe className="size-3.5" />{MOCK.domain}</p>
      <h1 className="mt-1 text-2xl font-bold text-[#10231B]">{title}</h1>
      <p className="mt-1 text-sm text-slate-600">{hint}</p>
    </div>
    {children && <div className="flex items-center gap-2">{children}</div>}
  </header>
);

/* ================= หน้า 1: เลือก plan ================= */
function Chooser({ plans, onOpen, onNew, onDelete, onCopy }: { plans: Plan[]; onOpen: (id: string) => void; onNew: () => void; onDelete: (id: string) => void; onCopy: (id: string) => void }) {
  const [q, setQ] = useState('');
  const [f, setF] = useState<'all' | Status>('all');
  const shown = plans.filter(p => (f === 'all' || p.status === f) && (p.form.name + p.form.keyword).includes(q.trim()));
  return (
    <div className="grid gap-6">
      <Header title="Topical Map" hint="เลือก plan ที่จะทำต่อ หรือสร้าง plan ใหม่ให้ AI วางหัวข้อบทความทั้งเว็บเป็นแผนผัง" />
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <input aria-label="ค้นหา plan" value={q} onChange={e => setQ(e.target.value)} placeholder="ค้นหาชื่อ plan หรือคีย์เวิร์ด" className={`${field} !h-10 pl-9`} />
        </div>
        <div className={segment} role="group" aria-label="กรองตามสถานะ">
          {([['all', 'ทั้งหมด'], ['ready', 'พร้อมใช้'], ['draft', 'ร่าง']] as const).map(([k, t]) => <button key={k} type="button" aria-pressed={f === k} onClick={() => setF(k)} className={segmentItem(f === k)}>{t}</button>)}
        </div>
        <p className="ml-auto text-sm text-slate-500">{plans.length} plan ในโปรเจ็กต์นี้</p>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        <li>
          <button type="button" onClick={onNew} className="flex h-full min-h-52 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/40 p-6 text-center transition-colors hover:border-emerald-500 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-600">
            <span className="grid size-12 place-items-center rounded-2xl bg-[#0B8A62] text-white"><Plus className="size-6" /></span>
            <b className="text-base text-[#10231B]">สร้าง plan ใหม่</b>
            <span className="max-w-56 text-sm text-slate-600">ใส่คีย์เวิร์ดหลักคำเดียว ที่เหลือเติมจากข้อมูลธุรกิจให้แล้ว</span>
          </button>
        </li>
        {shown.map(p => {
          const pct = p.topics ? Math.round((p.done / p.topics) * 100) : 0;
          return (
            <li key={p.id} className={`${panel} flex min-h-52 flex-col p-5 transition-shadow hover:shadow-md`}>
              <div className="flex items-start gap-2">
                <button type="button" onClick={() => onOpen(p.id)} className="min-w-0 flex-1 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-emerald-600">
                  <span className="block truncate text-base font-bold text-[#10231B]">{p.form.name}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-slate-500"><Search className="size-3.5 shrink-0" />{p.form.keyword}</span>
                </button>
                <Menu labelText={`ตัวเลือกของ ${p.form.name}`} items={[
                  { icon: <Copy className="size-4" />, text: 'ทำสำเนา', onClick: () => onCopy(p.id) },
                  { icon: <Trash2 className="size-4" />, text: 'ลบ plan', onClick: () => onDelete(p.id), danger: true },
                ]} />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2"><Chip s={p.status} /><span className="inline-flex items-center gap-1 text-xs text-slate-500"><Globe className="size-3" />{MOCK.domain}</span></div>
              <div className="mt-auto pt-5">
                {p.status === 'draft'
                  ? <p className="text-sm text-slate-500">ยังไม่ได้สร้างผัง เปิดเพื่อสร้างต่อ</p>
                  : <>
                    <div className="flex items-baseline justify-between text-sm"><span className="text-slate-600"><b className="text-base text-slate-900">{p.topics}</b> หัวข้อ</span><span className="text-slate-500">เขียนแล้ว {p.done}/{p.topics}</span></div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="ความคืบหน้าบทความ"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%` }} /></div>
                  </>}
                <div className="mt-3 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500"><Clock className="size-3" />แก้ล่าสุด {p.edited}</span>
                  <button type="button" onClick={() => onOpen(p.id)} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-600">เปิด <ArrowRight className="size-3.5" /></button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">ไม่พบ plan ที่ตรงกับคำค้น ลองล้างคำค้นหรือสร้าง plan ใหม่</p>}

      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-200 pt-4 text-sm text-slate-500">
        <Lightbulb className="size-4 text-amber-500" />ข้อมูลธุรกิจกรอกแล้ว {BIZ.filled}/{BIZ.total} ข้อ เติมเพิ่มเพื่อให้หัวข้อตรงกับสินค้าและราคาของคุณ
        <Link to={JOURNEY[0].to} className="font-semibold text-emerald-800 underline underline-offset-4">ไปที่ข้อมูลธุรกิจ</Link>
      </p>
    </div>
  );
}

/* ================= หน้า 2: สร้าง plan ================= */
const GOALS = ['ได้ลูกค้าใหม่จาก Google', 'ขายสินค้าเฉพาะตัว', 'ให้คนรู้จักแบรนด์'];
function Create({ onBack, onSubmit }: { onBack: () => void; onSubmit: (f: Form, draft: boolean) => void }) {
  const [form, setForm] = useState<Form>(BLANK);
  const [goal, setGoal] = useState(GOALS[0]);
  const miss = missingOf(form);
  return (
    <div className="grid gap-6">
      <button type="button" onClick={onBack} className="inline-flex w-fit items-center gap-1.5 rounded-lg text-sm font-semibold text-slate-600 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-emerald-600"><ArrowLeft className="size-4" />กลับไปเลือก plan</button>
      <Header title="สร้าง plan ใหม่" hint="ใส่ชื่อกับคีย์เวิร์ดหลักก็เริ่มได้ ข้อมูลธุรกิจเติมจากโปรเจ็กต์นี้ให้แล้ว" />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className={`${panel} p-6`} aria-label="รายละเอียด plan">
          <div className="mb-5">
            <p className={label}>เป้าหมายของ plan <span className="text-xs font-normal text-slate-400">เลือกอย่างเดียว</span></p>
            <div className={segment} role="radiogroup" aria-label="เป้าหมาย">
              {GOALS.map(g => <button key={g} type="button" role="radio" aria-checked={goal === g} onClick={() => setGoal(g)} className={segmentItem(goal === g)}>{g}</button>)}
            </div>
          </div>
          <PlanForm form={form} set={setForm} idp="new" />
        </section>
        <aside className={`${panel} p-5 lg:sticky lg:top-6`} aria-label="สรุป plan">
          <div className="flex items-center gap-3"><Mascot pose="think" className="h-14" /><div><h2 className="font-bold text-slate-900">AI จะสร้างให้</h2><p className="text-sm text-slate-500">ใช้เวลาประมาณ 1-2 นาที</p></div></div>
          <ul className="mt-4 grid gap-2 text-sm text-slate-700">
            {['ผังหัวข้อ 6 กลุ่ม × 6 คำ', 'ชื่อบทความแนะนำของทุกคำ', 'บรีฟเนื้อหาบทความแม่และลูก'].map(t => <li key={t} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />{t}</li>)}
          </ul>
          <dl className="mt-4 grid gap-2 rounded-xl bg-slate-50 p-3 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-slate-500">เว็บไซต์</dt><dd className="font-medium text-slate-800">{MOCK.domain}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-500">ธุรกิจ</dt><dd className="truncate font-medium text-slate-800">{form.brand || '-'}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-500">เป้าหมาย</dt><dd className="truncate font-medium text-slate-800">{goal}</dd></div>
          </dl>
          <p className="mt-4 text-sm text-slate-600" role="status">{miss.length ? <>เหลือ <b>{miss.join(', ')}</b></> : <b className="text-emerald-700">ครบแล้ว พร้อมสร้างผัง</b>}</p>
          <button type="button" disabled={miss.length > 0} onClick={() => onSubmit(form, false)} className={`${primary} mt-3 w-full`}><Sparkles className="size-4" />สร้าง plan และผัง</button>
          <button type="button" disabled={!form.name.trim()} onClick={() => onSubmit(form, true)} className={`${quiet} mt-2 w-full`}><Save className="size-4" />บันทึกเป็นร่างไว้ก่อน</button>
        </aside>
      </div>
    </div>
  );
}

/* ================= ผังความคิด (ลาก/ซูมได้ สไตล์เดียวกับผังจริง) ================= */
const LEAF_W = 240, LEAF_H = 46, ROW_GAP = 10, NODE_W = 176, NODE_H = 60, ROOT_W = 196, ROOT_H = 80, TRUNK = 40, CLUSTER_W = LEAF_W * 2 + TRUNK, CLUSTER_GAP = 48, STEM = 20, ROOT_BAND = 220, PAD = 16;
const clamp = (z: number) => Math.min(2, Math.max(0.25, z));

type Sel = { t: 'leaf'; id: string } | { t: 'branch'; key: BKey } | null;

function layout() {
  const groups = BR.map((b, i) => ({ b, i, leaves: LEAVES.filter(l => l.branch === b.key) }));
  const rows = [groups.slice(0, 3), groups.slice(3)];
  const hOf = (n: number) => NODE_H + STEM + Math.ceil(n / 2) * (LEAF_H + ROW_GAP) - ROW_GAP;
  const rowW = (n: number) => n * (CLUSTER_W + CLUSTER_GAP) - CLUSTER_GAP;
  const rowH = (g: typeof groups) => Math.max(...g.map(x => hOf(x.leaves.length)));
  const width = Math.max(rowW(3), ROOT_W) + PAD * 2;
  const rootY = PAD + rowH(rows[0]) + ROOT_BAND / 2;
  const height = rootY + ROOT_BAND / 2 + rowH(rows[1]) + PAD;
  const nodes = rows.flatMap((list, row) => {
    const dir = row === 0 ? -1 : 1;
    const left = (width - rowW(list.length)) / 2;
    return list.map((g, n) => {
      const x = left + n * (CLUSTER_W + CLUSTER_GAP) + CLUSTER_W / 2;
      const edge = rootY + (dir * ROOT_BAND) / 2;
      const leafStart = edge + dir * (NODE_H + STEM);
      return { ...g, dir, x, y: edge + (dir * NODE_H) / 2, color: COLORS[g.i], pos: g.leaves.map((l, k) => ({ l, side: k % 2 === 0 ? -1 : 1, y: leafStart + dir * (Math.floor(k / 2) * (LEAF_H + ROW_GAP) + LEAF_H / 2) })) };
    });
  });
  return { nodes, width, height, rootY };
}
const LAYOUT = layout();

function MindMap({ sel, onSel, queued, picked }: { sel: Sel; onSel: (s: Sel) => void; queued: Set<string>; picked: Set<string> }) {
  const { nodes, width, height, rootY } = LAYOUT;
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [cam, setCam] = useState({ x: 0, y: 0, z: 1 });
  const [drag, setDrag] = useState(false);
  const moved = useRef(false);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const fit = () => { const z = clamp(Math.min(1, (size.w - 24) / width, (size.h - 24) / height)); return { z, x: (size.w - width * z) / 2, y: (size.h - height * z) / 2 }; };

  useEffect(() => {
    const el = stage.current; if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { if (size.w && size.h && !moved.current) { const f = fit(); setCam(f.z >= 0.5 ? f : { z: 0.5, x: (size.w - width * 0.5) / 2, y: size.h / 2 - rootY * 0.5 }); } }, [size.w, size.h]);

  const zoomAt = (k: number, px = size.w / 2, py = size.h / 2) => {
    moved.current = true;
    setCam(c => { const z = clamp(c.z * k); return { z, x: px - ((px - c.x) / c.z) * z, y: py - ((py - c.y) / c.z) * z }; });
  };
  useEffect(() => {
    const el = stage.current; if (!el) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); const r = el.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 16 : 1) * 0.0015), e.clientX - r.left, e.clientY - r.top); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });
  const down = (e: PointerEvent) => { if ((e.target as HTMLElement).closest('button') || e.button > 0) return; e.currentTarget.setPointerCapture(e.pointerId); pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); setDrag(true); };
  const move = (e: PointerEvent) => {
    const last = pts.current.get(e.pointerId); if (!last) return;
    const next = { x: e.clientX, y: e.clientY };
    pts.current.set(e.pointerId, next); moved.current = true;
    setCam(c => ({ ...c, x: c.x + next.x - last.x, y: c.y + next.y - last.y }));
  };
  const up = (e: PointerEvent) => { pts.current.delete(e.pointerId); if (!pts.current.size) setDrag(false); };
  const key = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    const pan: Record<string, [number, number]> = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] };
    if (pan[e.key]) { moved.current = true; setCam(c => ({ ...c, x: c.x + pan[e.key][0], y: c.y + pan[e.key][1] })); }
    else if (e.key === '+' || e.key === '=') zoomAt(1.2); else if (e.key === '-') zoomAt(1 / 1.2); else return;
    e.preventDefault();
  };
  const tool = `${quiet} !h-8 !px-2.5`;
  return (
    <div className="relative h-full min-h-[440px]">
      <div ref={stage} tabIndex={0} role="group" aria-label="ผังความคิด ลากเพื่อเลื่อน หมุนล้อเมาส์เพื่อซูม หรือใช้ปุ่มลูกศรกับ + -"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
        className={`absolute inset-0 touch-none select-none overflow-hidden rounded-2xl border border-slate-200 focus-visible:outline-2 focus-visible:outline-emerald-600 ${drag ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{ backgroundColor: '#FBFBF8', backgroundImage: 'radial-gradient(#C9CEC6 1px, transparent 1px)', backgroundSize: `${24 * cam.z}px ${24 * cam.z}px`, backgroundPosition: `${cam.x}px ${cam.y}px` }}>
        <div className="absolute left-0 top-0 origin-top-left" style={{ width, height, transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.z})` }}>
          <svg className="absolute inset-0 overflow-visible" width={width} height={height} fill="none" aria-hidden="true">
            {nodes.map(({ b, dir, color, x, pos }) => {
              const cx = width / 2, from = rootY + (dir * ROOT_H) / 2, to = rootY + (dir * ROOT_BAND) / 2, trunk = rootY + dir * (ROOT_BAND / 2 + NODE_H);
              return (
                <g key={b.key} stroke={color.line} strokeLinecap="round">
                  <path d={`M${cx},${from} C${cx},${to} ${x},${from} ${x},${to}`} strokeWidth={4} />
                  <path d={`M${x},${trunk} V${pos[pos.length - 1].y - dir * 10}`} strokeWidth={2} />
                  {pos.map(({ l, side, y }) => { const end = x + (side * TRUNK) / 2; return <g key={l.id}><path d={`M${x},${y - dir * 10} Q${x},${y} ${end},${y}`} strokeWidth={1.5} /><circle cx={end} cy={y} r={3} fill={color.line} stroke="none" /></g>; })}
                </g>
              );
            })}
          </svg>
          <div className="absolute grid place-items-center rounded-full border border-[#10231B] bg-[#22382E] px-5 text-center text-xl font-bold leading-snug text-white"
            style={{ left: width / 2 - ROOT_W / 2, top: rootY - ROOT_H / 2, width: ROOT_W, height: ROOT_H, boxShadow: '1px 1px 0 #0B1712, 2px 2px 0 #0B1712, 3px 3px 0 #0B1712, 4px 4px 0 #0B1712, 5px 5px 0 #0B1712, 6px 6px 0 #0B1712, 14px 16px 18px rgba(16,35,27,.18)' }}>
            <span className="line-clamp-2">{MOCK.project}</span>
          </div>
          {nodes.map(({ b, color, x, y, leaves, pos }) => {
            const isSel = sel?.t === 'branch' && sel.key === b.key;
            const inQ = leaves.filter(l => queued.has(l.id)).length;
            return (
              <div key={b.key}>
                <button type="button" onClick={() => onSel({ t: 'branch', key: b.key })} aria-pressed={isSel} aria-label={`กลุ่ม ${b.label} ${inQ} จาก ${leaves.length} อยู่ในคิว`}
                  className={`absolute flex flex-col items-center justify-center rounded-xl px-2 text-center text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${isSel ? 'ring-4 ring-emerald-400/50' : ''}`}
                  style={{ left: x - NODE_W / 2, top: y - NODE_H / 2, width: NODE_W, height: NODE_H, background: color.line, boxShadow: `1px 1px 0 ${color.side}, 2px 2px 0 ${color.side}, 3px 3px 0 ${color.side}, 4px 4px 0 ${color.side}, 5px 5px 0 ${color.side}, 10px 12px 14px rgba(16,35,27,.16)` }}>
                  <span className="text-base font-bold leading-tight">{b.label}</span>
                  <span className="text-xs opacity-85">{inQ}/{leaves.length} ในคิว</span>
                </button>
                {pos.map(({ l, side, y: ly }) => {
                  const on = sel?.t === 'leaf' && sel.id === l.id;
                  return (
                    <button key={l.id} type="button" onClick={() => onSel({ t: 'leaf', id: l.id })} aria-pressed={on}
                      className={`absolute flex items-center gap-1.5 rounded-lg border bg-white pl-3 pr-2 text-left focus-visible:outline-2 focus-visible:outline-emerald-600 ${on ? 'ring-4 ring-emerald-400/50' : ''}`}
                      style={{ left: side < 0 ? x - TRUNK / 2 - LEAF_W : x + TRUNK / 2, top: ly - LEAF_H / 2, width: LEAF_W, height: LEAF_H, borderColor: on ? '#0B8A62' : color.line, boxShadow: `1px 1px 0 ${color.soft}, 2px 2px 0 ${color.soft}, 3px 3px 0 ${color.line}55, 7px 8px 10px rgba(16,35,27,.07)` }}>
                      <span className="line-clamp-2 min-w-0 flex-1 text-sm leading-snug text-slate-900">{l.kw}</span>
                      {picked.has(l.id) && <span className="rounded bg-[#0B8A62] px-1 text-[11px] font-bold text-white">เลือก</span>}
                      {queued.has(l.id) && <Check className="size-4 shrink-0 text-emerald-600" aria-label="อยู่ในคิวแล้ว" />}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
        <p className="pointer-events-none absolute bottom-2 left-3 rounded bg-white/90 px-2 py-1 text-xs text-slate-600">ลากเพื่อเลื่อน · หมุนล้อเมาส์เพื่อซูม · กดคำเพื่อดูรายละเอียด</p>
      </div>
      <div className="absolute right-3 top-3 flex items-center gap-1 rounded-xl border border-slate-200 bg-white/95 p-1 shadow-sm">
        <button type="button" className={tool} aria-label="ย่อผัง" onClick={() => zoomAt(1 / 1.2)}><Minus className="size-4" /></button>
        <span className="w-11 text-center text-xs tabular-nums text-slate-600">{Math.round(cam.z * 100)}%</span>
        <button type="button" className={tool} aria-label="ขยายผัง" onClick={() => zoomAt(1.2)}><Plus className="size-4" /></button>
        <button type="button" className={tool} aria-label="ดูทั้งผัง" title="ดูทั้งผัง" onClick={() => { moved.current = true; setCam(fit()); }}><Scan className="size-4" /></button>
        <button type="button" className={tool} aria-label="เต็มจอ" title="เต็มจอ" onClick={() => stage.current?.requestFullscreen?.().catch(() => {})}><Maximize2 className="size-4" /></button>
      </div>
    </div>
  );
}

/* ================= แผงข้างของโหนดที่เลือก ================= */
function SidePanel({ sel, queued, picked, onPick, onClose }: { sel: Sel; queued: Set<string>; picked: Set<string>; onPick: (ids: string[], on: boolean) => void; onClose: () => void }) {
  const next = nextOf('topical-map');
  const leaf = sel?.t === 'leaf' ? LEAVES.find(l => l.id === sel.id) : undefined;
  const br = sel?.t === 'branch' ? BR.find(b => b.key === sel.key) : leaf ? BR[bIdx(leaf.branch)] : undefined;
  const color = br ? COLORS[bIdx(br.key)] : undefined;
  const group = br ? LEAVES.filter(l => l.branch === br.key) : [];
  return (
    <aside className={`${panel} flex h-full min-h-0 flex-col`} aria-label="รายละเอียดที่เลือก">
      <div className="flex items-start gap-2 border-b border-slate-100 p-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-slate-500">{leaf ? 'คีย์เวิร์ด' : br ? 'กลุ่มคนค้น' : 'ภาพรวม'}</p>
          <h2 className="mt-0.5 text-base font-bold leading-snug text-[#10231B]">{leaf ? leaf.kw : br ? br.label : 'เลือกคำหรือกลุ่มในผัง'}</h2>
          {br && color && leaf && <span className="mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ background: color.soft, color: color.ink }}>{br.label}</span>}
        </div>
        <button type="button" onClick={onClose} aria-label="ซ่อนแผงข้าง" className={`${quiet} !h-8 !w-8 !px-0`}><PanelRightClose className="size-4" /></button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {!sel && (
          <div className="grid gap-4 text-sm text-slate-600">
            <p>กดที่คำในผังเพื่อดูชื่อบทความแนะนำ แล้วเลือกคำที่อยากเขียนก่อน</p>
            <ul className="grid gap-1.5">
              {BR.map((b, i) => <li key={b.key}><span className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: COLORS[i].line }} />{b.label}<span className="ml-auto text-xs text-slate-400">{LEAVES.filter(l => l.branch === b.key).length} คำ</span></span></li>)}
            </ul>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500"><Lightbulb className="size-3.5 text-amber-500" />ไอเดียเพิ่มจาก Google</p>
              <div className="flex flex-wrap gap-1.5">{GOOGLE.map(g => <span key={g} className="rounded-full bg-white px-2.5 py-1 text-xs text-slate-700 ring-1 ring-slate-200">{g}</span>)}</div>
            </div>
          </div>
        )}
        {br && !leaf && color && (
          <div className="grid gap-4 text-sm">
            <p className="leading-relaxed text-slate-600">{br.why}</p>
            <ul className="grid gap-1">
              {group.map(l => (
                <li key={l.id}><label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-slate-50">
                  <input type="checkbox" checked={picked.has(l.id)} disabled={queued.has(l.id)} onChange={e => onPick([l.id], e.target.checked)} className="size-4 accent-emerald-600" />
                  <span className="min-w-0 flex-1 text-slate-800">{l.kw}</span>{queued.has(l.id) && <Check className="size-4 text-emerald-600" aria-label="อยู่ในคิวแล้ว" />}
                </label></li>
              ))}
            </ul>
            <button type="button" className={quiet} onClick={() => onPick(group.filter(l => !queued.has(l.id)).map(l => l.id), true)}>เลือกทั้งกลุ่ม</button>
          </div>
        )}
        {leaf && (
          <div className="grid gap-4 text-sm">
            <p className="leading-relaxed text-slate-600">{br?.why}</p>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-slate-500">ชื่อบทความแนะนำ ({leaf.titles.length})</p>
              <ul className="grid gap-2">{leaf.titles.map(t => <li key={t} className="flex gap-2 rounded-lg bg-slate-50 p-2.5 leading-snug text-slate-800"><FileText className="mt-0.5 size-4 shrink-0 text-slate-400" />{t}</li>)}</ul>
            </div>
            {leaf.seed === 'w' && <p className="rounded-lg bg-emerald-50 p-2.5 text-emerald-800">เขียนเป็นบทความแล้ว</p>}
            {queued.has(leaf.id) && leaf.seed !== 'w' && <p className="rounded-lg bg-emerald-50 p-2.5 text-emerald-800">อยู่ในคิวสร้างบทความแล้ว</p>}
            {!queued.has(leaf.id) && (
              <button type="button" className={quiet} aria-pressed={picked.has(leaf.id)} onClick={() => onPick([leaf.id], !picked.has(leaf.id))}>
                {picked.has(leaf.id) ? <><Check className="size-4" />เลือกไว้แล้ว (กดเพื่อเอาออก)</> : <><Plus className="size-4" />เลือกเพื่อส่งไปสร้างบทความ</>}
              </button>
            )}
          </div>
        )}
      </div>
      {next && <Link to={next.to === '/keywords' ? `/design/${next.id}/1` : next.to} className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-sm text-slate-600 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald-600"><span>ขั้นถัดไป (ไม่บังคับ) <b className="text-slate-900">{next.label}</b></span><ArrowRight className="size-4" /></Link>}
    </aside>
  );
}

/* ================= รายการ ================= */
function ListView({ sel, onSel, queued, picked, onPick }: { sel: Sel; onSel: (s: Sel) => void; queued: Set<string>; picked: Set<string>; onPick: (ids: string[], on: boolean) => void }) {
  const [q, setQ] = useState('');
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const toggle = (k: string) => setClosed(s => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  return (
    <div className="grid content-start gap-3">
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <input aria-label="ค้นหาคีย์เวิร์ด" value={q} onChange={e => setQ(e.target.value)} placeholder="ค้นหาคีย์เวิร์ดหรือชื่อบทความ" className={`${field} !h-10 pl-9`} />
      </div>
      {BR.map((b, i) => {
        const rows = LEAVES.filter(l => l.branch === b.key && (l.kw + l.titles.join('')).includes(q.trim()));
        if (!rows.length) return null;
        const open = !closed.has(b.key);
        return (
          <section key={b.key} className={`${panel} overflow-hidden`}>
            <button type="button" aria-expanded={open} onClick={() => toggle(b.key)} className="flex w-full items-center gap-2.5 px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-emerald-600" style={{ background: COLORS[i].soft, color: COLORS[i].ink }}>
              <ChevronDown className={`size-4 transition-transform motion-reduce:transition-none ${open ? '' : '-rotate-90'}`} />
              <b className="text-sm">{b.label}</b><span className="text-xs opacity-80">{rows.length} คำ</span>
            </button>
            {open && (
              <ul className="divide-y divide-slate-100">
                {rows.map(l => (
                  <li key={l.id} className={`flex items-center gap-3 px-4 py-2.5 ${sel?.t === 'leaf' && sel.id === l.id ? 'bg-emerald-50/60' : 'hover:bg-slate-50'}`}>
                    <input type="checkbox" aria-label={`เลือก ${l.kw}`} checked={picked.has(l.id)} disabled={queued.has(l.id)} onChange={e => onPick([l.id], e.target.checked)} className="size-4 accent-emerald-600" />
                    <button type="button" onClick={() => onSel({ t: 'leaf', id: l.id })} className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-emerald-600">
                      <span className="block truncate text-sm font-medium text-slate-900">{l.kw}</span>
                      <span className="block truncate text-xs text-slate-500">{l.titles[0]}</span>
                    </button>
                    <span className="hidden text-xs text-slate-500 sm:inline">{l.titles.length} ชื่อ</span>
                    {l.seed === 'w' ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">เขียนแล้ว</span>
                      : queued.has(l.id) ? <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-semibold text-sky-800">ในคิว</span>
                        : <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">ยังไม่ส่ง</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

/* ================= ตั้งค่า ================= */
function SettingsView({ plan, onChange, onRegen, onDelete }: { plan: Plan; onChange: (f: Form) => void; onRegen: () => void; onDelete: () => void }) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className={`${panel} p-6`} aria-label="ตั้งค่า plan">
        <h2 className="mb-5 text-base font-bold text-slate-900">ข้อมูลของ plan</h2>
        <PlanForm form={plan.form} set={onChange} idp="set" />
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-sm text-slate-500">เปลี่ยนคีย์เวิร์ดแล้ว ต้องสร้างผังใหม่ ผังเดิมจะถูกแทนที่</p>
          <button type="button" onClick={onRegen} className={quiet}><RotateCcw className="size-4" />สร้างผังใหม่</button>
        </div>
      </section>
      <div className="grid gap-4">
        <section className={`${panel} p-5`} aria-label="ผลวิเคราะห์">
          <h2 className="text-base font-bold text-slate-900">ผลวิเคราะห์ของ AI</h2>
          <p className="mb-3 text-sm text-slate-500">ดูเหตุผลเบื้องหลังผัง ไม่ต้องอ่านก็ใช้งานได้</p>
          {ANALYSIS.map(a => <Fold key={a.id} title={a.title}><ul className="grid gap-1.5 text-sm text-slate-600">{a.lines.map(t => <li key={t}>{t}</li>)}</ul></Fold>)}
        </section>
        <section className="rounded-2xl border border-red-100 bg-white p-5">
          <h2 className="text-sm font-bold text-slate-900">ลบ plan นี้</h2>
          <p className="mt-1 text-sm text-slate-500">ผังและชื่อบทความจะหายไป บทความที่เขียนแล้วไม่ถูกลบ</p>
          <button type="button" onClick={onDelete} className={`${quiet} mt-3 !border-red-200 !text-red-700 hover:!bg-red-50`}><Trash2 className="size-4" />ลบ plan</button>
        </section>
      </div>
    </div>
  );
}

/* ================= พื้นที่ทำงานของ plan ================= */
type Tab = 'map' | 'list' | 'settings';
function Workspace({ plan, onBack, onUpdate, onDelete, toast }: { plan: Plan; onBack: () => void; onUpdate: (p: Plan) => void; onDelete: () => void; toast: (t: string) => void }) {
  const [tab, setTab] = useState<Tab>('map');
  const [sel, setSel] = useState<Sel>(null);
  const [panelOpen, setPanelOpen] = useState(true);
  const [loading, setLoading] = useState(plan.status === 'ready');
  const [step, setStep] = useState(0);
  const [queued, setQueued] = useState<Set<string>>(() => new Set(LEAVES.filter(l => l.seed).map(l => l.id)));
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [sent, setSent] = useState(0);

  useEffect(() => { if (!loading) return; const t = setTimeout(() => setLoading(false), 700); return () => clearTimeout(t); }, [loading]);
  useEffect(() => {
    if (plan.status !== 'generating') return;
    if (step >= GEN_STEPS.length) { onUpdate({ ...plan, status: 'ready', topics: 36, edited: 'เมื่อสักครู่' }); setStep(0); toast('สร้างผังเสร็จแล้ว'); return; }
    const t = setTimeout(() => setStep(s => s + 1), 1100);
    return () => clearTimeout(t);
  }, [plan.status, step]);

  const pick = (ids: string[], on: boolean) => setPicked(p => { const n = new Set(p); ids.forEach(i => (on ? n.add(i) : n.delete(i))); return n; });
  const send = () => { setQueued(q => new Set([...q, ...picked])); setSent(picked.size); toast(`ส่ง ${picked.size} หัวข้อไปสร้างบทความแล้ว`); setPicked(new Set()); };
  const regen = () => { setTab('map'); setStep(0); onUpdate({ ...plan, status: 'generating' }); };
  const tabs: { k: Tab; t: string; icon: ReactNode }[] = [{ k: 'map', t: 'ผัง', icon: <Network className="size-4" /> }, { k: 'list', t: 'รายการ', icon: <List className="size-4" /> }, { k: 'settings', t: 'ตั้งค่า', icon: <Settings className="size-4" /> }];
  const hasMap = plan.status === 'ready';
  const showPanel = hasMap && tab !== 'settings';
  const q = queued.size;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <button type="button" onClick={onBack} className={`${quiet} !h-9`}><ArrowLeft className="size-4" />Plan ทั้งหมด</button>
        <div className="min-w-0 flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-xl font-bold text-[#10231B]"><span className="truncate">{plan.form.name}</span><Chip s={plan.status} /></h1>
          <p className="truncate text-sm text-slate-500">{MOCK.project} · {MOCK.domain} · คีย์เวิร์ดหลัก “{plan.form.keyword}”{hasMap && <> · {q}/{plan.topics} หัวข้อในคิว</>}</p>
        </div>
        <div className="flex items-center gap-2">
          {picked.size > 0
            ? <button type="button" onClick={send} className={primary}><Send className="size-4" />ส่งไปสร้างบทความ ({picked.size})</button>
            : hasMap && <span className="hidden text-sm text-slate-500 md:inline">เลือกหัวข้อเพื่อส่งไปสร้างบทความ (ไม่บังคับ)</span>}
          <Menu items={[
            { icon: <Save className="size-4" />, text: 'บันทึกชื่อ plan', onClick: () => toast('บันทึกแล้ว') },
            { icon: <Copy className="size-4" />, text: 'ทำสำเนา plan', onClick: () => toast('ทำสำเนาแล้ว') },
            { icon: <RotateCcw className="size-4" />, text: 'สร้างผังใหม่', onClick: regen },
            { icon: <Trash2 className="size-4" />, text: 'ลบ plan', onClick: onDelete, danger: true },
          ]} />
        </div>
      </div>

      {sent > 0 && <p role="status" className="flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900">ส่ง {sent} หัวข้อแล้ว <Link to={JOURNEY[5].to} className="font-semibold underline underline-offset-4">ไปสร้างบทความต่อ</Link><button type="button" aria-label="ปิด" onClick={() => setSent(0)} className="ml-auto"><X className="size-4" /></button></p>}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
        <div role="tablist" aria-label="มุมมอง" className="flex gap-1">
          {tabs.map(t => (
            <button key={t.k} type="button" role="tab" aria-selected={tab === t.k} onClick={() => setTab(t.k)}
              className={`-mb-px inline-flex h-10 items-center gap-2 border-b-2 px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-emerald-600 ${tab === t.k ? 'border-[#0B8A62] text-emerald-800' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{t.icon}{t.t}</button>
          ))}
        </div>
        {showPanel && !panelOpen && <button type="button" onClick={() => setPanelOpen(true)} className={`${quiet} !h-8 mb-1`}><PanelRightOpen className="size-4" />แสดงรายละเอียด</button>}
      </div>

      {plan.status === 'generating' ? (
        <section className={`${panel} grid place-items-center p-10`} aria-live="polite">
          <div className="w-full max-w-md text-center">
            <Mascot pose="think" className="mx-auto h-24" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">AI กำลังวางแผนหัวข้อ</h2>
            <p className="text-sm text-slate-500">ปิดหน้านี้ได้ ระบบบันทึกให้เอง</p>
            <ol className="mt-5 grid gap-2 text-left text-sm">
              {GEN_STEPS.map((s, i) => (
                <li key={s} className={`flex items-center gap-2.5 ${i < step ? 'text-slate-700' : i === step ? 'font-semibold text-slate-900' : 'text-slate-400'}`}>
                  {i < step ? <Check className="size-4 text-emerald-600" /> : i === step ? <Loader2 className="size-4 animate-spin text-emerald-600" /> : <span className="size-4 rounded-full border border-slate-300" />}{s}
                </li>
              ))}
            </ol>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-600 transition-all duration-700 motion-reduce:transition-none" style={{ width: `${(step / GEN_STEPS.length) * 100}%` }} /></div>
          </div>
        </section>
      ) : tab === 'settings' ? (
        <SettingsView plan={plan} onChange={form => onUpdate({ ...plan, form })} onRegen={regen} onDelete={onDelete} />
      ) : !hasMap ? (
        <section className={`${panel} grid place-items-center p-10 text-center`}>
          <div className="max-w-md">
            <Mascot pose="checklist" className="mx-auto h-24" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">plan นี้ยังไม่มีผังหัวข้อ</h2>
            <p className="mt-1 text-sm text-slate-600">ตรวจคีย์เวิร์ด “{plan.form.keyword}” ในแท็บตั้งค่า แล้วให้ AI สร้างผัง</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2"><button type="button" className={primary} onClick={regen}><Sparkles className="size-4" />สร้างผังหัวข้อ</button><button type="button" className={quiet} onClick={() => setTab('settings')}><Target className="size-4" />ดูตั้งค่า</button></div>
          </div>
        </section>
      ) : loading ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]" aria-busy="true" aria-label="กำลังโหลดผัง">
          <div className="grid h-[calc(100vh-17rem)] min-h-[440px] animate-pulse place-items-center rounded-2xl bg-slate-100 motion-reduce:animate-none"><Loader2 className="size-6 animate-spin text-slate-400" /></div>
          <div className="hidden h-[calc(100vh-17rem)] animate-pulse rounded-2xl bg-slate-100 motion-reduce:animate-none lg:block" />
        </div>
      ) : (
        <div className={`grid gap-4 ${panelOpen ? 'lg:grid-cols-[minmax(0,1fr)_340px]' : ''}`}>
          <div className={tab === 'map' ? 'h-[calc(100vh-17rem)] min-h-[440px]' : ''}>
            {tab === 'map' ? <MindMap sel={sel} onSel={s => { setSel(s); setPanelOpen(true); }} queued={queued} picked={picked} /> : <ListView sel={sel} onSel={s => { setSel(s); setPanelOpen(true); }} queued={queued} picked={picked} onPick={pick} />}
          </div>
          {panelOpen && <div className={`lg:sticky lg:top-4 ${tab === 'map' ? 'h-[calc(100vh-17rem)] min-h-[440px]' : 'max-h-[calc(100vh-8rem)]'}`}><SidePanel sel={sel} queued={queued} picked={picked} onPick={pick} onClose={() => setPanelOpen(false)} /></div>}
        </div>
      )}
    </div>
  );
}

/* ================= ตัวหน้า ================= */
type View = { k: 'choose' } | { k: 'create' } | { k: 'plan'; id: string };

function Design() {
  const [plans, setPlans] = useState<Plan[]>(PLANS0);
  const [view, setView] = useState<View>({ k: 'choose' });
  const [msg, setMsg] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toast = (t: string) => { setMsg(t); clearTimeout(timer.current); timer.current = setTimeout(() => setMsg(''), 2600); };
  useEffect(() => () => clearTimeout(timer.current), []);
  const cur = useMemo(() => (view.k === 'plan' ? plans.find(p => p.id === view.id) : undefined), [view, plans]);
  const remove = (id: string) => { setPlans(ps => ps.filter(p => p.id !== id)); setView({ k: 'choose' }); toast('ลบ plan แล้ว'); };

  return (
    <div className="w-full">
      {view.k === 'choose' && <Chooser plans={plans} onOpen={id => setView({ k: 'plan', id })} onNew={() => setView({ k: 'create' })} onDelete={remove}
        onCopy={id => { const p = plans.find(x => x.id === id); if (!p) return; setPlans(ps => [{ ...p, id: `c${Date.now()}`, form: { ...p.form, name: `${p.form.name} (สำเนา)` }, edited: 'เมื่อสักครู่' }, ...ps]); toast('ทำสำเนาแล้ว'); }} />}
      {view.k === 'create' && <Create onBack={() => setView({ k: 'choose' })} onSubmit={(form, draft) => {
        const id = `n${Date.now()}`;
        setPlans(ps => [{ id, form, status: draft ? 'draft' : 'generating', topics: 0, done: 0, edited: 'เมื่อสักครู่' }, ...ps]);
        setView({ k: 'plan', id });
      }} />}
      {cur && <Workspace key={cur.id} plan={cur} onBack={() => setView({ k: 'choose' })} onUpdate={p => setPlans(ps => ps.map(x => (x.id === p.id ? p : x)))} onDelete={() => remove(cur.id)} toast={toast} />}
      {msg && <p role="status" className="fixed bottom-5 left-1/2 z-40 -translate-x-1/2 rounded-xl bg-[#0C2A1E] px-4 py-2.5 text-sm font-medium text-white shadow-lg">{msg}</p>}
    </div>
  );
}

export const variants: ComponentType[] = [Design];
