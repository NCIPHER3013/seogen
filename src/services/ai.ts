import localforage from 'localforage';
import { apiFetch } from '@/lib/api';
import { uploadDataUriToStorage } from '../lib/storage';
import { cleanArticleMarkdown } from '../lib/markdownCleanup';

async function compressBase64Image(dataUri: string, maxWidth = 900, quality = 0.70): Promise<string> {
  if (typeof window === 'undefined') return dataUri;
  return new Promise((resolve) => {
    if (!dataUri || !dataUri.startsWith('data:image/')) {
      resolve(dataUri);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = dataUri;
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', quality);
          resolve(compressed);
        } else {
          resolve(dataUri);
        }
      } catch (err) {
        console.warn('Compression error during generation:', err);
        resolve(dataUri);
      }
    };
    img.onerror = () => {
      resolve(dataUri);
    };
  });
}

/**
 * ระบบแก้ไขคำผิดไทย (Post-processing) — 3 ชั้น
 * ทำงานหลัง AI สร้างบทความเสร็จแล้ว ไม่กินเวลาเพิ่มระหว่าง generate
 */
function fixThaiTypos(text: string): string {
  // ชั้นที่ 1 — Regex generic: วรรณยุกต์ซ้ำ, พยัญชนะซ้ำ, สระซ้ำ, ๆ ซ้ำ
  text = text.replace(/([่้๊๋ัีึื])\1+/g, '$1');           // วรรณยุกต์ซ้ำ เช่น ่่ ัั ็็
  text = text.replace(/([ก-ฮ])(\1){2,}/g, '$1$1');         // พยัญชนะซ้ำ 3+ ตัว → 2 ตัว (ชื่อย่อย)
  // NOTE: ลบ regex "พยัญชนะซ้ำ 2 ตัว → 1 ตัว" ออก เพราะทำลายคำไทยที่ถูกต้อง
  // เช่น แบบ(บบ) โรงงาน(งง) เกมมือถือ(มม) สมมุติ(มม) กรรม(รร) ชั้นนำ(นน) บันไดดัง(ดด)
  // ภาษาไทยมีคำที่มีพยัญชนะเดียวกันซ้ำ 2 ตัวติดกันโดยชอบธรรม ห้ามตัด
  text = text.replace(/(เกี่ยว)ว+/g, '$1');                // สระซ้ำ เช่น เกี่ยวว → เกี่ยว
  text = text.replace(/(ๆ){2,}/g, 'ๆ');                    // ๆ ซ้ำ
  text = text.replace(/([a-zA-Z])\1{2,}/g, '$1$1');        // อังกฤษซ้ำ 3+ → 2

  // ชั้นที่ 2 — Dictionary คำผิดเฉพาะ (~34 คู่)
  const dict: Array<[RegExp, string]> = [
    // คำทับศัพท์ผิด / สับสนความหมาย
    [/พื้นที่แคง/g, 'พื้นที่แคบ'],
    [/ปั้มจูนเบรก/g, 'ก้ามปูเบรก'],
    [/กลองเบรก/g, 'ดรัมเบรก'],
    [/ของไหมเบรก/g, 'น้ำมันเบรก'],
    [/สะเก็ดรังแก้ว/g, 'สะเก็ดรอยเชื่อม'],
    [/ฆาตกริ่ง/g, 'ฆาตกรเงียบ'],
    [/จานเบรคบุบเสีย/g, 'จานเบรกคด'],
    [/สอดแนมตามกฎหมาย/g, 'ปฏิบัติตามกฎหมาย'],
    [/กระจกเข็นน้ำฝน/g, 'กระจกไล่ฝ้า'],
    [/การประกันตัว(?!\s*(คน|นัก|ผู้))/g, 'การประกันภัย'],
    [/มูลฝอย/g, 'สิ่งสกปรก'],
    // คำสะกดผิดพบบ่อย
    [/ผู้ขับขี้/g, 'ผู้ขับขี่'],
    [/กระทันหัน/g, 'กะทันหัน'],
    [/พนังพิง/g, 'พนักพิง'],
    [/บิดเคี้ยว/g, 'บิดเบี้ยว'],
    [/กระทัดรัด/g, 'กะทัดรัด'],
    // คำแปลผิด / คำประดิษฐ์ขึ้น (hallucination)
    [/ไหครบสุด/g, 'หลังคาป้องกัน'],
    [/สวมงาม/g, 'สวยงาม'],
    [/ทะลักทะลาม/g, 'พังทลาย'],
    [/ยนต์กล/g, 'กลไก'],
    [/ถูกขบวนเคียน/g, 'ถูกล้อเลียน'],
    // ศัพท์เทคนิครถยก — แปลผิด
    [/ส้อมยก/g, 'งา'],
    [/(?<!รถ|ยาน|เครื่อง)ง่าม(?!อก)/g, 'งา'],
    [/เสากระโชง/g, 'เสายก'],
    [/เสากระโดง/g, 'เสายก'],
    [/มุมมองบอด/g, 'จุดบอด'],
    // วลีที่ AI มักเขียนผิด
    [/มุมมองโดยรอบดีกว่า/g, 'มีทัศนวิสัยที่ดี'],
    [/น้ำหมัก(?!\s*(ข้าว|หมัก))/g, 'คราบน้ำ'],
    [/ดีบุก(?!\s*(แร่|จีน|เหมือง))/g, 'สิ่งสกปรก'],
    [/ลมหนาวจัด/g, 'อันตรายร้ายแรง'],
    [/โครงสร้างไฮเดรลิค/g, 'ระบบไฮดรอลิก'],
  ];
  for (const [pattern, replacement] of dict) {
    text = text.replace(pattern, replacement);
  }

  // ชั้นที่ 3 — Inline quick-fix ทีละคำ (ตรวจรอบๆ พยัญชนะซ้ำที่ regex ชั้น 1 อาจพลาด)
  text = text.replace(/(?<=[ก-ฮ])\s+(?=[่้๊๋ัีึื])/g, '');  // เช่น "ก ่" → "ก่"
  text = text.replace(/(?<=[่้๊๋ัีื])\s+(?=[ก-ฮ])/g, '');  // เช่น "่ ก" → "่ก"

  return text;
}

/**
 * AI Proofreading — ส่งบทความกลับให้ AI ตรวจและแก้คำผิด/คำตก
 * รองรับทุกภาษา ใช้ model + API key เดียวกับที่ใช้ generate
 *
 * จุดประสงค์: แก้ปัญหาบาง model (เช่น DeepSeek V4 Flash) ที่มักตัดตัวอักษร
 * ตัวสุดท้ายของคำทิ้ง (เช่น "ออกแบ" → "ออกแบบ") ซึ่ง regex/dictionary จับไม่ได้ทุกกรณี
 *
 * Safety: หากเกิดข้อผิดพลาด หรือผลลัพธ์สั้นผิดปกติ หรือ image placeholder หาย
 * จะคืนค่า text เดิม (graceful fallback) เพื่อไม่ให้บทความเสียหาย
 */
async function proofreadWithAI(
  text: string,
  config: any,
  apiKey: string,
  requestModel: string
): Promise<string> {
  // ข้ามถ้าบทความสั้นเกินไป หรือไม่มี API key
  // (marker '__USE_GLOBAL__' ถือว่ามีค่า ส่วน model server จะ override เอง)
  if (!text || text.length < 50 || !apiKey || !apiKey.trim()) {
    return text;
  }

  const proofreadPrompt = `You are a meticulous proofreader. The text below was generated by an AI model and may contain subtle spelling errors — especially DROPPED or missing characters at the end of words (for example in Thai: "ออกแบ" missing the final "บ", or "หรือาคาร" missing the "อ"), as well as typos and missing spaces between words.

YOUR TASK: Fix ONLY spelling errors, missing characters, dropped letters, and missing spaces between merged words. Keep everything else EXACTLY the same.

STRICT RULES (MUST FOLLOW):
1. Do NOT rewrite, rephrase, reorganize, paraphrase, summarize, or expand the content.
2. Do NOT change the meaning, tone, style, or level of detail.
3. Do NOT modify any Markdown formatting — keep all headings (#, ##), bold (**), italic (*), tables (|), lists (-, 1.), and links intact.
4. Do NOT touch anything inside square brackets such as [GEMINI_IMAGE_PROMPT:...], URLs, code blocks, or HTML tags.
5. Keep the SAME language — do NOT translate.
6. Do NOT add any preface, explanation, notes, or commentary.
7. Output ONLY the corrected text, starting directly with the first word of the article.

Corrected text:`;

  try {
    const abortController = new AbortController();
    const timeout = setTimeout(() => abortController.abort(), 180000); // 3 นาที

    const response = await apiFetch('/api/gemini/generate', {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey
      },
      body: JSON.stringify({
        model: requestModel,
        contents: `${proofreadPrompt}\n\n${text}`,
        // ไม่ส่ง baseUrl เมื่อใช้ global — ให้ server ดึงจาก DB
        config: apiKey === '__USE_GLOBAL__' ? {} : { baseUrl: config.textApiBaseUrl }
      }),
      signal: abortController.signal
    });
    clearTimeout(timeout);

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      console.warn('[Proofread] API failed:', response.status, errData?.error || '', '— returning original text');
      return text;
    }

    const data = await response.json();
    const corrected: string = data.text || data.candidates?.[0]?.content?.parts?.[0]?.text || "";

    // Guard: ถ้าผลลัพธ์ว่าง หรือสั้นผิดปกติ (น้อยกว่าครึ่งหนึ่งของต้นฉบับ) ให้คืนค่าเดิม
    if (!corrected || corrected.trim().length < text.length * 0.5) {
      console.warn('[Proofread] Result too short or empty, returning original');
      return text;
    }

    // Guard: ตรวจสอบว่า image placeholders ยังอยู่ครบ (ไม่ให้ AI ลบรูปทิ้ง)
    const placeholderRegex = /\[GEMINI_IMAGE_PROMPT:[^\]]+\]/g;
    const originalImageCount = (text.match(placeholderRegex) || []).length;
    const correctedImageCount = (corrected.match(placeholderRegex) || []).length;
    if (originalImageCount !== correctedImageCount) {
      console.warn(`[Proofread] Image placeholder count mismatch (${originalImageCount} → ${correctedImageCount}), returning original`);
      return text;
    }

    // ลบ code block wrapper ถ้า AI หุ้มด้วย ```markdown ... ```
    const cleaned = corrected
      .replace(/^```(?:markdown|md)?\s*\n/i, '')
      .replace(/\n```\s*$/i, '')
      .trim();

    console.log('[Proofread] Successfully proofread article');
    return cleaned;
  } catch (err: any) {
    console.warn('[Proofread] Error, returning original:', err.message);
    return text;
  }
}

async function resolvePromptUrls(promptText: string): Promise<string> {
  if (!promptText) return promptText;
  const urlRegex = /(https?:\/\/[^\s<>'"]+)/g;
  const urls = promptText.match(urlRegex);
  if (!urls || urls.length === 0) return promptText;

  const uniqueUrls = Array.from(new Set(urls));
  // ดึงเนื้อหาจากทุก URL พร้อมกัน (parallel)
  const fetchResults = await Promise.all(
    uniqueUrls.map(async (url) => {
      try {
        const response = await apiFetch('/api/fetch-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url })
        });
        if (response.ok) {
          const data = await response.json();
          if (data.text) {
            return `\n\n--- ข้อมูลจากเว็บ ${url} ---\n${data.text}\n--- จบข้อมูลจากเว็บ ---`;
          }
        }
      } catch (e) {
        console.warn("Could not fetch url content:", url, e);
      }
      return '';
    })
  );

  let resolvedText = promptText;
  for (const content of fetchResults) {
    if (content) resolvedText += content;
  }
  return resolvedText;
}

// Concurrency limiter สำหรับรูปภาพ — จำกัดไม่เหนือ 3 รูปพร้อมกัน เพื่อไม่ให้เกิน browser connection limit
const MAX_CONCURRENT_IMAGES = 3;
const imageQueue: Array<{ fn: () => Promise<string>; resolve: (v: string) => void; reject: (e: Error) => void }> = [];
let imageQueueRunning = 0;

function scheduleImage(fn: () => Promise<string>): Promise<string> {
  return new Promise((resolve, reject) => {
    imageQueue.push({ fn, resolve, reject });
    processImageQueue();
  });
}

function processImageQueue() {
  while (imageQueueRunning < MAX_CONCURRENT_IMAGES && imageQueue.length > 0) {
    imageQueueRunning++;
    const item = imageQueue.shift()!;
    item.fn()
      .then(item.resolve)
      .catch(item.reject)
      .finally(() => {
        imageQueueRunning--;
        processImageQueue();
      });
  }
}

// Helper: สร้างรูปภาพเดี่ยว
async function generateSingleImage(
  index: number,
  imagePrompt: string,
  ar: string,
  config: any,
  resolvedImageApiPrompt: string
): Promise<string> {
  // บังคับใช้ global image API Key (admin ตั้งค่า) เสมอ
  const imageGenApiKey = "__USE_GLOBAL__";

  // บังคับให้ prompt เป็นภาษาอังกฤษเท่านั้น + ห้ามมีข้อความ/ตัวอักษรในภาพ
  // เพราะ AI image gen (Seedream/DALL-E) มักเจนข้อความแปลกๆ ถ้า prompt เป็นภาษาอื่น
  const englishOnlyPrompt = imagePrompt
    .replace(/[\u0E00-\u0E7F]/g, ' ') // ลบตัวอักษรไทยออก
    .replace(/\s+/g, ' ')
    .trim();
  const safePrompt = englishOnlyPrompt || imagePrompt;

  const finalImagePrompt = resolvedImageApiPrompt
    ? `Style Instructions: ${resolvedImageApiPrompt}\nSubject: ${safePrompt}\nCRITICAL: No text, no words, no letters, no watermark in the image.`
    : `${safePrompt}\nCRITICAL: No text, no words, no letters, no watermark in the image.`;

  const imageRequestModel = '__GLOBAL_IMAGE__';

  // Retry สูงสุด 4 ครั้ง สำหรับ network errors / 429 / 5xx (backoff เพิ่มขึ้นเรื่อยๆ)
  let lastError: any = null;
  const MAX_ATTEMPTS = 4;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    try {
      const imgAbort = new AbortController();
      // ต้องมากกว่า timeout ฝั่ง server (180 วินาที) ไม่งั้นจะ abort ก่อนแล้ว retry ซ้ำโดยเสียเงินเปล่า
      const imgTimeout = setTimeout(() => imgAbort.abort(), 200000);
      const imageRes = await apiFetch('/api/gemini/generate', {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": imageGenApiKey
        },
        body: JSON.stringify({
          model: imageRequestModel,
          contents: finalImagePrompt,
          // ไม่ส่ง baseUrl — ให้ server ดึงจาก DB
          config: { aspectRatio: ar }
        }),
        signal: imgAbort.signal
      });
      clearTimeout(imgTimeout);

      if (!imageRes.ok) {
        const errorData = await imageRes.json().catch(() => null);
        let errorMessage = errorData?.error || "Image generation failed";
        if (typeof errorMessage === 'string') {
          try {
            const parsed = JSON.parse(errorMessage);
            if (parsed.error && parsed.error.message) errorMessage = parsed.error.message;
          } catch (e) { }
        }
        throw new Error(typeof errorMessage === 'string' ? errorMessage : JSON.stringify(errorMessage));
      }

      const imgData = await imageRes.json();
      let base64 = "";
      let mimeType = "image/png";

      for (const part of imgData.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          base64 = part.inlineData.data;
          mimeType = part.inlineData.mimeType || "image/png";
          break;
        }
      }
      if (base64) {
        let dataUri = `data:${mimeType};base64,${base64}`;
        try {
          dataUri = await compressBase64Image(dataUri, 1440, 0.85);
        } catch (cErr) {
          console.warn("Compression failed", cErr);
        }
        // อัปโหลดขึ้น Supabase Storage ก่อน → บทความเก็บเป็น URL สาธารณะ เปิดได้ทุกเครื่อง
        const publicUrl = await uploadDataUriToStorage(dataUri);
        if (publicUrl) return publicUrl;
        // อัปโหลดไม่ได้ → fallback เก็บในเบราว์เซอร์ (IndexedDB) เหมือนเดิม
        const imageId = `gemini_img_${Date.now()}_${index}`;
        await localforage.setItem(imageId, dataUri);
        return imageId;
      }
      throw new Error("ระบบสร้างรูปภาพสำเร็จแต่ไม่พบข้อมูลภาพ");
    } catch (err: any) {
      lastError = err;
      const msg = err?.message || '';
      // quota หมด / บัญชีมีปัญหา / content filter → retry ไม่ช่วย
      const isFatal = msg.includes('quota') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('403') || msg.includes('overdue') || msg.includes('Forbidden') || msg.includes('content filter');
      if (isFatal) {
        throw err;
      }
      // 429 (rate limit ชั่วคราว) และอื่นๆ → รอแล้วลองใหม่ 429 รอนานกว่า
      if (attempt < MAX_ATTEMPTS - 1) {
        const isRateLimit = msg.includes('429');
        const delayMs = (isRateLimit ? 5000 : 2000) * (attempt + 1);
        console.warn(`[Image ${index}] Attempt ${attempt + 1} failed: ${msg}, retrying in ${delayMs / 1000}s...`);
        await new Promise(r => setTimeout(r, delayMs));
      }
    }
  }
  throw lastError;
}

// Post-processing: กระจายรูปภาพให้สมดุล ถ้า AI กองรูปไว้ท้ายบทความ
// ตรวจจับ: ถ้ารูป 70%+ อยู่ในครึ่งหลังของบทความ → ย้ายไปแทรกหลัง H2 ต่างๆ
function redistributeImages(markdown: string): string {
  const lines = markdown.split('\n');
  const totalLines = lines.length;

  // หาตำแหน่งของรูปภาพทั้งหมด (รูป markdown ที่ไม่ใช่ placeholder)
  const imageIndices: number[] = [];
  lines.forEach((line, idx) => {
    if (line.trim().match(/^!\[.*\]\(.*\)/) && !line.includes('[GEMINI_IMAGE_PROMPT')) {
      imageIndices.push(idx);
    }
  });

  // ถ้ามีรูปน้อยกว่า 2 รูป หรือไม่มี H2 ก็ไม่ต้องกระจาย
  if (imageIndices.length < 2) return markdown;

  // ตรวจสอบว่ารูปกองกันอยู่ท้ายบทความหรือไม่
  // คำนวณตำแหน่งเฉลี่ยของรูป (0-1) — ถ้า > 0.6 แปลว่ากองท้าย
  const avgPosition = imageIndices.reduce((sum, idx) => sum + idx, 0) / (imageIndices.length * totalLines);
  if (avgPosition < 0.6) {
    return markdown; // รูปกระจายอยู่แล้ว ไม่ต้องแก้
  }

  console.log(`[Image Redistribute] พบรูป ${imageIndices.length} รูป กองอยู่ท้าย (avg pos: ${avgPosition.toFixed(2)}) — กำลังกระจายใหม่`);

  // หาตำแหน่ง H2 ทั้งหมด
  const h2Indices: number[] = [];
  lines.forEach((line, idx) => {
    if (line.trim().startsWith('## ') && !line.trim().startsWith('### ')) {
      h2Indices.push(idx);
    }
  });

  if (h2Indices.length === 0) return markdown;

  // ดึงรูปทั้งหมดออกมา (พร้อมบรรทัดว่างติดไปด้วย)
  const images: string[] = [];
  const linesWithoutImages = lines.filter((line, idx) => {
    if (imageIndices.includes(idx)) {
      images.push(line);
      return false;
    }
    return true;
  });

  // กระจายรูปไปยัง H2 ต่างๆ อย่างสม่ำเสมอ
  // ใส่รูปแรกหลัง H2 แรก, รูปที่สองหลัง H2 ตรงกลาง, ฯลฯ
  const h2Positions: number[] = [];
  linesWithoutImages.forEach((line, idx) => {
    if (line.trim().startsWith('## ') && !line.trim().startsWith('### ')) {
      h2Positions.push(idx);
    }
  });

  if (h2Positions.length === 0 || images.length === 0) {
    // fallback: คืน markdown เดิมถ้าไม่มี H2 หลังลบรูป
    return markdown;
  }

  // คำนวณตำแหน่งที่จะแทรกรูป (กระจายตาม H2)
  const insertPositions: number[] = [];
  for (let i = 0; i < images.length; i++) {
    const h2Idx = Math.floor((i * h2Positions.length) / images.length);
    // แทรกหลังเนื้อหา 2-3 บรรทัดของ H2 section
    const insertPos = Math.min(h2Positions[h2Idx] + 3, linesWithoutImages.length);
    insertPositions.push(insertPos);
  }

  // เรียงตำแหน่งจากมากไปน้อย เพื่อให้ splice ไม่กระทบ index อื่น
  const insertions = insertPositions.map((pos, i) => ({ pos, image: images[i] }));
  insertions.sort((a, b) => b.pos - a.pos);

  const result = [...linesWithoutImages];
  for (const { pos, image } of insertions) {
    result.splice(pos, 0, '', image, '');
  }

  return result.join('\n');
}

// Regex ที่ทนทาน — รองรับ marker ที่ AI สร้างผิดรูปแบบหลายแบบ:
//  1. [GEMINI_IMAGE_PROMPT: prompt | 16:9]            ← มาตรฐาน
//  2. [GEMINI_IMAGE_PROMPT: prompt | 16:9)            ← ปิดผิดด้วย )
//  3. [GEMINI_IMAGE_PROMPT: prompt, 16:9] | 16:9)      ← AR ซ้ำ (อยู่ใน prompt + ข้างนอก)
//  4. [GEMINI_IMAGE_PROMPT: prompt, 16:9]             ← AR อยู่ข้างใน prompt อย่างเดียว
// หมายเหตุ: `)` ใช้เป็นตัวปิดได้เฉพาะหลัง "| AR" เท่านั้น — ห้ามให้ `)` ลอยๆ ปิด marker
// ไม่งั้น prompt ที่มีวงเล็บ เช่น "automated guided vehicle (AGV)" จะถูกตัดกลางคัน
const IMAGE_MARKER_REGEX = /\[GEMINI_IMAGE_PROMPT:\s*([\s\S]+?)\s*(?:\|\s*(\d+:\d+)\s*[\]\)]|\])(?:\s*\|\s*\d+:\d+\s*\)?)?/g;

// Parse marker ที่ AI สร้างมา (อาจผิดรูปแบบ) ให้ได้ prompt สะอาด + AR ที่ถูกต้อง
function parseImageMatch(rawPrompt: string, rawAr: string | undefined, fallbackAr: string): { prompt: string; ar: string } {
  let prompt = rawPrompt.trim();
  // ล้าง AR และ `]` ที่ AI อาจใส่ติดมาใน prompt (เช่น "prompt, 16:9]" → "prompt")
  prompt = prompt.replace(/\s*,?\s*\d+:\d+\s*\]?\s*$/i, '').trim();
  prompt = prompt.replace(/\]+$/, '').trim();

  // หา AR — ลำดับความสำคัญ: จาก `|` > จาก prompt ดั้งเดิม > fallback
  let ar = rawAr;
  if (!ar) {
    const arMatch = rawPrompt.match(/(\d+:\d+)\s*\]?\s*$/);
    ar = arMatch?.[1];
  }
  if (!ar || !["1:1", "16:9", "4:3", "3:4", "9:16"].includes(ar)) {
    ar = ["1:1", "16:9", "4:3", "3:4", "9:16"].includes(fallbackAr) ? fallbackAr : "1:1";
  }
  return { prompt, ar };
}

// ท่าเปิดบทความ (intro) — สุ่มให้แต่ละบทความใช้ท่าไม่ซ้ำกัน เพื่อไม่ให้บทนำเหมือนกันเมื่อหัวข้อคล้ายกัน
const INTRO_STYLES: string[] = [
  'Open with a vivid, concrete micro-scene (2-3 sentences) of one specific person in one specific situation related to the topic, then widen out to the topic.',
  'Open with a surprising, specific fact or number about the topic (only if you are confident it is accurate; otherwise use a relatable observation), then explain why it matters.',
  'Open with a common mistake or misconception people hold about the topic, bluntly challenge it, then promise the correct view.',
  'Open with a short, sharp declarative statement (under 12 words) that takes a clear position, then support it in the following sentences.',
  'Open with a brief real-world cost/consequence of getting this topic wrong (time, money, safety, quality), then pivot to what the reader will learn.',
  'Open with a "before vs after" contrast: how things look when handled badly versus handled well, then lead into the article.',
  'Open by naming the exact decision the reader is stuck on, and say what this article will help them decide.',
  'Open with a short analogy or comparison from everyday life that makes the topic instantly understandable, then connect it back.',
  'Open mid-story: start with a brief problem someone ran into, as if continuing a conversation, then introduce the topic.',
  'Open with a direct question that is specific to this keyword (NOT a generic "have you ever wondered"), then answer the gist in one sentence.',
  'Open with a short list-style teaser in prose: name 2-3 things the reader usually overlooks about this topic, then say the article covers them.',
  'Open with a quick history/trend observation specific to this topic in this market, in one or two sentences, then bring it to the present need.',
  'Open with a practical "if you only have 30 seconds" answer to the keyword, then invite the reader to read on for the details.',
  'Open with the reader\'s emotion or frustration around this topic (acknowledge it honestly, without exaggeration), then offer a path forward.',
];

// สับไพ่แล้วแจกทีละใบ — ทำให้หลายบทความที่สร้างต่อเนื่องในเซสชันเดียวกันไม่ได้ท่าซ้ำ (จนกว่าจะครบทุกท่า)
let introStyleDeck: number[] = [];
function pickIntroStyle(): string {
  if (introStyleDeck.length === 0) {
    introStyleDeck = INTRO_STYLES.map((_, i) => i);
    for (let i = introStyleDeck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [introStyleDeck[i], introStyleDeck[j]] = [introStyleDeck[j], introStyleDeck[i]];
    }
  }
  return INTRO_STYLES[introStyleDeck.pop()!];
}

// วลีเปิดสำเร็จรูปที่ห้ามใช้ (ตรวจที่ต้นย่อหน้าแรก)
const BANNED_INTRO_OPENERS = /^(?:\*\*|\*|_)?\s*(?:ในยุค|ในปัจจุบัน|ปัจจุบัน|ในโลก|ในสังคม|ท่ามกลาง|ไม่ว่าคุณ|ไม่ว่าจะ|เคยสงสัย|หลายคน|เมื่อพูดถึง|ในช่วง\S{0,20}ที่|ด้วยความก้าวหน้า|in today|in the (?:ever|digital|modern|world|age|era)|in an era|in a world|have you ever|whether you|when it comes to|are you looking|nowadays)/i;

// หาย่อหน้าบทนำ (ย่อหน้าแรกหลัง H1 ที่ไม่ใช่รูป/หัวข้อ/ลิสต์) คืนช่วงบรรทัด [start, end)
function findIntroRange(lines: string[]): { start: number; end: number } | null {
  let i = lines.findIndex(l => /^#\s/.test(l.trim()));
  i = i === -1 ? 0 : i + 1;
  for (; i < lines.length; i++) {
    const t = lines[i].trim();
    if (!t) continue;
    if (/^(#|!\[|>|\||[-*+]\s|\d+[.)]\s|---|<)/.test(t)) {
      if (/^#{2,}\s/.test(t)) return null; // เจอหัวข้อก่อนมีย่อหน้า → ไม่มีบทนำ
      continue;
    }
    let end = i;
    while (end < lines.length && lines[end].trim()) end++;
    return { start: i, end };
  }
  return null;
}

// บังคับให้บทนำไม่ขึ้นต้นด้วยท่าสำเร็จรูป: ถ้าเจอ → ให้ AI เขียนย่อหน้าบทนำใหม่ด้วยท่าที่สุ่มมา (ลองครั้งเดียว ล้มเหลวก็ใช้ของเดิม)
async function ensureUniqueIntro(markdown: string, keyword: string, introStyle: string, isThai: boolean): Promise<string> {
  try {
    const lines = markdown.split('\n');
    const range = findIntroRange(lines);
    if (!range) return markdown;
    const original = lines.slice(range.start, range.end).join('\n');
    if (!BANNED_INTRO_OPENERS.test(original.trim())) return markdown;

    console.log('[Intro] พบบทนำขึ้นต้นด้วยท่าสำเร็จรูป กำลังเขียนบทนำใหม่');
    const rewritePrompt = `Rewrite ONLY the introduction paragraph below for an SEO article.
Language: ${isThai ? 'Thai' : 'English'}
Primary keyword (must appear naturally in the first 100 words, keep it **bold** once): ${keyword}

REQUIRED intro style: ${introStyle}

STRICT RULES:
- The FIRST WORDS must NOT be any of: ${isThai ? '"ในยุค", "ในปัจจุบัน", "ปัจจุบัน", "ในโลก", "ในสังคม", "ท่ามกลาง", "ไม่ว่าคุณ", "เคยสงสัย", "หลายคน", "เมื่อพูดถึง"' : '"In today", "In the ever", "In the digital age", "Have you ever", "Whether you", "When it comes to", "Nowadays"'}.
- The first sentence must be specific to this keyword and unusable for any other topic.
- Keep the same facts and meaning, do not invent statistics. About 80-150 words, one paragraph.
${isThai ? '- Write every Thai word completely (never drop final characters) and put spaces between sentences.\n' : ''}- Output ONLY the rewritten paragraph. No heading, no quotes, no explanation.

ORIGINAL INTRODUCTION:
${original}`;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 90000);
    const res = await apiFetch('/api/gemini/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': '__USE_GLOBAL__' },
      body: JSON.stringify({ model: '__GLOBAL_TEXT__', contents: rewritePrompt, config: {} }),
      signal: ctrl.signal
    });
    clearTimeout(timer);
    if (!res.ok) return markdown;
    const data = await res.json();
    let rewritten: string = (data.text || data.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
    rewritten = rewritten.replace(/^```(?:markdown|md)?\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim();

    // Guard: ผลลัพธ์ต้องสมเหตุสมผล — ไม่ว่าง, ไม่สั้น/ยาวผิดปกติ, ไม่ใช่หัวข้อ/รูป, ไม่ขึ้นต้นท่าต้องห้ามอีก
    const okLength = rewritten.length >= original.length * 0.4 && rewritten.length <= original.length * 2.5;
    if (!rewritten || !okLength || /^(#|!\[)/.test(rewritten) || BANNED_INTRO_OPENERS.test(rewritten)) {
      console.warn('[Intro] ผลการเขียนบทนำใหม่ไม่ผ่านการตรวจ ใช้บทนำเดิม');
      return markdown;
    }
    lines.splice(range.start, range.end - range.start, '', ...rewritten.split(String.fromCharCode(10)), '');
    return lines.join('\n');
  } catch (e) {
    console.warn('[Intro] rewrite failed, keep original', e);
    return markdown;
  }
}

export async function generateArticle(
  keyword: string,
  title: string | undefined,
  config: {
    language: string;
    tone: string;
    pov: string;
    lengthWords: number;
    audience: string;
    secondaryKeywords: string[];
    copywritingFramework?: string;
    coverToggle: boolean;
    inlineCount: number;
    aspectRatio: string;
    outline?: string[];
    sitemaps?: string[];
    includeLinks?: string[];
    includeSources?: string[];
    excludeSources?: string[];
    targetCountry?: string;
    formality?: string;
    formattingBold?: boolean;
    formattingItalics?: boolean;
    formattingTables?: boolean;
    formattingQuotes?: boolean;
    formattingLists?: boolean;
    headingCase?: string;
    knowledgeMode?: string;
    cta?: string;
    keyTakeaways?: boolean;
    conclusion?: boolean;
    faqs?: boolean;
    articleSize?: string;
    linksPerH2?: number;
    autoExternalLinks?: boolean;
    autoYoutube?: boolean;
    customApiKey?: string;
    customOpenAiApiKey?: string;
    textApiModel?: string;
    textApiBaseUrl?: string;
    textApiPrompt?: string;
    imageApiPrompt?: string;
  },
  onChunk?: (partialText: string, stage: 'text' | 'image' | 'done') => void
): Promise<string> {
  const isThai = config.language === 'thai';
  const width = config.aspectRatio === '1:1' ? 800 : 1280;
  const height = config.aspectRatio === '1:1' ? 800 : 720;

  const [resolvedTextApiPrompt, resolvedImageApiPrompt] = await Promise.all([
    resolvePromptUrls(config.textApiPrompt || ''),
    resolvePromptUrls(config.imageApiPrompt || '')
  ]);

  const introStyle = pickIntroStyle();

  const systemPrompt = `You are an expert SEO article writer. Your task is to write a highly optimized, engaging, and informative article.
Language: ${isThai ? 'Thai' : 'English'}
Target Country: ${config.targetCountry === 'thailand' ? 'Thailand' : 'United States (Default)'}
Tone: ${config.tone}
Formality: ${config.formality || 'Automatic'}
Point of View: ${config.pov === 'first' ? 'First Person (I/We)' : config.pov === 'second' ? 'Second Person (You)' : 'Third Person (He/She/It/They)'}
Target Length: Approximately ${config.lengthWords} words — you MUST write at least ${Math.round(config.lengthWords * 0.85)} words. Do NOT stop early. Expand each section thoroughly.
Target Audience: ${config.audience || 'General public'}
${config.copywritingFramework === 'auto' ? `Copywriting Framework: Analyze the "Title" and "Keywords" to determine the best structure for this topic. You MUST choose and apply ONE of these three frameworks:
1. PAS (Problem-Agitate-Solve) - Use if the topic is about solving a specific pain point or problem.
2. AIDA (Attention-Interest-Desire-Action) - Use if the topic is persuasive, product-driven, or conversion-focused.
3. Standard SEO Structure (Introduction, Main Headings, Subheadings, Conclusion) - Use for general informational, educational, or standard guide content.
Apply the chosen framework organically to the article structure.` : config.copywritingFramework ? `Copywriting Framework: Use the ${config.copywritingFramework} framework to structure the content.` : 'Content Structure: Use a standard SEO-optimized informational structure (Introduction, Main Headings, Subheadings, Conclusion).'}

${resolvedTextApiPrompt ? `CUSTOM USER INSTRUCTIONS FOR TEXT GENERATION (IMPORTANT):
${resolvedTextApiPrompt}\n` : ''}

INTRODUCTION RULES (IMPORTANT — the intro must feel unique to THIS article):
- Intro style for this article: ${introStyle}
- The first sentence must be specific to the keyword "${keyword}" and could NOT be pasted unchanged into an article on a different topic.
- Do NOT start with a generic scene-setting opener. FORBIDDEN opening patterns: ${isThai ? '"ในยุคที่...", "ในปัจจุบัน...", "ในโลกที่...", "ในยุคดิจิทัล...", "ไม่ว่าคุณจะ...", "เคยสงสัยไหมว่า...", "หลายคนอาจ...", "ปัจจุบัน...เป็นที่นิยม", "เมื่อพูดถึง..."' : '"In today\'s fast-paced world", "In the ever-evolving...", "In the digital age", "Have you ever wondered", "Whether you\'re a ... or a ...", "When it comes to...", "Are you looking for..."'}.
- Do NOT reuse stock phrases or the same sentence rhythm that you would use for other articles on similar topics. Vary sentence length and structure.
- Keep the intro concise (about 80-150 words); no filler, and do not just restate the title.

KEYWORD INTEGRATION:
- You MUST naturally weave the "Primary Keyword" and all "Secondary Keywords" into the content.
- Ensure the Primary Keyword appears in the first 100 words and last 100 words.
- Distribute Secondary Keywords throughout the article in relevant sections.

FORMATTING RULES:
- CRITICAL WRITING GUIDELINES: Do NOT hallucinate facts or write nonsensical content. The article must be highly logical, factually correct, and use appropriate, professional terminology. Avoid rambling, repeating points needlessly, or writing "mushy" content.
- NEVER translate English idioms or technical terms literally. Use natural, professional Thai industry jargon. Do NOT invent new words or use archaic terms.
${isThai ? `- CRITICAL THAI SPELLING RULE: You MUST write every Thai word COMPLETELY. Never drop or omit the final character of any Thai word. For example, ALWAYS write "การออกแบบ" (never "การออกแบ"), "หรืออาคาร" (never "หรือาคาร"), "เกมมือถือ" (never "เกมือถือ"), "โรงงาน" (never "โรงาน"). Double-check every word before outputting.
- Always insert a space after words ending in "การ", "การณ์", "ภัย", "บันได" and before the next word or sentence to avoid words merging together.` : ''}

${isThai ? `- For Thai articles, use these Thai labels for standard sections: 
    "Key Takeaways" -> "สรุปประเด็นสำคัญ"
    "Conclusion" -> "บทสรุป"
    "Frequently Asked Questions" -> "คำถามที่พบบ่อย"
    "Table of Contents" -> "สารบัญ"` : ''}
${config.formattingBold !== false ? '- Use **bold** for important keywords and emphasis.' : '- Do not bold text.'}
${config.formattingItalics !== false ? '- Use *italics* for minor emphasis.' : '- Do not italicize text.'}
${config.formattingTables !== false ? '- Include Markdown tables where data could be organized.' : '- Do not use tables.'}
${config.formattingQuotes !== false ? '- Use > blockquotes for tips, quotes, or important notes.' : '- Do not use blockquotes.'}
${config.formattingLists !== false ? '- Use lists (bulleted or numbered) where appropriate.' : '- Avoid using lists.'}
- HEADINGS ARE SHORT TITLES ONLY (max ~80 characters, never a full sentence). NEVER put a paragraph or a long sentence in a heading (#, ##, ###), and never make normal body text bold or heading-styled. All body text MUST be plain paragraphs.
- Always leave a blank line before and after every heading and every horizontal rule (---), and between paragraphs.
- DO NOT add any disclaimer, footnote, note, or sign-off at the end (for example "this article is for general information only", "prices may change", "please consult a specialist"). End the article immediately after its final requested section.
- Headings Case: ${config.headingCase === 'lower' ? 'use lower case for all headings' : config.headingCase === 'sentence' ? 'Use Sentence case for all headings' : 'Use Title Case for all Headings'}

STRUCTURE RULES:
${config.outline && config.outline.length > 0 ? `OUTLINE STRUCTURE (MUST FOLLOW EXACTLY, IN THIS ORDER; "##" = H2 main section, "###" = H3 sub-section under the previous H2):\n${config.outline.map(o => o.startsWith('### ') ? o : `## ${o}`).join('\n')}\n` : ''}
${config.keyTakeaways !== false ? `- Include a "${isThai ? 'สรุปประเด็นสำคัญ' : 'Key Takeaways'}" bulleted list at the beginning (after the H1 and intro).` : ''}
${config.cta ? `- Add a Call-to-Action (CTA) section with an H3 pointing to this URL: ${config.cta}` : ''}
${config.conclusion !== false ? `- Always end with a "${isThai ? 'บทสรุป' : 'Conclusion'}" section as the last H2.` : ''}
${config.faqs !== false ? `- Add a "${isThai ? 'คำถามที่พบบ่อย' : 'Frequently Asked Questions'}" (FAQs) section after the conclusion.` : ''}

${config.includeSources && config.includeSources.length > 0 ? `REFERENCE / KNOWLEDGE TO INCLUDE:
- ${config.includeSources.join('\n- ')}\n` : ''}
${config.excludeSources && config.excludeSources.length > 0 ? `DO NOT MENTION OR USE THESE SOURCES:
- ${config.excludeSources.join('\n- ')}\n` : ''}
${config.includeLinks && config.includeLinks.length > 0 || config.sitemaps && config.sitemaps.length > 0 ? `INTERNAL / EXTERNAL LINKS TO DISTRIBUTE:
${config.sitemaps && config.sitemaps.length > 0 ? `Sitemaps:\n- ${config.sitemaps.join('\n- ')}\n` : ''}${config.includeLinks && config.includeLinks.length > 0 ? `Links to insert naturally:\n- ${config.includeLinks.join('\n- ')}\n` : ''}
Distribute roughly ${config.linksPerH2 ?? 2} links per H2 section.` : ''}

IMAGE INSTRUCTIONS:
CRITICAL IMAGE MARKER RULES (read carefully to avoid errors):
- You MUST NOT use real image URLs. You MUST use the exact placeholder format below.
- The image placeholder format MUST be exactly: ![Alt Text]([GEMINI_IMAGE_PROMPT: <english prompt here> | <aspect-ratio>])
- The aspect-ratio appears ONLY ONCE, AFTER the pipe character, then closing bracket ]
- NEVER write the aspect-ratio inside the prompt text itself
- The marker MUST end with ], NEVER with )
- Correct example: ![Warehouse Forklift]([GEMINI_IMAGE_PROMPT: realistic photo of a forklift in a modern warehouse with shelves | 16:9])
- WRONG (do not do this): ![Alt]([GEMINI_IMAGE_PROMPT: forklift photo, 16:9] | 16:9)
${config.coverToggle ? `- MUST include 1 COVER IMAGE at the very beginning of the article. Copy this template and replace only the <english prompt here> part: ![Cover Image]([GEMINI_IMAGE_PROMPT: <english prompt here> | ${config.aspectRatio}])` : '- Do NOT include a cover image.'}
${config.inlineCount > 0 ? `- MUST insert EXACTLY ${config.inlineCount} INLINE IMAGES distributed EVENLY across the article body.
- TOTAL IMAGES REQUIRED: ${(config.coverToggle ? 1 : 0) + config.inlineCount} images (${config.coverToggle ? '1 Cover Image + ' : ''}${config.inlineCount} Inline Images). Do NOT generate fewer images than requested!
- Place one image under each H2 heading spread throughout the article.
- Use this template for each image (replace only the <english prompt here> part, keep the same aspect-ratio ${config.aspectRatio || '16:9'}): ![Related Alt Text]([GEMINI_IMAGE_PROMPT: <english prompt here> | ${config.aspectRatio || '16:9'}])
- CRITICAL STRICT RULE: The image prompt (<english prompt here>) MUST BE 100% IN ENGLISH. Do NOT use Thai. Seeddream only understands English. If you use Thai, the image will be completely wrong.
- The image prompt must be highly descriptive and relevant to the section content. Do NOT include any text, words, or letters in the generated image.
- CRITICAL: Images MUST be distributed across the article body, NOT grouped together at the end.` : '- Do NOT include inline images.'}
`;

  const userPrompt = `Please write an SEO optimized article.
Primary Keyword: ${keyword}
${title ? `Suggested Title: ${title}` : ''}
${config.secondaryKeywords.length > 0 ? `Secondary Keywords to include: ${config.secondaryKeywords.join(', ')}` : ''}

INTRO REMINDER: Start the introduction with this approach — ${introStyle} Never begin it with "ในยุคที่", "ในปัจจุบัน", "In today's", or any other stock opener.

IMPORTANT: Write at least ${Math.round(config.lengthWords * 0.85)} words. Expand each H2 section thoroughly with detailed explanations, examples, and insights. Do NOT stop early.
Output the article in Markdown format. Use proper heading tags (H1, H2, H3), bullet points where appropriate, and ensure the content flows naturally, provides real value, and is highly optimized. Don't forget to inject the markdown images using the exact custom syntax requested.`;

  try {
    // We are deliberately moving to client-side fetching as requested to support static Netlify deployments.
    // Ensure you configure 'VITE_GEMINI_API_KEY' in your Netlify Environment Variables.
    // บังคับใช้ global API Key ของระบบ (admin ตั้งค่าในหน้า Admin) เสมอ
    // ผู้ใช้ทั่วไปไม่สามารถใช้ API Key ของตัวเองได้อีกต่อไป
    const apiKey: string = "__USE_GLOBAL__";

    // Mask key for debugging
    const maskedKey = '[GLOBAL-ADMIN-KEY]';
    console.log(`[AI API Log] Using API Key: ${maskedKey}`);

    const prompt = `System Instructions: ${systemPrompt}\n\nUser Request: ${userPrompt}`;

    let finalMarkdown = "";
    // เก็บ promise สำหรับรูปภาพที่เริ่ม generate แล้วระหว่าง streaming
    const earlyImagePromises: Map<number, Promise<string>> = new Map();
    const earlyImageMatches: Array<{ prompt: string, ar: string }> = [];
    const imageRegexLive = new RegExp(IMAGE_MARKER_REGEX.source, 'g');
    const detectedImageKeys = new Set<string>(); // track รูปที่ตรวจจับแล้ว ป้องกัน scan ซ้ำ

    try {
      // บังคับ: ส่ง marker '__GLOBAL_TEXT__' ให้ server ดึง model/baseUrl จาก DB เสมอ
      // (ไม่สนค่า textApiModel/baseUrl ที่ค้างอยู่ใน localStorage ของ client)
      const requestModel: string = '__GLOBAL_TEXT__';

      // ลอง streaming ก่อน (เร็วกว่า + เห็นข้อความทันที) ถ้าล้มเหลวจะ fallback ไป non-streaming
      try {
        const textAbort = new AbortController();
        const textTimeout = setTimeout(() => textAbort.abort(), 600000); // 10 นาที (เพิ่มจาก 5 นาที)
        const streamResponse = await apiFetch('/api/gemini/stream-text', {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": apiKey
          },
          body: JSON.stringify({
            model: requestModel,
            contents: prompt,
            // ไม่ส่ง baseUrl เมื่อใช้ global — ให้ server ดึงจาก DB ทั้งหมด
            config: apiKey === '__USE_GLOBAL__' ? {} : { baseUrl: config.textApiBaseUrl }
          }),
          signal: textAbort.signal
        });
        clearTimeout(textTimeout);

        if (streamResponse.ok && streamResponse.body) {
          const reader = streamResponse.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              const trimmed = line.trim();
              if (trimmed.startsWith('data: ')) {
                const data = trimmed.slice(6);
                if (data === '[DONE]') continue;
                try {
                  const parsed = JSON.parse(data);
                  if (parsed.error) {
                    throw new Error(typeof parsed.error === 'string' ? parsed.error : JSON.stringify(parsed.error));
                  }
                  // ตรวจสอบ finish_reason — ถ้าเป็น "length" แปลว่าถูกตัดเพราะ token limit
                  const finishReason = parsed.choices?.[0]?.finish_reason;
                  if (finishReason === 'length') {
                    console.warn('[AI] Stream ถูกตัดเพราะ max_tokens ไม่พอ — บทความอาจไม่สมบูรณ์');
                  }
                  const content = parsed.choices?.[0]?.delta?.content || '';
                  if (content) {
                    finalMarkdown += content;
                    // ตรวจจับ image placeholder ทันทีระหว่าง stream (แค่รูปใหม่เท่านั้น)
                    imageRegexLive.lastIndex = 0;
                    let liveMatch;
                    while ((liveMatch = imageRegexLive.exec(finalMarkdown)) !== null) {
                      const parsed = parseImageMatch(liveMatch[1], liveMatch[2], config.aspectRatio || '1:1');
                      const imageKey = parsed.prompt + '|' + parsed.ar;
                      if (detectedImageKeys.has(imageKey)) continue; // skip รูปที่เคย detect แล้ว
                      detectedImageKeys.add(imageKey);
                      const imgIdx = earlyImageMatches.length;
                      const imgPrompt = parsed.prompt;
                      const ar = parsed.ar;
                      earlyImageMatches.push({ prompt: imgPrompt, ar });
                      // เริ่มสร้างรูปภาพทันที (parallel กับ text stream)
                      earlyImagePromises.set(imgIdx, scheduleImage(() => generateSingleImage(imgIdx, imgPrompt, ar, config, resolvedImageApiPrompt)));
                    }
                    onChunk?.(finalMarkdown, 'text');
                  }
                } catch (e: any) {
                  if (e.message && !e.message.includes('JSON')) throw e;
                }
              }
            }
          }
        } else {
          // Fallback: streaming ล้มเหลว ใช้ non-streaming
          throw new Error('Streaming unavailable, falling back');
        }
      } catch (streamErr: any) {
        if (streamErr.message !== 'Streaming unavailable, falling back') {
          console.warn('[AI] Streaming failed, falling back to non-streaming:', streamErr.message);
        }
        const fallbackAbort = new AbortController();
        const fallbackTimeout = setTimeout(() => fallbackAbort.abort(), 300000); // 5 นาที
        const response = await apiFetch('/api/gemini/generate', {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": apiKey
          },
          body: JSON.stringify({
            model: requestModel,
            contents: prompt,
            config: apiKey === '__USE_GLOBAL__' ? {} : { baseUrl: config.textApiBaseUrl }
          }),
          signal: fallbackAbort.signal
        });
        clearTimeout(fallbackTimeout);

        if (!response.ok) {
          const errorData = await response.json().catch(() => null);
          let errorMessage = errorData?.error || "Failed to generate content";
          if (typeof errorMessage === 'string') {
            try {
              const parsed = JSON.parse(errorMessage);
              if (parsed.error && parsed.error.message) {
                errorMessage = parsed.error.message;
              }
            } catch (e) { }
          }
          throw new Error(typeof errorMessage === 'string' ? errorMessage : JSON.stringify(errorMessage));
        }

        const data = await response.json();
        finalMarkdown = data.text || data.candidates?.[0]?.content?.parts?.[0]?.text || "";
        onChunk?.(finalMarkdown, 'text');
      }

      // Some AI models (like Z.ai) wrap the entire response in a markdown code block
      finalMarkdown = finalMarkdown.replace(/^```(?:markdown|md)?\s*\n/i, '');
      finalMarkdown = finalMarkdown.replace(/\n```\s*$/i, '');
      finalMarkdown = finalMarkdown.trim();

      // บังคับให้บทนำไม่ใช้ท่าสำเร็จรูป (เขียนใหม่เฉพาะย่อหน้าบทนำ ถ้าตรวจพบ)
      // ล้างโครงสร้าง (heading ปลอม/ข้อความควบรวม) และลบข้อสงวนสิทธิ์ท้ายบทความ
      finalMarkdown = cleanArticleMarkdown(finalMarkdown, title);
      finalMarkdown = await ensureUniqueIntro(finalMarkdown, keyword, introStyle, isThai);
      finalMarkdown = cleanArticleMarkdown(finalMarkdown, title);

      // Post-processing: แก้คำผิดไทยหลัง AI สร้างเสร็จ (ไม่กินเวลา generate)
      if (isThai) {
        finalMarkdown = fixThaiTypos(finalMarkdown);
      }

      // NOTE: AI Proofreading ถูกปิดไว้ชั่วคราว
      // เหตุผล: การใช้ model เดียวกันสำหรับ generate + proofread ไม่ได้ผล
      // เพราะ AI ที่ generate คำผิดออกมา จะมองว่าคำผิดนั้น "ถูกต้อง" อีกครั้งตอน proofread
      // หากจะเปิดใช้ ต้องใช้ model อื่นสำหรับ proofreading (เช่น GPT-4o-mini)
      // onChunk?.(finalMarkdown, 'text');
      // finalMarkdown = await proofreadWithAI(finalMarkdown, config, '__USE_GLOBAL__', '__GLOBAL_TEXT__');
      // onChunk?.(finalMarkdown, 'text');
    } catch (restError: any) {
      console.warn("REST API text generation failed:", restError);
      throw restError;
    }

    // Post-processing: แทนที่ image placeholders ด้วยรูปภาพที่สร้างแล้ว
    onChunk?.(finalMarkdown, 'image');
    
    // Check if AI missed generating images and append missing ones
    const expectedImages = config.inlineCount + (config.coverToggle ? 1 : 0);
    const existingMatches = [...finalMarkdown.matchAll(new RegExp(IMAGE_MARKER_REGEX.source, 'g'))];
    if (existingMatches.length < expectedImages) {
      console.warn(`[Image Check] AI generated only ${existingMatches.length} images out of ${expectedImages}. Appending missing placeholders.`);
      let missingCount = expectedImages - existingMatches.length;
      
      const firstImageIndex = finalMarkdown.indexOf('![');
      if (config.coverToggle && missingCount > 0 && (firstImageIndex === -1 || firstImageIndex > 500)) {
        finalMarkdown = `![Cover Image]([GEMINI_IMAGE_PROMPT: ${resolvedImageApiPrompt || `detailed realistic photo about ${keyword}`} | ${config.aspectRatio || '16:9'}])\n\n` + finalMarkdown;
        missingCount--;
      }

      for (let i = 0; i < missingCount; i++) {
        finalMarkdown += `\n\n![Image ${i+1}]([GEMINI_IMAGE_PROMPT: ${resolvedImageApiPrompt || `detailed realistic photo about ${keyword}`} | ${config.aspectRatio || '16:9'}])\n\n`;
      }
    }

    // Force the first image to be at the very top if coverToggle is enabled
    {
      const coverCheckRegex = new RegExp(IMAGE_MARKER_REGEX.source, 'g');
      const coverMatches = [...finalMarkdown.matchAll(coverCheckRegex)];
      if (config.coverToggle && coverMatches.length > 0) {
        const firstImageInner = coverMatches[0][0];
        const escapedInner = firstImageInner.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const fullImageRegex = new RegExp(`!\\[.*?\\]\\(${escapedInner}\\)`);
        const fullMatch = finalMarkdown.match(fullImageRegex);
        
        if (fullMatch) {
          const fullImageString = fullMatch[0];
          const firstImageIndex = finalMarkdown.indexOf(fullImageString);
          if (firstImageIndex > 50) {
            finalMarkdown = finalMarkdown.replace(fullImageString, '').trimStart();
            finalMarkdown = fullImageString + '\n\n' + finalMarkdown;
          }
        }
      }
    }

    // Re-capture matches AFTER cover move to ensure correct ordering
    const imageRegex = new RegExp(IMAGE_MARKER_REGEX.source, 'g');
    const matches = [...finalMarkdown.matchAll(imageRegex)];

    if (matches.length > 0) {
      const imageGenApiKey = "__USE_GLOBAL__";

      if (!imageGenApiKey || imageGenApiKey.trim() === "YOUR_OPENAI_API_KEY") {
        console.warn("No valid API Key provided for image generation, skipping image generation.");
        for (let i = 0; i < matches.length; i++) {
          finalMarkdown = finalMarkdown.replace(matches[i][0], `> *(รูปภาพถูกข้าม: ไม่มี API Key สำหรับสร้างรูปภาพ)*\n\n`);
        }
        return finalMarkdown;
      }

      // Build prompt-based lookup for early image results (streaming phase)
      // เพื่อ match ตาม prompt แทน index ที่อาจเปลี่ยนหลังจัดเรียงใหม่
      const earlyResultsByPrompt = new Map<string, Promise<string>>();
      for (const [idx, promise] of earlyImagePromises.entries()) {
        if (idx < earlyImageMatches.length) {
          const key = earlyImageMatches[idx].prompt.trim().toLowerCase();
          earlyResultsByPrompt.set(key, promise);
        }
      }

      const replacements: string[] = new Array(matches.length);
      const failedImages: Array<{ i: number; prompt: string; ar: string; fatal: boolean }> = [];
      const imagePromises = matches.map(async (match, i) => {
        const parsed = parseImageMatch(match[1], match[2], config.aspectRatio || '1:1');
        const imagePrompt = parsed.prompt;
        const ar = parsed.ar;

        // ลอง reuse จาก early streaming results ตาม prompt
        const promptKey = imagePrompt.trim().toLowerCase();
        if (earlyResultsByPrompt.has(promptKey)) {
          try {
            replacements[i] = await earlyResultsByPrompt.get(promptKey)!;
            earlyResultsByPrompt.delete(promptKey); // ใช้แล้วลบออก ป้องกันซ้ำ
            return;
          } catch (e) {
            // ถ้ารูปที่สร้างไปล้มเหลว สร้างใหม่
          }
        }

        try {
          replacements[i] = await scheduleImage(() => generateSingleImage(i, imagePrompt, ar, config, resolvedImageApiPrompt));
        } catch (err: any) {
          const errorMsg = err?.message || JSON.stringify(err);
          if (errorMsg.includes('429') || errorMsg.includes('quota')) {
            replacements[i] = `> *(รูปภาพถูกข้าม: โควต้าระบบสร้างภาพเต็ม)*`;
          } else {
            replacements[i] = `> *(รูปภาพถูกข้าม: ${errorMsg})*`;
          }
          failedImages.push({ i, prompt: imagePrompt, ar, fatal: /quota|403|Forbidden|overdue|content filter/.test(errorMsg) });
        }
      });

      await Promise.all(imagePromises);

      // รอบสุดท้าย: สร้างซ้ำเฉพาะรูปที่ล้มเหลว (ข้ามพวก quota/403/content filter ที่ลองซ้ำไม่ช่วย)
      // หน้าปก (index 0) มาก่อนเสมอ เพราะเรียงตาม index
      const retryable = failedImages.filter(f => !f.fatal).sort((a, b) => a.i - b.i);
      if (retryable.length > 0) {
        console.warn(`[Image] ${retryable.length} รูปล้มเหลว กำลังลองสร้างซ้ำรอบสุดท้าย`);
        await Promise.all(retryable.map(async (f) => {
          try {
            replacements[f.i] = await scheduleImage(() => generateSingleImage(f.i, f.prompt, f.ar, config, resolvedImageApiPrompt));
          } catch { /* คงข้อความ "ถูกข้าม" เดิมไว้ */ }
        }));
      }

      let i = 0;
      finalMarkdown = finalMarkdown.replace(new RegExp(IMAGE_MARKER_REGEX.source, 'g'), () => replacements[i++]);

      // Post-processing: ถ้ารูปทั้งหมดถูกกองไว้ท้ายบทความ → กระจายใหม่ให้สมดุล
      finalMarkdown = redistributeImages(finalMarkdown);
    }

    return finalMarkdown;
  } catch (error: any) {
    console.error("Generate content error:", error);
    const errorMsg = error.message || 'Unknown error';
    if (errorMsg === "Failed to fetch" || errorMsg.includes("Failed to fetch")) {
      throw new Error("เกิดข้อผิดพลาดในการเชื่อมต่อกับเซิร์ฟเวอร์ (Failed to fetch) - กรุณาลองกดสร้างใหม่อีกครั้ง");
    }
    if (errorMsg.includes('429') || errorMsg.includes('RESOURCE_EXHAUSTED') || errorMsg.includes('quota') || errorMsg.includes('exceeded')) {
      throw new Error(`โควต้า API เต็ม (Rate Limit 429) กรุณาไปที่หน้าตั้งค่าและตรวจสอบ API Key ของคุณ หรือรอสักครู่แล้วลองใหม่`);
    }
    throw new Error(errorMsg);
  }
}


