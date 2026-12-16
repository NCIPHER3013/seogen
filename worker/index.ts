// Cloudflare Workers entry — รัน Express API เดิมผ่าน nodejs_compat
// ไฟล์หน้าเว็บ (dist/) ให้ Workers Static Assets เสิร์ฟเอง ดู wrangler.jsonc
import { env } from "cloudflare:workers";
import { httpServerHandler } from "cloudflare:node";
import { createApiApp, watermarkCropPx } from "../server/app";

const toStream = (buf: Buffer) => new Blob([new Uint8Array(buf)]).stream();

// sharp รันบน Workers ไม่ได้ จึงตัดลายน้ำด้วย Cloudflare Images binding
async function cropWatermark(buf: Buffer): Promise<Buffer> {
  const images = (env as any).IMAGES;
  const info = await images.info(toStream(buf));
  const cropPx = watermarkCropPx(info.width ?? 0, info.height ?? 0);
  if (!cropPx) return buf;
  const result = await images
    .input(toStream(buf))
    .transform({ trim: { bottom: cropPx } })
    .output({ format: "image/jpeg", quality: 90 });
  return Buffer.from(await result.response().arrayBuffer());
}

async function shrinkImage(buf: Buffer): Promise<Buffer> {
  const result = await (env as any).IMAGES
    .input(toStream(buf))
    .transform({ width: 1440, fit: "scale-down" })
    .output({ format: "image/jpeg", quality: 85 });
  return Buffer.from(await result.response().arrayBuffer());
}

const app = createApiApp({ cropWatermark, shrinkImage });
app.listen(3000);

const http = httpServerHandler({ port: 3000 });

export default {
  fetch: http.fetch!.bind(http),
  // Cron ใน wrangler.jsonc: สร้างงานจากตารางเวลาและทำงานที่ถึงคิว
  scheduled(_event: unknown, _env: unknown, ctx: { waitUntil(p: Promise<unknown>): void }) {
    if (app.locals.autoblogTick) ctx.waitUntil(app.locals.autoblogTick());
  },
};
