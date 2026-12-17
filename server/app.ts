// API routes ที่ใช้ร่วมกันระหว่าง Node (server.ts) และ Cloudflare Workers (worker/index.ts)
// ห้าม import โมดูลที่รันบน Workers ไม่ได้ (sharp, vite) ในไฟล์นี้
import { GoogleGenAI } from "@google/genai";
import express from "express";
import cors from "cors";
import https from "https";
import { createClient } from "@supabase/supabase-js";
import { isPrivateOrUnsafeUrl } from "./urlSafety";
import { registerKeywordRoutes } from "./keywordSuggest";
import { registerWordPressRoutes } from "./wordpressRoutes";
import { createAutoblog } from "./autoblog";
import { createTools } from "./tools";
import { createServerEnv } from "./articleEnv";

export type CropWatermark = (buf: Buffer) => Promise<Buffer>;

// สัดส่วนขอบล่างที่ตัดทิ้ง (เทียบกับด้านสั้นของภาพ) เพื่อลบลายน้ำของ Seedream
export function watermarkCropPx(width: number, height: number): number {
  if (!width || !height) return 0;
  const cropPx = Math.ceil(Math.min(width, height) * 0.105);
  return height - cropPx < 256 ? 0 : cropPx; // กันภาพเล็กผิดปกติ
}

export function createApiApp({ cropWatermark, shrinkImage }: {
  cropWatermark: CropWatermark;
  /** ย่อรูปก่อนอัปโหลด สำหรับงานที่เจนบนเซิร์ฟเวอร์ */
  shrinkImage?: CropWatermark;
}) {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  // DB connection สำหรับ admin (bypass RLS) ผ่าน REST API (หลีกเลี่ยงปัญหา IPv4 Timeout บน Netlify/AWS Lambda)
  const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
  const supabaseServiceKey = process.env.SUPABASE_SECRET_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
  const supabaseAdmin = supabaseUrl && supabaseServiceKey ? createClient(supabaseUrl, supabaseServiceKey, {
    // ฝั่ง server ไม่ต้องเก็บ session และ Workers ห้ามตั้ง timer ตอนเริ่มระบบ
    auth: { persistSession: false, autoRefreshToken: false },
  }) : null;



  // ===== การยืนยันตัวตน =====
  // ทุก /api/* ต้องแนบ "Authorization: Bearer <Supabase access token>"
  // แอดมินดูจาก app_metadata.role (ผู้ใช้แก้เองไม่ได้) หรืออีเมลใน env ADMIN_EMAILS (คั่นด้วย ,)
  // ห้ามใช้ user_metadata ตัดสินสิทธิ์ เพราะผู้ใช้แก้ผ่าน supabase.auth.updateUser() ได้เอง
  const adminEmails = (process.env.ADMIN_EMAILS || '')
    .split(',').map(e => e.trim().toLowerCase()).filter(Boolean);

  const isAdminUser = (user: any): boolean =>
    user?.app_metadata?.role === 'admin' ||
    (!!user?.email && adminEmails.includes(String(user.email).toLowerCase()));

  async function requireUser(req: any, res: any, next: any) {
    try {
      if (!supabaseAdmin) return res.status(500).json({ error: 'DB not configured' });
      const header = String(req.headers.authorization || '');
      const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
      if (!token) return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ' });
      const { data, error } = await supabaseAdmin.auth.getUser(token);
      if (error || !data?.user) return res.status(401).json({ error: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่' });
      req.user = data.user;
      next();
    } catch (e: any) {
      res.status(401).json({ error: 'ตรวจสอบตัวตนไม่สำเร็จ' });
    }
  }

  function requireAdmin(req: any, res: any, next: any) {
    if (!isAdminUser(req.user)) return res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบ' });
    next();
  }

  // จำกัดจำนวนคำขอต่อผู้ใช้ (นับในหน่วยความจำของแต่ละ instance — กันการยิงรัวขั้นพื้นฐาน)
  function rateLimit(max: number, windowMs: number) {
    const hits = new Map<string, { count: number; reset: number }>();
    return (req: any, res: any, next: any) => {
      const key = req.user?.id || req.ip || 'anon';
      const now = Date.now();
      const entry = hits.get(key);
      if (!entry || entry.reset < now) {
        hits.set(key, { count: 1, reset: now + windowMs });
        if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
        return next();
      }
      if (++entry.count > max) {
        res.setHeader('Retry-After', String(Math.ceil((entry.reset - now) / 1000)));
        return res.status(429).json({ error: 'ส่งคำขอถี่เกินไป กรุณารอสักครู่แล้วลองใหม่' });
      }
      next();
    };
  }

  // ทุก route ใต้ /api ต้องล็อกอิน · /api/admin ต้องเป็นแอดมินด้วย · route AI จำกัดอัตรา
  app.use('/api', requireUser);
  app.use('/api/admin', requireAdmin);
  const aiLimit = rateLimit(300, 10 * 60 * 1000);
  app.use(['/api/gemini', '/api/proxy', '/api/fetch-url'], aiLimit);

  // คำค้นจริงจาก Google สำหรับ Topical Map
  app.use('/api/keywords', rateLimit(40, 10 * 60 * 1000));
  registerKeywordRoutes(app);

  // WordPress: จัดการเว็บไซต์และเผยแพร่
  app.use(['/api/sites', '/api/wp'], rateLimit(60, 10 * 60 * 1000));
  const wordpress = registerWordPressRoutes(app, supabaseAdmin, { credKey: process.env.WP_CRED_KEY || '' });

  // Autoblog: ต้องมี secret key เพราะตัวรันงานทำงานโดยไม่มีผู้ใช้ล็อกอินอยู่
  if (supabaseAdmin && process.env.SUPABASE_SECRET_KEY) {
    const makeEnv = () => createServerEnv({
        settings: () => getGlobalAISettings(),
        image: (prompt, aspectRatio) => generateImageWithLLMGateway(prompt, aspectRatio),
        store: async (bytes, contentType) => {
          const small = shrinkImage ? await shrinkImage(bytes) : bytes;
          const name = `articles/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.jpg`;
          const bucket = supabaseAdmin.storage.from('images');
          const { error } = await bucket.upload(name, small, { cacheControl: '31536000', contentType: small === bytes ? contentType : 'image/jpeg' });
          if (error) throw new Error(`อัปโหลดรูปไม่สำเร็จ: ${error.message}`);
          return bucket.getPublicUrl(name).data.publicUrl;
        },
    });
    const tools = createTools({ db: supabaseAdmin, findSite: wordpress.findSite, connectionFor: wordpress.connectionFor, makeEnv });
    app.use('/api/tools', rateLimit(60, 10 * 60 * 1000));
    tools.register(app);
    const autoblog = createAutoblog({
      db: supabaseAdmin, publish: wordpress.publishArticle, makeEnv,
      addLinks: async (userId, siteId, markdown, keyword) => (await tools.addLinks(userId, siteId, markdown, keyword)).markdown,
      writeMeta: tools.writeMeta,
    });
    app.use('/api/autoblog', rateLimit(120, 10 * 60 * 1000));
    autoblog.register(app);
    app.locals.autoblogTick = autoblog.tick;
  }

  // ข้อมูลผู้ใช้ปัจจุบัน (หน้าเว็บใช้ตัดสินว่าแสดงเมนูแอดมินไหม)
  app.get('/api/me', (req: any, res) => {
    res.json({ id: req.user.id, email: req.user.email, isAdmin: isAdminUser(req.user) });
  });

  // ใช้ https module โดยตรงเพื่อหลีกเลี่ยง Headers Timeout Error ของ Node.js native fetch
  function fetchHttpsJson(url: string, body: string, headers: Record<string, string>, timeoutMs = 600000): Promise<{ status: number; data: any }> {
    return new Promise((resolve, reject) => {
      const urlObj = new URL(url);
      const req = https.request({
        hostname: urlObj.hostname,
        port: 443,
        path: urlObj.pathname + urlObj.search,
        method: 'POST',
        headers: {
          ...headers,
          'Content-Length': Buffer.byteLength(body),
        },
        timeout: timeoutMs,
      }, (res) => {
        let rawData = '';
        res.on('data', (chunk: Buffer) => { rawData += chunk.toString(); });
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode || 500, data: JSON.parse(rawData) });
          } catch (e) {
            resolve({ status: res.statusCode || 500, data: rawData });
          }
        });
      });
      req.on('error', (err) => reject(err));
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Timeout'));
      });
      req.write(body);
      req.end();
    });
  }

  // LLM Gateway Image Generation — สร้างรูปผ่าน LLM Gateway (OpenAI-compatible, synchronous ยิงครั้งเดียว)
  // ใช้ key จาก env LLM_GATEWAY_API_KEY
  const LLM_GATEWAY_BASE_URL = process.env.LLM_GATEWAY_BASE_URL || 'https://api.llmgateway.io/v1';
  const LLM_GATEWAY_IMAGE_MODEL = process.env.LLM_GATEWAY_IMAGE_MODEL || 'seedream-5-0-flash';

  function gatewaySizeForAspectRatio(ar?: string): string {
    // seedream-5-0-lite/pro ต้องการขนาดขั้นต่ำ 3,686,400 px → ใช้ชุด size ใหญ่, model อื่น (เช่น flash) ใช้ 2K
    const isHighResModel = /lite|pro/.test(LLM_GATEWAY_IMAGE_MODEL);
    if (isHighResModel) {
      switch (ar) {
        case '16:9': return '2848x1600';
        case '4:3': return '2304x1728';
        case '3:4': return '1728x2304';
        case '9:16': return '1600x2848';
        default: return '2048x2048'; // 1:1
      }
    }
    switch (ar) {
      case '16:9': return '2048x1152';
      case '4:3': return '2048x1536';
      case '3:4': return '1536x2048';
      case '9:16': return '1152x2048';
      default: return '2048x2048'; // 1:1
    }
  }

  async function generateImageWithLLMGateway(prompt: string, ar?: string): Promise<string> {
    const gatewayKey = process.env.LLM_GATEWAY_API_KEY;
    if (!gatewayKey) {
      throw new Error("LLM_GATEWAY_API_KEY not configured in server (.env.local)");
    }

    // บังคับ: ห้ามมีตัวอักษร/ข้อความ/ตัวเลข/ลายน้ำในภาพ (เสริมจาก instruction ที่ frontend ส่งมา)
    const finalPrompt = `${prompt}. Absolutely no text, no words, no letters, no numbers, no watermark in the image.`;

    const resp = await fetch(`${LLM_GATEWAY_BASE_URL}/images/generations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${gatewayKey}`
      },
      body: JSON.stringify({
        model: LLM_GATEWAY_IMAGE_MODEL,
        prompt: finalPrompt.substring(0, 8000),
        n: 1,
        size: gatewaySizeForAspectRatio(ar)
      }),
      signal: AbortSignal.timeout(180000)
    });

    const respText = await resp.text();
    let data: any;
    try { data = JSON.parse(respText); } catch { throw new Error(`LLM Gateway non-JSON response (${resp.status}): ${respText.substring(0, 200)}`); }

    if (!resp.ok) {
      const errMsg = data?.error?.message || data?.error || respText.substring(0, 300);
      console.error(`[LLM Gateway] Image API error (${resp.status}):`, errMsg);
      throw new Error(`LLM Gateway image generation failed (${resp.status}): ${typeof errMsg === 'string' ? errMsg : JSON.stringify(errMsg)}`);
    }

    const base64Image = data?.data?.[0]?.b64_json;
    if (!base64Image) {
      // content filter บล็อก → data กลับมาเป็น array ว่าง
      throw new Error("LLM Gateway returned no image data (อาจถูก content filter บล็อก กรุณาลองแก้ prompt)");
    }

    const cost = data?.usage?.cost;
    // ตัดลายน้ำมุมขวาล่างที่ gateway ฝังมาก่อนคืนค่า
    const origBuf = Buffer.from(base64Image, 'base64');
    const cropped = await cropWatermark(origBuf);
    console.log(`[LLM Gateway] Image generated (model: ${LLM_GATEWAY_IMAGE_MODEL}, cost: $${cost ?? '?'}, watermark-cropped ${origBuf.length - cropped.length} bytes)`);
    return cropped.toString('base64');
  }

  // API proxy route using standard Gemini API
  app.post("/api/proxy/completions", async (req, res) => {
    try {
      let { messages } = req.body;
      
      const clientApiKey = req.headers['x-api-key'] as string;
      const useGlobal = !clientApiKey || clientApiKey === '__USE_GLOBAL__';
      let apiKey = clientApiKey;
      let model = 'gemini-1.5-flash';
      let baseUrl = '';

      if (useGlobal) {
        const globalConfig = await getGlobalAISettings();
        if (globalConfig) {
          apiKey = globalConfig.text_api_key || '';
          model = globalConfig.text_api_model || 'deepseek-v4-flash-260425';
          baseUrl = globalConfig.text_api_base_url || 'https://ark.ap-southeast.bytepluses.com/api/v3';
        }
      }

      if (!apiKey) {
        apiKey = process.env.GEMINI_API_KEY || '';
      }

      if (!apiKey) {
        return res.status(500).json({ error: "ไม่มีการตั้งค่า API Key ของระบบ" });
      }

      // Convert OpenAI style messages to plain text prompt (since the client expects generating articles)
      // The current client (ai.ts) sends system and user messages.
      const systemMessage = messages.find((m: any) => m.role === 'system')?.content || '';
      const userMessage = messages.find((m: any) => m.role === 'user')?.content || '';
      const prompt = `System Instructions: ${systemMessage}\n\nUser Request: ${userMessage}`;

      const isDeepSeek = model.toLowerCase().startsWith('deepseek-');
      const isArk = apiKey.startsWith('ark-');
      const isOpenAI = isArk || isDeepSeek || baseUrl.includes('ark.') || baseUrl.includes('z.ai') || baseUrl.includes('openai.com');

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      if (isOpenAI) {
        // Handle OpenAI-compatible streaming
        const endpoint = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;
        try {
          // Note: using node fetch for streaming
          const streamResponse = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
              model: model,
              messages: messages,
              stream: true,
              max_tokens: isArk ? 16384 : 8192
            })
          });

          if (!streamResponse.ok) {
            const errBody = await streamResponse.text();
            res.write(`data: ${JSON.stringify({ error: `API Error: ${streamResponse.status} ${errBody}` })}\n\n`);
            return res.end();
          }

          if (streamResponse.body) {
            const reader = streamResponse.body.getReader();
            const decoder = new TextDecoder('utf-8');
            let done = false;
            while (!done) {
              const { value, done: readDone } = await reader.read();
              done = readDone;
              if (value) {
                res.write(decoder.decode(value, { stream: true }));
              }
            }
          }
          res.end();
        } catch (err: any) {
          console.error("OpenAI stream error:", err);
          res.write(`data: ${JSON.stringify({ error: err.message || "Unknown stream error" })}\n\n`);
          res.end();
        }
      } else {
        // Fallback to Gemini
        const prompt = `System Instructions: ${systemMessage}\n\nUser Request: ${userMessage}`;
        const ai = new GoogleGenAI({ apiKey });
        
        try {
          const streamResponse = await ai.models.generateContentStream({
            model: model || 'gemini-1.5-flash',
            contents: prompt,
          });

          for await (const chunk of streamResponse) {
            if (chunk.text) {
               res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: chunk.text } }] })}\n\n`);
            }
          }
          res.write(`data: [DONE]\n\n`);
          res.end();
        } catch (genError: any) {
          console.error("Gemini Generate stream error:", genError);
          res.write(`data: ${JSON.stringify({ error: genError.message || "Unknown error during streaming" })}\n\n`);
          res.end();
        }
      }
    } catch (error: any) {
      console.error("Proxy fetch error:", error.message);
      res.status(500).json({ error: { message: error.message } });
    }
  });

  app.post("/api/gemini/generate", async (req, res) => {
    try {
      let { model, contents, config } = req.body;
      
      const clientApiKey = req.headers['x-api-key'] as string;
      const useGlobal = !clientApiKey || clientApiKey === '__USE_GLOBAL__';
      let apiKey = clientApiKey;
      let globalConfig: GlobalAISettings | null = null;

      // ---- IMAGE GENERATION (LLM Gateway) ----
      // request สร้างรูปใช้ marker '__GLOBAL_IMAGE__' — จัดการผ่าน LLM Gateway ด้วย env LLM_GATEWAY_API_KEY ทั้งหมด
      if (model === '__GLOBAL_IMAGE__') {
        try {
          const base64Image = await generateImageWithLLMGateway(contents, config?.aspectRatio);
          return res.json({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      inlineData: {
                        data: base64Image,
                        mimeType: "image/jpeg"
                      }
                    }
                  ]
                }
              }
            ]
          });
        } catch (e: any) {
          console.error('[Server] LLM Gateway image error:', e.message);
          return res.status(500).json({ error: e.message || "Unknown image generation error" });
        }
      }

      if (useGlobal) {
        globalConfig = await getGlobalAISettings();
        if (!globalConfig) {
          return res.status(500).json({ error: "ไม่มีการตั้งค่า API Key ของระบบ — กรุณาแจ้ง Admin ตั้งค่า AI" });
        }
        // text request (model === '__GLOBAL_TEXT__' หรือค่าอื่นๆ)
        apiKey = globalConfig.text_api_key || '';
        model = globalConfig.text_api_model || undefined;
        config = config || {};
        config.baseUrl = globalConfig.text_api_base_url || undefined;
        if (!apiKey) {
          return res.status(500).json({ error: "ไม่มี Text API Key ในระบบ" });
        }
        console.log(`[Server] GLOBAL TEXT → model: ${model}, baseUrl: ${config.baseUrl}`);
      } else if (!apiKey) {
        apiKey = process.env.GEMINI_API_KEY;
      }

      if (!apiKey) {
        return res.status(500).json({ error: "Missing API Key" });
      }
      
      const hasCustomBaseUrl = config && config.baseUrl && config.baseUrl.trim() !== '';

      // ---- TEXT GENERATION (ByteDance Ark / Z.ai / Gemini) ----
      const isArkKey = apiKey.startsWith("ark-");
      const isDeepSeekModel = model && model.toLowerCase().startsWith("deepseek-");
      const isOpenAI = apiKey.startsWith("sk-") || apiKey.includes(".") || isArkKey || hasCustomBaseUrl || (model && (model.startsWith("gpt-") || model.startsWith("o1") || model.startsWith("o3") || model.toLowerCase().startsWith("glm-") || model.toLowerCase().startsWith("claude-") || model.toLowerCase().startsWith("deepseek-")));
      
      console.log(`[Server] Text generation model: ${model}, isOpenAI: ${isOpenAI}, config.baseUrl: "${config?.baseUrl}", hasCustomBaseUrl: ${hasCustomBaseUrl}`);
      
      if (isOpenAI) {
          let baseUrl = (config?.baseUrl && config.baseUrl !== 'undefined' && config.baseUrl.trim()) ? config.baseUrl.replace(/\/+$/, '').trim() : '';
          if (!baseUrl) {
             if (isArkKey || isDeepSeekModel) {
                  baseUrl = "https://ark.ap-southeast.bytepluses.com/api/v3";
             } else if (model && model.toLowerCase().startsWith("glm-")) {
                  baseUrl = "https://api.z.ai/api/coding/paas/v4";
             } else {
                  baseUrl = "https://api.openai.com/v1";
             }
          }
          const endpoint = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;
          let actualModel = model || (isArkKey ? "deepseek-v4-flash-260425" : "glm-5");

          // Detect provider name จาก endpoint เพื่อแสดง log ที่ถูกต้อง
          const providerName = endpoint.includes('bytepluses') ? 'ByteDance Ark'
            : endpoint.includes('z.ai') ? 'Z.ai'
            : endpoint.includes('openai.com') ? 'OpenAI'
            : endpoint.includes('bigmodel') ? 'ZhipuAI'
            : 'AI';
          console.log(`[Server] ${providerName} request → ${endpoint}, model: ${actualModel}`);

          let responseData: { status: number; data: any };
          try {
            responseData = await fetchHttpsJson(
              endpoint,
              JSON.stringify({
                model: actualModel,
                messages: [{ role: "user", content: contents }],
                max_tokens: isArkKey ? 16384 : 8192
              }),
              {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${apiKey}`
              }
            );
          } catch (fetchErr: any) {
            console.error(`[Server] ${providerName} fetch failed: ${fetchErr.message}`, fetchErr.cause);
            if (fetchErr.message === 'Timeout') {
              return res.status(500).json({ error: `${providerName} API หมดเวลา (Timeout 15 นาที) — กรุณาลองใหม่ หรือปรับลดความยาวเนื้อหาลง` });
            }
            return res.status(500).json({ error: `เชื่อมต่อ ${providerName} ไม่ได้: ${fetchErr.message}` });
          }

          const { status, data } = responseData;
          if (status < 200 || status >= 300) {
            let errMsg = `HTTP Error ${status}`;
            if (typeof data === 'object' && data !== null) {
              errMsg = data.error?.message || data.error || JSON.stringify(data);
            } else if (typeof data === 'string') {
              errMsg = data;
            }
            console.error(`[Server] ${providerName} API error (${status}):`, errMsg);
            return res.status(status).json({ error: errMsg });
          }

          const fullText = data.choices?.[0]?.message?.content || "";
          console.log(`[Server] ${providerName} response OK, text length: ${fullText.length}`);
          return res.json({ text: fullText });
      } else {
        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateContent({
          model,
          contents,
          config
        });

        // Send back the structured response safely without spreading the complex response object
        return res.json({
          text: response.text,
          candidates: response.candidates
        });
      }
    } catch (error: any) {
      console.error("Backend proxy error generating content:", error);
      res.status(500).json({ error: error.message || "Unknown proxy error" });
    }
  });

  // Streaming text generation endpoint (SSE) — ใช้ https module เพื่อหลีกเลี่ยง Headers Timeout Error
  app.post("/api/gemini/stream-text", async (req, res) => {
    try {
      let { model, contents, config } = req.body;
      const clientApiKey = req.headers['x-api-key'] as string;
      const useGlobal = !clientApiKey || clientApiKey === '__USE_GLOBAL__';
      let apiKey = clientApiKey;

      // ถ้า client ไม่ส่ง key → ใช้ global settings จาก DB
      if (useGlobal) {
        const globalConfig = await getGlobalAISettings();
        if (!globalConfig || !globalConfig.text_api_key) {
          return res.status(500).json({ error: "ยังไม่ได้ตั้งค่า Text API Key ของระบบ — กรุณาแจ้ง Admin" });
        }
        apiKey = globalConfig.text_api_key;
        // บังคับ override model และ baseUrl ด้วย global settings เสมอ
        // (ไม่สนค่าที่ client ส่งมา เพราะอาจเป็นค่าเก่าที่ค้างใน localStorage)
        // รองรับทั้ง marker '__GLOBAL_TEXT__' และค่าอื่นๆ
        model = globalConfig.text_api_model || undefined;
        config = config || {};
        config.baseUrl = globalConfig.text_api_base_url || undefined;
        console.log('[Server] GLOBAL TEXT (stream) → model:', model, 'baseUrl:', config.baseUrl);
      } else if (!apiKey) {
        apiKey = process.env.GEMINI_API_KEY;
      }

      if (!apiKey) {
        return res.status(500).json({ error: "Missing API Key" });
      }

      const hasCustomBaseUrl = config && config.baseUrl && config.baseUrl.trim() !== '';
      const isArkKey = apiKey.startsWith("ark-");
      const isDeepSeekModel = model && model.toLowerCase().startsWith("deepseek-");
      const isOpenAI = apiKey.startsWith("sk-") || apiKey.includes(".") || isArkKey || hasCustomBaseUrl || (model && (model.startsWith("gpt-") || model.startsWith("o1") || model.startsWith("o3") || model.toLowerCase().startsWith("glm-") || model.toLowerCase().startsWith("claude-") || model.toLowerCase().startsWith("deepseek-")));

      if (!isOpenAI) {
        return res.status(400).json({ error: "Streaming supports OpenAI-compatible APIs only (ByteDance Ark, Z.ai, OpenAI, etc.)" });
      }

      let baseUrl = (config?.baseUrl && config.baseUrl !== 'undefined' && config.baseUrl.trim()) ? config.baseUrl.replace(/\/+$/, '').trim() : '';
      if (!baseUrl) {
        if (isArkKey || isDeepSeekModel) {
          baseUrl = "https://ark.ap-southeast.bytepluses.com/api/v3";
        } else if (model && model.toLowerCase().startsWith("glm-")) {
          baseUrl = "https://api.z.ai/api/coding/paas/v4";
        } else {
          baseUrl = "https://api.openai.com/v1";
        }
      }
      const endpoint = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;
      const actualModel = model || (isArkKey ? "deepseek-v4-flash-260425" : "glm-5");

      // Detect provider name จาก endpoint
      const streamProviderName = endpoint.includes('bytepluses') ? 'ByteDance Ark'
        : endpoint.includes('z.ai') ? 'Z.ai'
        : endpoint.includes('openai.com') ? 'OpenAI'
        : endpoint.includes('bigmodel') ? 'ZhipuAI'
        : 'AI';
      console.log(`[Server] ${streamProviderName} stream → ${endpoint}, model: ${actualModel}`);

      const body = JSON.stringify({
        model: actualModel,
        messages: [{ role: "user", content: contents }],
        stream: true,
        max_tokens: isArkKey ? 16384 : 8192
      });

      const urlObj = new URL(endpoint);
      const httpsReq = https.request({
        hostname: urlObj.hostname,
        port: 443,
        path: urlObj.pathname + urlObj.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'Content-Length': Buffer.byteLength(body),
        },
        timeout: 900000,
      }, (upstreamRes) => {
        if (upstreamRes.statusCode && upstreamRes.statusCode >= 400) {
          let errorBody = '';
          upstreamRes.on('data', (chunk) => { errorBody += chunk.toString(); });
          upstreamRes.on('end', () => {
            try {
              const errData = JSON.parse(errorBody);
              res.status(upstreamRes.statusCode!).json({ error: errData.error?.message || errorBody });
            } catch (e) {
              res.status(upstreamRes.statusCode!).json({ error: errorBody || 'Unknown error' });
            }
          });
          return;
        }

        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');

        upstreamRes.on('data', (chunk: Buffer) => {
          try { res.write(chunk); } catch (e) { /* client disconnected */ }
        });
        upstreamRes.on('end', () => {
          try { res.end(); } catch (e) {}
        });
        upstreamRes.on('error', (err) => {
          console.error('[Server] Stream upstream error:', err.message);
          try { res.end(); } catch (e) {}
        });
      });

      httpsReq.on('error', (err) => {
        console.error('[Server] Stream fetch error:', err.message);
        if (!res.headersSent) {
          res.status(500).json({ error: `เชื่อมต่อไม่ได้: ${err.message}` });
        }
      });

      httpsReq.on('timeout', () => {
        httpsReq.destroy();
        if (!res.headersSent) {
          res.status(500).json({ error: `${streamProviderName} API หมดเวลา (Timeout 15 นาที)` });
        } else {
          try {
            res.write(`data: ${JSON.stringify({ error: 'Timeout' })}\n\n`);
            res.write('data: [DONE]\n\n');
            res.end();
          } catch (e) {}
        }
      });

      httpsReq.write(body);
      httpsReq.end();
    } catch (error: any) {
      console.error("Stream endpoint error:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: error.message || "Unknown stream error" });
      }
    }
  });

  // ===== Helper: ดึง global AI settings จาก DB =====
  type GlobalAISettings = {
    text_api_key: string | null;
    text_api_model: string | null;
    text_api_base_url: string | null;
    updated_at?: string | null;
  };
  async function getGlobalAISettings(): Promise<GlobalAISettings | null> {
    if (!supabaseAdmin) return null;
    try {
      const { data, error } = await supabaseAdmin.from('global_settings').select('*').eq('id', 1).single();
      if (error || !data) return null;
      
      const maskForLog = (k: string | null) => k ? `${k.slice(0,6)}...${k.slice(-3)} (len=${k.length})` : 'NULL';
      console.log('[DB] Global settings:', {
        textKey: maskForLog(data.text_api_key),
        textModel: data.text_api_model,
        textBaseUrl: data.text_api_base_url,
      });
      
      return data;
    } catch {
      return null;
    }
  }

  // Admin: ดึงข้อมูลผู้ใช้ทั้งหมด (bypass RLS)
  app.get("/api/admin/users", async (_req, res) => {
    try {
      if (!supabaseAdmin) return res.status(500).json({ error: 'DB not configured' });
      const { data: usersData, error: usersError } = await supabaseAdmin.from('users').select('*').order('created_at', { ascending: false });
      if (usersError) throw new Error(usersError.message);
      
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.listUsers();
      if (authError) throw new Error(authError.message);

      const authMap = new Map(authData.users.map(u => [u.id, isAdminUser(u) ? 'admin' : 'user'] as const));
      const combined = (usersData || []).map(u => ({ ...u, role: authMap.get(u.id) || 'user' }));
      res.json(combined);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Admin: อัปเดต Role ผู้ใช้งาน
  app.post("/api/admin/users/role", async (req, res) => {
    try {
      if (!supabaseAdmin) return res.status(500).json({ error: 'DB not configured' });
      const { userId, role } = req.body;
      if (!userId || !['user', 'admin'].includes(role)) return res.status(400).json({ error: 'Missing userId or invalid role' });
      if (userId === (req as any).user.id && role !== 'admin') return res.status(400).json({ error: 'ลดสิทธิ์ตัวเองไม่ได้' });

      // เก็บใน app_metadata (ผู้ใช้แก้เองไม่ได้) และล้างค่าเก่าใน user_metadata
      const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        app_metadata: { role },
        user_metadata: { role: null },
      });
      if (error) throw new Error(error.message);

      res.json({ success: true, message: `Role updated to ${role}` });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Admin: สถิติรวม (bypass RLS)
  app.get("/api/admin/stats", async (_req, res) => {
    try {
      if (!supabaseAdmin) return res.status(500).json({ error: 'DB not configured' });
      
      const today = new Date();
      today.setHours(0,0,0,0);

      const [users, newUsers, articles, images] = await Promise.all([
        supabaseAdmin.from('users').select('*', { count: 'exact', head: true }),
        supabaseAdmin.from('users').select('*', { count: 'exact', head: true }).gte('created_at', today.toISOString()),
        supabaseAdmin.from('articles').select('*', { count: 'exact', head: true }),
        supabaseAdmin.from('images').select('*', { count: 'exact', head: true })
      ]);

      res.json({
        totalUsers: users.count || 0,
        newUsersToday: newUsers.count || 0,
        totalArticles: articles.count || 0,
        totalImages: images.count || 0,
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Admin: ข้อมูลกราฟ 7 วันล่าสุด (bypass RLS)
  app.get("/api/admin/chart-data", async (_req, res) => {
    try {
      if (!supabaseAdmin) return res.status(500).json({ error: 'DB not configured' });
      
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
      sevenDaysAgo.setHours(0,0,0,0);

      const [usersRes, articlesRes] = await Promise.all([
        supabaseAdmin.from('users').select('created_at').gte('created_at', sevenDaysAgo.toISOString()),
        supabaseAdmin.from('articles').select('created_at').gte('created_at', sevenDaysAgo.toISOString())
      ]);

      const dataMap = new Map();
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' });
        dataMap.set(dateStr, { date: dateStr, users: 0, articles: 0 });
      }

      const formatDate = (isoStr: string) => new Date(isoStr).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' });

      (usersRes.data || []).forEach(u => {
        const d = formatDate(u.created_at);
        if (dataMap.has(d)) dataMap.get(d).users++;
      });
      (articlesRes.data || []).forEach(a => {
        const d = formatDate(a.created_at);
        if (dataMap.has(d)) dataMap.get(d).articles++;
      });

      res.json(Array.from(dataMap.values()));
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // สร้าง user profile อัตโนมัติ (สำหรับทุก user, bypass RLS)
  app.post("/api/ensure-user", async (req, res) => {
    try {
      if (!supabaseAdmin) return res.status(500).json({ error: 'DB not configured' });
      // ใช้ตัวตนจาก token เท่านั้น ไม่เชื่อค่าที่ส่งมาใน body
      const { id, email } = (req as any).user;
      if (!id || !email) return res.status(400).json({ error: 'Missing id or email' });
      
      const { error } = await supabaseAdmin.from('users').upsert({
        id, email, subscription_tier: 'free', word_credits: 10000, image_credits: 10
      }, { onConflict: 'id', ignoreDuplicates: true });
      
      if (error) throw new Error(error.message);
      res.json({ ok: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Admin: อัปเดตผู้ใช้
  app.post("/api/admin/users/update", async (req, res) => {
    try {
      if (!supabaseAdmin) return res.status(500).json({ error: 'DB not configured' });
      const { id, word_credits, image_credits, subscription_tier } = req.body;
      if (!id) return res.status(400).json({ error: 'Missing id' });
      const nonNegInt = (v: any) => Number.isInteger(Number(v)) && Number(v) >= 0;
      if (!nonNegInt(word_credits) || !nonNegInt(image_credits)) return res.status(400).json({ error: 'เครดิตต้องเป็นจำนวนเต็มไม่ติดลบ' });

      const { error } = await supabaseAdmin.from('users').update({
        word_credits: Number(word_credits), image_credits: Number(image_credits), subscription_tier: String(subscription_tier || 'free')
      }).eq('id', id);

      if (error) throw new Error(error.message);
      res.json({ ok: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ===== Admin: Global AI Settings =====
  // GET — ส่งคืนค่าที่ masked เพื่อความปลอดภัย (API key จะแสดงเฉพาะ prefix/suffix)
  app.get("/api/admin/settings", async (_req, res) => {
    try {
      if (!supabaseAdmin) return res.status(500).json({ error: 'DB not configured' });
      const settings = await getGlobalAISettings();
      if (!settings) return res.json({});

      const mask = (k: string | null) => {
        if (!k) return '';
        if (k.length <= 12) return k.slice(0, 4) + '****';
        return k.slice(0, 8) + '...' + k.slice(-4);
      };
      res.json({
        text_api_key: mask(settings.text_api_key),
        text_api_key_set: !!settings.text_api_key,
        text_api_model: settings.text_api_model || '',
        text_api_base_url: settings.text_api_base_url || '',
        updated_at: settings.updated_at,
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // POST — บันทึกการตั้งค่า (ค่าที่ส่งมาเป็น '' จะไม่ overwrite key เดิม)
  app.post("/api/admin/settings", async (req, res) => {
    try {
      if (!supabaseAdmin) return res.status(500).json({ error: 'DB not configured' });
      const {
        text_api_key, text_api_model, text_api_base_url
      } = req.body;

      // Validation: ปฏิเสธค่า masked (มี '...') เพื่อป้องกันบันทึก key พัง
      const isValidKey = (k: any): boolean => {
        if (!k || typeof k !== 'string') return false;
        const trimmed = k.trim();
        if (!trimmed) return false;
        if (trimmed.includes('...')) return false; // masked pattern
        if (trimmed.includes('****')) return false;
        return true;
      };

      // ทำความสะอาด baseUrl — ถ้ามี /chat/completions ต่อท้าย ให้ตัดออกเก็บแค่ root API URL
      const cleanBaseUrl = (url: string): string => {
        if (!url) return '';
        let cleaned = url.trim().replace(/\/+$/, ''); // ตัด / ท้าย
        // ตัด /chat/completions หรือ /images/generations ออก เก็บแค่ root API URL
        cleaned = cleaned.replace(/\/chat\/completions$/, '').replace(/\/images\/generations$/, '');
        return cleaned;
      };

      // อ่านค่าเดิมก่อน (กรณีที่ frontend ส่งค่าว่างมา = ไม่เปลี่ยน key)
      const current = await getGlobalAISettings();
      const newTextKey = isValidKey(text_api_key) ? text_api_key.trim() : (current?.text_api_key || null);

      const cleanTextBaseUrl = cleanBaseUrl(text_api_base_url);

      // Debug log (mask key ก่อน log)
      const maskForLog = (k: string | null) => k ? `${k.slice(0,6)}...${k.slice(-3)} (len=${k.length})` : 'NULL';
      console.log('[Settings Save]', {
        textKey: maskForLog(newTextKey),
        textModel: text_api_model,
        textBaseUrl: cleanTextBaseUrl,
      });

      const { error } = await supabaseAdmin.from('global_settings').update({
          text_api_key: newTextKey,
          text_api_model: text_api_model || null,
          text_api_base_url: cleanTextBaseUrl || null,
          updated_at: new Date().toISOString()
      }).eq('id', 1);

      if (error) throw new Error(error.message);
      res.json({ ok: true, message: 'Settings saved' });
    } catch (e: any) {
      console.error('[Settings save error]', e);
      res.status(500).json({ error: e.message });
    }
  });

  // Public endpoint สำหรับผู้ใช้ทั่วไป — บอกว่ามี global AI settings หรือไม่ (ไม่เปิดเผย key)
  app.get("/api/settings/has-global-ai", async (_req, res) => {
    try {
      const settings = await getGlobalAISettings();
      res.json({
        hasTextKey: !!settings?.text_api_key,
        textModel: settings?.text_api_model || null,
      });
    } catch {
      res.json({ hasTextKey: false });
    }
  });


  app.post("/api/fetch-url", async (req, res) => {
    try {
      const { url } = req.body;
      // SSRF protection: บล็อก private IP / localhost / protocol อื่น
      if (!url || typeof url !== 'string' || isPrivateOrUnsafeUrl(url)) {
        return res.status(400).json({ error: "URL ไม่ปลอดภัยหรือไม่รองรับ (อนุญาตเฉพาะเว็บสาธารณะ http/https เท่านั้น)" });
      }
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        },
        signal: AbortSignal.timeout(15000)
      });
      const html = await response.text();
      const text = html.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
                       .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
                       .replace(/<[^>]+>/g, ' ')
                       .replace(/\s+/g, ' ')
                       .trim();
      res.json({ text: text.substring(0, 15000) }); // Limit to 15k chars to avoid token limits
    } catch (error: any) {
      console.error("fetch-url error:", error);
      res.status(500).json({ error: error.message || "Failed to fetch URL" });
    }
  });

  // Global error handler
  app.use((err: any, req: any, res: any, _next: any) => {
    console.error(`[Server] Unhandled error on ${req.method} ${req.url}:`, err.message, err.stack);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message || "Internal Server Error" });
    }
  });

  return app;
}
