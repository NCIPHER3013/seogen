// คุยกับ WordPress REST API ด้วย Application Password — ไม่ต้องลงปลั๊กอิน
// ต้องรันได้ทั้ง Node และ Cloudflare Workers
import { marked } from 'marked';
import { cleanArticleMarkdown } from '../src/lib/markdownCleanup';
import { isPrivateOrUnsafeUrl } from './urlSafety';

export type Fetch = typeof fetch;

/** ข้อความในนี้แสดงให้ผู้ใช้เห็นได้ */
export class WpError extends Error {
  constructor(message: string, public status = 400, public code?: string) {
    super(message);
  }
}

// ---------- เข้ารหัสรหัสผ่าน (AES-256-GCM) ----------

async function aesKey(secret: string) {
  const raw = Buffer.from(secret, 'base64');
  if (raw.length !== 32) throw new WpError('เซิร์ฟเวอร์ยังไม่ได้ตั้ง WP_CRED_KEY (ต้องเป็น base64 ขนาด 32 ไบต์)', 503);
  return crypto.subtle.importKey('raw', new Uint8Array(raw), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

// ผูกรหัสกับ id เว็บ (AAD) — คัดลอกค่าไปใช้กับเว็บอื่นไม่ได้
export async function encryptSecret(plain: string, secret: string, siteId: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(siteId) },
    await aesKey(secret),
    new TextEncoder().encode(plain),
  );
  return `${Buffer.from(iv).toString('base64')}.${Buffer.from(data).toString('base64')}`;
}

export async function decryptSecret(payload: string, secret: string, siteId: string) {
  const key = await aesKey(secret);
  const [iv, data] = payload.split('.').map(part => new Uint8Array(Buffer.from(part, 'base64')));
  try {
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(siteId) }, key, data,
    );
    return new TextDecoder().decode(plain);
  } catch {
    throw new WpError('อ่านรหัสผ่านที่บันทึกไว้ไม่ได้ (WP_CRED_KEY เปลี่ยน?) กรุณาใส่รหัสใหม่ในหน้าเว็บไซต์', 409);
  }
}

// ---------- เรียก API ----------

export interface Connection {
  url: string;
  username: string;
  password: string;
}

export function normalizeSiteUrl(input: string): string {
  let text = String(input || '').trim();
  if (!text) throw new WpError('กรุณาใส่ URL ของเว็บไซต์');
  if (!/^[a-z]+:\/\//i.test(text)) text = `https://${text}`;
  let url: URL;
  try { url = new URL(text); } catch { throw new WpError('URL ไม่ถูกต้อง'); }
  if (url.protocol !== 'https:') throw new WpError('เว็บต้องใช้ https เพื่อไม่ให้รหัสผ่านถูกดักระหว่างทาง');
  if (url.username || url.password || isPrivateOrUnsafeUrl(url.href)) throw new WpError('URL นี้ใช้ไม่ได้ (ต้องเป็นเว็บสาธารณะ)');
  const path = url.pathname.replace(/\/(wp-admin|wp-login\.php|wp-json)(\/.*)?$/i, '').replace(/\/+$/, '');
  return url.origin + path;
}

function friendlyError(status: number, body: any): WpError {
  const code: string = body?.code || '';
  if (code === 'ciphertheseo_bad_key') {
    return new WpError('การเชื่อมต่อของปลั๊กอินถูกยกเลิกแล้ว กรุณากดเชื่อมต่อใหม่ในหน้าเว็บไซต์', 401, code);
  }
  if (status === 401 || code === 'rest_not_logged_in' || code === 'incorrect_password' || code === 'invalid_username') {
    return new WpError('WordPress ไม่รับชื่อผู้ใช้หรือ Application Password (ถ้ามั่นใจว่าถูก โฮสต์อาจตัด header Authorization ทิ้ง)', 401, code);
  }
  if (status === 403) {
    return new WpError(body?.message && code.startsWith('rest_')
      ? `บัญชี WordPress นี้ไม่มีสิทธิ์: ${stripTags(body.message)}`
      : 'ถูกบล็อกโดยเว็บปลายทาง (ปลั๊กอินความปลอดภัยหรือไฟร์วอลล์อาจปิด REST API)', 403, code);
  }
  if (status === 404) return new WpError('ไม่พบ WordPress REST API ที่ URL นี้', 404, code);
  return new WpError(body?.message ? `WordPress: ${stripTags(body.message)}` : `WordPress ตอบผิดพลาด (${status})`, 502, code);
}

export async function wpRequest(
  conn: Connection,
  route: string,
  options: { method?: string; query?: Record<string, string>; json?: unknown; body?: Uint8Array; headers?: Record<string, string> } = {},
  fetcher: Fetch = fetch,
): Promise<any> {
  const query = new URLSearchParams(options.query).toString();
  const urls = [
    `${conn.url}/wp-json${route}${query ? `?${query}` : ''}`,
    `${conn.url}/?rest_route=${encodeURI(route)}${query ? `&${query}` : ''}`, // เว็บที่ปิด pretty permalink
  ];
  const headers: Record<string, string> = {
    // รหัสจากปลั๊กอินของเรา (ctseo_) ส่งใน header ของตัวเอง นอกนั้นคือ Application Password
    ...(conn.password.startsWith('ctseo_')
      ? { 'X-CipherTheSeo-Key': conn.password }
      : { Authorization: `Basic ${Buffer.from(`${conn.username}:${conn.password}`).toString('base64')}` }),
    Accept: 'application/json',
    'User-Agent': 'CipherTheSeo/1.0',
    ...options.headers,
  };
  if (options.json !== undefined) headers['Content-Type'] = 'application/json';

  for (let i = 0; i < urls.length; i++) {
    let res: Response;
    try {
      res = await fetcher(urls[i], {
        method: options.method || 'GET',
        headers,
        body: options.json !== undefined ? JSON.stringify(options.json) : (options.body as any),
        redirect: 'manual', // ไม่ส่งรหัสผ่านตาม redirect ไปที่อื่น
        signal: AbortSignal.timeout(45000),
      });
    } catch {
      throw new WpError('เชื่อมต่อเว็บไม่ได้หรือเว็บตอบช้าเกินไป', 502, 'network');
    }
    if (res.status >= 300 && res.status < 400) {
      throw new WpError(`เว็บส่งต่อไปที่อื่น (${res.headers.get('location') || res.status}) กรุณาใส่ URL ปลายทางจริง`, 400);
    }
    const text = await res.text();
    let body: any = null;
    try { body = JSON.parse(text); } catch { /* ไม่ใช่ JSON */ }
    if (res.ok && body !== null) return body;
    // ไม่ใช่คำตอบของ REST API → ลองรูปแบบ ?rest_route=
    if (i === 0 && (body === null || body.code === 'rest_no_route') && (res.status === 404 || res.ok)) continue;
    if (res.ok) throw new WpError('เว็บไม่ได้ตอบเป็นข้อมูล REST API (อาจไม่ใช่ WordPress หรือถูกปลั๊กอินปิดไว้)', 502);
    throw friendlyError(res.status, body);
  }
  throw new WpError('ไม่พบ WordPress REST API ที่ URL นี้', 404);
}

const stripTags = (html: string) => String(html).replace(/<[^>]*>/g, '');
const decodeEntities = (s: string) =>
  String(s).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&amp;/g, '&');

/**
 * ถามเว็บ (ยังไม่ใช้รหัสใดๆ) ว่าเปิด Application Passwords ไหม และหน้าอนุมัติอยู่ที่ไหน
 * ตาม redirect ได้ (เช่น เติม www) เพราะคำขอนี้ไม่มีรหัสติดไป แต่ทุกจุดต้องเป็น https สาธารณะ
 */
export async function discoverAuthorization(siteUrl: string, fetcher: Fetch = fetch) {
  const safe = (url: string) => url.startsWith('https://') && !isPrivateOrUnsafeUrl(url);
  let status = 0;
  for (const start of [`${siteUrl}/wp-json/`, `${siteUrl}/?rest_route=/`]) {
    let url = start;
    let res: Response | null = null;
    try {
      for (let hop = 0; hop < 4; hop++) {
        res = await fetcher(url, {
          headers: { Accept: 'application/json', 'User-Agent': 'CipherTheSeo/1.0' },
          redirect: 'manual',
          signal: AbortSignal.timeout(20000),
        });
        const next = res.status >= 300 && res.status < 400 && res.headers.get('location');
        if (!next) break;
        url = new URL(next, url).href;
        if (!safe(url)) throw new WpError('เว็บส่งต่อไปยังที่อยู่ที่ไม่ปลอดภัย');
      }
    } catch (e) {
      if (e instanceof WpError) throw e;
      throw new WpError('เชื่อมต่อเว็บไม่ได้หรือเว็บตอบช้าเกินไป', 502, 'network');
    }
    status = res!.status;
    const body: any = await res!.json().catch(() => null);
    if (!res!.ok || !Array.isArray(body?.namespaces)) continue;

    const base = url.replace(/\/?\?rest_route=.*$/, '').replace(/\/wp-json\/?$/, '').replace(/\/+$/, '');
    // หน้าที่จะพาผู้ใช้ไปล็อกอินต้องเป็นโดเมนเดียวกับเว็บที่ใส่
    const sameSite = (link: unknown): link is string =>
      typeof link === 'string' && safe(link) && new URL(link).host === new URL(base).host;

    // ติดตั้งปลั๊กอินของเราไว้ → ใช้ทางนี้ ไม่ต้องพึ่ง Application Passwords
    if (body.namespaces.includes('ciphertheseo/v1')) {
      const infoUrl = url.includes('rest_route') ? `${base}/?rest_route=/ciphertheseo/v1/info` : `${base}/wp-json/ciphertheseo/v1/info`;
      const info: any = await fetcher(infoUrl, { redirect: 'manual', signal: AbortSignal.timeout(20000) })
        .then(r => r.json()).catch(() => null);
      if (!sameSite(info?.admin_url)) throw new WpError('ปลั๊กอิน CipherTheSeo ไม่ตอบกลับ หรืออยู่คนละโดเมนกับเว็บ', 502);
      return { siteUrl: base, authorizeUrl: info.admin_url as string, via: 'plugin' as const };
    }

    const endpoint = body.authentication?.['application-passwords']?.endpoints?.authorization;
    if (!endpoint) {
      throw new WpError('เว็บนี้ปิด Application Passwords ไว้ (มักเกิดจากปลั๊กอินความปลอดภัยหรือโฮสต์) ต้องเปิดก่อนจึงเชื่อมต่อได้', 422, 'app_passwords_disabled');
    }
    if (!sameSite(endpoint)) {
      throw new WpError('หน้าอนุมัติของเว็บอยู่คนละโดเมน กรุณาใส่ URL หลักของ WordPress', 422);
    }
    return { siteUrl: base, authorizeUrl: endpoint, via: 'core' as const };
  }
  throw new WpError(status === 403
    ? 'ถูกบล็อกโดยเว็บปลายทาง (ปลั๊กอินความปลอดภัยหรือไฟร์วอลล์อาจปิด REST API)'
    : 'ไม่พบ WordPress REST API ที่ URL นี้', status === 403 ? 403 : 404);
}

export async function checkConnection(conn: Connection, fetcher?: Fetch) {
  const me = await wpRequest(conn, '/wp/v2/users/me', { query: { context: 'edit' } }, fetcher);
  if (!me?.capabilities?.publish_posts) {
    throw new WpError('บัญชีนี้เผยแพร่โพสต์ไม่ได้ ต้องเป็นผู้เขียน (Author) ขึ้นไป', 403);
  }
  return { id: me.id as number, name: me.name as string };
}

export async function listCategories(conn: Connection, fetcher?: Fetch) {
  const list = await wpRequest(conn, '/wp/v2/categories', { query: { per_page: '100', orderby: 'count', order: 'desc' } }, fetcher);
  return (Array.isArray(list) ? list : []).map((c: any) => ({ id: c.id as number, name: decodeEntities(c.name) }));
}

async function resolveTags(conn: Connection, names: string[], fetcher?: Fetch): Promise<number[]> {
  const ids: number[] = [];
  for (const name of [...new Set(names.map(n => n.trim()).filter(Boolean))].slice(0, 10)) {
    const found = await wpRequest(conn, '/wp/v2/tags', { query: { search: name, per_page: '100' } }, fetcher);
    let id = (found || []).find((t: any) => decodeEntities(t.name).toLowerCase() === name.toLowerCase())?.id;
    if (!id) id = (await wpRequest(conn, '/wp/v2/tags', { method: 'POST', json: { name } }, fetcher)).id;
    ids.push(id);
  }
  return ids;
}

// ---------- เนื้อหา ----------

const IMAGE_MD = /!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
const IMAGE_HTML = /<img\b[^>]*?\bsrc=["']([^"']+)["'][^>]*>/gi;

export function prepareContent(title: string, markdown: string) {
  let text = cleanArticleMarkdown(markdown || '', title).trim();
  text = text.replace(/^#\s+[^\n]*\n*/, ''); // WordPress แสดงชื่อเรื่องเองอยู่แล้ว

  // ภาพแรกสุดของบทความ (หรือภาพที่ชื่อ Cover Image) = ภาพปก
  let cover: { src: string; alt: string } | null = null;
  const first = [...text.matchAll(IMAGE_MD)][0];
  if (first && (first[1] === 'Cover Image' || text.indexOf(first[0]) === 0)) {
    cover = { src: first[2], alt: first[1] === 'Cover Image' ? title : first[1] };
    text = text.replace(first[0], '').trim();
    text = text.replace(/^#\s+[^\n]*\n*/, '');
  }

  const html = String(marked.parse(text, { gfm: true, async: false }))
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  const images: { src: string; alt: string }[] = [];
  for (const match of html.matchAll(IMAGE_HTML)) {
    const src = match[1].replace(/&amp;/g, '&');
    if (!images.some(i => i.src === src)) {
      images.push({ src, alt: decodeEntities(match[0].match(/\balt=["']([^"']*)["']/i)?.[1] || title) });
    }
  }
  return { html, cover, images };
}

export function makeExcerpt(html: string): string {
  const paragraph = html.match(/<p>((?!<img)[\s\S]*?)<\/p>/)?.[1] || '';
  const text = decodeEntities(stripTags(paragraph)).replace(/\s+/g, ' ').trim();
  return text.length > 155 ? `${text.slice(0, 152)}…` : text;
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

async function loadImage(src: string, fetcher: Fetch): Promise<{ data: Uint8Array; type: string }> {
  let data: Uint8Array;
  let type: string;
  const inline = src.match(/^data:(image\/[a-z+.-]+);base64,(.+)$/i);
  if (inline) {
    type = inline[1].toLowerCase();
    data = new Uint8Array(Buffer.from(inline[2], 'base64'));
  } else {
    if (!/^https?:\/\//i.test(src)) throw new WpError('มีรูปที่เก็บอยู่ในเครื่องเท่านั้น กรุณาเปิดบทความแล้วกดบันทึกก่อนเผยแพร่');
    let url = src;
    let res: Response | null = null;
    for (let hop = 0; hop < 4; hop++) {
      if (isPrivateOrUnsafeUrl(url)) throw new WpError('มี URL รูปที่ไม่ปลอดภัยในบทความ');
      res = await fetcher(url, { redirect: 'manual', signal: AbortSignal.timeout(30000) });
      const next = res.status >= 300 && res.status < 400 && res.headers.get('location');
      if (!next) break;
      url = new URL(next, url).href;
    }
    if (!res?.ok) throw new WpError(`ดาวน์โหลดรูปไม่สำเร็จ: ${src.slice(0, 120)}`, 502);
    type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    data = new Uint8Array(await res.arrayBuffer());
  }
  if (!/^image\/(jpeg|png|webp|gif)$/.test(type)) throw new WpError(`ไฟล์ไม่ใช่รูปที่รองรับ: ${src.slice(0, 120)}`);
  if (data.byteLength > MAX_IMAGE_BYTES) throw new WpError('มีรูปขนาดเกิน 10 MB');
  return { data, type };
}

export type MediaMap = Record<string, { id: number; url: string }>;

// key สั้นๆ แทน data URI ยาวหลายแสนตัวอักษร
async function mediaKey(src: string) {
  if (!src.startsWith('data:')) return src;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(src));
  return `data:${Buffer.from(hash).toString('hex')}`;
}

async function uploadImage(
  conn: Connection, image: { src: string; alt: string }, name: string, media: MediaMap, fetcher: Fetch,
) {
  const key = await mediaKey(image.src);
  if (media[key]) return media[key];
  const { data, type } = await loadImage(image.src, fetcher);
  const filename = `${name}.${type.split('/')[1].replace('jpeg', 'jpg')}`;
  const created = await wpRequest(conn, '/wp/v2/media', {
    method: 'POST',
    body: data,
    headers: { 'Content-Type': type, 'Content-Disposition': `attachment; filename="${filename}"` },
  }, fetcher);
  media[key] = { id: created.id, url: created.source_url };
  if (image.alt) await wpRequest(conn, `/wp/v2/media/${created.id}`, { method: 'POST', json: { alt_text: image.alt } }, fetcher);
  return media[key];
}

// ---------- เผยแพร่ ----------

export interface PublishInput {
  articleId: string;
  title: string;
  markdown: string;
  status: 'draft' | 'publish' | 'future';
  date?: string;          // ISO ใช้เมื่อ status = future
  categoryIds?: number[];
  tags?: string[];
  slug?: string;
  excerpt?: string;
  keyword?: string;
}

export interface Publication {
  wpPostId: number | null;
  media: MediaMap;
  /** เคยส่งคำสั่งสร้างโพสต์ไปแล้วแต่ไม่รู้ผล */
  createAttemptedAt: string | null;
}

/**
 * อัปโหลดรูปแล้วสร้าง/อัปเดตโพสต์
 * save() ถูกเรียกทุกครั้งที่มีของใหม่บนเว็บลูกค้า เพื่อให้กดซ้ำหลังพังกลางทางแล้วไม่เกิดของซ้ำ
 */
export async function publishPost(
  conn: Connection,
  input: PublishInput,
  state: Publication,
  save: (patch: Partial<Publication>) => Promise<void>,
  fetcher: Fetch = fetch,
) {
  const { html, cover, images } = prepareContent(input.title, input.markdown);
  const media = { ...state.media };
  const slugName = `article-${input.articleId.slice(0, 8)}`;

  let content = html;
  let featured: number | undefined;
  const all = cover ? [cover, ...images] : images;
  for (let i = 0; i < all.length; i++) {
    const uploaded = await uploadImage(conn, all[i], `${slugName}-${i + 1}`, media, fetcher);
    await save({ media });
    if (cover && i === 0) featured = uploaded.id;
    else {
      const escaped = all[i].src.replace(/&/g, '&amp;');
      content = content.split(`"${escaped}"`).join(`"${uploaded.url}"`).split(`"${all[i].src}"`).join(`"${uploaded.url}"`);
    }
  }

  const post: Record<string, unknown> = {
    title: input.title,
    content,
    status: input.status,
    excerpt: input.excerpt?.trim() || makeExcerpt(html),
  };
  if (featured) post.featured_media = featured;
  // ปลั๊กอินของเรานำไปใส่ Yoast / Rank Math ส่วน WordPress ล้วนจะเมินค่านี้
  post.ctseo_meta = { description: post.excerpt, keyword: input.keyword || '' };
  if (input.categoryIds?.length) post.categories = input.categoryIds;
  if (input.tags?.length) post.tags = await resolveTags(conn, input.tags, fetcher);
  if (input.status === 'future') post.date_gmt = new Date(input.date!).toISOString().slice(0, 19);

  let postId = state.wpPostId;

  // รอบก่อนส่งคำสั่งสร้างไปแล้วแต่ไม่ได้คำตอบ → หาโพสต์เดิมก่อน กันโพสต์ซ้ำ
  if (!postId && state.createAttemptedAt) {
    const found = await wpRequest(conn, '/wp/v2/posts', {
      query: { search: input.title, status: 'publish,future,draft,pending,private', context: 'edit', per_page: '20' },
    }, fetcher);
    const since = new Date(state.createAttemptedAt).getTime() - 60 * 60 * 1000;
    postId = (found || []).find((p: any) =>
      decodeEntities(p.title?.raw ?? p.title?.rendered ?? '') === input.title &&
      new Date(`${p.modified_gmt}Z`).getTime() >= since)?.id ?? null;
  }

  let result: any = null;
  if (postId) {
    try {
      result = await wpRequest(conn, `/wp/v2/posts/${postId}`, { method: 'POST', json: post }, fetcher);
    } catch (e: any) {
      if (e?.code !== 'rest_post_invalid_id') throw e; // ถูกลบจาก WordPress แล้ว → สร้างใหม่
      postId = null;
    }
  }
  if (!result) {
    if (input.slug?.trim()) post.slug = input.slug.trim();
    await save({ createAttemptedAt: new Date().toISOString(), wpPostId: null });
    result = await wpRequest(conn, '/wp/v2/posts', { method: 'POST', json: post }, fetcher);
  }
  await save({ wpPostId: result.id, createAttemptedAt: null });
  return { id: result.id as number, url: result.link as string, status: result.status as string };
}
