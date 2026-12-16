// เชื่อม Topical Map กับโปรเจ็กต์แคมเปญ: แผนไหนอยู่โปรเจ็กต์ไหน และส่งหัวข้อเข้าคิวคีย์เวิร์ด
// เก็บรายการแผนไว้ใน campaigns.settings.topicalMapIds (ไม่ต้องเพิ่มคอลัมน์ในฐานข้อมูล)
import { supabase } from './supabase';
import type { CampaignContext } from './campaignSync';

export interface PlanItem {
  keyword: string;
  title: string;
  related?: string[]; // คีย์เวิร์ดทั้งหมดในวงเล็บ ใช้จับคู่กับคำในผัง
}

export const itemKey = (i: PlanItem) => `${i.keyword.trim().toLowerCase()}|${i.title.trim().toLowerCase()}`;

/** หัวข้อบทความจาก Step 6 รูปแบบ "- Title [keyword, ...]" */
export function parseTitles(markdown: string): PlanItem[] {
  const seen = new Set<string>();
  const items: PlanItem[] = [];
  for (const line of markdown.split('\n')) {
    const clean = line.replace(/\*\*|__|`/g, '').trim();
    const match = clean.match(/^(?:[-*•]|\d+[.)])\s*(.+?)\s*[[(]([^\][()]+)[\])]\s*$/);
    if (!match) continue;
    const title = match[1].replace(/^(?:title|หัวข้อ)\s*[:：]\s*/i, '').replace(/[:\-–]\s*$/, '').trim();
    const related = match[2].replace(/^(?:keywords?|คีย์เวิร์ด)[^:：]*[:：]\s*/i, '').split(/[,/|]/).map(k => k.trim()).filter(Boolean);
    const keyword = related[0];
    if (!title || !keyword) continue;
    const item = { keyword, title, related };
    if (!seen.has(itemKey(item))) {
      seen.add(itemKey(item));
      items.push(item);
    }
  }
  return items;
}

/** campaignId → id ของแผนที่อยู่ในโปรเจ็กต์นั้น */
export async function fetchMapLinks(workspaceId: string): Promise<Record<string, string[]>> {
  const { data, error } = await supabase.from('campaigns').select('id, settings').eq('workspace_id', workspaceId);
  if (error) throw error;
  return Object.fromEntries((data || []).map(c => [c.id, c.settings?.topicalMapIds || []]));
}

export async function linkMap(campaignId: string, mapId: string): Promise<void> {
  // อ่านก่อนเขียน เพื่อไม่ทับการตั้งค่าอื่นของโปรเจ็กต์
  const current = await supabase.from('campaigns').select('settings').eq('id', campaignId).single();
  if (current.error) throw current.error;
  const settings = current.data?.settings || {};
  const ids: string[] = settings.topicalMapIds || [];
  if (ids.includes(mapId)) return;
  const { error } = await supabase.from('campaigns')
    .update({ settings: { ...settings, topicalMapIds: [...ids, mapId] }, updated_at: new Date().toISOString() })
    .eq('id', campaignId);
  if (error) throw error;
}

/** คีย์เวิร์ดที่รออยู่ในโปรเจ็กต์แล้ว ใช้กันเพิ่มซ้ำ */
export async function fetchQueuedKeys(campaignId: string): Promise<Set<string>> {
  const { data, error } = await supabase.from('keywords').select('keyword, title')
    .eq('campaign_id', campaignId).in('status', ['queued', 'generating']);
  if (error) throw error;
  return new Set((data || []).map(r => itemKey({ keyword: r.keyword, title: r.title || '' })));
}

/** เพิ่มเข้าคิวของโปรเจ็กต์ คืนจำนวนที่เพิ่มจริง หน้าแคมเปญจะดึงมาเองตอนเปิด */
export async function addToCampaign(ctx: CampaignContext, items: PlanItem[]): Promise<number> {
  const existing = await fetchQueuedKeys(ctx.campaignId);
  const fresh = items.filter(i => {
    const key = itemKey(i);
    if (existing.has(key)) return false;
    existing.add(key);
    return true;
  });
  if (fresh.length === 0) return 0;

  const last = await supabase.from('keywords').select('position')
    .eq('campaign_id', ctx.campaignId).order('position', { ascending: false }).limit(1);
  if (last.error) throw last.error;
  const start = (last.data?.[0]?.position ?? -1) + 1;

  const { error } = await supabase.from('keywords').insert(fresh.map((item, index) => ({
    campaign_id: ctx.campaignId,
    workspace_id: ctx.workspaceId,
    id: `tm-${crypto.randomUUID()}`,
    keyword: item.keyword,
    title: item.title,
    language: 'thai',
    overrides: { language: 'thai' },
    status: 'queued',
    position: start + index,
  })));
  if (error) throw error;
  return fresh.length;
}
