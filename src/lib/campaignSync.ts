// ซิงก์โปรเจ็กต์ (การตั้งค่า + คีย์เวิร์ด) ระหว่าง localStorage กับ Supabase
// localStorage ยังเป็นที่ทำงานหลักของหน้าแคมเปญ (ออฟไลน์/ยังไม่รัน migration ก็ใช้ได้เหมือนเดิม)
import { supabase, personalWorkspaceId, forgetWorkspaceId } from './supabase';
import { diffFromBase, EMPTY_BASE, mergeState, stable, toBase, type SyncBase, type SyncItem, type SyncState } from './campaignMerge';

export const SETTING_KEYS = [
  'secondaryKeywords', 'audience', 'tone', 'copywritingFramework', 'pov', 'language', 'lengthWords',
  'coverToggle', 'imageStyle', 'aspectRatio', 'inlineCount', 'placement', 'internalLinks', 'sitemaps',
  'textApiModel', 'textApiBaseUrl', 'textApiPrompt', 'imageApiPrompt', 'customReplacements', 'seoManual',
] as const; // ห้ามใส่ API key ในรายการนี้

// ค่าเริ่มต้นของหน้าแคมเปญ (ต้องตรงกับ usePersistentState ใน CampaignSetup)
// เครื่องใหม่ที่ยังไม่เคยตั้งอะไรต้องไม่อัปค่าเหล่านี้ ไม่งั้นจะไปทับค่าจริงของเครื่องเดิมตอนนำเข้า
const DEFAULT_SETTINGS: Record<(typeof SETTING_KEYS)[number], unknown> = {
  secondaryKeywords: [], audience: '', tone: 'professional', copywritingFramework: '', pov: 'third',
  language: 'thai', lengthWords: [1500], coverToggle: true, imageStyle: 'realistic', aspectRatio: '16:9',
  inlineCount: [3], placement: 'after-h2', internalLinks: '', sitemaps: [],
  textApiModel: 'deepseek-v4-flash-260425', textApiBaseUrl: 'https://ark.ap-southeast.bytepluses.com/api/v3',
  textApiPrompt: '', imageApiPrompt: '', customReplacements: '', seoManual: {},
};

// แถว 'generating' ที่อายุไม่เกินนี้ถือว่าเครื่องอื่นกำลังเจนอยู่
const GENERATING_TTL_MS = 30 * 60 * 1000;

export interface Project {
  id: string;
  name: string;
  is_default: boolean;
  /** เว็บ WordPress ของโปรเจ็กต์ (1 โปรเจ็กต์ 1 เว็บ) */
  site_id?: string | null;
  /** การตั้งค่าของโปรเจ็กต์ รวมข้อมูลธุรกิจที่ใช้เติมฟอร์มให้ */
  settings?: Record<string, any>;
}

export interface CampaignContext {
  userId: string;
  workspaceId: string;
  campaignId: string;
  /** ส่วนท้ายของ key ใน localStorage — โปรเจ็กต์แรกใช้ key เดิม (userId) */
  scope: string;
}

export const scopeFor = (userId: string, project: Project) =>
  project.is_default ? userId : `${userId}_${project.id}`;

const inputsKey = (scope: string) => `campaign_inputs_${scope}`;
const configKey = (scope: string, key: string) => `campaign_config_${scope}_${key}`;
const baseKey = (scope: string) => `campaign_sync_base_${scope}`;
export const activeProjectKey = (userId: string) => `campaign_active_${userId}`;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn('[Sync] localStorage write failed', e);
  }
}

function toItems(list: any, status: SyncItem['status']): SyncItem[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter(i => i && i.id && i.keyword)
    .map(i => ({
      id: String(i.id),
      keyword: i.keyword,
      title: i.title || '',
      language: i.language || undefined,
      overrides: i.overrides || undefined,
      status,
    }));
}

export function readLocal(scope: string): SyncState {
  const queue = toItems(readJson(configKey(scope, 'generatingQueue'), []), 'generating');
  const queued = new Set(queue.map(i => i.id));
  const inputs = toItems(readJson(inputsKey(scope), []), 'queued').filter(i => !queued.has(i.id));
  const settings: Record<string, any> = {};
  for (const key of SETTING_KEYS) {
    const value = readJson<any>(configKey(scope, key), undefined);
    if (value !== undefined) settings[key] = value;
  }
  return { items: [...inputs, ...queue], settings };
}

function writeLocal(scope: string, state: SyncState) {
  const strip = ({ status, ...item }: SyncItem) => item;
  writeJson(inputsKey(scope), state.items.filter(i => i.status === 'queued').map(strip));
  writeJson(configKey(scope, 'generatingQueue'), state.items.filter(i => i.status === 'generating').map(strip));
  for (const key of SETTING_KEYS) {
    if (key in state.settings) writeJson(configKey(scope, key), state.settings[key]);
  }
}

async function fetchRemote(ctx: CampaignContext, localQueue: Set<string>): Promise<SyncState> {
  const [campaign, keywords] = await Promise.all([
    supabase.from('campaigns').select('settings').eq('id', ctx.campaignId).single(),
    supabase.from('keywords').select('*').eq('campaign_id', ctx.campaignId)
      .in('status', ['queued', 'generating']).order('position').order('created_at'),
  ]);
  if (campaign.error) throw campaign.error;
  if (keywords.error) throw keywords.error;

  const items: SyncItem[] = [];
  for (const row of keywords.data || []) {
    let status = row.status as SyncItem['status'];
    if (status === 'generating' && !localQueue.has(row.id)) {
      // เครื่องอื่นกำลังเจน → ไม่แสดง (และไม่นับใน base จึงไม่ถูกลบ) ค้างนานแล้วค่อยคืนเข้ารายการ
      if (Date.now() - new Date(row.updated_at).getTime() < GENERATING_TTL_MS) continue;
      status = 'queued';
    }
    items.push({
      id: row.id,
      keyword: row.keyword,
      title: row.title || '',
      language: row.language || undefined,
      overrides: row.overrides || undefined,
      status,
    });
  }
  return { items, settings: campaign.data?.settings || {} };
}

async function writeRemote(ctx: CampaignContext, local: SyncState, base: SyncBase) {
  const changes = diffFromBase(local, base);
  // ค่าเริ่มต้นที่เครื่องนี้ไม่เคยซิงก์มาก่อน = ผู้ใช้ไม่ได้ตั้งเอง
  for (const [key, value] of Object.entries(changes.settings)) {
    if (base.settings[key] === undefined && stable(value) === stable(DEFAULT_SETTINGS[key as keyof typeof DEFAULT_SETTINGS])) {
      delete changes.settings[key];
    }
  }

  if (changes.upsert.length > 0) {
    const order = new Map(local.items.map((i, index) => [i.id, index]));
    const { error } = await supabase.from('keywords').upsert(
      changes.upsert.map(i => ({
        campaign_id: ctx.campaignId,
        workspace_id: ctx.workspaceId,
        id: i.id,
        keyword: i.keyword,
        title: i.title,
        language: i.language ?? null,
        overrides: i.overrides ?? null,
        status: i.status,
        position: order.get(i.id),
        updated_at: new Date().toISOString(),
      })),
      { onConflict: 'campaign_id,id' },
    );
    if (error) throw error;
  }

  if (changes.remove.length > 0) {
    const { error } = await supabase.from('keywords').delete()
      .eq('campaign_id', ctx.campaignId).in('id', changes.remove);
    if (error) throw error;
  }

  if (Object.keys(changes.settings).length > 0) {
    // อ่านก่อนเขียน เพื่อไม่ทับค่าที่เครื่องอื่นแก้ในช่องอื่น
    const current = await supabase.from('campaigns').select('settings').eq('id', ctx.campaignId).single();
    if (current.error) throw current.error;
    const { error } = await supabase.from('campaigns')
      .update({ settings: { ...(current.data?.settings || {}), ...changes.settings }, updated_at: new Date().toISOString() })
      .eq('id', ctx.campaignId);
    if (error) throw error;
  }
}

/**
 * เรียกก่อนเปิดหน้าแคมเปญ: ดึงจาก DB มารวมกับในเครื่อง แล้วเขียนทั้งสองฝั่งให้ตรงกัน
 * การเข้าครั้งแรก base ว่าง = ข้อมูลเก่าใน localStorage ถูกนำเข้า DB อัตโนมัติ
 */
export async function pullCampaign(ctx: CampaignContext) {
  const queue = readLocal(ctx.scope).items.filter(i => i.status === 'generating').map(i => i.id);
  const remote = await fetchRemote(ctx, new Set(queue));
  // อ่านหลังดึงเสร็จ แล้วรวม+เขียนต่อทันที เพื่อไม่ทับการแก้ที่เกิดระหว่างรอ
  const local = readLocal(ctx.scope);
  const merged = mergeState(local, remote, readJson<SyncBase>(baseKey(ctx.scope), EMPTY_BASE));
  writeLocal(ctx.scope, merged);
  writeJson(baseKey(ctx.scope), toBase(remote));
  await pushCampaign(ctx);
}

const chains = new Map<string, Promise<void>>();

/** ส่งเฉพาะสิ่งที่เปลี่ยนจากครั้งก่อนขึ้น DB (เข้าคิวทีละรอบ ไม่ชนกัน) */
export function pushCampaign(ctx: CampaignContext): Promise<void> {
  const run = async () => {
    const local = readLocal(ctx.scope);
    await writeRemote(ctx, local, readJson<SyncBase>(baseKey(ctx.scope), EMPTY_BASE));
    writeJson(baseKey(ctx.scope), toBase(local));
  };
  const next = (chains.get(ctx.campaignId) || Promise.resolve()).catch(() => {}).then(run);
  chains.set(ctx.campaignId, next);
  return next;
}

// ---------- โปรเจ็กต์ ----------

export async function loadWorkspace(): Promise<{ workspaceId: string; projects: Project[] }> {
  let workspaceId = await personalWorkspaceId();
  let projects = await listProjects(workspaceId);
  if (projects.length === 0) {
    // ค่าที่จำไว้อาจใช้ไม่ได้แล้ว ถามใหม่หนึ่งครั้ง
    await forgetWorkspaceId();
    workspaceId = await personalWorkspaceId();
    projects = await listProjects(workspaceId);
  }
  if (projects.length === 0) throw new Error('no project');
  return { workspaceId, projects };
}

export async function listProjects(workspaceId: string): Promise<Project[]> {
  const { data, error } = await supabase.from('campaigns')
    .select('id, name, is_default, site_id, settings').eq('workspace_id', workspaceId).order('created_at');
  if (error) throw error;
  return data || [];
}

export async function createProject(workspaceId: string, name: string, settings: Record<string, any> = {}): Promise<Project> {
  const { data, error } = await supabase.from('campaigns')
    .insert({ workspace_id: workspaceId, name, settings }).select('id, name, is_default, site_id, settings').single();
  if (error) throw error;
  return data;
}

export async function setProjectSite(projectId: string, siteId: string | null) {
  const { error } = await supabase.from('campaigns').update({ site_id: siteId }).eq('id', projectId);
  if (error) throw error;
}

/** ก่อนยกเลิกการเชื่อมเว็บ ต้องถอดออกจากโปรเจ็กต์ก่อน ไม่งั้นฐานข้อมูลไม่ยอมลบ */
export async function unlinkSite(siteId: string) {
  const { error } = await supabase.from('campaigns').update({ site_id: null }).eq('site_id', siteId);
  if (error) throw error;
}

export async function renameProject(id: string, name: string) {
  const { error } = await supabase.from('campaigns').update({ name }).eq('id', id);
  if (error) throw error;
}

/** แก้ชื่อและการตั้งค่า โดยไม่ทับช่องอื่นที่หน้าแคมเปญเก็บไว้ */
export async function updateProject(id: string, name: string, settings: Record<string, any>) {
  const current = await supabase.from('campaigns').select('settings').eq('id', id).single();
  if (current.error) throw current.error;
  const { error } = await supabase.from('campaigns')
    .update({ name, settings: { ...(current.data?.settings || {}), ...settings }, updated_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}
