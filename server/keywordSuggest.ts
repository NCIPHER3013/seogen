// คำที่คนพิมพ์ค้นจริงบน Google (Autocomplete) — ฟรี ไม่ต้องมี key แต่ไม่มีตัวเลขยอดค้นหา
import type { Express, Request, Response } from 'express';

// คำต่อท้ายที่ช่วยให้เห็นคำค้นได้กว้างขึ้น
const MODIFIERS = ['', 'คือ', 'ราคา', 'วิธี', 'ยี่ห้อ', 'ที่ไหน', 'ใกล้ฉัน', 'ดีไหม', 'รีวิว', 'pantip', 'แบบไหนดี', 'สำหรับ'];

export interface Suggestion {
  keyword: string;
  /** 1–3 ยิ่งมากยิ่งขึ้นเป็นคำแนะนำอันดับต้นๆ (ประมาณการ ไม่ใช่ยอดค้นหา) */
  strength: 1 | 2 | 3;
}

// Google ส่งสระอำกลับมาแบบแยกสองตัว (นิคหิต + า) ต้องรวมก่อน ไม่งั้นเทียบคำซ้ำไม่เจอ
const normalize = (text: string) => String(text).replace(/\u0e4d\u0e32/g, '\u0e33').trim().replace(/\s+/g, ' ');

export function rankSuggestions(lists: string[][], seed: string, limit = 60): Suggestion[] {
  const scores = new Map<string, number>();
  lists.forEach((list, listIndex) => {
    list.forEach((raw, rank) => {
      const keyword = normalize(raw);
      if (!keyword || keyword.toLowerCase() === normalize(seed).toLowerCase()) return;
      // รายการแรกคือคำหลักล้วนๆ จึงให้น้ำหนักมากกว่า
      const score = Math.max(0, 10 - rank) * (listIndex === 0 ? 3 : 1);
      scores.set(keyword, (scores.get(keyword) || 0) + score);
    });
  });
  const sorted = [...scores.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
  return sorted.map(([keyword], i) => ({
    keyword,
    strength: i < sorted.length / 4 ? 3 : i < sorted.length / 2 ? 2 : 1,
  }));
}

async function fetchSuggest(query: string): Promise<string[] | null> {
  try {
    const url = `https://suggestqueries.google.com/complete/search?client=firefox&hl=th&gl=th&ie=utf-8&oe=utf-8&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    const data: any = await res.json();
    return Array.isArray(data?.[1]) ? data[1] : null;
  } catch {
    return null;
  }
}

export function registerKeywordRoutes(app: Express) {
  app.post('/api/keywords/suggest', async (req: Request, res: Response) => {
    const seed = String(req.body?.seed || '').trim().slice(0, 80);
    if (!seed) return res.status(400).json({ error: 'กรุณาใส่คีย์เวิร์ดหลัก' });

    const search = (base: string) => Promise.all(MODIFIERS.map(m => fetchSuggest(m ? `${base} ${m}` : base)));
    const results = await search(seed);
    // คำยาวที่ขึ้นต้นด้วยชนิดกิจการ Google มักแนะนำน้อย จึงค้นคำแกนเพิ่ม
    const core = seed.replace(/^(บริษัท|โรงงาน|ห้างหุ้นส่วน)\s*/, '');
    if (core && core !== seed && rankSuggestions(results.map(r => r || []), seed).length < 10) {
      results.push(...await search(core));
    }
    if (results.every(r => r === null)) {
      return res.status(502).json({ error: 'ดึงคำค้นจาก Google ไม่ได้ ลองใหม่อีกครั้ง' });
    }
    res.json({ suggestions: rankSuggestions(results.map(r => r || []), seed) });
  });
}
