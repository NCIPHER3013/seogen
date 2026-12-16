// แปลงโค้ด Mermaid mindmap ที่ AI ส่งมาเป็นโครงต้นไม้ เพื่อวาดผังเอง (ผลที่บันทึกไว้แล้วใช้ได้เลย)
export interface MindBranch {
  label: string;
  leaves: string[];
}

export interface MindMapData {
  root: string;
  branches: MindBranch[];
}

/** ตัดรูปทรงของ Mermaid ออก เช่น root((ชื่อ)) · node1[คำ] · (คำ) · {{คำ}} */
function nodeText(raw: string): string {
  const shaped = raw.match(/^[A-Za-z0-9_-]*\s*(?:\(\(|\{\{|\)\)|\[|\(|\))(.*?)(?:\)\)|\}\}|\(\(|\]|\)|\()$/);
  return (shaped ? shaped[1] : raw).replace(/^["'`]+|["'`]+$/g, '').trim();
}

/** คืน null ถ้ายังอ่านเป็นผังไม่ได้ (เช่น ระหว่างที่ข้อความยังมาไม่ครบ) */
export function parseMindmap(markdown: string): MindMapData | null {
  const lines = markdown.split('\n');
  const start = lines.findIndex(l => l.trim() === 'mindmap');
  if (start < 0) return null;

  let root = '';
  let rootIndent = -1;
  let branchIndent = -1;
  const branches: MindBranch[] = [];

  for (const line of lines.slice(start + 1)) {
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) break;
    if (!trimmed || trimmed.startsWith('::') || trimmed.startsWith('%%')) continue;
    const indent = line.length - line.trimStart().length;
    const text = nodeText(trimmed);
    if (!text || /^\.{3}/.test(text)) continue;

    if (rootIndent < 0) {
      root = text;
      rootIndent = indent;
      continue;
    }
    if (branchIndent < 0 && indent > rootIndent) branchIndent = indent;
    if (indent <= branchIndent) {
      branches.push({ label: text, leaves: [] });
    } else {
      const branch = branches[branches.length - 1];
      if (branch && !branch.leaves.includes(text)) branch.leaves.push(text);
    }
  }

  const filled = branches.filter(b => b.leaves.length > 0);
  return root && filled.length > 0 ? { root, branches: filled } : null;
}

// ---------- จับคู่ชื่อบทความกับคีย์เวิร์ดในผัง ----------
const compact = (text: string) =>
  text.toLowerCase().replace(/\u0e4d\u0e32/g, '\u0e33').replace(/[^\p{L}\p{M}\p{N}]/gu, '');

const bigrams = (text: string) => {
  const t = compact(text);
  return new Set(Array.from({ length: Math.max(0, t.length - 1) }, (_, i) => t.slice(i, i + 2)));
};

const MIN_SCORE = 0.45;

/**
 * AI เขียนคำในผังกับชื่อบทความแยกกัน คำจึงไม่ตรงกันเป๊ะ จับคู่จากความคล้ายของตัวอักษร
 * โดยให้น้ำหนักส่วนที่ซ้ำกันทุกคำ (เช่น ชื่อบริการ) น้อย · ชื่อที่ไม่เข้าคำไหนเลยอยู่ใน others
 */
export function assignTitles<T extends { title: string; keyword: string; related?: string[] }>(
  map: MindMapData,
  titles: T[],
): { byLeaf: Map<string, T[]>; others: T[] } {
  const leaves = map.branches.flatMap(b => b.leaves).map(text => ({ text, grams: bigrams(text) }));
  const items = titles.map(item => ({
    item,
    keywords: (item.related?.length ? item.related : [item.keyword]).map(k => ({ text: compact(k), grams: bigrams(k) })),
    title: bigrams(item.title),
  }));

  const docs = [...leaves.map(l => l.grams), ...items.flatMap(i => i.keywords.map(k => k.grams))];
  const df = new Map<string, number>();
  docs.forEach(d => d.forEach(g => df.set(g, (df.get(g) || 0) + 1)));
  const weight = (g: string) => Math.log((docs.length + 1) / ((df.get(g) || 0) + 1)) + 0.15;
  const total = (set: Set<string>) => [...set].reduce((sum, g) => sum + weight(g), 0);
  const shared = (a: Set<string>, b: Set<string>) => total(new Set([...a].filter(g => b.has(g))));

  const byLeaf = new Map<string, T[]>();
  const others: T[] = [];
  for (const { item, keywords, title } of items) {
    let best = '';
    let bestScore = 0;
    for (const leaf of leaves) {
      const size = total(leaf.grams);
      if (!size) continue;
      const exact = keywords.some(k => k.text === compact(leaf.text));
      const near = Math.max(0, ...keywords.map(k => (2 * shared(leaf.grams, k.grams)) / (size + total(k.grams))));
      const inTitle = shared(leaf.grams, title) / size;
      // คะแนนรองจากชื่อใช้ตัดสินตอนคีย์เวิร์ดคล้ายเท่ากัน
      const score = (exact ? 2 : Math.max(near, inTitle * 0.85)) + inTitle * 0.05;
      if (score > bestScore) {
        best = leaf.text;
        bestScore = score;
      }
    }
    if (bestScore >= MIN_SCORE) byLeaf.set(best, [...(byLeaf.get(best) || []), item]);
    else others.push(item);
  }
  return { byLeaf, others };
}
