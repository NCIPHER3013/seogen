// ฝั่งหน้าเว็บ: อ่านเว็บไซต์/ประวัติเผยแพร่จาก DB ส่วนการเขียนและคุยกับ WordPress ผ่าน /api
import localforage from 'localforage';
import { supabase } from './supabase';
import { apiFetch } from './api';
import { fetchArticleById, saveArticle } from './articles';
import { uploadDataUriToStorage } from './storage';

export interface Site {
  id: string;
  workspace_id: string;
  name: string;
  url: string;
  wp_username: string | null;
  last_checked_at: string | null;
}

export interface Publication {
  article_id: string;
  site_id: string;
  wp_url: string | null;
  wp_post_id: number | null;
  status: 'draft' | 'publish' | 'future' | null;
  scheduled_for: string | null;
  error: string | null;
  updated_at: string;
  articles?: { title: string; campaign_id?: string | null } | null;
}

export const STATUS_LABEL: Record<string, string> = { draft: 'ฉบับร่าง', publish: 'เผยแพร่แล้ว', future: 'ตั้งเวลาไว้' };

export async function getWorkspaceId(): Promise<string> {
  const { data, error } = await supabase.rpc('ensure_personal_workspace');
  if (error || !data) throw new Error('เชื่อมฐานข้อมูลไม่ได้');
  return data;
}

export async function listSites(workspaceId: string): Promise<Site[]> {
  const { data, error } = await supabase.from('sites')
    .select('id, workspace_id, name, url, wp_username, last_checked_at')
    .eq('workspace_id', workspaceId).order('created_at');
  if (error) throw new Error('โหลดรายชื่อเว็บไซต์ไม่สำเร็จ (รัน migration 0002 แล้วหรือยัง)');
  return data || [];
}

export async function listPublications(workspaceId: string, articleIds?: string[]): Promise<Publication[]> {
  let query = supabase.from('article_publications').select('*, articles(title, campaign_id)')
    .eq('workspace_id', workspaceId).order('updated_at', { ascending: false }).limit(articleIds ? 500 : 100);
  if (articleIds) query = query.in('article_id', articleIds);
  const { data, error } = await query;
  if (error) throw new Error('โหลดประวัติการเผยแพร่ไม่สำเร็จ');
  return data || [];
}

async function call<T>(path: string, method: string, body?: unknown): Promise<T> {
  const response = await apiFetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw Object.assign(new Error(data?.error || `คำขอไม่สำเร็จ (${response.status})`), { code: data?.code as string | undefined });
  return data as T;
}

export const addSite = (input: { workspaceId: string; name: string; url: string; username: string; appPassword: string }) =>
  call<{ id: string; wpUser: string }>('/api/sites', 'POST', input);
export const findAuthorization = (input: { workspaceId: string; url: string }) =>
  call<{ siteUrl: string; authorizeUrl: string; via: 'core' | 'plugin' }>('/api/sites/authorize', 'POST', input);

// ---------- เชื่อมแบบกดครั้งเดียว: พาไปหน้าอนุมัติของ WordPress แล้วรับผลกลับมาที่ /sites ----------

const APP_ID = '6f0c2a4e-9b1d-4c7e-a3f5-2d8e1b7c4a90'; // รหัสประจำแอปเรา ให้ WordPress แสดงว่ามาจากที่เดียวกัน
const PENDING = 'wp-connect';
interface Pending { state: string; workspaceId: string; siteUrl: string; name: string }

export async function startConnect(input: { workspaceId: string; url: string; name: string }) {
  const { siteUrl, authorizeUrl, via } = await findAuthorization(input);
  // WordPress ยอมเด้งกลับที่อยู่ http เฉพาะ 127.0.0.1 / [::1] (ตั้งแต่ WP 7.0) ไม่รวมชื่อ localhost
  // ส่วนปลั๊กอินของเรารับ localhost ด้วย
  const { protocol, hostname, port } = window.location;
  if (via === 'core' && protocol !== 'https:' && !['127.0.0.1', '[::1]'].includes(hostname)) {
    throw new Error(`ทดสอบในเครื่อง ให้เปิดระบบที่ http://127.0.0.1${port ? `:${port}` : ''}/sites (ต้องล็อกอินใหม่) แล้วกดอีกครั้ง`);
  }
  const pending: Pending = { state: crypto.randomUUID(), workspaceId: input.workspaceId, siteUrl, name: input.name };
  sessionStorage.setItem(PENDING, JSON.stringify(pending));

  const back = `${window.location.origin}/sites?state=${pending.state}`;
  const target = new URL(authorizeUrl);
  target.searchParams.set('app_name', 'CipherTheSeo');
  target.searchParams.set('app_id', APP_ID);
  target.searchParams.set('success_url', back);
  target.searchParams.set('reject_url', back);
  window.location.assign(target.href);
}

/**
 * อ่านผลที่ WordPress ส่งกลับ แล้วลบรหัสออกจากแถบที่อยู่ทันที
 * คืน null ถ้าไม่ได้มาจากการเชื่อมต่อ · เรียกซ้ำจะได้ null
 */
export function takeConnectResult() {
  const params = new URLSearchParams(window.location.search);
  const state = params.get('state');
  if (!state) return null;
  window.history.replaceState(window.history.state, '', window.location.pathname);
  const pending: Pending | null = JSON.parse(sessionStorage.getItem(PENDING) || 'null');
  sessionStorage.removeItem(PENDING);
  // state ไม่ตรง = ไม่ใช่การเชื่อมที่เราเริ่มเอง ห้ามบันทึก (กันคนส่งลิงก์ยัดเว็บอื่นเข้าบัญชี)
  if (!pending || pending.state !== state) return { error: 'ลิงก์เชื่อมต่อหมดอายุหรือไม่ถูกต้อง กรุณากดเชื่อมต่อใหม่' } as const;
  const username = params.get('user_login');
  const appPassword = params.get('password');
  if (!username || !appPassword) return { error: 'ยังไม่ได้อนุมัติการเชื่อมต่อ' } as const;
  // ใช้ URL ที่เราตรวจไว้เอง ไม่ใช้ site_url ที่ส่งกลับมา
  return { workspaceId: pending.workspaceId, url: pending.siteUrl, name: pending.name, username, appPassword };
}

export const updateSitePassword = (siteId: string, input: { username: string; appPassword: string }) =>
  call<{ wpUser: string }>(`/api/sites/${siteId}/password`, 'POST', input);
export const checkSite = (siteId: string) =>
  call<{ wpUser: string; categories: { id: number; name: string }[] }>(`/api/sites/${siteId}/check`, 'POST');
export const deleteSite = (siteId: string) => call<{ ok: true }>(`/api/sites/${siteId}`, 'DELETE');

export interface PublishRequest {
  articleId: string;
  siteId: string;
  status: 'draft' | 'publish' | 'future';
  date?: string;
  categoryIds: number[];
  tags: string[];
  slug?: string;
  excerpt?: string;
}

export const publishArticle = (request: PublishRequest) =>
  call<{ url: string; status: string; updated: boolean }>('/api/wp/publish', 'POST', request);

// รูปที่เก็บอยู่แค่ในเครื่องนี้ (gemini_img_*) เซิร์ฟเวอร์มองไม่เห็น ต้องอัปขึ้น Storage ก่อน
export async function uploadLocalImages(articleId: string) {
  const article = await fetchArticleById(articleId);
  if (!article) throw new Error('ไม่พบบทความในฐานข้อมูล กรุณากดบันทึกก่อน');
  const keys = [...new Set(article.content.match(/gemini_img_[0-9_]+/g) || [])];
  if (keys.length === 0) return;

  let content = article.content;
  for (const key of keys) {
    const dataUri = await localforage.getItem<string>(key);
    const url = dataUri ? await uploadDataUriToStorage(dataUri) : null;
    if (!url) throw new Error('มีรูปที่อัปโหลดไม่ได้ (อาจถูกสร้างจากเครื่องอื่น) กรุณาเปลี่ยนรูปในบทความก่อน');
    content = content.split(key).join(url);
  }
  const saved = await saveArticle(article.title, content, article.status, article.id);
  if (!saved) throw new Error('บันทึกรูปลงบทความไม่สำเร็จ');
}
