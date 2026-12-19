// /api/tools: ลิงก์ภายใน, เขียนใหม่ด้วย AI, แคปชันโซเชียล
import type { Express } from 'express';
import type { ArticleEnv } from '../src/services/articleCore';
import { fetchSitePages, insertLinks, linkPrompt, parseJson, pickPages, removeBadLinks, type Page } from './linking';
import { auditSite, sitemapUrls } from './audit';
import { isPrivateOrUnsafeUrl } from './urlSafety';
import { profileFromText, profileFromUrl } from './brandProfile';
import { checkMentions, keywordIdeas, metaDescription, sendWebhook, summarizeBrand, competitorSummary, testWebhook } from './extras';
import type { Connection } from './wordpress';

const DAY = 24 * 60 * 60 * 1000;

export const REWRITE_ACTIONS: Record<string, string> = {
  rewrite: 'เขียนใหม่ให้อ่านลื่นและเป็นธรรมชาติขึ้น โดยคงความหมายและข้อเท็จจริง',
  longer: 'ขยายให้ละเอียดขึ้นประมาณ 1.5 เท่า ห้ามแต่งตัวเลขหรือข้อเท็จจริงใหม่',
  shorter: 'ย่อให้กระชับเหลือประมาณครึ่งเดียว คงประเด็นสำคัญ',
  list: 'จัดเนื้อหาให้เป็นรายการแบบ bullet',
  table: 'สรุปเนื้อหาที่เปรียบเทียบได้เป็นตาราง Markdown พร้อมคำอธิบายสั้นๆ',
  keyword: 'แทรกคีย์เวิร์ดให้เป็นธรรมชาติ 1-2 ครั้ง โดยแก้น้อยที่สุด',
  custom: '',
};

export interface LinkDeps {
  db: any;
  findSite: (userId: string, siteId: unknown, roles: string[]) => Promise<any>;
  connectionFor: (site: any) => Promise<Connection>;
  makeEnv: () => { env: ArticleEnv };
  fetcher?: typeof fetch;
}

export function createTools({ db, findSite, connectionFor, makeEnv, fetcher }: LinkDeps) {
  const must = <T extends { data: any; error: any }>(result: T) => {
    if (result.error) throw new Error(result.error.message);
    return result.data;
  };

  async function ask(prompt: string): Promise<string> {
    const res = await makeEnv().env.api('/api/gemini/generate', { body: JSON.stringify({ contents: prompt }) });
    const data: any = await res.json();
    if (!res.ok || !data.text) throw new Error(data.error || 'AI ไม่ได้ตอบกลับ');
    return data.text.replace(/^```(?:markdown|md|json)?\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim();
  }

  async function sitePages(site: any, refresh = false): Promise<Page[]> {
    if (!refresh && site.indexed_at && Date.now() - Date.parse(site.indexed_at) < DAY) {
      const cached = must(await db.from('site_pages').select('url, title').eq('site_id', site.id).limit(2000)) || [];
      if (cached.length) return cached; // ว่าง = อาจเพิ่งมีโพสต์ ดึงใหม่
    }
    const pages = await fetchSitePages(await connectionFor(site), fetcher);
    const rows = [...new Map(pages.map(p => [p.url, { site_id: site.id, ...p }])).values()];
    must(await db.from('site_pages').delete().eq('site_id', site.id));
    if (rows.length) must(await db.from('site_pages').insert(rows));
    must(await db.from('sites').update({ indexed_at: new Date().toISOString() }).eq('id', site.id));
    return rows;
  }

  async function addLinks(userId: string, siteId: string, markdown: string, keyword: string) {
    const site = await findSite(userId, siteId, ['owner', 'admin', 'editor']);
    const all = await sitePages(site);
    const cleaned = await removeBadLinks(markdown, all, site.url, fetcher);
    const pages = pickPages(all, keyword, cleaned);
    if (!pages.length) return { markdown: cleaned, added: [], indexed: all.length };
    const links = parseJson<{ anchor: string; url: string }[]>(await ask(linkPrompt(cleaned, pages)), '[');
    return { ...insertLinks(cleaned, links, pages), indexed: all.length };
  }

  async function rewrite(input: { text: string; action: string; instruction?: string; keyword?: string }) {
    const task = input.action === 'custom' ? String(input.instruction || '').slice(0, 1000) : REWRITE_ACTIONS[input.action];
    if (!task) throw Object.assign(new Error('เลือกสิ่งที่ต้องการให้ทำ'), { status: 400 });
    // รูปถูกแทนด้วยตัวยึดตำแหน่ง AI จะได้ไม่แก้หรือทำ URL หาย
    const images: string[] = [];
    const source = input.text.replace(/!\[[^\]]*\]\([^)]*\)/g, m => `⟦IMG${images.push(m) - 1}⟧`);
    let out = await ask(`คุณเป็นบรรณาธิการบทความ งาน: ${task}
${input.keyword ? `คีย์เวิร์ดหลัก: ${input.keyword}\n` : ''}ใช้ภาษาเดียวกับต้นฉบับ คงรูปแบบ Markdown, หัวข้อ, ลิงก์ และเครื่องหมาย ⟦IMG…⟧ ไว้ครบ
ตอบเฉพาะเนื้อหาที่แก้แล้ว ไม่ต้องอธิบาย

${source}`);
    if (images.some((_, i) => !out.includes(`⟦IMG${i}⟧`))) throw new Error('AI ทำรูปหายระหว่างแก้ ลองใหม่อีกครั้ง');
    out = out.replace(/⟦IMG(\d+)⟧/g, (_, i) => images[+i] || '');
    return out;
  }

  async function social(input: { title: string; content: string; url?: string }) {
    const text = await ask(`เขียนแคปชันโปรโมตบทความนี้ ใช้ภาษาเดียวกับบทความ ห้ามแต่งข้อมูลที่ไม่มีในบทความ
ตอบเป็น JSON เท่านั้น: {"facebook":"...","line":"...","instagram":"..."}
facebook: 3-5 บรรทัด, line: สั้นกระชับไม่เกิน 3 บรรทัด, instagram: พร้อมแฮชแท็ก 5-8 อัน
${input.url ? `ใส่ลิงก์นี้ใน facebook และ line: ${input.url}` : 'ยังไม่มีลิงก์ ไม่ต้องใส่'}

หัวข้อ: ${input.title}

${input.content.replace(/!\[[^\]]*\]\([^)]*\)/g, '').slice(0, 8000)}`);
    return parseJson<{ facebook: string; line: string; instagram: string }>(text, '{');
  }

  function register(app: Express) {
    const handle = (fn: (req: any) => Promise<unknown>) => async (req: any, res: any) => {
      try {
        res.json(await fn(req));
      } catch (e: any) {
        const missing = /does not exist|could not find the table|indexed_at/i.test(e?.message || '');
        const status = e?.status === 401 ? 422 : e?.status || 500;
        if (status === 500) console.error('[Tools]', e?.message);
        res.status(status).json({ error: missing ? 'ยังไม่ได้รัน migration 0004 ในฐานข้อมูล' : e?.message || 'เกิดข้อผิดพลาด' });
      }
    };
    const text = (value: unknown, label = 'เนื้อหา') => {
      const s = String(value || '');
      if (!s.trim()) throw Object.assign(new Error(`ไม่มี${label}`), { status: 400 });
      if (s.length > 100000) throw Object.assign(new Error('เนื้อหายาวเกินไป'), { status: 400 });
      return s;
    };

    app.post('/api/tools/link', handle(req =>
      addLinks(req.user.id, req.body?.siteId, text(req.body?.markdown), String(req.body?.keyword || ''))));
    app.post('/api/tools/reindex', handle(async req => {
      const site = await findSite(req.user.id, req.body?.siteId, ['owner', 'admin', 'editor']);
      return { pages: (await sitePages(site, true)).length };
    }));
    app.post('/api/tools/audit', handle(async req => {
      if (req.body?.url) {
        const url = String(req.body.url);
        if (url.length > 500 || isPrivateOrUnsafeUrl(url)) throw Object.assign(new Error('ใส่ที่อยู่เว็บสาธารณะ เช่น https://example.com'), { status: 400 });
        return auditSite([url, ...await sitemapUrls(url, fetcher)], fetcher);
      }
      const site = await findSite(req.user.id, req.body?.siteId, ['owner', 'admin', 'editor']);
      const pages = await sitePages(site, true);
      return auditSite([site.url, ...pages.map(p => p.url)], fetcher);
    }));
    app.post('/api/tools/summarize', handle(async req => ({ summary: await summarizeBrand(ask, req.body?.text) })));
    app.post('/api/tools/brand-profile', handle(async req => ({
      profile: req.body?.url ? await profileFromUrl(ask, String(req.body.url), fetcher) : await profileFromText(ask, req.body?.text),
    })));
    app.post('/api/tools/competitor', handle(async req => ({ summary: await competitorSummary(ask, req.body?.text, req.body?.ours) })));
    app.post('/api/tools/meta', handle(async req => ({ description: await metaDescription(ask, req.body || {}) })));
    app.post('/api/tools/webhook-test', handle(async req => {
      await testWebhook(String(req.body?.url || ''), fetcher);
      return { ok: true };
    }));
    app.post('/api/tools/ideas', handle(async req => ({ ideas: await keywordIdeas(ask, req.body?.seed, req.body?.context) })));
    app.post('/api/tools/mentions', handle(async req => ({ results: await checkMentions(ask, req.body?.brand, req.body?.questions) })));
    app.post('/api/tools/webhook', handle(async req => {
      const article = must(await db.from('articles').select('id, title, content, keyword')
        .eq('id', String(req.body?.articleId || '')).eq('user_id', req.user.id).maybeSingle());
      if (!article) throw Object.assign(new Error('ไม่พบบทความ'), { status: 404 });
      await sendWebhook(article, String(req.body?.url || ''), fetcher);
      return { ok: true };
    }));
    app.post('/api/tools/rewrite', handle(async req => ({
      text: await rewrite({ ...req.body, text: text(req.body?.text) }),
    })));
    app.post('/api/tools/social', handle(req =>
      social({ title: text(req.body?.title, 'ชื่อบทความ'), content: text(req.body?.content), url: req.body?.url })));
  }

  const writeMeta = (input: { title: string; content: string; keyword?: string }) => metaDescription(ask, input);
  return { register, addLinks, rewrite, social, writeMeta };
}
