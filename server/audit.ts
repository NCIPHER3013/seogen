// Site audit: อ่าน HTML สาธารณะแบบที่ Google เห็น แล้วรายงานปัญหา (ตรวจอย่างเดียว ไม่แก้ ไม่เรียก AI)
import { fetchPublic } from './articleEnv';
import { isPrivateOrUnsafeUrl } from './urlSafety';

export type Level = 'error' | 'warn' | 'info';

// กฎให้คะแนน: [ตรงกับข้อความปัญหา, ชื่อกลุ่ม, ระดับ, คะแนนที่หักต่อหน้า, วิธีแก้]
const RULES: [RegExp, string, Level, number, string][] = [
  [/^เปิดหน้านี้ไม่ได้/, 'หน้าเปิดไม่ได้', 'error', 100, 'ตรวจว่าหน้ายังอยู่ และปลั๊กอินความปลอดภัยไม่ได้บล็อก'],
  [/noindex/, 'ตั้ง noindex ไว้', 'error', 30, 'ถ้าต้องการให้ติด Google ให้ปิด noindex ในปลั๊กอิน SEO'],
  [/^ลิงก์เสีย/, 'ลิงก์เสีย', 'error', 15, 'แก้ลิงก์ให้ชี้หน้าที่มีอยู่จริง'],
  [/^ไม่มี title/, 'ไม่มี title', 'error', 25, 'ตั้งชื่อหน้าให้มีคีย์เวิร์ด ยาวไม่เกิน 70 ตัวอักษร'],
  [/^ไม่มี meta description/, 'ไม่มี meta description', 'warn', 15, 'เขียนสรุป 120–160 ตัวอักษรในปลั๊กอิน SEO'],
  [/^ไม่มีหัวข้อ H1/, 'ไม่มีหัวข้อ H1', 'warn', 15, 'ใส่หัวข้อหลัก 1 อันต่อหน้า'],
  [/^มี H1/, 'มี H1 หลายอัน', 'warn', 8, 'เหลือ H1 อันเดียว ที่เหลือเปลี่ยนเป็น H2'],
  [/^รูปไม่มีคำอธิบาย/, 'รูปไม่มีคำอธิบาย (alt)', 'warn', 8, 'ใส่ alt ในคลังสื่อของ WordPress'],
  [/ซ้ำกับอีก/, 'title หรือ meta ซ้ำกันหลายหน้า', 'warn', 10, 'เขียนให้แต่ละหน้าไม่เหมือนกัน'],
  [/ยาว \d+ ตัวอักษร/, 'title หรือ meta ยาวเกิน', 'info', 5, 'ย่อให้สั้นลง Google จะได้ไม่ตัดข้อความ'],
  [/^ไม่มี canonical/, 'ไม่มี canonical', 'info', 5, 'ปลั๊กอิน SEO ใส่ให้อัตโนมัติ'],
];
const rule = (issue: string) => RULES.find(r => r[0].test(issue));

export const pageScore = (issues: string[]) => Math.max(0, 100 - issues.reduce((sum, i) => sum + (rule(i)?.[3] ?? 5), 0));

export function summarize(pages: { url: string; issues: string[] }[]) {
  const groups = new Map<string, { title: string; level: Level; fix: string; pages: Set<string> }>();
  for (const page of pages) {
    for (const issue of page.issues) {
      const r = rule(issue);
      if (!r) continue;
      const group = groups.get(r[1]) || { title: r[1], level: r[2], fix: r[4], pages: new Set<string>() };
      group.pages.add(page.url);
      groups.set(r[1], group);
    }
  }
  const order = { error: 0, warn: 1, info: 2 };
  return [...groups.values()]
    .map(g => ({ title: g.title, level: g.level, fix: g.fix, pages: [...g.pages] }))
    .sort((a, b) => order[a.level] - order[b.level] || b.pages.length - a.pages.length);
}

export interface SiteCheck { label: string; ok: boolean; detail: string }

/** ตรวจระดับทั้งเว็บจากหน้าแรก, robots.txt และ sitemap */
export async function checkSiteHealth(home: string, fetcher: typeof fetch = fetch): Promise<{ checks: SiteCheck[]; ms: number; kb: number }> {
  if (isPrivateOrUnsafeUrl(home)) return { checks: [], ms: 0, kb: 0 };
  const get = async (url: string) => {
    try {
      const res = await fetcher(url, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'CipherTheSeo/1.0' } });
      return { ok: res.ok, text: await res.text() };
    } catch {
      return { ok: false, text: '' };
    }
  };
  const started = Date.now();
  const page = await get(home);
  const ms = Date.now() - started;
  const kb = Math.round(new TextEncoder().encode(page.text).length / 1024);
  const origin = new URL(home).origin;
  const robots = await get(`${origin}/robots.txt`);
  const listed = robots.ok ? robots.text.match(/^sitemap:\s*(\S+)/im)?.[1] : '';
  let sitemap = false;
  for (const url of [listed, `${origin}/sitemap.xml`, `${origin}/wp-sitemap.xml`, `${origin}/sitemap_index.xml`]) {
    if (!url || isPrivateOrUnsafeUrl(url)) continue;
    const res = await get(url);
    if (res.ok && /<(urlset|sitemapindex)\b/i.test(res.text)) { sitemap = true; break; }
  }
  const has = (re: RegExp) => page.ok && re.test(page.text);
  const checks: SiteCheck[] = [
    { label: 'ใช้ HTTPS', ok: home.startsWith('https://'), detail: 'เบราว์เซอร์และ Google ต้องการการเชื่อมต่อที่ปลอดภัย' },
    { label: 'มี sitemap', ok: sitemap, detail: 'ช่วยให้ Google หาหน้าเจอครบ' },
    { label: 'มี robots.txt', ok: robots.ok, detail: 'บอกบอทว่าเข้าส่วนไหนได้' },
    { label: 'รองรับมือถือ (viewport)', ok: has(/<meta[^>]+name=["']viewport["']/i), detail: 'ไม่มีแล้วหน้าจะแสดงเล็กบนมือถือ' },
    { label: 'ระบุภาษาของหน้า', ok: has(/<html[^>]+lang=/i), detail: 'ใส่ lang ที่แท็ก html' },
    { label: 'มีข้อมูลตอนแชร์ (Open Graph)', ok: has(/property=["']og:title["']/i), detail: 'ทำให้แชร์ลง Facebook และ LINE มีรูปและหัวข้อ' },
    { label: 'มีข้อมูลโครงสร้าง (Schema)', ok: has(/application\/ld\+json/i), detail: 'ช่วยให้ผลค้นหาแสดงรายละเอียดเพิ่ม' },
    { label: 'เซิร์ฟเวอร์ตอบเร็ว', ok: page.ok && ms < 1500, detail: `โหลด HTML หน้าแรก ${(ms / 1000).toFixed(2)} วินาที (วัดจากเซิร์ฟเวอร์ของเรา)` },
  ];
  return { checks, ms, kb };
}

const MAX_PAGES = 25;
const MAX_LINKS = 20;

export interface PageReport { url: string; title: string; issues: string[] }

const decode = (s: string) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();

const attr = (tag: string, name: string) =>
  tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))?.slice(2).find(v => v !== undefined);

export function auditHtml(html: string, url: string) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|svg|noscript|template)\b[\s\S]*?<\/\1>/gi, '');
  const metas = clean.match(/<meta\b[^>]*>/gi) || [];
  const meta = (name: string) => decode(attr(metas.find(t => attr(t, 'name')?.toLowerCase() === name) || '', 'content') || '');
  const title = decode(clean.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '');
  const description = meta('description');
  const h1 = (clean.match(/<h1\b/gi) || []).length;
  const noAlt = (clean.match(/<img\b[^>]*>/gi) || []).filter(tag => !attr(tag, 'alt')?.trim()).length;
  const links: string[] = [];
  for (const tag of clean.match(/<a\b[^>]*>/gi) || []) {
    const href = attr(tag, 'href');
    if (!href || /^(#|mailto:|tel:|javascript:|data:)/i.test(href)) continue;
    try {
      const next = new URL(decode(href), url);
      next.hash = '';
      if (/^https?:$/.test(next.protocol) && !/\/(wp-admin|wp-login)/.test(next.pathname)) links.push(next.href);
    } catch { /* href พิมพ์ผิดรูปแบบ ข้าม */ }
  }

  const issues: string[] = [];
  if (!title) issues.push('ไม่มี title');
  else if (title.length > 70) issues.push(`title ยาว ${title.length} ตัวอักษร (ควรไม่เกิน 70)`);
  if (!description) issues.push('ไม่มี meta description');
  else if (description.length > 170) issues.push(`meta description ยาว ${description.length} ตัวอักษร (ควรไม่เกิน 160)`);
  if (h1 === 0) issues.push('ไม่มีหัวข้อ H1');
  if (h1 > 1) issues.push(`มี H1 ${h1} อัน (ควรมีอันเดียว)`);
  if (noAlt) issues.push(`รูปไม่มีคำอธิบาย (alt) ${noAlt} รูป`);
  if (/noindex/i.test(meta('robots'))) issues.push('ตั้ง noindex ไว้ Google จะไม่เก็บหน้านี้');
  if (!/<link\b[^>]*rel\s*=\s*["']?canonical/i.test(clean)) issues.push('ไม่มี canonical');
  return { title, description, issues, links };
}

async function pool<T>(items: T[], worker: (item: T) => Promise<void>, size = 5) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => {
    while (queue.length) await worker(queue.shift()!);
  }));
}

export async function auditSite(urls: string[], fetcher: typeof fetch = fetch) {
  const all = [...new Set(urls)];
  const targets = all.slice(0, MAX_PAGES);
  const pages: (PageReport & { description: string; links: string[] })[] = [];
  await pool(targets, async url => {
    try {
      pages.push({ url, ...auditHtml(await fetchPublic(url, fetcher), url) });
    } catch (e: any) {
      pages.push({ url, title: '', description: '', links: [], issues: [`เปิดหน้านี้ไม่ได้: ${e?.message || 'ไม่ตอบสนอง'}`] });
    }
  });
  pages.sort((a, b) => targets.indexOf(a.url) - targets.indexOf(b.url));

  for (const [key, name] of [['title', 'title'], ['description', 'meta description']] as const) {
    const groups = new Map<string, typeof pages>();
    for (const page of pages) if (page[key]) groups.set(page[key], [...(groups.get(page[key]) || []), page]);
    for (const group of groups.values()) {
      if (group.length > 1) group.forEach(p => p.issues.push(`${name} ซ้ำกับอีก ${group.length - 1} หน้า`));
    }
  }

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

  const health = targets[0] ? await checkSiteHealth(targets[0], fetcher) : { checks: [], ms: 0, kb: 0 };
  const average = (list: number[]) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0);
  const onPage = average(pages.map(p => pageScore(p.issues)));
  const technical = health.checks.length ? Math.round(health.checks.filter(c => c.ok).length / health.checks.length * 100) : 0;

  return {
    score: Math.round(onPage * 0.7 + technical * 0.3),
    onPage, technical,
    checks: health.checks, responseMs: health.ms, htmlKb: health.kb,
    summary: summarize(pages),
    pages: pages.map(({ url, title, issues }) => ({ url, title, issues, score: pageScore(issues) })),
    skippedPages: all.length - targets.length,
    checkedLinks: checked.length,
    skippedLinks: links.length - checked.length,
  };
}
