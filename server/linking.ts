// ลิงก์ภายใน: ดัชนีโพสต์/เพจของเว็บ, เลือกหน้าที่เกี่ยวข้อง, ใส่ลิงก์โดยไม่แก้ข้อความ, ลบลิงก์ที่แต่งขึ้น
import { isPrivateOrUnsafeUrl } from './urlSafety';
import { wpRequest, type Connection, type Fetch } from './wordpress';

export interface Page { url: string; title: string }

const decode = (s: string) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'");

export async function fetchSitePages(conn: Connection, fetcher?: Fetch): Promise<Page[]> {
  const pages: Page[] = [];
  for (const type of ['posts', 'pages']) {
    for (let page = 1; page <= 10; page++) {
      let list: any[];
      try {
        list = await wpRequest(conn, `/wp/v2/${type}`, {
          query: { per_page: '100', page: String(page), status: 'publish', _fields: 'link,title' },
        }, fetcher);
      } catch (e) {
        // โพสต์ดึงไม่ได้ = การเชื่อมต่อมีปัญหา ส่วนเพจ (ปลั๊กอินรุ่นเก่าไม่เปิดให้) ข้ามได้
        if (type === 'posts' && page === 1) throw e;
        break;
      }
      for (const item of list || []) {
        if (item?.link) pages.push({ url: item.link, title: decode(item.title?.rendered || '') });
      }
      if (!list || list.length < 100) break;
    }
  }
  return pages;
}

const grams = (s: string) => {
  const t = s.toLowerCase().replace(/[\s\p{P}]+/gu, '');
  return new Set(Array.from({ length: Math.max(0, t.length - 2) }, (_, i) => t.slice(i, i + 3)));
};

/** หน้าที่ชื่อเกี่ยวกับคีย์เวิร์ดหรือเนื้อหาที่สุด */
export function pickPages(pages: Page[], keyword: string, body: string, limit = 15): Page[] {
  const key = grams(keyword);
  const text = grams(body);
  return pages.filter(p => p.title)
    .map(p => {
      const g = [...grams(p.title)];
      const share = (set: Set<string>) => g.filter(x => set.has(x)).length / (g.length || 1);
      return { p, score: share(key) * 2 + share(text) };
    })
    .filter(x => x.score > 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(x => x.p);
}

const sameUrl = (a: string, b: string) => {
  const clean = (u: string) => { try { return decodeURI(u); } catch { return u; } };
  return clean(a).replace(/\/+$/, '') === clean(b).replace(/\/+$/, '');
};

/** ใส่ลิงก์ที่ข้อความ anchor ซึ่งมีอยู่จริงในเนื้อหาเท่านั้น ไม่แตะหัวข้อ รูป ตาราง หรือลิงก์เดิม */
export function insertLinks(markdown: string, links: { anchor: string; url: string }[], allowed: Page[], max = 8) {
  const lines = markdown.split('\n');
  const added: { anchor: string; url: string }[] = [];
  for (const { anchor, url } of links) {
    if (added.length >= max) break;
    const text = String(anchor || '').trim();
    if (text.length < 3 || text.length > 80 || /[[\]()\n]/.test(text)) continue;
    if (!allowed.some(p => sameUrl(p.url, url)) || added.some(a => sameUrl(a.url, url)) || markdown.includes(`](${url})`)) continue;
    for (let i = 0; i < lines.length; i++) {
      if (/^\s*(#|!\[|\||>)/.test(lines[i])) continue;
      // ตัดส่วนที่เป็นลิงก์/รูปออกก่อนหา จะได้ไม่ซ้อนลิงก์
      const parts = lines[i].split(/(!?\[[^\]]*\]\([^)]*\))/);
      const at = parts.findIndex((part, n) => n % 2 === 0 && part.includes(text));
      if (at < 0) continue;
      parts[at] = parts[at].replace(text, () => `[${text}](${url})`);
      lines[i] = parts.join('');
      added.push({ anchor: text, url });
      break;
    }
  }
  return { markdown: lines.join('\n'), added };
}

/** ลิงก์ในโดเมนเว็บเราที่ไม่มีอยู่จริง หรือลิงก์ภายนอกที่เปิดไม่ได้ ให้เหลือแค่ข้อความ */
export async function removeBadLinks(markdown: string, pages: Page[], siteUrl: string | null, fetcher: Fetch = fetch) {
  const host = siteUrl ? new URL(siteUrl).host : '';
  const links = [...new Set([...markdown.matchAll(/(?<!!)\[[^\]]+\]\((https?:\/\/[^)\s]+)\)/g)].map(m => m[1]))].slice(0, 30);
  const bad = new Set<string>();
  await Promise.all(links.map(async url => {
    try {
      if (new URL(url).host === host) {
        if (!sameUrl(url, siteUrl!) && !pages.some(p => sameUrl(p.url, url))) bad.add(url);
        return;
      }
      if (isPrivateOrUnsafeUrl(url)) { bad.add(url); return; }
      const res = await fetcher(url, { redirect: 'manual', signal: AbortSignal.timeout(10000) });
      // 403/429 มักเป็นการกันบอต ไม่ได้แปลว่าลิงก์เสีย
      if (res.status === 404 || res.status === 410) bad.add(url);
    } catch {
      bad.add(url);
    }
  }));
  return markdown.replace(/(?<!!)\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (all, label, url) => bad.has(url) ? label : all);
}

/** ดึง JSON จากคำตอบ AI ที่อาจมีข้อความหรือ ``` ครอบ */
export function parseJson<T>(text: string, open: '[' | '{'): T {
  const from = text.indexOf(open);
  const to = text.lastIndexOf(open === '[' ? ']' : '}');
  if (from < 0 || to < from) throw new Error('AI ตอบในรูปแบบที่อ่านไม่ได้ ลองใหม่อีกครั้ง');
  return JSON.parse(text.slice(from, to + 1));
}

export const linkPrompt = (markdown: string, pages: Page[]) => `เลือกจุดใส่ลิงก์ภายในให้บทความ
ตอบเป็น JSON array เท่านั้น: [{"anchor":"ข้อความที่ก๊อปมาจากบทความแบบตรงตัวทุกอักษร","url":"URL จากรายการ"}]
กติกา: สูงสุด 8 ลิงก์, anchor ยาว 3-60 ตัวอักษรและเกี่ยวกับหน้าปลายทางจริง, URL ละครั้ง, ถ้าไม่มีหน้าที่เกี่ยวข้องตอบ []

รายการหน้า:
${pages.map(p => `- ${p.title} | ${p.url}`).join('\n')}

บทความ:
${markdown}`;
