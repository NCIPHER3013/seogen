// อ่านไฟล์ Queries.csv ที่ export จาก Google Search Console แล้วหาคำที่น่าเขียน/ปรับ
export interface Query { query: string; clicks: number; impressions: number; ctr: number; position: number; reason: string }

function cells(line: string) {
  const out: string[] = [''];
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (quoted && line[i + 1] === '"') { out[out.length - 1] += '"'; i++; }
      else quoted = !quoted;
    } else if (c === ',' && !quoted) out.push('');
    else out[out.length - 1] += c;
  }
  return out;
}

const num = (s = '') => Number(s.replace(/[%,\s]/g, '')) || 0;

/** คอลัมน์ตามลำดับของ Search Console: คำค้น, คลิก, การแสดงผล, CTR, ตำแหน่ง (หัวตารางภาษาอะไรก็ได้) */
export function opportunities(csv: string): Query[] {
  return csv.replace(/^﻿/, '').split(/\r?\n/).slice(1).map(cells)
    .filter(c => c.length >= 5 && c[0].trim())
    .map(([query, clicks, impressions, ctr, position]) => {
      const row = { query: query.trim(), clicks: num(clicks), impressions: num(impressions), ctr: num(ctr), position: num(position), reason: '' };
      if (row.position > 3 && row.position <= 20) row.reason = 'ใกล้หน้าแรก ปรับหรือเขียนเสริมแล้วมีโอกาสขึ้น';
      else if (row.position <= 3 && row.impressions >= 50 && row.ctr < 2) row.reason = 'อันดับดีแต่คนไม่คลิก ลองปรับ title';
      else if (row.position > 20 && row.impressions >= 50) row.reason = 'มีคนค้นแต่อันดับไกล ควรมีบทความเฉพาะ';
      return row;
    })
    .filter(r => r.reason)
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 100);
}
