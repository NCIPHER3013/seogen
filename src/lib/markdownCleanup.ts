// ล้างโครงสร้าง Markdown ที่ AI มักทำพลาด:
//  1) เนื้อหาธรรมดากลายเป็น heading / ตัวหนายาวๆ หรือถูกควบรวมกับ heading (ไม่มีบรรทัดว่างคั่น)
//  2) ข้อความสงวนสิทธิ์/โน้ตทิ้งท้ายบทความที่ไม่ต้องการ
// ฟังก์ชันทั้งหมดเป็น pure function (ทดสอบได้) ไม่แตะบรรทัดที่อยู่ใน code fence

const FENCE = /^\s{0,3}(```|~~~)/;
const ATX = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const HR = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/;
const IMAGE_LINE = /^\s*!\[[^\]]*\]\(/;

// heading ที่ยาวเกินนี้ถือว่าเป็นเนื้อหา ไม่ใช่หัวข้อ
const MAX_SUBHEADING_CHARS = 120;
const MAX_BOLD_PARAGRAPH_CHARS = 110;

/** เช็กว่าข้อความ "ดูเป็นประโยคเนื้อหา" มากกว่าหัวข้อ */
function looksLikeParagraph(text: string): boolean {
  const t = text.replace(/\*\*|__|`/g, '').trim();
  if (t.length > MAX_SUBHEADING_CHARS) return true;
  // มีประโยคจบแล้วขึ้นประโยคใหม่ (". X", "! X", "? X" ตามด้วยตัวอักษร) แปลว่าหลายประโยค
  return /[.!?。]\s+[A-Za-zก-๙]/.test(t) && t.length > 70;
}

/**
 * ทำให้ markdown "ปลอดภัยต่อการ render":
 * - เว้นบรรทัดว่างก่อน/หลัง heading และ --- (กันข้อความถูกตีเป็น setext heading หรือควบรวมกับ heading)
 * - heading ระดับ 2-6 ที่จริงๆ เป็นประโยคเนื้อหา → ลดเป็นย่อหน้าธรรมดา
 * - บรรทัดที่เป็นตัวหนาทั้งบรรทัดและยาวเหมือนย่อหน้า → เอาตัวหนาออก
 * - H1 แรกที่มีข้อความเนื้อหาต่อท้าย "ชื่อเรื่อง" (ถ้าส่ง title มา) → แยกส่วนที่เกินเป็นย่อหน้า
 */
export function normalizeMarkdownStructure(markdown: string, title?: string): string {
  const src = markdown.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inFence = false;
  let seenH1 = false;

  const pushBlank = () => {
    if (out.length && out[out.length - 1].trim() !== '') out.push('');
  };

  for (const rawLine of src) {
    let line = rawLine;

    if (FENCE.test(line)) {
      inFence = !inFence;
      out.push(line);
      continue;
    }
    if (inFence) {
      out.push(line);
      continue;
    }

    const h = line.match(ATX);
    if (h) {
      const depth = h[1].length;
      let text = h[2];

      // H1 แรกที่ยาวผิดปกติ: ถ้าขึ้นต้นด้วย title ที่ให้มา ให้ตัดส่วนเกินออกเป็นย่อหน้า
      if (depth === 1 && !seenH1 && title && text.length > title.length + 15 && text.startsWith(title.trim())) {
        const rest = text.slice(title.trim().length).trim();
        pushBlank();
        out.push(`# ${title.trim()}`);
        out.push('');
        out.push(rest);
        out.push('');
        seenH1 = true;
        continue;
      }
      if (depth === 1) seenH1 = true;

      if (depth >= 2 && looksLikeParagraph(text)) {
        // ไม่ใช่หัวข้อจริง → ย่อหน้าธรรมดา
        pushBlank();
        out.push(text.replace(/^\*\*(.+)\*\*$/, '$1'));
        out.push('');
        continue;
      }
      pushBlank();
      out.push(line);
      out.push('');
      continue;
    }

    if (HR.test(line)) {
      pushBlank();
      out.push('---');
      out.push('');
      continue;
    }

    // ตัวหนาทั้งบรรทัดและยาวเหมือนย่อหน้า → เอา ** ออก (เก็บบรรทัดสั้น เช่น คำถาม FAQ ไว้)
    const boldOnly = line.match(/^\s*\*\*([^*].*?)\*\*\s*$/);
    if (boldOnly && !IMAGE_LINE.test(line) && boldOnly[1].replace(/\*\*/g, '').length > MAX_BOLD_PARAGRAPH_CHARS) {
      line = boldOnly[1];
    }

    out.push(line);
  }

  // ยุบบรรทัดว่างติดกันเกิน 1 บรรทัด และตัดว่างหัวท้าย
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// ย่อหน้าท้ายบทความที่เป็น "ข้อสงวนสิทธิ์/โน้ต" (ตรวจเฉพาะบล็อกท้ายสุด)
const DISCLAIMER_START =
  /^(บทความนี้|ข้อมูลใน|ข้อมูลนี้|ข้อมูลที่|หมายเหตุ|ข้อสงวน|ข้อควรทราบ|คำเตือน|ราคา|this article|the information|information in|disclaimer|note[:：]|please note|prices|prices\b)/i;
const DISCLAIMER_BODY =
  /(ข้อมูลทั่วไป|ข้อมูลเบื้องต้น|เพื่อการศึกษา|เพื่อให้ข้อมูล|เพื่อเป็นข้อมูล|ไม่ใช่(คำแนะนำ|การรับรอง)|โปรดสอบถาม|โปรดตรวจสอบ|ควรปรึกษา|สอบถามผู้จำหน่าย|เปลี่ยนแปลงตาม|อาจเปลี่ยนแปลง|ขอสงวนสิทธิ์|สงวนสิทธิ์|informational purposes|general information|not (a substitute|professional)|consult (a|with)|subject to change|may (change|vary))/i;

function stripWrappers(block: string): string {
  return block
    .split('\n')
    .map(l => l.replace(/^\s*>\s?/, '').trim())
    .join(' ')
    .replace(/^[*_\s]+|[*_\s]+$/g, '')
    .replace(/^(\*\*|__)?(หมายเหตุ|ข้อสงวนสิทธิ์|ข้อควรทราบ|คำเตือน|disclaimer|note)\s*[:：]?\s*(\*\*|__)?\s*/i, '$2: ')
    .trim();
}

/** ลบข้อความสงวนสิทธิ์/โน้ตทิ้งท้ายบทความ (และเส้น --- ที่นำหน้า) ออก */
export function stripTrailingDisclaimer(markdown: string): string {
  let blocks = markdown.replace(/\r\n/g, '\n').trim().split(/\n{2,}/);
  for (let guard = 0; guard < 4 && blocks.length > 1; guard++) {
    const last = blocks[blocks.length - 1].trim();
    if (!last) { blocks.pop(); continue; }
    if (HR.test(last)) { blocks.pop(); continue; }

    const plain = stripWrappers(last);
    const isShort = plain.length <= 450;
    // ต้องดูเป็นโน้ต: ขึ้นต้นด้วยคำเฉพาะ หรืออยู่ในรูป italic/blockquote
    const styledAsNote = /^\s*(>|\*[^*]|_[^_])/.test(last) || /^\s*\*[^*].*\*\s*$/s.test(last);
    if (isShort && DISCLAIMER_BODY.test(plain) && (DISCLAIMER_START.test(plain) || styledAsNote)) {
      blocks.pop();
      continue;
    }
    break;
  }
  // ตัด --- ที่ค้างอยู่ท้ายสุด
  while (blocks.length > 1 && HR.test(blocks[blocks.length - 1].trim())) blocks.pop();
  return blocks.join('\n\n').trim();
}

/** ใช้ทั้งสองอย่างต่อกัน */
export function cleanArticleMarkdown(markdown: string, title?: string): string {
  return normalizeMarkdownStructure(stripTrailingDisclaimer(markdown), title);
}
