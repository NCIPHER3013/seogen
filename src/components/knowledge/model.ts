// ข้อมูลธุรกิจ: ชนิดข้อมูล หัวข้อ 7 เรื่อง และการให้คะแนนความพร้อมของโปรไฟล์
import type { ComponentType } from 'react';
import { Award, Building2, Package, Phone, Tag, Target, Users } from 'lucide-react';
import type { BrandProfile, Knowledge as Item, ProfileKeyword, ProfileService, SeoProfile } from '@/lib/tools';

export type TopicId = 'business' | 'services' | 'keywords' | 'audience' | 'price' | 'strengths' | 'contact';
export type Status = 'wait' | 'ok' | 'edited' | 'skip';
export type Phase = 'start' | 'scan' | 'work';
export type Prio = 'สูง' | 'กลาง' | 'ต่ำ';
export type KW = ProfileKeyword & { on: boolean };
export interface Draft { business: string; price: string; strengths: string; contact: string; services: ProfileService[]; keywords: KW[]; who: string; where: string }
export interface Payload { text: string; profile?: Partial<SeoProfile>; top?: Record<string, any> }
/** ค่าเดิมของเรื่องหนึ่งก่อนสแกนใหม่ ใช้กดย้อนกลับ */
export interface Previous { values: Partial<Draft>; status: Status; dirty: boolean }
type Icon = ComponentType<{ className?: string }>;

// ชื่อ k คือ title ที่บันทึกในฐานข้อมูล (อย่าเปลี่ยน)
export const TOPICS: { id: TopicId; k: string; q: string; from: string; hint: string; Icon: Icon }[] = [
  { id: 'business', k: 'ธุรกิจ', q: 'ธุรกิจคุณทำอะไรให้ใคร', from: 'หน้าแรกของเว็บ', hint: 'เขียน 1–2 ประโยค AI จะใช้เป็นแกนของทุกบทความ', Icon: Building2 },
  { id: 'services', k: 'บริการและสินค้า', q: 'คุณขายอะไรบ้าง', from: 'หน้าบริการ', hint: 'หลัก = ตัวที่อยากขายที่สุด ใช้เป็นหัวข้อใหญ่ของ Topical Map เสริม = บริการที่ทำเพิ่มได้', Icon: Package },
  { id: 'keywords', k: 'คีย์เวิร์ดเป้าหมาย', q: 'อยากให้ลูกค้าเจอคุณจากคำไหน', from: 'หน้าบริการ และคำที่ลูกค้ามักค้นหา', hint: 'ติ๊กเฉพาะคำที่อยากเขียนบทความถึง คำที่เลือกจะถูกส่งไปที่ Topical Map และหน้าคีย์เวิร์ด คำที่ไม่ติ๊กยังเก็บไว้ในรายการ', Icon: Target },
  { id: 'audience', k: 'ลูกค้าและพื้นที่', q: 'ใครคือลูกค้า และให้บริการที่ไหน', from: 'หน้าเกี่ยวกับเรา', hint: 'ช่วยให้บทความเจาะกลุ่มและมีคำท้องถิ่น เช่น ชื่อจังหวัด', Icon: Users },
  { id: 'price', k: 'ราคา', q: 'ราคาเริ่มต้นเท่าไร', from: 'หน้าราคา', hint: 'ไม่อยากบอกราคา กด "ข้าม" ได้ AI จะไม่เดาตัวเลข', Icon: Tag },
  { id: 'strengths', k: 'จุดแข็ง', q: 'ทำไมลูกค้าควรเลือกคุณ', from: 'หน้าเกี่ยวกับเรา', hint: 'ข้อเท็จจริงที่พิสูจน์ได้ (จำนวนปี ผลงาน การรับประกัน) ขึ้นบรรทัดใหม่ทีละข้อ', Icon: Award },
  { id: 'contact', k: 'ช่องทางติดต่อ', q: 'ลูกค้าติดต่อคุณทางไหน', from: 'ท้ายหน้าเว็บ', hint: 'AI จะใส่ท้ายบทความเป็นปุ่มชวนติดต่อ', Icon: Phone },
];
export const IDS = TOPICS.map(t => t.id);
export const tinfo = (id: TopicId) => TOPICS.find(t => t.id === id)!;

export const STATUS_TEXT: Record<Status, string> = { wait: 'รอตรวจ', ok: 'ถูกต้อง', edited: 'แก้แล้ว', skip: 'ข้ามไว้' };
export const STATUS_CLS: Record<Status, string> = {
  wait: 'bg-amber-50 text-amber-800 ring-amber-200', ok: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  edited: 'bg-[#E6F4EE] text-[#0C2A1E] ring-emerald-300', skip: 'bg-slate-100 text-slate-600 ring-slate-200',
};
export const PRIOS: Prio[] = ['สูง', 'กลาง', 'ต่ำ'];
export const PRIO_VALUE: Record<Prio, number> = { 'สูง': 80, 'กลาง': 50, 'ต่ำ': 25 };
export const prioOf = (n: number): Prio => (n >= 70 ? 'สูง' : n >= 40 ? 'กลาง' : 'ต่ำ');
export const INTENTS = ['พร้อมซื้อ', 'เปรียบเทียบ', 'หาข้อมูล', 'ท้องถิ่น', 'แบรนด์'] as const;
export const SOURCE_TEXT: Record<string, string> = { 'เว็บ': 'พบบนเว็บของคุณ', 'ต่อยอด': 'ต่อยอดจากบริการ', 'AI เสนอ': 'AI เสนอ ยังไม่มีบนเว็บ', 'เพิ่มเอง': 'คุณเพิ่ม' };
export const KEYWORD_CAP = 80;

export const EMPTY: Draft = { business: '', price: '', strengths: '', contact: '', services: [], keywords: [], who: '', where: '' };
export const initStatus = (): Record<TopicId, Status> => ({ business: 'wait', services: 'wait', keywords: 'wait', audience: 'wait', price: 'wait', strengths: 'wait', contact: 'wait' });
export const hostOf = (value: string) => value.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase();
export const whenText = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};
export const lines = (s: string) => s.split('\n').map(x => x.trim()).filter(Boolean);

/** เลือกคำเริ่มต้น: 15 อันดับแรกตามความสำคัญ */
export function withDefaultOn(list: ProfileKeyword[], top = 15): KW[] {
  const rank = [...list].sort((a, b) => b.priority - a.priority).slice(0, top).map(k => k.term);
  const set = new Set(rank);
  return list.map(k => ({ ...k, on: set.has(k.term) }));
}

export function isEmpty(id: TopicId, d: Draft): boolean {
  switch (id) {
    case 'services': return !d.services.some(x => x.name.trim());
    case 'keywords': return d.keywords.length === 0;
    case 'audience': return !d.who.trim() && !d.where.trim();
    default: return !d[id].trim();
  }
}

export function summary(id: TopicId, d: Draft): string {
  switch (id) {
    case 'services': {
      const main = d.services.filter(x => x.kind === 'main' && x.name.trim()).map(x => x.name);
      const extra = d.services.filter(x => x.kind === 'extra' && x.name.trim()).map(x => x.name);
      return [main.join(' · '), extra.length ? `เสริม: ${extra.join(', ')}` : ''].filter(Boolean).join('  |  ');
    }
    case 'keywords': {
      const on = d.keywords.filter(x => x.on);
      return `เลือก ${on.length} จาก ${d.keywords.length} คำ${on.length ? ` — ${on.slice(0, 3).map(x => x.term).join(', ')}` : ''}`;
    }
    case 'audience': return [d.who, d.where].filter(Boolean).join(' · ');
    default: return d[id];
  }
}

/** ค่าของเรื่องหนึ่งในร่าง (ใช้เก็บ/คืนค่าเดิม) */
export function pick(id: TopicId, d: Draft): Partial<Draft> {
  switch (id) {
    case 'services': return { services: d.services };
    case 'keywords': return { keywords: d.keywords };
    case 'audience': return { who: d.who, where: d.where };
    default: return { [id]: d[id] } as Partial<Draft>;
  }
}

/** ข้อเสนอจาก AI → ร่างต่อเรื่อง */
export function proposalOf(p: BrandProfile): Draft {
  return {
    business: p.business, price: p.price, strengths: p.strengths.join('\n'), contact: p.contact,
    services: p.services.map(s => ({ name: s.name, kind: s.kind, relevance: s.relevance })), keywords: withDefaultOn(p.keywords), who: p.audience, where: p.area,
  };
}

// แปลงร่างคำตอบเป็นข้อมูลที่บันทึก (ข้อความลง knowledge, ส่วนมีโครงสร้างลงโปรเจ็กต์ให้ Topical Map และหน้าคีย์เวิร์ดใช้ต่อ)
// คำที่ไม่ได้ติ๊กเก็บไว้ที่ keywordPool (แยกจาก seoProfile.keywords ที่หน้าอื่นอ่านเป็น "คำที่เลือกแล้ว")
export function buildPayload(id: TopicId, d: Draft): Payload | null {
  if (id === 'services') {
    const list = d.services.filter(x => x.name.trim()).map(x => ({ ...x, name: x.name.trim() }));
    if (!list.length) return null;
    return {
      text: list.map(x => `- ${x.name} (${x.kind === 'main' ? 'บริการหลัก' : 'บริการเสริม'})`).join('\n'),
      profile: { services: list },
      top: { mainProduct: list.filter(x => x.kind === 'main').slice(0, 3).map(x => x.name).join(', ') },
    };
  }
  if (id === 'keywords') {
    const list = d.keywords.filter(k => k.on).map(({ on, ...k }) => k).sort((p, q) => q.priority - p.priority);
    if (!list.length) return null;
    const pool = d.keywords.filter(k => !k.on).map(({ on, ...k }) => k);
    return { text: list.map(k => `- ${k.term} [${k.intent}, ความสำคัญ ${k.priority}]`).join('\n'), profile: { keywords: list }, top: { keywordPool: pool } };
  }
  if (id === 'audience') {
    const who = d.who.trim(); const where = d.where.trim();
    if (!who && !where) return null;
    return { text: [who && `กลุ่มลูกค้า: ${who}`, where && `พื้นที่ให้บริการ: ${where}`].filter(Boolean).join('\n'), profile: { audience: who, area: where }, top: { audience: who } };
  }
  const text = d[id].trim();
  return text ? { text } : null;
}

// โหลดของที่บันทึกไว้เป็นร่างตั้งต้น (คำที่เลือก = seoProfile.keywords, คำที่ไม่เลือก = keywordPool)
export function draftFrom(list: Item[], sp?: SeoProfile, pool: ProfileKeyword[] = []): Draft {
  const text = (id: TopicId) => list.find(i => i.title === tinfo(id).k)?.content || '';
  const chosen = sp?.keywords || [];
  const seen = new Set(chosen.map(k => k.term.toLowerCase()));
  return {
    business: text('business'), price: text('price'), strengths: text('strengths'), contact: text('contact'),
    services: sp?.services || [],
    keywords: [...chosen.map(k => ({ ...k, on: true })), ...pool.filter(k => k?.term && !seen.has(k.term.toLowerCase())).map(k => ({ ...k, on: false }))],
    who: sp?.audience || '', where: sp?.area || '',
  };
}

/** รวมโปรไฟล์ของแหล่งหนึ่งเข้ากับร่างที่มีอยู่ ไม่ทับของเดิม ซ้ำกันนับครั้งเดียว */
export function mergeDraft(d: Draft, p: Draft): Draft {
  const names = new Set(d.services.map(s => s.name.trim().toLowerCase()));
  const terms = new Set(d.keywords.map(k => k.term.trim().toLowerCase()));
  const extraKw = p.keywords.filter(k => !terms.has(k.term.trim().toLowerCase())).map(k => ({ ...k, on: false }));
  return {
    business: d.business.trim() ? d.business : p.business,
    price: d.price.trim() ? d.price : p.price,
    contact: d.contact.trim() ? d.contact : p.contact,
    strengths: [...new Set([...lines(d.strengths), ...lines(p.strengths)])].join('\n'),
    services: [...d.services, ...p.services.filter(s => !names.has(s.name.trim().toLowerCase()))],
    keywords: [...d.keywords, ...extraKw].slice(0, KEYWORD_CAP),
    who: d.who.trim() ? d.who : p.who, where: d.where.trim() ? d.where : p.where,
  };
}

/* ───────── ความพร้อมของโปรไฟล์ (ให้คะแนนตามคุณภาพ ไม่ใช่แค่ "มีข้อมูล") ───────── */
export interface Score { value: number; hint: string }
const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function scoreOf(id: TopicId, d: Draft, status: Status): Score {
  let value = 0; let hint = '';
  switch (id) {
    case 'business': {
      const n = d.business.trim().length;
      value = clamp(n / 80); hint = n === 0 ? 'ยังไม่มีคำอธิบายธุรกิจ' : n < 80 ? `เขียนเพิ่มอีก ${80 - n} ตัวอักษรให้ละเอียดพอ` : '';
      break;
    }
    case 'services': {
      const main = d.services.filter(s => s.kind === 'main' && s.name.trim()).length;
      const extra = d.services.filter(s => s.kind === 'extra' && s.name.trim()).length;
      value = 0.6 * clamp(main / 3) + 0.4 * clamp(extra / 2);
      hint = [main < 3 ? `เพิ่มบริการหลักอีก ${3 - main} รายการ` : '', extra < 2 ? `เพิ่มบริการเสริมอีก ${2 - extra} รายการ` : ''].filter(Boolean).join(' · ');
      break;
    }
    case 'keywords': {
      const n = d.keywords.filter(k => k.on).length;
      value = clamp(n / 10); hint = n < 10 ? `เพิ่มอีก ${10 - n} คำให้ครบ 10` : '';
      break;
    }
    case 'audience': {
      value = (d.who.trim() ? 0.5 : 0) + (d.where.trim() ? 0.5 : 0);
      hint = !d.who.trim() && !d.where.trim() ? 'ยังไม่ระบุลูกค้าและพื้นที่' : !d.who.trim() ? 'ยังไม่ระบุกลุ่มลูกค้า' : !d.where.trim() ? 'ยังไม่ระบุพื้นที่ให้บริการ' : '';
      break;
    }
    case 'price': {
      value = d.price.trim().length >= 8 ? 1 : d.price.trim() ? 0.5 : 0; hint = value < 1 ? 'ใส่ราคาเริ่มต้นหรือเงื่อนไขราคา' : '';
      break;
    }
    case 'strengths': {
      const n = lines(d.strengths).length;
      value = clamp(n / 3); hint = n < 3 ? `เพิ่มจุดแข็งอีก ${3 - n} ข้อ` : '';
      break;
    }
    case 'contact': {
      const c = d.contact;
      const has = /0\d{1,2}[-\s]?\d{3}[-\s]?\d{3,4}|[\w.+-]+@[\w-]+\.[\w.-]+|line|ไลน์|@[a-z0-9_.-]{3,}|โทร/i.test(c);
      value = has ? 1 : c.trim() ? 0.4 : 0; hint = has ? '' : 'ใส่เบอร์โทร อีเมล หรือ LINE อย่างน้อย 1 อย่าง';
      break;
    }
  }
  if (status === 'skip') return { value: 0, hint: 'ข้ามไว้ — กดแก้เพื่อกลับมาเติม' };
  if (value > 0 && status === 'wait') { value *= 0.5; hint = hint || 'รอคุณตรวจว่าถูกต้อง'; }
  return { value, hint };
}

/* ───────── งานของ 1 เว็บ (ร่างคำตอบ + สถานะ + ที่ยังไม่บันทึก) ───────── */
export interface Work { draft: Draft; status: Record<TopicId, Status>; dirty: Set<TopicId>; prev: Partial<Record<TopicId, Previous>> }
export const emptyWork = (): Work => ({ draft: EMPTY, status: initStatus(), dirty: new Set(), prev: {} });
/** ความพร้อมของเว็บนี้ (0-100) คิดจากร่างของเว็บนั้นเท่านั้น */
export const pctOf = (draft: Draft, status: Record<TopicId, Status>) =>
  Math.round((IDS.reduce((sum, id) => sum + scoreOf(id, draft, status[id]).value, 0) / IDS.length) * 100);
export const waitCountOf = (draft: Draft, status: Record<TopicId, Status>) => IDS.filter(id => status[id] === 'wait' && !isEmpty(id, draft)).length;
export const newId = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
/** สถานะของเว็บที่เพิ่งสแกน: มีข้อมูล = รอตรวจ, ว่าง = ข้ามไว้ */
export const statusFor = (d: Draft): Record<TopicId, Status> => Object.fromEntries(IDS.map(id => [id, isEmpty(id, d) ? 'skip' : 'wait'])) as Record<TopicId, Status>;
