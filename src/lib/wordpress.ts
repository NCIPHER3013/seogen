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
  articles?: { title: string } | null;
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

export async function listPublications(workspaceId: string, articleId?: string): Promise<Publication[]> {
  let query = supabase.from('article_publications').select('*, articles(title)')
    .eq('workspace_id', workspaceId).order('updated_at', { ascending: false }).limit(100);
  if (articleId) query = query.eq('article_id', articleId);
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
  if (!response.ok) throw new Error(data?.error || `คำขอไม่สำเร็จ (${response.status})`);
  return data as T;
}

export const addSite = (input: { workspaceId: string; name: string; url: string; username: string; appPassword: string }) =>
  call<{ id: string; wpUser: string }>('/api/sites', 'POST', input);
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
