// ฝั่งเซิร์ฟเวอร์ของการเจนบทความ: ตอบคำเรียก /api/... ของ articleCore ในโปรเซสเดียวกัน
import { GoogleGenAI } from '@google/genai';
import type { ArticleEnv } from '../src/services/articleCore';
import { isPrivateOrUnsafeUrl } from './urlSafety';

export interface TextSettings {
  text_api_key: string | null;
  text_api_model: string | null;
  text_api_base_url: string | null;
}

export interface Usage {
  tokens: number;
  images: number;
}

export interface EnvDeps {
  settings: () => Promise<TextSettings | null>;
  image: (prompt: string, aspectRatio?: string) => Promise<string>; // base64 jpeg
  store: (bytes: Buffer, contentType: string) => Promise<string>; // public URL
  fetcher?: typeof fetch;
}

// ดึงข้อความจากหน้าเว็บสาธารณะ ตรวจปลายทางทุกครั้งที่ถูกเด้ง กันเด้งเข้าเครือข่ายภายใน
export async function fetchPublic(url: string, fetcher: typeof fetch = fetch): Promise<string> {
  for (let hop = 0; hop < 5; hop++) {
    if (isPrivateOrUnsafeUrl(url)) throw new Error('URL ไม่ปลอดภัยหรือไม่รองรับ');
    const res = await fetcher(url, {
      redirect: 'manual',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CipherTheSeo)' },
      signal: AbortSignal.timeout(15000),
    });
    const next = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
    if (!next) {
      if (!res.ok) throw new Error(`ดึงข้อมูลไม่สำเร็จ (${res.status})`);
      return (await res.text()).slice(0, 2_000_000);
    }
    url = new URL(next, url).toString();
  }
  throw new Error('ปลายทางเด้งหลายชั้นเกินไป');
}

export const htmlToText = (html: string) =>
  html.replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 15000);

async function generateText(prompt: string, deps: EnvDeps, usage: Usage, signal?: AbortSignal | null): Promise<string> {
  const settings = await deps.settings();
  const apiKey = settings?.text_api_key;
  if (!apiKey) throw new Error('ยังไม่ได้ตั้งค่า Text API Key ในหน้าแอดมิน');
  const model = settings!.text_api_model || 'deepseek-v4-flash-260425';
  let base = (settings!.text_api_base_url || '').trim().replace(/\/+$/, '');

  if (!base && model.startsWith('gemini')) {
    const response = await new GoogleGenAI({ apiKey }).models.generateContent({ model, contents: prompt });
    usage.tokens += response.usageMetadata?.totalTokenCount || 0;
    return response.text || '';
  }
  base ||= 'https://ark.ap-southeast.bytepluses.com/api/v3';
  // อ่านแบบ stream เพราะคำตอบยาวใช้หลายนาที ถ้ารอก้อนเดียว fetch จะตัดที่ 5 นาที
  const res = await (deps.fetcher || fetch)(base.endsWith('/chat/completions') ? base : `${base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      stream: true,
      stream_options: { include_usage: true },
      max_tokens: apiKey.startsWith('ark-') ? 16384 : 8192,
    }),
    signal: signal || AbortSignal.timeout(600000),
  });
  if (!res.ok || !res.body) throw new Error(`AI ตอบผิดพลาด (${res.status}) ${(await res.text()).slice(0, 300)}`);

  let text = '';
  let buffer = '';
  const decoder = new TextDecoder();
  for await (const chunk of res.body as any) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.startsWith('data:') || line.includes('[DONE]')) continue;
      let data: any;
      try { data = JSON.parse(line.slice(5)); } catch { continue; }
      if (data.error) throw new Error(data.error.message || String(data.error));
      text += data.choices?.[0]?.delta?.content || '';
      usage.tokens += data.usage?.total_tokens || 0;
    }
  }
  return text;
}

export function createServerEnv(deps: EnvDeps): { env: ArticleEnv; usage: Usage } {
  const usage: Usage = { tokens: 0, images: 0 };
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

  const env: ArticleEnv = {
    async api(path, init) {
      try {
        const body = JSON.parse(String(init.body || '{}'));
        if (path === '/api/fetch-url') return json({ text: htmlToText(await fetchPublic(body.url, deps.fetcher)) });
        // ไม่มี stream บนเซิร์ฟเวอร์ ให้ articleCore ใช้ทางปกติ
        if (path === '/api/gemini/stream-text') return json({ error: 'no stream' }, 404);
        if (body.model === '__GLOBAL_IMAGE__') {
          const data = await deps.image(body.contents, body.config?.aspectRatio);
          usage.images++;
          return json({ candidates: [{ content: { parts: [{ inlineData: { data, mimeType: 'image/jpeg' } }] } }] });
        }
        return json({ text: await generateText(body.contents, deps, usage, init.signal) });
      } catch (e: any) {
        return json({ error: e?.message || 'เกิดข้อผิดพลาด' }, 500);
      }
    },
    async saveImage(dataUri) {
      const [, type, data] = dataUri.match(/^data:([^;]+);base64,(.*)$/s) || [];
      if (!data) throw new Error('ข้อมูลรูปไม่ถูกต้อง');
      return deps.store(Buffer.from(data, 'base64'), type);
    },
  };
  return { env, usage };
}
