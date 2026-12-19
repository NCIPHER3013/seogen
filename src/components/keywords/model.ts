// หน้าคีย์เวิร์ด: ชนิดข้อมูล ตัวช่วย การเก็บคำที่ติดตาม (localStorage ต่อโปรเจ็กต์) และรายการเว็บของโปรเจ็กต์
import { useEffect, useState } from 'react';
import type { Project } from '@/lib/campaignSync';
import { knowledgeSources, siteList } from '@/lib/knowledge';
import { similarity } from '@/lib/keywordMatch';
import type { Knowledge as Item } from '@/lib/tools';
import {
  EMPTY, TOPICS, draftFrom, hostOf, initStatus, pctOf,
  type Draft, type Status, type TopicId,
} from '@/components/knowledge/model';

export type Src = 'ai' | 'gsc' | 'own' | 'profile';
export interface Tracked { word: string; src: Src; intent: string; pos?: number; imp?: number; clicks?: number; sent?: boolean }
/** ผลลัพธ์หนึ่งแถว (ไอเดียจาก AI: มี intent / ไฟล์ Search Console: มี pos imp clicks) */
export interface Hit { word: string; intent: string; fit?: number; pos?: number; imp?: number; clicks?: number; reason?: string }
export interface SiteOpt {
  id: string; name: string; letter: string;
  /** ความพร้อมของข้อมูลธุรกิจ 0-100 (null = คำนวณไม่ได้) */
  ready: number | null;
  services: string[];
  keywords: { term: string; intent: string; priority: number }[];
  /** ข้อความข้อมูลธุรกิจที่ส่งให้ AI */
  context: string;
}

export const INTENT_ALL = ['พร้อมซื้อ', 'เปรียบเทียบ', 'หาข้อมูล', 'ท้องถิ่น', 'แบรนด์'];
export const BAND = { near: 'ใกล้หน้าแรก', second: 'หน้าสอง', far: 'ไกลกว่านั้น' } as const;

/** ประเมินความตั้งใจของคำจากตัวคำ (ใช้กับคำที่พิมพ์เอง / ไฟล์ CSV ที่ไม่มีข้อมูลนี้) */
export const guessIntent = (w: string) => (/ราคา|รับ|สั่ง|ร้าน|price|buy/i.test(w) ? 'พร้อมซื้อ' : /เชียงใหม่|กรุงเทพ|ใกล้|ที่ไหน|จังหวัด|near/i.test(w) ? 'ท้องถิ่น' : /เทียบ|ต่างจาก|ดีไหม|vs/i.test(w) ? 'เปรียบเทียบ' : 'หาข้อมูล');
export const bandOf = (pos: number) => (pos <= 10 ? BAND.near : pos <= 20 ? BAND.second : BAND.far);
export const groupOf = (h: Hit) => (h.pos !== undefined ? bandOf(h.pos) : h.intent);

/** ความตรงกับธุรกิจ 0-100: คำนี้คล้ายบริการหรือคำเป้าหมายของเว็บที่เลือกแค่ไหน (คิดจากข้อมูลธุรกิจจริง ไม่ใช่ยอดค้นหา) */
export function fitOf(word: string, site: SiteOpt): number | undefined {
  const terms = [...site.services, ...site.keywords.map(k => k.term)].filter(Boolean);
  if (!terms.length) return undefined;
  const best = Math.max(...terms.map(t => similarity(word, t)));
  return Math.min(100, Math.round(best * 100));
}

/* ───────── คำที่ติดตาม (เก็บในเครื่อง แยกตามโปรเจ็กต์ ไม่แตะฐานข้อมูล) ───────── */
const storeKey = (projectId: string) => `kw_tracked_${projectId}`;
function readTracked(projectId: string): Tracked[] {
  try {
    const raw = JSON.parse(localStorage.getItem(storeKey(projectId)) || '[]');
    return Array.isArray(raw) ? raw.filter((x: any) => x && typeof x.word === 'string') : [];
  } catch { return []; }
}

export function useTracked(projectId: string) {
  const [items, setItems] = useState<Tracked[]>(() => readTracked(projectId));
  const [sent, setSent] = useState<number | null>(null);
  useEffect(() => { setItems(readTracked(projectId)); setSent(null); }, [projectId]);
  const commit = (next: Tracked[]) => {
    setItems(next);
    try { localStorage.setItem(storeKey(projectId), JSON.stringify(next)); } catch { /* เต็ม/ปิดการเก็บ: ใช้ได้ในหน้านี้ต่อ */ }
  };
  const has = (w: string) => items.some(i => i.word === w);
  return {
    items, has, sent, setSent,
    add(list: Tracked[]) {
      const fresh = list.filter((a, i) => !has(a.word) && list.findIndex(x => x.word === a.word) === i);
      if (fresh.length) commit([...items, ...fresh]);
      return fresh.length;
    },
    remove: (w: string) => commit(items.filter(i => i.word !== w)),
    markSent(words: string[], extra: Tracked[] = []) {
      const base = [...items, ...extra.filter(e => !items.some(i => i.word === e.word))];
      commit(base.map(c => (words.includes(c.word) ? { ...c, sent: true } : c)));
      setSent(words.length);
    },
  };
}
export type TrackedApi = ReturnType<typeof useTracked>;

/* ───────── เว็บของโปรเจ็กต์ + ความพร้อมข้อมูลธุรกิจ ───────── */
const toDraft = (d: any, p: any): Draft => ({
  ...EMPTY,
  business: d?.business ?? p?.business ?? '', price: d?.price ?? p?.price ?? '', contact: d?.contact ?? p?.contact ?? '',
  strengths: d?.strengths ?? (p?.strengths || []).join('\n'),
  services: d?.services ?? p?.services ?? [],
  keywords: (d?.keywords ?? p?.keywords ?? []).map((k: any) => ({ source: 'เว็บ', ...k, on: k.on ?? true })),
  who: d?.who ?? p?.audience ?? '', where: d?.where ?? p?.area ?? '',
});

export function buildSites(project: Project, items: Item[]): SiteOpt[] {
  const s = project.settings || {};
  const mine = items.filter(i => (i.campaign_id ? i.campaign_id === project.id : project.is_default));
  const sp = s.seoProfile;
  const topicItems = mine.filter(i => TOPICS.some(t => t.k === i.title));
  const hasMain = !!s.mainScan || topicItems.some(i => i.content.trim()) || !!sp?.services?.length || !!sp?.keywords?.length;
  const out: SiteOpt[] = [];

  if (hasMain) {
    const url = s.website || s.mainScan?.url || '';
    const name = url ? hostOf(url) : s.mainScan?.name || project.name;
    const status: Record<TopicId, Status> = initStatus();
    TOPICS.forEach(t => { if (mine.find(i => i.title === t.k)?.content.trim()) status[t.id] = 'ok'; });
    const draft = draftFrom(mine, sp, Array.isArray(s.keywordPool) ? s.keywordPool : []);
    out.push({
      id: 'main', name, letter: (name[0] || 'ห').toUpperCase(), ready: pctOf(draft, status),
      services: (sp?.services || []).map((x: any) => x.name).filter(Boolean),
      keywords: (sp?.keywords || []).map((k: any) => ({ term: k.term, intent: k.intent, priority: k.priority })),
      context: knowledgeSources(mine, project.id, project.is_default, s, []).join('\n\n'),
    });
  }

  for (const site of siteList(s)) {
    const d: any = site.draft; const p: any = site.profile;
    const draft = d || p ? toDraft(d, p) : null;
    const kws: any[] = (d?.keywords ? d.keywords.filter((k: any) => k.on !== false) : p?.keywords) || [];
    out.push({
      id: site.id, name: site.name, letter: (site.name[0] || 'W').toUpperCase(),
      ready: draft ? pctOf(draft, { ...initStatus(), ...(site.status as Partial<Record<TopicId, Status>>) }) : null,
      services: (d?.services ?? p?.services ?? []).map((x: any) => x.name).filter(Boolean),
      keywords: kws.map(k => ({ term: k.term, intent: k.intent, priority: k.priority })),
      context: knowledgeSources([], null, false, s, [site.id]).join('\n\n'),
    });
  }
  return out;
}

/** ตัวเลือก "ทุกเว็บ" รวมจากเว็บทั้งหมด */
export function allSites(sites: SiteOpt[]): SiteOpt {
  const dedupe = <T,>(list: T[], key: (x: T) => string) => list.filter((x, i) => list.findIndex(y => key(y) === key(x)) === i);
  return {
    id: 'all', name: 'ทุกเว็บ', letter: '∗', ready: null,
    services: dedupe(sites.flatMap(x => x.services), x => x),
    keywords: dedupe(sites.flatMap(x => x.keywords), x => x.term).sort((a, b) => b.priority - a.priority),
    context: sites.map(x => x.context).filter(Boolean).join('\n\n').slice(0, 3500),
  };
}

/** ข้อมูลที่ส่งต่อไปหน้า Topical Map (router state) */
export interface TopicalHandoff { seed: string; related: string[] }
