// Site audit: อ่าน HTML สาธารณะแบบที่ Google เห็น แล้วรายงานปัญหา (ตรวจอย่างเดียว ไม่แก้ ไม่เรียก AI ไม่เรียกบริการภายนอก)
// ทุกอย่างวัดจากสิ่งที่เซิร์ฟเวอร์เราดึงมาจริง: HTML ของแต่ละหน้า (ดึงครั้งเดียว), robots.txt และ sitemap ของเว็บ
import { isPrivateOrUnsafeUrl } from './urlSafety';

export type Level = 'error' | 'warn' | 'info';
export type CategoryId = 'google' | 'onpage' | 'content' | 'mobile' | 'speed' | 'links';
// ต้องมีข้อมูลระดับไหนถึงจะนับกฎนี้: none = ทุกหน้า, fetch = หน้าที่ดึงได้, html = หน้าที่ตอบ 200 และอ่าน HTML ได้
type Needs = 'none' | 'fetch' | 'html';

export const CATEGORIES: { id: CategoryId; label: string; needs: Needs; note?: string }[] = [
  { id: 'google', label: 'เทคนิค/การเข้าถึงของ Google', needs: 'none' },
  { id: 'onpage', label: 'SEO ในหน้า', needs: 'html' },
  { id: 'content', label: 'เนื้อหาและโครงสร้าง', needs: 'html' },
  { id: 'mobile', label: 'มือถือ', needs: 'html' },
  { id: 'speed', label: 'ความเร็ว (วัดคร่าวๆ)', needs: 'fetch', note: 'วัดจากเซิร์ฟเวอร์เรา ไม่ใช่คะแนน Google PageSpeed' },
  { id: 'links', label: 'ลิงก์', needs: 'html' },
];

interface Rule { id: string; cat: CategoryId; needs: Needs; re: RegExp; title: string; level: Level; ded: number; fix: string }

// กฎให้คะแนนระดับหน้า: ข้อความปัญหาต้องขึ้นต้นตรงกับ re (ใช้ ^ เสมอ กันไปชนกับ URL ในข้อความ)
const RULES: Rule[] = [
  // เทคนิค/การเข้าถึงของ Google
  { id: 'open-fail', cat: 'google', needs: 'none', re: /^เปิดหน้านี้ไม่ได้/, title: 'หน้าเปิดไม่ได้', level: 'error', ded: 100, fix: 'ตรวจว่าหน้ายังอยู่ และปลั๊กอินความปลอดภัยไม่ได้บล็อก' },
  { id: 'status', cat: 'google', needs: 'fetch', re: /^หน้าตอบสถานะ/, title: 'หน้าตอบสถานะไม่ใช่ 200', level: 'error', ded: 40, fix: 'แก้ให้หน้าตอบ 200 ถ้าหน้าถูกลบให้ redirect 301 ไปหน้าใหม่ หรือเอาออกจาก sitemap' },
  { id: 'noindex', cat: 'google', needs: 'html', re: /^ตั้ง noindex/, title: 'ตั้ง noindex ไว้', level: 'error', ded: 30, fix: 'ถ้าต้องการให้ติด Google ให้ปิด noindex ในปลั๊กอิน SEO' },
  { id: 'canonical-elsewhere', cat: 'google', needs: 'html', re: /^canonical ชี้ไปหน้าอื่น/, title: 'canonical ชี้ไปหน้าอื่น', level: 'warn', ded: 10, fix: 'ถ้าไม่ได้ตั้งใจรวมหน้า ให้ตั้ง canonical ให้ชี้หน้าตัวเอง' },
  { id: 'canonical-missing', cat: 'google', needs: 'html', re: /^ไม่มี canonical/, title: 'ไม่มี canonical', level: 'info', ded: 5, fix: 'ปลั๊กอิน SEO ใส่ให้อัตโนมัติ' },
  { id: 'redirect-chain', cat: 'google', needs: 'fetch', re: /^เด้งต่อกัน/, title: 'redirect หลายชั้น (เกิน 2)', level: 'warn', ded: 8, fix: 'ให้ลิงก์ชี้ปลายทางสุดท้ายตรงๆ เพื่อไม่ให้ Google เสียเวลาตามหลายทอด' },
  { id: 'not-https', cat: 'google', needs: 'fetch', re: /^หน้านี้ใช้ http/, title: 'หน้าใช้ http ไม่ใช่ https', level: 'error', ded: 15, fix: 'ตั้ง redirect จาก http ไป https และติดตั้งใบรับรอง SSL' },
  { id: 'lang-missing', cat: 'google', needs: 'html', re: /^ไม่ระบุภาษา/, title: 'ไม่ระบุภาษา (lang) ที่แท็ก html', level: 'warn', ded: 5, fix: 'ใส่ lang เช่น <html lang="th"> ในธีมหรือปลั๊กอิน' },
  // SEO ในหน้า
  { id: 'title-missing', cat: 'onpage', needs: 'html', re: /^ไม่มี title/, title: 'ไม่มี title', level: 'error', ded: 25, fix: 'ตั้งชื่อหน้าให้มีคีย์เวิร์ด ยาวไม่เกิน 70 ตัวอักษร' },
  { id: 'desc-missing', cat: 'onpage', needs: 'html', re: /^ไม่มี meta description/, title: 'ไม่มี meta description', level: 'warn', ded: 15, fix: 'เขียนสรุป 120–160 ตัวอักษรในปลั๊กอิน SEO' },
  { id: 'h1-missing', cat: 'onpage', needs: 'html', re: /^ไม่มีหัวข้อ H1/, title: 'ไม่มีหัวข้อ H1', level: 'warn', ded: 15, fix: 'ใส่หัวข้อหลัก 1 อันต่อหน้า' },
  { id: 'h1-multi', cat: 'onpage', needs: 'html', re: /^มี H1/, title: 'มี H1 หลายอัน', level: 'warn', ded: 8, fix: 'เหลือ H1 อันเดียว ที่เหลือเปลี่ยนเป็น H2' },
  { id: 'heading-order', cat: 'onpage', needs: 'html', re: /^ลำดับหัวข้อข้ามขั้น/, title: 'ลำดับหัวข้อข้ามขั้น (เช่น H1 ไป H3)', level: 'info', ded: 4, fix: 'เรียงหัวข้อทีละขั้น H1 → H2 → H3 ไม่ข้ามระดับ' },
  { id: 'dup', cat: 'onpage', needs: 'html', re: /^(title|meta description) ซ้ำกับอีก/, title: 'title หรือ meta ซ้ำกันหลายหน้า', level: 'warn', ded: 10, fix: 'เขียนให้แต่ละหน้าไม่เหมือนกัน' },
  { id: 'too-long', cat: 'onpage', needs: 'html', re: /^(title|meta description) ยาว \d+ ตัวอักษร/, title: 'title หรือ meta ยาวเกิน', level: 'info', ded: 5, fix: 'ย่อให้สั้นลง Google จะได้ไม่ตัดข้อความ' },
  { id: 'og-missing', cat: 'onpage', needs: 'html', re: /^ไม่มี Open Graph/, title: 'ไม่มี Open Graph (og:title / og:image)', level: 'info', ded: 5, fix: 'เปิด Open Graph ในปลั๊กอิน SEO ให้แชร์ลง Facebook และ LINE แล้วมีรูปและหัวข้อ' },
  { id: 'jsonld-missing', cat: 'onpage', needs: 'html', re: /^ไม่มี JSON-LD/, title: 'ไม่มีข้อมูลโครงสร้าง (JSON-LD)', level: 'info', ded: 3, fix: 'เปิด Schema ในปลั๊กอิน SEO เพื่อให้ผลค้นหาแสดงรายละเอียดเพิ่ม' },
  { id: 'jsonld-invalid', cat: 'onpage', needs: 'html', re: /^JSON-LD ผิดรูปแบบ/, title: 'JSON-LD ผิดรูปแบบ', level: 'warn', ded: 8, fix: 'ตรวจ JSON ในแท็ก ld+json ให้ถูกไวยากรณ์ (เครื่องหมายคำพูด จุลภาค วงเล็บ)' },
  // เนื้อหาและโครงสร้าง
  { id: 'thin', cat: 'content', needs: 'html', re: /^เนื้อหาน้อย/, title: 'เนื้อหาน้อย (ต่ำกว่า 200 คำ)', level: 'warn', ded: 10, fix: 'เพิ่มเนื้อหาที่ตอบผู้อ่านให้ครบ หรือรวมหน้าที่บางเกินไปเข้าด้วยกัน' },
  { id: 'alt', cat: 'content', needs: 'html', re: /^รูปไม่มีคำอธิบาย/, title: 'รูปไม่มีคำอธิบาย (alt)', level: 'warn', ded: 8, fix: 'ใส่ alt ในคลังสื่อของ WordPress' },
  { id: 'orphan', cat: 'content', needs: 'html', re: /^ไม่มีลิงก์ภายใน/, title: 'หน้าไม่มีลิงก์ภายในเว็บเลย', level: 'warn', ded: 8, fix: 'ใส่ลิงก์ไปหน้าอื่นในเว็บอย่างน้อยไม่กี่ลิงก์ ให้ผู้อ่านและ Google เดินต่อได้' },
  // มือถือ
  { id: 'viewport', cat: 'mobile', needs: 'html', re: /^ไม่มี viewport/, title: 'ไม่มี viewport (มือถือ)', level: 'error', ded: 20, fix: 'ใส่ <meta name="viewport" content="width=device-width, initial-scale=1"> ไม่งั้นมือถือจะแสดงหน้าแบบย่อเล็ก' },
  // ความเร็ว (วัดจากเซิร์ฟเวอร์เรา)
  { id: 'html-big', cat: 'speed', needs: 'fetch', re: /^HTML ใหญ่/, title: 'HTML ใหญ่เกิน 500 KB', level: 'warn', ded: 8, fix: 'ลดโค้ดฝังในหน้า ตัดเนื้อหาที่ไม่จำเป็น หรือแบ่งหน้า' },
  { id: 'slow', cat: 'speed', needs: 'fetch', re: /^เซิร์ฟเวอร์ตอบช้า/, title: 'เซิร์ฟเวอร์ตอบช้า (เกิน 1.5 วินาที)', level: 'warn', ded: 8, fix: 'เปิดแคช อัปเกรดโฮสต์ หรือใช้ CDN' },
  { id: 'slowish', cat: 'speed', needs: 'fetch', re: /^เซิร์ฟเวอร์ตอบค่อนข้างช้า/, title: 'เซิร์ฟเวอร์ตอบค่อนข้างช้า (เกิน 0.8 วินาที)', level: 'info', ded: 3, fix: 'เปิดแคชหน้าเว็บ จะช่วยให้ตอบเร็วขึ้น' },
  { id: 'scripts', cat: 'speed', needs: 'html', re: /^สคริปต์ใน head/, title: 'สคริปต์ใน head ที่ไม่ async/defer เยอะ', level: 'warn', ded: 5, fix: 'เพิ่ม defer หรือ async ให้สคริปต์ที่ไม่จำเป็นต้องรันก่อนแสดงหน้า' },
  // ลิงก์
  { id: 'broken', cat: 'links', needs: 'html', re: /^ลิงก์เสีย/, title: 'ลิงก์เสีย', level: 'error', ded: 15, fix: 'แก้ลิงก์ให้ชี้หน้าที่มีอยู่จริง' },
];
const rule = (issue: string) => RULES.find(r => r.re.test(issue));

export const pageScore = (issues: string[]) => Math.max(0, 100 - issues.reduce((sum, i) => sum + (rule(i)?.ded ?? 5), 0));
const categoryScore = (issues: string[], cat: CategoryId) =>
  Math.max(0, 100 - issues.reduce((sum, i) => { const r = rule(i); return sum + (r && r.cat === cat ? r.ded : 0); }, 0));

const order = { error: 0, warn: 1, info: 2 };

// กฎระดับทั้งเว็บ (ตรวจครั้งเดียวต่อเว็บ ไม่ใช่รายหน้า)
interface SiteRule { id: string; cat: CategoryId; title: string; level: Level; ded: number; fix: string }
const SITE_RULES: Record<'robotsMissing' | 'robotsBlocks' | 'sitemap' | 'https', SiteRule> = {
  robotsMissing: { id: 'site-robots-missing', cat: 'google', title: 'ไม่มี robots.txt', level: 'warn', ded: 5, fix: 'สร้างไฟล์ robots.txt ที่รากเว็บ (WordPress สร้างให้อัตโนมัติ ถ้ายังไม่มีให้ตรวจปลั๊กอินหรือการตั้งค่าโฮสต์)' },
  robotsBlocks: { id: 'site-robots-blocks', cat: 'google', title: 'robots.txt บล็อกทั้งเว็บ (Disallow: /)', level: 'error', ded: 40, fix: 'ลบ Disallow: / สำหรับ User-agent: * ออก ไม่งั้น Google จะเข้าเก็บหน้าไม่ได้ (ใน WordPress ปิด "ไม่ให้เครื่องมือค้นหาจัดทำดัชนี" ในการตั้งค่าการอ่าน)' },
  sitemap: { id: 'site-sitemap', cat: 'google', title: 'ไม่มี sitemap.xml', level: 'warn', ded: 10, fix: 'สร้าง sitemap.xml ด้วยปลั๊กอิน SEO แล้วส่งใน Google Search Console' },
  https: { id: 'site-https', cat: 'google', title: 'เว็บไม่ได้ใช้ HTTPS', level: 'error', ded: 20, fix: 'ติดตั้งใบรับรอง SSL แล้วตั้ง redirect จาก http ไป https' },
};

type PageLite = { url: string; issues: string[] };

function hits(pages: PageLite[]) {
  const map = new Map<string, Set<string>>();
  for (const page of pages) {
    for (const issue of page.issues) {
      const r = rule(issue);
      if (!r) continue;
      map.set(r.id, (map.get(r.id) || new Set()).add(page.url));
    }
  }
  return map;
}

export function summarize(pages: PageLite[], extra: { title: string; level: Level; fix: string; pages: string[] }[] = []) {
  const found = hits(pages);
  const groups = RULES.filter(r => found.has(r.id)).map(r => ({ title: r.title, level: r.level, fix: r.fix, pages: [...found.get(r.id)!] }));
  return [...groups, ...extra].sort((a, b) => order[a.level] - order[b.level] || b.pages.length - a.pages.length);
}

export interface SiteCheck { label: string; ok: boolean; detail: string }
export type RobotsState = 'ok' | 'missing' | 'blocks';

/** robots.txt: บล็อกทั้งเว็บเมื่อกลุ่ม User-agent: * มี Disallow: / (ไม่มี Allow: / คู่กัน) */
export function robotsState(text: string): RobotsState {
  let agents: string[] = [];
  let collecting = false;
  let blocks = false, allowAll = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === 'user-agent') {
      if (!collecting) agents = [];
      agents.push(val.toLowerCase());
      collecting = true;
      continue;
    }
    collecting = false;
    if (!agents.includes('*')) continue;
    if (key === 'disallow' && val === '/') blocks = true;
    if (key === 'allow' && val === '/') allowAll = true;
  }
  return blocks && !allowAll ? 'blocks' : 'ok';
}

export interface FetchedPage { status: number; html: string; finalUrl: string; hops: number; ms: number; kb: number }

/** ดึงหน้าหนึ่งครั้ง: ตามเด้งเองทีละทอดและตรวจ SSRF ทุกทอด วัดเวลาและขนาดจากเซิร์ฟเวอร์เรา */
export async function fetchPage(url: string, fetcher: typeof fetch = fetch): Promise<FetchedPage> {
  const started = Date.now();
  let hops = 0;
  for (;;) {
    if (isPrivateOrUnsafeUrl(url)) throw new Error('URL ไม่ปลอดภัยหรือไม่รองรับ');
    const res = await fetcher(url, {
      redirect: 'manual',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CipherTheSeo)' },
      signal: AbortSignal.timeout(15000),
    });
    const next = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
    if (next) {
      await res.body?.cancel();
      if (++hops > 5) throw new Error('ปลายทางเด้งหลายชั้นเกินไป');
      url = new URL(next, url).toString();
      continue;
    }
    const html = (await res.text()).slice(0, 2_000_000);
    return { status: res.status, html, finalUrl: url, hops, ms: Date.now() - started, kb: Math.round(new TextEncoder().encode(html).length / 1024) };
  }
}

/** ตรวจระดับทั้งเว็บจากหน้าแรก, robots.txt และ sitemap (หน้าแรกส่งมาจากการสแกนได้ จะได้ไม่ดึงซ้ำ) */
export async function checkSiteHealth(home: string, fetcher: typeof fetch = fetch, homePage?: FetchedPage | null) {
  const none = { checks: [] as SiteCheck[], ms: 0, kb: 0, robots: 'missing' as RobotsState, sitemap: false, https: false };
  if (isPrivateOrUnsafeUrl(home)) return none;
  const get = async (url: string) => {
    try {
      const p = await fetchPage(url, fetcher);
      return { ok: p.status >= 200 && p.status < 300, text: p.html, page: p };
    } catch {
      return { ok: false, text: '', page: null as FetchedPage | null };
    }
  };
  const page = homePage ? { ok: homePage.status >= 200 && homePage.status < 300, text: homePage.html, page: homePage } : await get(home);
  const ms = page.page?.ms ?? 0;
  const kb = page.page?.kb ?? 0;
  const https = (page.page?.finalUrl || home).startsWith('https://');
  const origin = new URL(home).origin;
  const robotsFetch = await get(`${origin}/robots.txt`);
  const robotsReal = robotsFetch.ok && !/<html[\s>]/i.test(robotsFetch.text.slice(0, 500));
  const robots: RobotsState = robotsReal ? robotsState(robotsFetch.text) : 'missing';
  const listed = robotsReal ? robotsFetch.text.match(/^sitemap:\s*(\S+)/im)?.[1] : '';
  let sitemap = false;
  for (const url of [listed, `${origin}/sitemap.xml`, `${origin}/wp-sitemap.xml`, `${origin}/sitemap_index.xml`]) {
    if (!url || isPrivateOrUnsafeUrl(url)) continue;
    const res = await get(url);
    if (res.ok && /<(urlset|sitemapindex)\b/i.test(res.text)) { sitemap = true; break; }
  }
  const has = (re: RegExp) => page.ok && re.test(page.text);
  const checks: SiteCheck[] = [
    { label: 'ใช้ HTTPS', ok: https, detail: 'เบราว์เซอร์และ Google ต้องการการเชื่อมต่อที่ปลอดภัย' },
    { label: 'มี sitemap', ok: sitemap, detail: 'ช่วยให้ Google หาหน้าเจอครบ' },
    { label: 'มี robots.txt', ok: robots !== 'missing', detail: 'บอกบอทว่าเข้าส่วนไหนได้' },
    { label: 'robots.txt ไม่บล็อกทั้งเว็บ', ok: robots !== 'blocks', detail: 'ถ้ามี Disallow: / Google จะเข้าเก็บหน้าไม่ได้เลย' },
    { label: 'รองรับมือถือ (viewport)', ok: has(/<meta[^>]+name=["']viewport["']/i), detail: 'ไม่มีแล้วหน้าจะแสดงเล็กบนมือถือ' },
    { label: 'ระบุภาษาของหน้า', ok: has(/<html[^>]+lang=/i), detail: 'ใส่ lang ที่แท็ก html' },
    { label: 'มีข้อมูลตอนแชร์ (Open Graph)', ok: has(/property=["']og:title["']/i), detail: 'ทำให้แชร์ลง Facebook และ LINE มีรูปและหัวข้อ' },
    { label: 'มีข้อมูลโครงสร้าง (Schema)', ok: has(/application\/ld\+json/i), detail: 'ช่วยให้ผลค้นหาแสดงรายละเอียดเพิ่ม' },
    { label: 'เซิร์ฟเวอร์ตอบเร็ว', ok: page.ok && ms < 1500, detail: `โหลด HTML หน้าแรก ${(ms / 1000).toFixed(2)} วินาที (วัดจากเซิร์ฟเวอร์ของเรา)` },
  ];
  return { checks, ms, kb, robots, sitemap, https };
}

const MAX_PAGES = 25;
const MAX_LINKS = 20;

export interface PageReport { url: string; title: string; issues: string[] }

export const decode = (s: string) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();

export const attr = (tag: string, name: string) =>
  tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))?.slice(2).find(v => v !== undefined);

const segmenter = typeof Intl !== 'undefined' && (Intl as any).Segmenter ? new (Intl as any).Segmenter('th', { granularity: 'word' }) : null;
/** นับคำ (ไทยตัดคำด้วย Intl.Segmenter จึงเป็นค่าประมาณ) */
export function countWords(text: string) {
  const t = text.slice(0, 60000);
  if (!segmenter) return t.split(/\s+/).filter(Boolean).length;
  let n = 0;
  for (const s of segmenter.segment(t) as Iterable<{ isWordLike?: boolean }>) if (s.isWordLike) n++;
  return n;
}

const normUrl = (u: string) => { const x = new URL(u); x.hash = ''; return (x.origin + x.pathname.replace(/\/+$/, '') + x.search).toLowerCase(); };
const bareHost = (u: string) => new URL(u).hostname.replace(/^www\./, '').toLowerCase();

export interface FetchInfo { status?: number; ms?: number; kb?: number; hops?: number }

/** ตรวจ HTML หนึ่งหน้า (url = ที่อยู่หลังตามเด้งแล้ว) ไม่มีการดึงข้อมูลเพิ่ม */
export function auditHtml(html: string, url: string, info: FetchInfo = {}) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|svg|noscript|template)\b[\s\S]*?<\/\1>/gi, '');
  const metas = clean.match(/<meta\b[^>]*>/gi) || [];
  const meta = (name: string) => decode(attr(metas.find(t => attr(t, 'name')?.toLowerCase() === name) || '', 'content') || '');
  const prop = (name: string) => metas.some(t => attr(t, 'property')?.toLowerCase() === name && !!attr(t, 'content')?.trim());
  const title = decode(clean.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '');
  const description = meta('description');
  const h1 = (clean.match(/<h1\b/gi) || []).length;
  const noAlt = (clean.match(/<img\b[^>]*>/gi) || []).filter(tag => !attr(tag, 'alt')?.trim()).length;
  const links: string[] = [];
  let internal = 0;
  const self = (() => { try { return normUrl(url); } catch { return ''; } })();
  for (const tag of clean.match(/<a\b[^>]*>/gi) || []) {
    const href = attr(tag, 'href');
    if (!href || /^(#|mailto:|tel:|javascript:|data:)/i.test(href)) continue;
    try {
      const next = new URL(decode(href), url);
      next.hash = '';
      if (/^https?:$/.test(next.protocol) && !/\/(wp-admin|wp-login)/.test(next.pathname)) {
        links.push(next.href);
        if (bareHost(next.href) === bareHost(url) && normUrl(next.href) !== self) internal++;
      }
    } catch { /* href พิมพ์ผิดรูปแบบ ข้าม */ }
  }

  // canonical
  const canonTag = (clean.match(/<link\b[^>]*>/gi) || []).find(t => /canonical/i.test(attr(t, 'rel') || ''));
  const canonHref = canonTag ? decode(attr(canonTag, 'href') || '') : '';
  let canonElsewhere = '';
  if (canonHref) {
    try { if (normUrl(new URL(canonHref, url).href) !== self) canonElsewhere = new URL(canonHref, url).href; } catch { /* ข้าม */ }
  }

  // JSON-LD (ต้องอ่านจาก HTML ดิบ เพราะ clean ตัด script ออกแล้ว)
  const ld = [...html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  const ldInvalid = ld.some(s => { try { JSON.parse(s.trim()); return false; } catch { return true; } });

  // ลำดับหัวข้อ
  const levels = [...clean.matchAll(/<h([1-6])\b/gi)].map(m => +m[1]);
  const skipped = levels.find((l, i) => i > 0 && l - levels[i - 1] > 1);

  // เนื้อหาที่มองเห็น (ตัด nav/footer/aside ออก)
  const body = clean.match(/<body\b[\s\S]*<\/body>/i)?.[0] || clean;
  const text = decode(body.replace(/<(nav|footer|aside)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' '));
  const words = countWords(text);

  // สคริปต์ใน head ที่ไม่ async/defer (นับเฉพาะที่มี src และไม่ใช่ module)
  const head = html.match(/<head\b[\s\S]*?<\/head>/i)?.[0] || '';
  const blocking = (head.match(/<script\b[^>]*>/gi) || []).filter(t => attr(t, 'src') && !/\s(async|defer)\b/i.test(t) && attr(t, 'type')?.toLowerCase() !== 'module').length;

  const issues: string[] = [];
  if (info.status !== undefined && info.status !== 200) issues.push(`หน้าตอบสถานะ ${info.status} (ควรเป็น 200)`);
  if ((info.hops ?? 0) > 2) issues.push(`เด้งต่อกัน ${info.hops} ชั้นกว่าจะถึงหน้านี้ (ควรไม่เกิน 2)`);
  if (/^http:/i.test(url)) issues.push('หน้านี้ใช้ http ไม่ใช่ https');
  if ((info.kb ?? 0) > 500) issues.push(`HTML ใหญ่ ${info.kb} KB (ควรไม่เกิน 500 KB)`);
  if ((info.ms ?? 0) > 1500) issues.push(`เซิร์ฟเวอร์ตอบช้า ${info.ms} มิลลิวินาที (วัดจากเซิร์ฟเวอร์เรา)`);
  else if ((info.ms ?? 0) > 800) issues.push(`เซิร์ฟเวอร์ตอบค่อนข้างช้า ${info.ms} มิลลิวินาที (วัดจากเซิร์ฟเวอร์เรา)`);
  if (info.status === undefined || info.status === 200) {
    if (!title) issues.push('ไม่มี title');
    else if (title.length > 70) issues.push(`title ยาว ${title.length} ตัวอักษร (ควรไม่เกิน 70)`);
    if (!description) issues.push('ไม่มี meta description');
    else if (description.length > 170) issues.push(`meta description ยาว ${description.length} ตัวอักษร (ควรไม่เกิน 160)`);
    if (h1 === 0) issues.push('ไม่มีหัวข้อ H1');
    if (h1 > 1) issues.push(`มี H1 ${h1} อัน (ควรมีอันเดียว)`);
    if (skipped) issues.push(`ลำดับหัวข้อข้ามขั้น (มี H${skipped} ต่อจากหัวข้อที่ห่างกันเกิน 1 ระดับ)`);
    if (noAlt) issues.push(`รูปไม่มีคำอธิบาย (alt) ${noAlt} รูป`);
    if (/noindex/i.test(meta('robots'))) issues.push('ตั้ง noindex ไว้ Google จะไม่เก็บหน้านี้');
    if (!canonTag) issues.push('ไม่มี canonical');
    else if (canonElsewhere) issues.push(`canonical ชี้ไปหน้าอื่น: ${canonElsewhere}`);
    if (!/<html\b[^>]*\slang\s*=\s*["']?[a-z]/i.test(html)) issues.push('ไม่ระบุภาษา (lang) ที่แท็ก html');
    if (!metas.some(t => attr(t, 'name')?.toLowerCase() === 'viewport')) issues.push('ไม่มี viewport สำหรับมือถือ');
    const og = [prop('og:title') ? '' : 'og:title', prop('og:image') ? '' : 'og:image'].filter(Boolean);
    if (og.length) issues.push(`ไม่มี Open Graph: ${og.join(', ')}`);
    if (!ld.length) issues.push('ไม่มี JSON-LD (ข้อมูลโครงสร้าง)');
    else if (ldInvalid) issues.push('JSON-LD ผิดรูปแบบ อ่านเป็น JSON ไม่ได้');
    if (words < 200) issues.push(`เนื้อหาน้อย ประมาณ ${words} คำ (ควรมีอย่างน้อย 200 คำ)`);
    if (internal === 0) issues.push('ไม่มีลิงก์ภายในเว็บในหน้านี้');
    if (blocking > 5) issues.push(`สคริปต์ใน head ที่ไม่ async/defer ${blocking} ตัว (ควรไม่เกิน 5)`);
  }
  return { title, description, issues, links, words };
}

async function pool<T>(items: T[], worker: (item: T) => Promise<void>, size = 5) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => {
    while (queue.length) await worker(queue.shift()!);
  }));
}

/** หน้าในเว็บจาก sitemap.xml (ตาม sitemap ย่อยหนึ่งชั้น) ไม่มี sitemap ก็ตรวจแค่หน้าแรก */
export async function sitemapUrls(root: string, fetcher: typeof fetch = fetch): Promise<string[]> {
  const host = new URL(root).host;
  const locs = async (url: string) => {
    try {
      const xml = (await fetchPage(url, fetcher));
      if (xml.status < 200 || xml.status >= 300) return [];
      return [...xml.html.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]]+?)\s*(?:\]\]>)?\s*<\/loc>/g)]
        .map(m => m[1].replace(/&amp;/g, '&'))
        .filter(u => { try { return new URL(u).host === host; } catch { return false; } });
    } catch {
      return [];
    }
  };
  let found = await locs(new URL('/sitemap.xml', root).href);
  const children = found.filter(u => u.endsWith('.xml')).slice(0, 5);
  if (children.length) found = [...found.filter(u => !u.endsWith('.xml')), ...(await Promise.all(children.map(locs))).flat()];
  return found.filter(u => !u.endsWith('.xml')).slice(0, 200);
}

type Page = PageReport & { description: string; links: string[]; status?: number; ms?: number; kb?: number; words?: number; opened: boolean; analyzed: boolean };

export async function auditSite(urls: string[], fetcher: typeof fetch = fetch) {
  const all = [...new Set(urls)];
  const targets = all.slice(0, MAX_PAGES);
  const pages: Page[] = [];
  let homeFetch: FetchedPage | null = null;
  await pool(targets, async url => {
    try {
      const f = await fetchPage(url, fetcher);
      if (url === targets[0]) homeFetch = f;
      const a = auditHtml(f.html, f.finalUrl, { status: f.status, ms: f.ms, kb: f.kb, hops: f.hops });
      const ok = f.status === 200;
      pages.push({ url, ...a, status: f.status, ms: f.ms, kb: f.kb, words: ok ? a.words : undefined, opened: true, analyzed: ok });
    } catch (e: any) {
      pages.push({ url, title: '', description: '', links: [], issues: [`เปิดหน้านี้ไม่ได้: ${e?.message || 'ไม่ตอบสนอง'}`], opened: false, analyzed: false });
    }
  });
  pages.sort((a, b) => targets.indexOf(a.url) - targets.indexOf(b.url));

  for (const [key, name] of [['title', 'title'], ['description', 'meta description']] as const) {
    const groups = new Map<string, Page[]>();
    for (const page of pages) if (page.analyzed && page[key]) groups.set(page[key], [...(groups.get(page[key]) || []), page]);
    for (const group of groups.values()) {
      if (group.length > 1) group.forEach(p => p.issues.push(`${name} ซ้ำกับอีก ${group.length - 1} หน้า`));
    }
  }

  // ลิงก์เสีย: สุ่มตรวจเฉพาะลิงก์ไม่ซ้ำ ไม่เกิน MAX_LINKS ลิงก์ต่อการสแกน (กันสแกนช้า) ส่วนที่เกินแจ้งเป็น skippedLinks
  const links = [...new Set(pages.flatMap(p => p.links))].filter(u => !targets.includes(u));
  const checked = links.slice(0, MAX_LINKS);
  const broken = new Set<string>();
  await pool(checked, async url => {
    if (isPrivateOrUnsafeUrl(url)) return;
    try {
      const res = await fetcher(url, { redirect: 'manual', signal: AbortSignal.timeout(10000) });
      await res.body?.cancel();
      if (res.status === 404 || res.status === 410) broken.add(url);
    } catch {
      broken.add(url);
    }
  });
  for (const page of pages) {
    for (const url of new Set(page.links)) if (broken.has(url)) page.issues.push(`ลิงก์เสีย: ${url}`);
  }

  const health = targets[0] ? await checkSiteHealth(targets[0], fetcher, homeFetch) : null;
  const average = (list: number[]) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0);
  const onPage = average(pages.map(p => pageScore(p.issues)));
  const technical = health?.checks.length ? Math.round(health.checks.filter(c => c.ok).length / health.checks.length * 100) : 0;

  // กฎระดับทั้งเว็บ: ล้มเหลวเมื่อ ... (ไม่ตรวจถ้าเปิดหน้าแรกไม่ได้เลย เพราะไม่มีข้อมูลจริง)
  const failedSite: SiteRule[] = [];
  if (health && health.checks.length) {
    if (health.robots === 'missing') failedSite.push(SITE_RULES.robotsMissing);
    if (health.robots === 'blocks') failedSite.push(SITE_RULES.robotsBlocks);
    if (!health.sitemap) failedSite.push(SITE_RULES.sitemap);
    if (!health.https) failedSite.push(SITE_RULES.https);
  }
  const siteEvaluated = !!(health && health.checks.length);
  const siteRows = siteEvaluated ? Object.values(SITE_RULES).filter(r => !(r.id === 'site-robots-missing' && health!.robots === 'blocks')) : [];
  const siteFailIds = new Set(failedSite.map(r => r.id));

  const found = hits(pages);
  const total = (needs: Needs) => pages.filter(p => (needs === 'none' ? true : needs === 'fetch' ? p.opened : p.analyzed)).length;
  const rules = [
    ...RULES.map(r => ({ id: r.id, title: r.title, category: r.cat, level: r.level, scope: 'page' as const, total: total(r.needs), passed: total(r.needs) - (found.get(r.id)?.size ?? 0) })),
    ...siteRows.map(r => ({ id: r.id, title: r.title, category: r.cat, level: r.level, scope: 'site' as const, total: 1, passed: siteFailIds.has(r.id) ? 0 : 1 })),
  ].filter(r => r.total > 0).map(r => ({ ...r, passed: Math.max(0, r.passed) }));

  const categories = CATEGORIES.map(c => {
    const scope = pages.filter(p => (c.needs === 'none' ? true : c.needs === 'fetch' ? p.opened : p.analyzed));
    const siteLoss = failedSite.filter(r => r.cat === c.id).reduce((s, r) => s + r.ded, 0);
    const mine = rules.filter(r => r.category === c.id);
    return {
      id: c.id, label: c.label, ...(c.note ? { note: c.note } : {}),
      score: scope.length ? Math.max(0, average(scope.map(p => categoryScore(p.issues, c.id))) - siteLoss) : 0,
      passed: mine.filter(r => r.passed === r.total).length,
      failed: mine.filter(r => r.passed < r.total).length,
    };
  }).filter(c => c.passed + c.failed > 0);

  const home = targets[0] || '';
  const summary = summarize(pages, failedSite.map(r => ({ title: r.title, level: r.level, fix: r.fix, pages: [home] })));

  return {
    score: Math.round(onPage * 0.7 + technical * 0.3),
    onPage, technical,
    checks: health?.checks ?? [], responseMs: health?.ms ?? 0, htmlKb: health?.kb ?? 0,
    summary,
    pages: pages.map(({ url, title, issues, status, ms, kb, words }) => ({ url, title, issues, score: pageScore(issues), status, ms, kb, words })),
    skippedPages: all.length - targets.length,
    checkedLinks: checked.length,
    skippedLinks: links.length - checked.length,
    categories,
    site: siteEvaluated ? { robots: health!.robots, sitemap: health!.sitemap, https: health!.https } : undefined,
    rules,
  };
}
