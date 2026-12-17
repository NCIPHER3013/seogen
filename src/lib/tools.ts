// ฝั่งหน้าเว็บของเครื่องมือเฟส 4: /api/tools, ข้อมูลแบรนด์, เวอร์ชันบทความ
import { supabase } from './supabase';
import { apiFetch } from './api';

async function call<T>(path: string, body: unknown): Promise<T> {
  const response = await apiFetch(`/api/tools${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || `คำขอไม่สำเร็จ (${response.status})`);
  return data;
}

export const addInternalLinks = (siteId: string, markdown: string, keyword: string) =>
  call<{ markdown: string; added: { anchor: string; url: string }[]; indexed: number }>('/link', { siteId, markdown, keyword });
export const reindexSite = (siteId: string) => call<{ pages: number }>('/reindex', { siteId });
export interface AuditResult {
  score: number; onPage: number; technical: number; responseMs: number; htmlKb: number;
  checks: { label: string; ok: boolean; detail: string }[];
  summary: { title: string; level: 'error' | 'warn' | 'info'; fix: string; pages: string[] }[];
  pages: { url: string; title: string; issues: string[]; score: number }[];
  skippedPages: number; checkedLinks: number; skippedLinks: number;
}
export const auditSite = (siteId: string) => call<AuditResult>('/audit', { siteId });
export const summarizeBrand = (text: string) => call<{ summary: string }>('/summarize', { text });
export const summarizeCompetitor = (text: string, ours: string) => call<{ summary: string }>('/competitor', { text, ours });
export const writeMeta = (body: { title: string; content: string; keyword?: string }) => call<{ description: string }>('/meta', body);
export const testWebhook = (url: string) => call<{ ok: boolean }>('/webhook-test', { url });
export const keywordIdeas = (seed: string) => call<{ ideas: { keyword: string; intent: string }[] }>('/ideas', { seed });
export interface Mention { question: string; answer: string; mentioned: boolean }
export const checkMentions = (brand: string, questions: string[]) => call<{ results: Mention[] }>('/mentions', { brand, questions });
export const sendWebhook = (articleId: string, url: string) => call<{ ok: boolean }>('/webhook', { articleId, url });
export const rewriteText = (body: { text: string; action: string; instruction?: string; keyword?: string }) =>
  call<{ text: string }>('/rewrite', body);
export const socialCaptions = (body: { title: string; content: string; url?: string }) =>
  call<{ facebook: string; line: string; instagram: string }>('/social', body);

export interface Knowledge { id: string; campaign_id: string | null; title: string; content: string }

export async function listKnowledge(workspaceId: string): Promise<Knowledge[]> {
  const { data, error } = await supabase.from('knowledge_items').select('id, campaign_id, title, content')
    .eq('workspace_id', workspaceId).order('created_at');
  if (error) throw new Error('โหลดข้อมูลแบรนด์ไม่สำเร็จ (รัน migration 0004 แล้วหรือยัง)');
  return data || [];
}

export async function saveKnowledge(item: Omit<Knowledge, 'id'> & { workspace_id: string }) {
  const { error } = await supabase.from('knowledge_items').insert(item);
  if (error) throw new Error('บันทึกไม่สำเร็จ');
}

export async function deleteKnowledge(id: string) {
  const { error } = await supabase.from('knowledge_items').delete().eq('id', id);
  if (error) throw new Error('ลบไม่สำเร็จ');
}

export interface Revision { id: string; content: string; note: string; created_at: string }

export async function listRevisions(articleId: string): Promise<Revision[]> {
  const { data, error } = await supabase.from('article_revisions').select('id, content, note, created_at')
    .eq('article_id', articleId).order('created_at', { ascending: false }).limit(20);
  if (error) throw new Error('โหลดเวอร์ชันเก่าไม่สำเร็จ');
  return data || [];
}

/** เก็บของเดิมก่อนแก้ ล้มเหลว (เช่นบทความยังอยู่แค่ในเครื่อง) ไม่ขวางการแก้ */
export async function saveRevision(articleId: string, content: string, note: string) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { error } = await supabase.from('article_revisions').insert({ article_id: articleId, user_id: user.id, content, note });
  if (error) console.warn('[Revision]', error.message);
}
