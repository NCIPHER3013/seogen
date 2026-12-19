// จับคู่คีย์เวิร์ดกับบทความที่เขียนไว้แล้ว เพื่อกันเขียนซ้ำและชี้ว่าควรแก้บทความเดิมแทน
export interface Known { id: string; title: string; keyword?: string }

const norm = (s = '') => s.toLowerCase().replace(/[\s\p{P}]+/gu, '');
const grams = (s: string) => {
  const t = norm(s);
  return new Set(Array.from({ length: Math.max(0, t.length - 2) }, (_, i) => t.slice(i, i + 3)));
};

/** 0–1: ความคล้ายของสองข้อความ (ตัวอักษรสามตัวติดกัน) ใช้ได้กับภาษาไทยที่ไม่มีเว้นวรรค */
export function similarity(a: string, b: string): number {
  const x = norm(a), y = norm(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  if (x.includes(y) || y.includes(x)) return 0.85;
  const ga = grams(a), gb = grams(b);
  if (!ga.size || !gb.size) return 0;
  let hit = 0;
  ga.forEach(g => { if (gb.has(g)) hit++; });
  return hit / Math.min(ga.size, gb.size);
}

export interface Clash { article: Known; kind: 'same' | 'close' }

/** บทความเดิมที่ชนกับคำนี้ ('same' = คำเดียวกัน, 'close' = ใกล้เคียงมาก) */
export function findClash(keyword: string, known: Known[]): Clash | null {
  let best: Clash | null = null;
  let top = 0;
  for (const article of known) {
    const s = Math.max(similarity(keyword, article.keyword || ''), similarity(keyword, article.title));
    if (s >= 0.7 && s > top) { top = s; best = { article, kind: s >= 0.95 ? 'same' : 'close' }; }
  }
  return best;
}
