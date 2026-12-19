// ชุดเครื่องมือร่วมของหน้า "ตัวอย่างดีไซน์": ลำดับขั้นของทั้งระบบ และข้อมูลจำลอง
// ทุกดีไซน์ใช้ JOURNEY เดียวกัน เพื่อให้ผู้ใช้เห็นตรงกันว่าอยู่ขั้นไหนและไปต่อที่ไหน
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';

export interface Step { id: string; to: string; label: string; group: string; todo: string; done: string }

export const JOURNEY: Step[] = [
  { id: 'knowledge', to: '/knowledge', label: 'ข้อมูลธุรกิจ', group: 'เตรียม', todo: 'บอก AI ว่าคุณขายอะไรให้ใคร', done: 'AI รู้จักธุรกิจแล้ว' },
  { id: 'sites', to: '/sites', label: 'เว็บไซต์', group: 'เตรียม', todo: 'เชื่อมเว็บ WordPress เพื่อส่งบทความขึ้นเว็บเอง', done: 'เชื่อมเว็บแล้ว' },
  { id: 'audit', to: '/audit', label: 'ตรวจเว็บ', group: 'เตรียม', todo: 'ดูว่าเว็บมีจุดอ่อน SEO ตรงไหนก่อนเริ่มเขียน', done: 'ตรวจเว็บแล้ว' },
  { id: 'topical-map', to: '/topical-map', label: 'Topical Map', group: 'วางแผน', todo: 'ให้ AI วางหัวข้อบทความทั้งเว็บเป็นแผนผัง', done: 'มีแผนหัวข้อแล้ว' },
  { id: 'keywords', to: '/keywords', label: 'คีย์เวิร์ด', group: 'วางแผน', todo: 'เลือกคำที่ลูกค้าค้นหา แล้วส่งไปสร้างบทความ', done: 'เลือกคำแล้ว' },
  { id: 'queue', to: '/campaign/new', label: 'สร้างบทความ', group: 'เขียน', todo: 'ตั้งค่าและสั่ง AI เขียนบทความจากคำที่เลือก', done: 'สั่งเขียนแล้ว' },
  { id: 'articles', to: '/articles', label: 'บทความ', group: 'เขียน', todo: 'อ่าน แก้ และอนุมัติบทความที่ AI เขียน', done: 'บทความพร้อมแล้ว' },
  { id: 'publish', to: '/autoblog', label: 'เผยแพร่', group: 'เผยแพร่', todo: 'ตั้งเวลาลงเว็บ ดูปฏิทินและผลลัพธ์', done: 'ลงเว็บแล้ว' },
];

export const stepIndex = (id: string) => JOURNEY.findIndex(s => s.id === id);
export const nextOf = (id: string) => JOURNEY[stepIndex(id) + 1];
export const prevOf = (id: string) => JOURNEY[stepIndex(id) - 1];

/** แถบลำดับขั้นแบบกะทัดรัด: ทำแล้ว (เขียว) / ตอนนี้ (เข้ม) / ที่เหลือ (จาง) */
export function StepRail({ current, className = '' }: { current: string; className?: string }) {
  const at = stepIndex(current);
  return (
    <ol className={`flex flex-wrap items-center gap-x-1 gap-y-2 ${className}`} aria-label="ลำดับขั้นการใช้งาน">
      {JOURNEY.map((s, i) => (
        <li key={s.id} className="flex items-center gap-1">
          <Link to={`/design/${s.id}/1`} aria-current={i === at ? 'step' : undefined}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ${i === at ? 'bg-[#0C2A1E] text-white' : i < at ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>
            {i < at ? <Check className="size-3.5" /> : <span className="text-xs">{i + 1}</span>}{s.label}
          </Link>
          {i < JOURNEY.length - 1 && <span className="h-px w-3 bg-slate-300" />}
        </li>
      ))}
    </ol>
  );
}

/** ปุ่มไปขั้นต่อไป บอกด้วยว่าขั้นนั้นทำอะไร */
export function NextCta({ current, className = '' }: { current: string; className?: string }) {
  const next = nextOf(current);
  if (!next) return null;
  return (
    <Link to={`/design/${next.id}/1`} className={`group inline-flex items-center justify-between gap-4 rounded-2xl bg-[#0B8A62] px-5 py-3.5 text-left text-white hover:bg-[#097552] ${className}`}>
      <span><span className="block text-xs opacity-80">ขั้นต่อไป</span><b className="block text-base">{next.label}</b><span className="block text-sm opacity-85">{next.todo}</span></span>
      <ArrowRight className="size-5 shrink-0 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

// ข้อมูลจำลอง ใช้ร่วมกันทุกหน้า (ธุรกิจเดียวกันทั้งหมด จะได้ดูเป็นเรื่องเดียวกัน)
export const MOCK = {
  project: 'ร้านเลเซอร์ตัวอย่าง',
  domain: 'laser-sample.co.th',
  services: ['ยิงเลเซอร์โลโก้', 'งานกัดลึก', 'ตัดอะคริลิก'],
  keywords: [
    { term: 'ยิงเลเซอร์โลโก้', intent: 'พร้อมซื้อ', priority: 100, status: 'เขียนแล้ว' },
    { term: 'ยิงเลเซอร์โลโก้ ราคา', intent: 'พร้อมซื้อ', priority: 50, status: 'รอเขียน' },
    { term: 'ยิงเลเซอร์โลโก้ เชียงใหม่', intent: 'ท้องถิ่น', priority: 50, status: 'รอเขียน' },
    { term: 'งานกัดลึก คืออะไร', intent: 'หาข้อมูล', priority: 35, status: 'ยังไม่เลือก' },
    { term: 'เลเซอร์ต่างจากสกรีนอย่างไร', intent: 'หาข้อมูล', priority: 25, status: 'ยังไม่เลือก' },
  ],
  articles: [
    { id: 'a1', title: 'ยิงเลเซอร์โลโก้บนสแตนเลส ต้องรู้อะไรก่อนสั่งงาน', keyword: 'ยิงเลเซอร์โลโก้', status: 'ลงเว็บแล้ว', score: 92, words: 1850, date: '12 ธ.ค.' },
    { id: 'a2', title: 'ราคายิงเลเซอร์โลโก้ คิดจากอะไรบ้าง', keyword: 'ยิงเลเซอร์โลโก้ ราคา', status: 'รออนุมัติ', score: 86, words: 1620, date: '17 ธ.ค.' },
    { id: 'a3', title: 'ยิงเลเซอร์โลโก้ เชียงใหม่ รับงานชิ้นเดียว', keyword: 'ยิงเลเซอร์โลโก้ เชียงใหม่', status: 'กำลังเขียน', score: 0, words: 0, date: '18 ธ.ค.' },
    { id: 'a4', title: 'งานกัดลึกคืออะไร เหมาะกับงานแบบไหน', keyword: 'งานกัดลึก คืออะไร', status: 'ฉบับร่าง', score: 74, words: 1400, date: '16 ธ.ค.' },
  ],
  issues: [
    { level: 'error', title: 'ไม่มี meta description', pages: 6, fix: 'เพิ่มคำอธิบายหน้า 140-160 ตัวอักษร' },
    { level: 'error', title: 'มี H1 มากกว่าหนึ่งอัน', pages: 3, fix: 'เหลือ H1 หนึ่งอันต่อหน้า' },
    { level: 'warn', title: 'รูปไม่มีคำอธิบาย (alt)', pages: 14, fix: 'ใส่ alt ที่อธิบายรูป' },
    { level: 'warn', title: 'title ยาวเกิน 70 ตัวอักษร', pages: 4, fix: 'ย่อ title ให้กระชับ' },
    { level: 'info', title: 'ไม่มี canonical', pages: 9, fix: 'ระบุหน้าหลักของเนื้อหา' },
  ],
};
