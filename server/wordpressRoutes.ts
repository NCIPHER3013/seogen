// /api/sites และ /api/wp — ใช้ secret key (ข้าม RLS) จึงต้องตรวจสิทธิ์ workspace เองทุกเส้น
import type { Express } from 'express';
import {
  checkConnection, decryptSecret, discoverAuthorization, encryptSecret, listCategories, normalizeSiteUrl, publishPost, WpError,
  type Connection, type Fetch, type Publication,
} from './wordpress';

const LOCK_MS = 5 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function registerWordPressRoutes(app: Express, db: any, options: { credKey: string; fetcher?: Fetch }) {
  const { credKey, fetcher } = options;

  const handle = (fn: (req: any, res: any) => Promise<unknown>) => async (req: any, res: any) => {
    try {
      await fn(req, res);
    } catch (e: any) {
      if (e instanceof WpError) {
        // 401 ของ WordPress ไม่ใช่เซสชันของผู้ใช้เราหมดอายุ
        return res.status(e.status === 401 ? 422 : e.status).json({ error: e.message, code: e.code });
      }
      console.error('[WordPress]', e?.message);
      const missing = /relation .* does not exist|could not find the table/i.test(e?.message || '');
      res.status(500).json({ error: missing ? 'ยังไม่ได้รัน migration 0002 ในฐานข้อมูล' : 'เกิดข้อผิดพลาดในเซิร์ฟเวอร์' });
    }
  };

  const must = <T extends { data: any; error: any }>(result: T) => {
    if (result.error) throw new Error(result.error.message);
    return result.data;
  };

  async function requireRole(userId: string, workspaceId: string, roles: string[]) {
    const member = must(await db.from('workspace_members').select('role')
      .eq('workspace_id', workspaceId).eq('user_id', userId).maybeSingle());
    if (!member || !roles.includes(member.role)) throw new WpError('ไม่มีสิทธิ์ในพื้นที่ทำงานนี้', 403);
  }

  const MANAGE = ['owner', 'admin'];
  const EDIT = ['owner', 'admin', 'editor'];

  async function findSite(userId: string, siteId: unknown, roles: string[]) {
    if (typeof siteId !== 'string' || !UUID.test(siteId)) throw new WpError('ไม่พบเว็บไซต์', 404);
    const site = must(await db.from('sites').select('*').eq('id', siteId).maybeSingle());
    if (!site) throw new WpError('ไม่พบเว็บไซต์', 404);
    await requireRole(userId, site.workspace_id, roles);
    return site;
  }

  async function connectionFor(site: any): Promise<Connection> {
    const cred = must(await db.from('site_credentials').select('password_enc').eq('site_id', site.id).maybeSingle());
    if (!cred) throw new WpError('เว็บนี้ยังไม่มีรหัสผ่าน กรุณาเชื่อมต่อใหม่', 409);
    return { url: site.url, username: site.wp_username, password: await decryptSecret(cred.password_enc, credKey, site.id) };
  }

  const cleanCredentials = (body: any) => {
    const username = String(body?.username || '').trim();
    const password = String(body?.appPassword || '').replace(/\s+/g, ''); // WP แสดงรหัสแบบเว้นวรรค
    if (!username || !password) throw new WpError('กรุณาใส่ชื่อผู้ใช้และ Application Password');
    return { username, password };
  };

  app.post('/api/sites', handle(async (req, res) => {
    const workspaceId = String(req.body?.workspaceId || '');
    if (!UUID.test(workspaceId)) throw new WpError('ไม่พบพื้นที่ทำงาน', 404);
    await requireRole(req.user.id, workspaceId, MANAGE);
    const url = normalizeSiteUrl(req.body?.url);
    const { username, password } = cleanCredentials(req.body);
    const siteId = crypto.randomUUID();
    const encrypted = await encryptSecret(password, credKey, siteId); // ตรวจ WP_CRED_KEY ก่อนติดต่อเว็บ
    const user = await checkConnection({ url, username, password }, fetcher);
    const name = String(req.body?.name || '').trim().slice(0, 80) || new URL(url).hostname;
    must(await db.from('sites').insert({
      id: siteId, workspace_id: workspaceId, name, url, wp_username: username, last_checked_at: new Date().toISOString(),
    }));
    const saved = await db.from('site_credentials').insert({ site_id: siteId, password_enc: encrypted });
    if (saved.error) {
      await db.from('sites').delete().eq('id', siteId);
      throw new Error(saved.error.message);
    }
    res.json({ id: siteId, wpUser: user.name });
  }));

  // ขั้นแรกของการเชื่อมแบบกดครั้งเดียว: หาหน้าอนุมัติของเว็บ
  app.post('/api/sites/authorize', handle(async (req, res) => {
    const workspaceId = String(req.body?.workspaceId || '');
    if (!UUID.test(workspaceId)) throw new WpError('ไม่พบพื้นที่ทำงาน', 404);
    await requireRole(req.user.id, workspaceId, MANAGE);
    res.json(await discoverAuthorization(normalizeSiteUrl(req.body?.url), fetcher));
  }));

  app.post('/api/sites/:id/password', handle(async (req, res) => {
    const site = await findSite(req.user.id, req.params.id, MANAGE);
    const { username, password } = cleanCredentials(req.body);
    const encrypted = await encryptSecret(password, credKey, site.id);
    const user = await checkConnection({ url: site.url, username, password }, fetcher);
    must(await db.from('site_credentials').upsert({
      site_id: site.id, password_enc: encrypted, updated_at: new Date().toISOString(),
    }));
    must(await db.from('sites').update({ wp_username: username, last_checked_at: new Date().toISOString() }).eq('id', site.id));
    res.json({ wpUser: user.name });
  }));

  // ทดสอบการเชื่อมต่อ + ดึงหมวดหมู่
  app.post('/api/sites/:id/check', handle(async (req, res) => {
    const site = await findSite(req.user.id, req.params.id, EDIT);
    const conn = await connectionFor(site);
    const user = await checkConnection(conn, fetcher);
    const categories = await listCategories(conn, fetcher);
    must(await db.from('sites').update({ last_checked_at: new Date().toISOString() }).eq('id', site.id));
    res.json({ wpUser: user.name, categories });
  }));

  app.delete('/api/sites/:id', handle(async (req, res) => {
    const site = await findSite(req.user.id, req.params.id, MANAGE);
    must(await db.from('sites').delete().eq('id', site.id));
    res.json({ ok: true });
  }));

  async function publishArticle(userId: string, body: any) {
    const { articleId, siteId, status, date, categoryIds, tags, slug, excerpt } = body || {};
    if (!['draft', 'publish', 'future'].includes(status)) throw new WpError('สถานะโพสต์ไม่ถูกต้อง');
    if (status === 'future' && !(new Date(date).getTime() > Date.now())) throw new WpError('เวลาที่ตั้งโพสต์ต้องเป็นอนาคต');
    if (typeof articleId !== 'string' || !UUID.test(articleId)) throw new WpError('กรุณาบันทึกบทความก่อนเผยแพร่');

    const site = await findSite(userId, siteId, EDIT);
    const article = must(await db.from('articles').select('id, title, content, keyword, meta_description')
      .eq('id', articleId).eq('user_id', userId).maybeSingle());
    if (!article) throw new WpError('ไม่พบบทความ', 404);
    if (!article.title?.trim() || !article.content?.trim()) throw new WpError('บทความยังไม่มีชื่อหรือเนื้อหา');
    const conn = await connectionFor(site);

    // จองแถว (บทความ, เว็บ) ก่อนแตะ WordPress — กดรัวหรือเปิดสองแท็บจะไม่เกิดโพสต์ซ้ำ
    must(await db.from('article_publications').upsert(
      { article_id: article.id, site_id: site.id, workspace_id: site.workspace_id },
      { onConflict: 'article_id,site_id', ignoreDuplicates: true },
    ));
    const lockedAt = new Date().toISOString();
    const rows = must(await db.from('article_publications').update({ locked_at: lockedAt })
      .eq('article_id', article.id).eq('site_id', site.id)
      .or(`locked_at.is.null,locked_at.lt.${new Date(Date.now() - LOCK_MS).toISOString()}`)
      .select());
    const row = rows?.[0];
    if (!row) throw new WpError('บทความนี้กำลังถูกเผยแพร่อยู่ รอสักครู่', 409);

    const update = async (patch: Record<string, unknown>) => {
      must(await db.from('article_publications')
        .update({ ...patch, updated_at: new Date().toISOString() })
        .eq('article_id', article.id).eq('site_id', site.id));
    };

    try {
      const state: Publication = { wpPostId: row.wp_post_id, media: row.media || {}, createAttemptedAt: row.create_attempted_at };
      const post = await publishPost(conn, {
        articleId: article.id,
        title: article.title.trim(),
        markdown: article.content,
        status,
        date,
        categoryIds: Array.isArray(categoryIds) ? categoryIds.filter(Number.isInteger) : [],
        tags: Array.isArray(tags) ? tags.filter((t: unknown) => typeof t === 'string') : [],
        slug: typeof slug === 'string' ? slug : undefined,
        excerpt: (typeof excerpt === 'string' && excerpt.trim()) || article.meta_description || undefined,
        keyword: article.keyword || undefined,
      }, state, patch => update({
        ...(patch.media && { media: patch.media }),
        ...(patch.wpPostId !== undefined && { wp_post_id: patch.wpPostId }),
        ...(patch.createAttemptedAt !== undefined && { create_attempted_at: patch.createAttemptedAt }),
      }), fetcher);

      await update({
        wp_url: post.url,
        status: post.status,
        scheduled_for: post.status === 'future' ? new Date(date).toISOString() : null,
        published_at: post.status === 'publish' ? new Date().toISOString() : row.published_at,
        error: null,
        locked_at: null,
      });
      // ให้ดัชนีลิงก์ภายในดึงใหม่ครั้งหน้า (ยังไม่รัน migration 0004 ก็ไม่เป็นไร ค่า error ถูกเมิน)
      await db.from('sites').update({ indexed_at: null }).eq('id', site.id);
      return { url: post.url, status: post.status, updated: !!row.wp_post_id };
    } catch (e: any) {
      await update({ error: e instanceof WpError ? e.message : 'เกิดข้อผิดพลาด', locked_at: null }).catch(() => {});
      throw e;
    }
  }

  app.post('/api/wp/publish', handle(async (req, res) => {
    res.json(await publishArticle(req.user.id, req.body));
  }));

  return { publishArticle, findSite, connectionFor };
}
