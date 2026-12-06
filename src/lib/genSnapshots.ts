// เก็บ "ค่าตั้งค่าที่ใช้เจนบทความ" ไว้ต่อบทความ เพื่อให้กดเจนใหม่ได้ด้วยค่าเดิมเป๊ะ
// เก็บใน localStorage ของเบราว์เซอร์ (ตาราง articles ยังไม่มีคอลัมน์ config) — ไม่เก็บ API key
const KEY = 'article_gen_snapshots_v1';
const MAX_ENTRIES = 300;

export interface GenSnapshot {
  keyword: string;
  title: string;
  config: Record<string, any>;
  savedAt: number;
}

function readAll(): Record<string, GenSnapshot> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch {
    return {};
  }
}

export function saveGenSnapshot(articleId: string, keyword: string, title: string, config: Record<string, any>) {
  try {
    const { customApiKey, customOpenAiApiKey, ...safeConfig } = config;
    const all = readAll();
    all[articleId] = { keyword, title, config: safeConfig, savedAt: Date.now() };
    const ids = Object.keys(all);
    if (ids.length > MAX_ENTRIES) {
      ids.sort((a, b) => all[a].savedAt - all[b].savedAt).slice(0, ids.length - MAX_ENTRIES).forEach(id => delete all[id]);
    }
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch (e) {
    console.warn('[Snapshot] save failed', e);
  }
}

export function getGenSnapshot(articleId: string): GenSnapshot | null {
  return readAll()[articleId] || null;
}

export function moveGenSnapshot(fromId: string, toId: string) {
  if (fromId === toId) return;
  const all = readAll();
  if (all[fromId]) {
    all[toId] = all[fromId];
    delete all[fromId];
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* ignore */ }
  }
}
