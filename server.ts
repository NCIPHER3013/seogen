import dotenv from "dotenv";
dotenv.config({ path: ".env.local" }); // โหลด .env.local ก่อนเริ่มทำงาน

import express from "express";
import path from "path";
import sharp from "sharp";
import { createApiApp, watermarkCropPx } from "./server/app";

// ตัดลายน้ำ "AI生成" ของ Seedream ที่ LLM Gateway ฝังมุมขวาล่างเสมอ (ส่ง watermark:false ให้ gateway แล้วถูกตัดทิ้ง)
// จากการวัดจริง 3 ขนาด (2848x1600 / 2048x2048 / 1600x2848): ลายน้ำสเกลตามด้านสั้นของภาพ
// กินความสูง ~6.0% + ห่างขอบล่าง ~3.6% = 9.63% ของด้านสั้น → ตัดขอบล่าง 10.5% ของด้านสั้น (มี margin)
async function cropWatermarkBottom(buf: Buffer): Promise<Buffer> {
  const meta = await sharp(buf).metadata();
  const W = meta.width ?? 0;
  const H = meta.height ?? 0;
  const cropPx = watermarkCropPx(W, H);
  if (!cropPx) return buf;
  return sharp(buf)
    .extract({ left: 0, top: 0, width: W, height: H - cropPx })
    .jpeg({ quality: 90 })
    .toBuffer();
}

export async function createApp() {
  const app = createApiApp({
    cropWatermark: cropWatermarkBottom,
    shrinkImage: buf => sharp(buf).resize({ width: 1440, withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer(),
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production" && !process.env.NETLIFY) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else if (!process.env.NETLIFY) {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  return app;
}

// Only start the server if this file is run locally (not in Netlify functions)
if (!process.env.NETLIFY) {
  createApp().then(app => {
    const PORT = Number(process.env.PORT) || 3000;
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on http://localhost:${PORT}`);
      // ในเครื่อง: ดูคิว Autoblog ทุก 30 วินาที (บน Cloudflare ใช้ Cron แทน)
      if (app.locals.autoblogTick) setInterval(() => app.locals.autoblogTick(), 30000);
    });
  });
}
