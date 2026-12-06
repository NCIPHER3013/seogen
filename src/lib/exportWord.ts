// Export บทความ (Markdown) เป็นไฟล์ Word (.docx) พร้อมรูปภาพ และจัดหน้าให้อ่านง่าย
import { marked } from 'marked';

// ภาษาของเอกสาร: ไทย (Word จะได้ไม่เดาภาษาเองแล้วขีดแดงทั้งหน้า)
const LANG = { value: 'th-TH', eastAsia: 'th-TH', bidirectional: 'th-TH' };

/**
 * ล้างอักขระที่มองไม่เห็นซึ่งมักติดมากับข้อความที่ AI สร้าง (zero-width space/joiner, BOM, soft hyphen,
 * ช่องว่างพิเศษ เช่น NBSP, อักขระควบคุม) — อักขระพวกนี้ทำให้ Word ตัดคำ/ตรวจคำสะกดเพี้ยนและขีดแดง
 */
export function cleanText(s: string): string {
  return s
    .replace(/[​-‍⁠﻿­᠎]/g, '')
    .replace(/[     　]/g, ' ')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

const FONT = { ascii: 'Calibri', hAnsi: 'Calibri', cs: 'Tahoma', eastAsia: 'Tahoma' };
const MONO = { ascii: 'Consolas', hAnsi: 'Consolas', cs: 'Consolas', eastAsia: 'Consolas' };
const MAX_IMG_WIDTH_PX = 600; // ~16 ซม. พอดีเนื้อหา A4
const CONTENT_WIDTH_DXA = 9000;

interface InlineStyle { bold?: boolean; italics?: boolean; strike?: boolean; code?: boolean }
interface BlockCtx { quote?: boolean }

const decodeEntities = (s: string) =>
  s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ');

const safeFileName = (title: string) =>
  (title || 'article').replace(/[\\/:*?"<>|\r\n]/g, '').trim().slice(0, 80) || 'article';

type LoadedImage = { data: Uint8Array; width: number; height: number };

// โหลดรูปจาก URL / data URI / key ใน localforage แล้วแปลงเป็น JPEG (รองรับ webp/png ทุกแบบ)
async function loadImage(src: string): Promise<LoadedImage | null> {
  try {
    let url = src;
    if (src.startsWith('gemini_img_')) {
      const localforage = (await import('localforage')).default;
      const stored = await localforage.getItem<string>(src);
      if (!stored) return null;
      url = stored;
    }
    const blob = await (await fetch(url)).blob();
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(1, 1600 / bitmap.width);
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    const out: Blob | null = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.9));
    if (!out) return null;
    return { data: new Uint8Array(await out.arrayBuffer()), width: w, height: h };
  } catch (e) {
    console.warn('[ExportWord] โหลดรูปไม่ได้:', src.slice(0, 80), e);
    return null;
  }
}

export interface ExportOptions {
  /** รูปปก (ถ้ามี และยังไม่อยู่ใน markdown) จะถูกวางไว้ต้นบทความ */
  coverImage?: string;
}

/** สร้างไฟล์ .docx เป็น Blob (แยกจากการดาวน์โหลดเพื่อให้ทดสอบได้) */
export async function buildDocxBlob(title: string, markdown: string, options: ExportOptions = {}): Promise<Blob> {
  const docx = await import('docx');
  const {
    Document, Packer, Paragraph, TextRun, ImageRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell,
    WidthType, BorderStyle, ShadingType, LevelFormat, ExternalHyperlink, Footer, PageNumber,
  } = docx;

  const imageCache = new Map<string, Promise<LoadedImage | null>>();
  const getImage = (src: string) => {
    if (!imageCache.has(src)) imageCache.set(src, loadImage(src));
    return imageCache.get(src)!;
  };

  let orderedInstance = 0;

  const mkRun = (text: string, st: InlineStyle = {}, extra: Record<string, any> = {}) =>
    new TextRun({
      text: cleanText(text),
      noProof: true, // ไม่ให้ Word ขีดเส้นแดงตรวจคำสะกด (ข้อความไทย/ศัพท์เทคนิคจะโดนขีดทั้งหน้า)
      language: LANG,
      bold: st.bold,
      boldComplexScript: st.bold,
      italics: st.italics,
      italicsComplexScript: st.italics,
      strike: st.strike,
      font: st.code ? MONO : undefined,
      shading: st.code ? { type: ShadingType.CLEAR, fill: 'F1F5F9', color: 'auto' } : undefined,
      ...extra,
    });

  const imageRun = async (src: string, alt: string) => {
    const img = await getImage(src);
    if (!img) return mkRun(`[รูปภาพ${alt ? ': ' + alt : ''}]`, { italics: true }, { color: '94A3B8' });
    const width = Math.min(MAX_IMG_WIDTH_PX, img.width);
    const height = Math.round((img.height * width) / img.width);
    return new ImageRun({
      type: 'jpg',
      data: img.data,
      transformation: { width, height },
      altText: { title: alt || 'image', description: alt || 'image', name: alt || 'image' },
    });
  };

  const inline = async (tokens: any[] | undefined, st: InlineStyle = {}): Promise<any[]> => {
    const out: any[] = [];
    for (const t of tokens || []) {
      switch (t.type) {
        case 'text':
        case 'escape':
          if (t.tokens?.length) out.push(...(await inline(t.tokens, st)));
          else out.push(mkRun(decodeEntities(t.text ?? ''), st));
          break;
        case 'strong': out.push(...(await inline(t.tokens, { ...st, bold: true }))); break;
        case 'em': out.push(...(await inline(t.tokens, { ...st, italics: true }))); break;
        case 'del': out.push(...(await inline(t.tokens, { ...st, strike: true }))); break;
        case 'codespan': out.push(mkRun(decodeEntities(t.text ?? ''), { ...st, code: true })); break;
        case 'br': out.push(new TextRun({ break: 1 })); break;
        case 'link': {
          const kids = await inline(t.tokens, st);
          if (/^(https?:|mailto:)/i.test(t.href || '')) {
            // ลิงก์: ย้อมสีน้ำเงิน + ขีดเส้นใต้
            const linkRuns = (t.tokens?.length ? t.tokens : [{ type: 'text', text: t.href }])
              .map((k: any) => mkRun(decodeEntities(k.text ?? k.raw ?? ''), st, { color: '2563EB', underline: {} }));
            out.push(new ExternalHyperlink({ link: t.href, children: linkRuns }));
          } else {
            out.push(...kids);
          }
          break;
        }
        case 'image': out.push(await imageRun(t.href, decodeEntities(t.text || ''))); break;
        case 'html':
          if (/<br\s*\/?>/i.test(t.text || t.raw || '')) out.push(new TextRun({ break: 1 }));
          break;
        default:
          if (t.raw) out.push(mkRun(decodeEntities(t.raw), st));
      }
    }
    return out;
  };

  const mkPara = (children: any[], ctx: BlockCtx, extra: Record<string, any> = {}) =>
    new Paragraph({
      children,
      spacing: { after: 160, line: 340 },
      ...(ctx.quote
        ? {
            indent: { left: 400 },
            border: { left: { style: BorderStyle.SINGLE, size: 18, color: '10B981', space: 10 } },
            shading: { type: ShadingType.CLEAR, fill: 'F0FDF4', color: 'auto' },
          }
        : {}),
      ...extra,
    });

  const isImageOnly = (tokens: any[] | undefined) =>
    !!tokens?.length && tokens.every(t => t.type === 'image' || (t.type === 'text' && !(t.text || '').trim()));

  const blocks = async (tokens: any[], ctx: BlockCtx = {}): Promise<any[]> => {
    const out: any[] = [];
    for (const t of tokens) {
      switch (t.type) {
        case 'heading': {
          const level = [
            HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3,
            HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6,
          ][Math.min(Math.max(t.depth, 1), 6) - 1];
          out.push(new Paragraph({ heading: level, children: await inline(t.tokens), keepNext: true }));
          break;
        }
        case 'paragraph':
        case 'text': {
          const kids = await inline(t.tokens ?? [{ type: 'text', text: t.text }]);
          if (!kids.length) break;
          out.push(
            isImageOnly(t.tokens)
              ? mkPara(kids, ctx, { alignment: AlignmentType.CENTER, spacing: { before: 120, after: 240 } })
              : mkPara(kids, ctx)
          );
          break;
        }
        case 'list': {
          out.push(...(await listBlocks(t, 0, ctx)));
          break;
        }
        case 'blockquote':
          out.push(...(await blocks(t.tokens, { quote: true })));
          break;
        case 'code': {
          const lines = String(t.text ?? '').split('\n');
          lines.forEach(line =>
            out.push(
              new Paragraph({
                children: [mkRun(line || ' ', { code: false }, { font: MONO, size: 20, sizeComplexScript: 20 })],
                shading: { type: ShadingType.CLEAR, fill: 'F1F5F9', color: 'auto' },
                spacing: { after: 0, line: 280 },
                indent: { left: 200 },
              })
            )
          );
          out.push(new Paragraph({ children: [], spacing: { after: 120 } }));
          break;
        }
        case 'table': {
          const cols = t.header.length || 1;
          const colW = Math.floor(CONTENT_WIDTH_DXA / cols);
          const border = { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' };
          const mkCell = async (cell: any, header: boolean, align?: string | null) =>
            new TableCell({
              width: { size: colW, type: WidthType.DXA },
              margins: { top: 80, bottom: 80, left: 120, right: 120 },
              shading: header ? { type: ShadingType.CLEAR, fill: 'ECFDF5', color: 'auto' } : undefined,
              children: [
                new Paragraph({
                  alignment: align === 'center' ? AlignmentType.CENTER : align === 'right' ? AlignmentType.RIGHT : AlignmentType.LEFT,
                  spacing: { after: 0, line: 300 },
                  children: await inline(cell.tokens, header ? { bold: true } : {}),
                }),
              ],
            });
          const rows = [
            new TableRow({
              tableHeader: true,
              cantSplit: true,
              children: await Promise.all(t.header.map((c: any, i: number) => mkCell(c, true, t.align?.[i]))),
            }),
            ...(await Promise.all(
              t.rows.map(async (r: any[]) =>
                new TableRow({ cantSplit: true, children: await Promise.all(r.map((c, i) => mkCell(c, false, t.align?.[i]))) })
              )
            )),
          ];
          out.push(
            new Table({
              width: { size: CONTENT_WIDTH_DXA, type: WidthType.DXA },
              columnWidths: Array(cols).fill(colW),
              borders: {
                top: border, bottom: border, left: border, right: border,
                insideHorizontal: border, insideVertical: border,
              },
              rows,
            })
          );
          out.push(new Paragraph({ children: [], spacing: { after: 160 } }));
          break;
        }
        case 'hr':
          out.push(
            new Paragraph({
              children: [],
              spacing: { before: 120, after: 120 },
              border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'E2E8F0', space: 1 } },
            })
          );
          break;
        case 'html': {
          const text = decodeEntities(String(t.text || t.raw || '').replace(/<[^>]+>/g, '')).trim();
          if (text) out.push(mkPara([mkRun(text)], ctx));
          break;
        }
        default:
          break; // space ฯลฯ
      }
    }
    return out;
  };

  const listBlocks = async (list: any, level: number, ctx: BlockCtx): Promise<any[]> => {
    const out: any[] = [];
    const instance = list.ordered ? ++orderedInstance : 0;
    for (const item of list.items) {
      const inlineTokens: any[] = [];
      const nested: any[] = [];
      for (const k of item.tokens || []) {
        if (k.type === 'list') nested.push(k);
        else if (k.type === 'text' || k.type === 'paragraph') {
          if (inlineTokens.length) inlineTokens.push({ type: 'br' });
          inlineTokens.push(...(k.tokens ?? [{ type: 'text', text: k.text }]));
        }
      }
      const runs = await inline(inlineTokens);
      out.push(
        new Paragraph({
          children: runs.length ? runs : [mkRun(' ')],
          numbering: list.ordered
            ? { reference: 'ordered-list', level: Math.min(level, 2), instance }
            : { reference: 'bullet-list', level: Math.min(level, 2) },
          spacing: { after: 100, line: 340 },
        })
      );
      for (const n of nested) out.push(...(await listBlocks(n, level + 1, ctx)));
    }
    out.push(new Paragraph({ children: [], spacing: { after: 60 } }));
    return out;
  };

  // ---- เตรียมเนื้อหา ----
  let md = markdown || '';
  const cover = options.coverImage;
  if (cover && !md.includes(cover)) md = `![Cover Image](${cover})\n\n${md}`;

  const tokens = marked.lexer(md);
  const hasH1 = tokens.some((t: any) => t.type === 'heading' && t.depth === 1);
  const body = await blocks(tokens as any[]);
  if (!hasH1 && title) {
    body.unshift(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: cleanText(title), noProof: true, language: LANG })] }));
  }

  const bulletLevels = ['•', '◦', '▪'].map((text, level) => ({
    level,
    format: LevelFormat.BULLET,
    text,
    alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 540 + level * 360, hanging: 270 } } },
  }));
  const orderedLevels = [LevelFormat.DECIMAL, LevelFormat.LOWER_LETTER, LevelFormat.LOWER_ROMAN].map((format, level) => ({
    level,
    format,
    text: `%${level + 1}.`,
    alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 540 + level * 360, hanging: 360 } } },
  }));

  const headingStyle = (size: number, color: string, before: number, after: number) => ({
    run: { font: FONT, size, sizeComplexScript: size, bold: true, boldComplexScript: true, color },
    paragraph: { spacing: { before, after, line: 320 } },
  });

  const doc = new Document({
    creator: 'SEOGen',
    title: title || 'article',
    styles: {
      default: {
        document: {
          run: { font: FONT, size: 22, sizeComplexScript: 22, color: '1E293B', noProof: true, language: LANG },
          paragraph: { spacing: { line: 340 } },
        },
        heading1: headingStyle(44, '0F172A', 0, 280),
        heading2: headingStyle(34, '0F766E', 400, 160),
        heading3: headingStyle(28, '1E293B', 280, 120),
        heading4: headingStyle(24, '334155', 200, 100),
        heading5: headingStyle(22, '334155', 160, 80),
        heading6: headingStyle(22, '475569', 160, 80),
      },
    },
    numbering: {
      config: [
        { reference: 'bullet-list', levels: bulletLevels },
        { reference: 'ordered-list', levels: orderedLevels },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4
            margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ children: [PageNumber.CURRENT], color: '94A3B8', size: 18 })],
              }),
            ],
          }),
        },
        children: body,
      },
    ],
  });

  return Packer.toBlob(doc);
}

export async function exportArticleToWord(title: string, markdown: string, options: ExportOptions = {}): Promise<void> {
  const blob = await buildDocxBlob(title, markdown, options);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeFileName(title)}.docx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
