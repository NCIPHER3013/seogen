// ฝั่งหน้าเว็บของ Autoblog: อ่านจาก DB (RLS) ส่วนการเขียนผ่าน /api/autoblog
import { supabase } from './supabase';
import { apiFetch } from './api';

export type Mode = 'review' | 'draft' | 'publish';
export type JobStatus = 'pending' | 'running' | 'needs_review' | 'done' | 'failed';

export interface Job {
  campaign_id?: string | null;
  id: string;
  autoblog_id: string | null;
  site_id: string | null;
  keyword: string;
  title: string;
  mode: Mode;
  run_at: string | null;
  status: JobStatus;
  article_id: string | null;
  error: string | null;
  usage: { tokens: number; images: number } | null;
  created_at: string;
}

export interface Autoblog {
  campaign_id?: string | null;
  id: string;
  name: string;
  source: 'keywords' | 'rss';
  keywords: { keyword: string }[];
  days: number[];
  times: string[];
  per_run: number;
  start_date: string;
  mode: Mode;
  paused: boolean;
  last_error: string | null;
}

export const DAY_NAMES = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
export const MODE_LABEL: Record<Mode, string> = {
  review: 'เจนแล้วรอตรวจ', draft: 'ส่งขึ้นเว็บเป็นฉบับร่าง', publish: 'เผยแพร่ทันที',
};
export const JOB_LABEL: Record<JobStatus, string> = {
  pending: 'รอคิว', running: 'กำลังเขียน', needs_review: 'รอตรวจ', done: 'เสร็จแล้ว', failed: 'ไม่สำเร็จ',
};

const BKK = 7 * 60 * 60 * 1000;
/** วันที่และเวลาตามเวลาไทย ไม่ขึ้นกับเขตเวลาของเครื่อง */
export const bkkDate = (iso: string | number) => new Date(new Date(iso).getTime() + BKK).toISOString().slice(0, 10);
export const bkkTime = (iso: string) => new Date(new Date(iso).getTime() + BKK).toISOString().slice(11, 16);
export const fromBkk = (date: string, time: string) => new Date(`${date}T${time}:00+07:00`).toISOString();

export async function loadAutoblog(workspaceId: string) {
  const [jobs, blogs] = await Promise.all([
    supabase.from('jobs').select('*').eq('workspace_id', workspaceId).order('created_at', { ascending: false }).limit(500),
    supabase.from('autoblogs').select('*').eq('workspace_id', workspaceId).order('created_at', { ascending: false }),
  ]);
  if (jobs.error || blogs.error) throw new Error('โหลดคิวงานไม่สำเร็จ (รัน migration 0003 แล้วหรือยัง)');
  return { jobs: (jobs.data || []) as Job[], blogs: (blogs.data || []) as Autoblog[] };
}

export async function listProjects(workspaceId: string): Promise<{ id: string; name: string }[]> {
  const { data, error } = await supabase.from('campaigns').select('id, name').eq('workspace_id', workspaceId).order('created_at');
  if (error) throw new Error('โหลดรายชื่อโปรเจ็กต์ไม่สำเร็จ');
  return data || [];
}

async function call<T = unknown>(path: string, method: string, body?: unknown): Promise<T> {
  const response = await apiFetch(`/api/autoblog${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || `คำขอไม่สำเร็จ (${response.status})`);
  return data;
}

export const addJobs = (body: unknown) => call<{ added: number; warnings: string[] }>('/jobs', 'POST', body);
export const addSchedule = (body: unknown) => call<{ warnings: string[] }>('/schedules', 'POST', body);
export const moveJob = (id: string, runAt: string | null) => call(`/jobs/${id}`, 'PATCH', { runAt });
export const removeJob = (id: string) => call(`/jobs/${id}`, 'DELETE');
export const approveJob = (id: string, status?: 'draft' | 'publish') => call(`/jobs/${id}/approve`, 'POST', { status });
export const pauseSchedule = (id: string, paused: boolean) => call(`/schedules/${id}`, 'PATCH', { paused });
export const removeSchedule = (id: string) => call(`/schedules/${id}`, 'DELETE');

/** "คีย์เวิร์ด | ชื่อบทความ" หรือ CSV "คีย์เวิร์ด,ชื่อ" บรรทัดละรายการ */
export function parseKeywords(text: string) {
  return text.split('\n').map(line => {
    const [keyword, ...title] = line.split(/\s*(?:\||,|\t)\s*/);
    return { keyword: keyword.trim().replace(/^"|"$/g, ''), title: title.join(', ').trim().replace(/^"|"$/g, '') };
  }).filter(i => i.keyword && !/^(keyword|คีย์เวิร์ด)$/i.test(i.keyword));
}
