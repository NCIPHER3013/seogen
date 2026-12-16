// คะแนน SEO แบบกฎ ไม่เรียก AI
export interface Check { label: string; ok: boolean; hint: string }

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');

export function seoChecks(title: string, markdown: string, keyword: string, siteHosts: string[] = [], hasCover = false): Check[] {
  const key = norm(keyword || '');
  const body = markdown.replace(/!\[[^\]]*\]\([^)]*\)/g, '');
  const plain = body.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[#*_>|`-]/g, '');
  const first = plain.split(/\n+/).map(l => l.trim()).find(l => l.length > 60) || '';
  const h2 = (markdown.match(/^##\s+.+$/gm) || []);
  const links = [...markdown.matchAll(/(?<!!)\[[^\]]+\]\((https?:\/\/[^)\s]+)\)/g)].map(m => m[1]);
  const internal = links.filter(u => siteHosts.some(h => u.includes(`//${h}`)));
  const images = [...markdown.matchAll(/!\[([^\]]*)\]\([^)]*\)/g)];
  // ภาษาไทยไม่เว้นวรรคระหว่างคำ จึงนับเป็นตัวอักษร
  const length = plain.replace(/\s+/g, '').length;

  return [
    { label: 'ชื่อบทความมีคีย์เวิร์ด', ok: !!key && norm(title).includes(key), hint: 'ใส่คีย์เวิร์ดในชื่อ ยิ่งอยู่ต้นๆ ยิ่งดี' },
    { label: 'ชื่อบทความไม่ยาวเกิน 70 ตัวอักษร', ok: title.length > 0 && title.length <= 70, hint: `ตอนนี้ ${title.length} ตัว Google จะตัดส่วนเกิน` },
    { label: 'ย่อหน้าแรกมีคีย์เวิร์ด', ok: !!key && norm(first).includes(key), hint: 'ใส่คีย์เวิร์ดในย่อหน้าแรก' },
    { label: 'เนื้อหายาวพอ', ok: length >= 2500, hint: `ตอนนี้ ${length.toLocaleString()} ตัวอักษร ควรเกิน 2,500` },
    { label: 'มีหัวข้อ H2 อย่างน้อย 3 หัวข้อ', ok: h2.length >= 3, hint: `ตอนนี้มี ${h2.length} หัวข้อ` },
    { label: 'มีหัวข้อที่มีคีย์เวิร์ด', ok: !!key && h2.some(h => norm(h).includes(key)), hint: 'ใส่คีย์เวิร์ดในหัวข้อ H2 สักหนึ่งหัวข้อ' },
    { label: 'มีลิงก์ภายในเว็บ', ok: internal.length > 0, hint: 'ใช้แท็บ "ลิงก์ภายใน"' },
    { label: 'มีรูปภาพ', ok: hasCover || images.length > 0, hint: 'เพิ่มรูปปกหรือรูปในเนื้อหา' },
    { label: 'รูปทุกรูปมีคำอธิบาย (alt)', ok: images.every(i => i[1].trim().length > 3), hint: 'ใส่คำอธิบายให้รูปที่ยังไม่มี' },
  ];
}

export const seoScore = (checks: Check[]) => Math.round(checks.filter(c => c.ok).length / checks.length * 100);

/** แบ่งบทความตามหัวข้อ ต่อกลับด้วย join('') ได้ต้นฉบับเดิมเป๊ะ */
export function splitSections(markdown: string) {
  return markdown.split(/(?=^#{2,3}\s)/m).filter(Boolean).map(text => ({
    text,
    heading: text.match(/^#{2,3}\s+(.+)/)?.[1].replace(/\*/g, '') || 'บทนำ',
  }));
}
