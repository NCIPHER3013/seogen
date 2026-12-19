// ตรวจเว็บ: ตัวช่วยคำนวณจากผลตรวจจริง (AuditResult) และประวัติการตรวจที่เก็บในเบราว์เซอร์นี้
import type { AuditResult } from '@/lib/tools';

export type Level = 'error' | 'warn' | 'info';
export const LEVELS: Level[] = ['error', 'warn', 'info'];
export const SEV: Record<Level, { label: string; en: string; dot: string; chip: string; hex: string }> = {
  error: { label: 'ต้องแก้ด่วน', en: 'Errors', dot: 'bg-red-600', chip: 'bg-red-50 text-red-700 border-red-200', hex: '#EF4444' },
  warn: { label: 'ควรแก้', en: 'Warnings', dot: 'bg-amber-500', chip: 'bg-[#FDF3DC] text-amber-800 border-amber-200', hex: '#F2A93B' },
  info: { label: 'ปรับให้ดีขึ้น', en: 'Notices', dot: 'bg-sky-400', chip: 'bg-sky-50 text-sky-800 border-sky-200', hex: '#38BDF8' },
};

export const tone = (s: number) => (s >= 80 ? '#0B8A62' : s >= 60 ? '#B7791F' : '#DC2626');
export const verdict = (s: number) => (s >= 80 ? 'แข็งแรง' : s >= 60 ? 'พอใช้' : s >= 45 ? 'ต้องปรับปรุง' : 'ยังมีจุดอ่อนเยอะ');
export const ring = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600';
export const cleanHost = (h: string) => h.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '').toLowerCase();
export const readable = (url: string) => { try { return decodeURI(url); } catch { return url; } };
export const pathOf = (url: string) => {
  try { const u = new URL(url); return readable(u.pathname + u.search) || '/'; } catch { return readable(url); }
};

export const levelHits = (r: AuditResult, l: Level) => r.summary.filter(s => s.level === l).reduce((n, s) => n + s.pages.length, 0);
export const issueTotal = (r: AuditResult) => r.summary.reduce((n, s) => n + s.pages.length, 0);

/** ระดับปัญหาสูงสุดของแต่ละหน้า (หาจากรายการสรุปปัญหา) */
export function pageLevels(r: AuditResult): Map<string, Level> {
  const rank: Record<Level, number> = { error: 0, warn: 1, info: 2 };
  const m = new Map<string, Level>();
  for (const s of r.summary) for (const url of s.pages) {
    const cur = m.get(url);
    if (!cur || rank[s.level] < rank[cur]) m.set(url, s.level);
  }
  return m;
}

/** เรียงปัญหา: ระดับร้ายแรงก่อน แล้วตามจำนวนหน้าที่โดน */
export const rankIssues = (r: AuditResult) => {
  const rank: Record<Level, number> = { error: 0, warn: 1, info: 2 };
  return [...r.summary].sort((a, b) => rank[a.level] - rank[b.level] || b.pages.length - a.pages.length);
};

/* ───────── ประวัติการตรวจ (เก็บเฉพาะในเบราว์เซอร์นี้ แยกตามโปรเจ็กต์) ───────── */
export interface HistoryEntry { host: string; at: number; score: number; onPage: number; technical: number; pages: number; issues: number }
const KEY = (projectId: string) => `audit_history_v1_${projectId}`;
export function loadHistory(projectId: string): HistoryEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY(projectId)) || '[]');
    return Array.isArray(raw) ? raw.filter(e => e && typeof e.host === 'string' && typeof e.score === 'number') : [];
  } catch { return []; }
}
export function saveHistory(projectId: string, host: string, r: AuditResult): HistoryEntry[] {
  const list = loadHistory(projectId);
  list.push({ host, at: Date.now(), score: r.score, onPage: r.onPage, technical: r.technical, pages: r.pages.length, issues: issueTotal(r) });
  const trimmed = list.slice(-40);
  try { localStorage.setItem(KEY(projectId), JSON.stringify(trimmed)); } catch { /* เต็ม ข้ามไป */ }
  return trimmed;
}
export const shortDate = (t: number) => new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
export const longDate = (t: number) => new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });

export const SECTIONS: [string, string][] = [['a-ov', 'ภาพรวม'], ['a-cat', 'หมวดคะแนน'], ['a-fix', 'สิ่งที่ควรแก้ก่อน'], ['a-trend', 'แนวโน้มและการกระจาย'], ['a-chk', 'เช็กลิสต์'], ['a-pages', 'รายหน้า']];
