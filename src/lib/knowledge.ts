// ข้อมูลแบรนด์ → ข้อความที่แนบเข้า prompt ตอนเจน (ใช้ทั้งเบราว์เซอร์และเซิร์ฟเวอร์)

/** ไฟล์ข้อมูลของ 1 เว็บ/ไฟล์ เก็บใน project.settings.sites (JSON ไม่ต้อง migration) */
export interface SiteFile {
  id: string;
  kind: 'web' | 'pdf' | 'self';
  name: string;
  url?: string;
  /** ISO */
  at: string;
  found: number;
  /** ใช้ตอนเขียนบทความหรือไม่ */
  use: boolean;
  /** สถานะตรวจของแต่ละเรื่อง (wait | ok | edited | skip) */
  status?: Record<string, string>;
  /** ร่างคำตอบ 7 เรื่องที่ผู้ใช้ตรวจ/แก้ (หน้า /knowledge/:id) */
  draft?: {
    business?: string; price?: string; strengths?: string; contact?: string; who?: string; where?: string;
    services?: { name: string; kind: 'main' | 'extra' }[];
    keywords?: { term: string; intent: string; priority: number; on?: boolean }[];
  };
  /** ข้อมูลดิบจากการสแกน (รูปแบบเดิมของ settings.sources) */
  profile?: {
    business?: string; price?: string; contact?: string; audience?: string; area?: string; strengths?: string[];
    services?: { name: string; kind: 'main' | 'extra' }[];
    keywords?: { term: string; intent: string; priority: number }[];
  };
}
/** ชื่อเดิม (settings.sources) */
export type KnowledgeSource = SiteFile;

const hostOf = (u?: string) => (u || '').replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase();

/** รายการเว็บของโปรเจ็กต์: settings.sites + settings.sources รุ่นเก่าที่ยังไม่อยู่ใน sites (อ่านอย่างเดียว) */
export function siteList(settings?: Record<string, any> | SiteFile[] | null): SiteFile[] {
  const raw = Array.isArray(settings) ? { sources: settings } : (settings || {});
  const ok = (v: unknown): SiteFile[] => (Array.isArray(v) ? v : []).filter((s: any) => s && typeof s.id === 'string' && typeof s.name === 'string');
  const sites = ok(raw.sites);
  const legacy = ok(raw.sources).filter(l => !sites.some(s => s.id === l.id || (l.url && s.url && hostOf(l.url) === hostOf(s.url))));
  return [...sites, ...legacy].slice(0, 12);
}

/** ข้อความจากเว็บที่เปิดใช้ (ตัดไม่เกิน max ตัวอักษร) ว่างถ้าไม่มี */
export function sourcesText(sites: SiteFile[] | undefined, max = 2500, onlyIds?: string[] | null): string {
  const parts: string[] = [];
  for (const s of (sites || [])) {
    if (onlyIds ? !onlyIds.includes(s.id) : !s.use) continue;
    const d = s.draft; const p = s.profile;
    const business = d?.business ?? p?.business; const price = d?.price ?? p?.price; const contact = d?.contact ?? p?.contact;
    const services = d?.services ?? p?.services ?? [];
    const kwAll = d?.keywords ?? p?.keywords ?? [];
    const kws = [...kwAll].filter(k => !d?.keywords || (k as any).on).sort((a, b) => b.priority - a.priority).slice(0, 12).map(k => k.term);
    const strengths = d?.strengths ? d.strengths.split('\n').map(x => x.trim()).filter(Boolean) : (p?.strengths || []);
    const audience = d ? [d.who, d.where] : [p?.audience, p?.area];
    const main = services.filter(x => x.kind === 'main').map(x => x.name);
    const extra = services.filter(x => x.kind !== 'main').map(x => x.name);
    const lines = [
      business && `ธุรกิจ: ${business}`,
      main.length && `บริการหลัก: ${main.join(', ')}`,
      extra.length && `บริการเสริม: ${extra.join(', ')}`,
      audience.some(Boolean) && `ลูกค้า/พื้นที่: ${audience.filter(Boolean).join(' / ')}`,
      price && `ราคา: ${price}`,
      strengths.length && `จุดแข็ง: ${strengths.join('; ')}`,
      contact && `ติดต่อ: ${contact}`,
      kws.length && `คำที่ลูกค้าค้น: ${kws.join(', ')}`,
    ].filter(Boolean);
    if (lines.length) parts.push(`[${s.name}]\n${lines.join('\n')}`);
  }
  return parts.join('\n\n').slice(0, max);
}

/** settings = settings ของโปรเจ็กต์ (อ่าน sites); onlyIds = เลือกเฉพาะเว็บเหล่านี้ (ไม่ส่ง = เว็บที่เปิดสวิตช์ใช้) */
export function knowledgeSources(items: { campaign_id: string | null; title: string; content: string }[], campaignId?: string | null, includeShared = true, settings?: Record<string, any> | SiteFile[] | null, onlyIds?: string[] | null): string[] {
  let room = 6000;
  const parts: string[] = [];
  for (const item of items) {
    if (item.campaign_id ? item.campaign_id !== campaignId : !includeShared) continue;
    const text = `${item.title}: ${item.content}`.slice(0, room);
    if (!text) break;
    parts.push(text);
    room -= text.length;
  }
  const result: string[] = [];
  if (parts.length) result.push(`ข้อมูลจริงของแบรนด์ ให้ใช้เมื่อเกี่ยวข้อง และห้ามแต่งราคา ตัวเลข ที่อยู่ หรือบริการที่ไม่มีในนี้:\n${parts.join('\n')}`);
  const extra = sourcesText(siteList(settings), 2500, onlyIds);
  if (extra) result.push(`ข้อมูลเพิ่มเติมจากเว็บ/ไฟล์อื่นที่ผู้ใช้เลือกให้ใช้ ใช้เมื่อเกี่ยวข้อง และห้ามแต่งข้อมูลที่ไม่มีในนี้:\n${extra}`);
  return result;
}
