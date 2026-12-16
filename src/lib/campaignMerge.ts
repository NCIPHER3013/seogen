// รวมข้อมูลแคมเปญระหว่าง "ในเครื่อง" กับ "ในฐานข้อมูล" แบบสามทาง
// base = สภาพล่าสุดที่เครื่องนี้ซิงก์สำเร็จ จึงรู้ว่าฝั่งไหนเป็นคนแก้/ลบ และไม่ลบของที่เพิ่มจากเครื่องอื่น
// เป็นฟังก์ชันล้วน ไม่แตะ DB หรือ localStorage

export interface SyncItem {
  id: string;
  keyword: string;
  title: string;
  language?: string;
  overrides?: Record<string, any>;
  status: 'queued' | 'generating';
}

export interface SyncState {
  items: SyncItem[];
  settings: Record<string, any>;
}

export interface SyncBase {
  items: Record<string, string>;
  settings: Record<string, string>;
}

export const EMPTY_BASE: SyncBase = { items: {}, settings: {} };

// JSON ที่เรียง key เสมอ (jsonb ในฐานข้อมูลไม่รักษาลำดับ key)
export function stable(value: any): string {
  if (Array.isArray(value)) return `[${value.map(v => stable(v ?? null)).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .filter(k => value[k] !== undefined)
      .sort()
      .map(k => `${JSON.stringify(k)}:${stable(value[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

export const hashItem = (i: SyncItem) =>
  stable([i.keyword, i.title || '', i.language || '', i.overrides || null, i.status]);

export function toBase(state: SyncState): SyncBase {
  return {
    items: Object.fromEntries(state.items.map(i => [i.id, hashItem(i)])),
    settings: Object.fromEntries(Object.entries(state.settings).map(([k, v]) => [k, stable(v)])),
  };
}

export function mergeState(local: SyncState, remote: SyncState, base: SyncBase): SyncState {
  const remoteById = new Map(remote.items.map(i => [i.id, i]));
  const localIds = new Set(local.items.map(i => i.id));
  const items: SyncItem[] = [];

  for (const l of local.items) {
    const r = remoteById.get(l.id);
    const was = base.items[l.id];
    if (r) items.push(was !== undefined && hashItem(l) !== was ? l : r);
    else if (was === undefined) items.push(l); // เพิ่มใหม่ในเครื่องนี้
    // มีใน base แต่หายจาก DB = ถูกลบจากเครื่องอื่น
  }
  for (const r of remote.items) {
    // ใน base แต่ไม่มีในเครื่อง = ถูกลบในเครื่องนี้
    if (!localIds.has(r.id) && base.items[r.id] === undefined) items.push(r);
  }

  const settings: Record<string, any> = {};
  for (const key of new Set([...Object.keys(local.settings), ...Object.keys(remote.settings)])) {
    const inLocal = key in local.settings;
    const inRemote = key in remote.settings;
    const changedHere = inLocal && key in base.settings && stable(local.settings[key]) !== base.settings[key];
    settings[key] = changedHere || !inRemote ? local.settings[key] : remote.settings[key];
  }

  return { items, settings };
}

/** สิ่งที่ต้องเขียนลง DB เพื่อให้ตรงกับ local โดยดูจากส่วนที่เปลี่ยนไปจาก base เท่านั้น */
export function diffFromBase(local: SyncState, base: SyncBase) {
  const localIds = new Set(local.items.map(i => i.id));
  return {
    upsert: local.items.filter(i => base.items[i.id] !== hashItem(i)),
    remove: Object.keys(base.items).filter(id => !localIds.has(id)),
    settings: Object.fromEntries(
      Object.entries(local.settings).filter(([k, v]) => base.settings[k] !== stable(v)),
    ),
  };
}
