// ฝั่งเบราว์เซอร์ของการเจนบทความ: บีบอัดรูปด้วย canvas, อัปโหลด, สำรองใน IndexedDB
import localforage from 'localforage';
import { apiFetch } from '@/lib/api';
import { uploadDataUriToStorage } from '../lib/storage';
import { generateArticleWith, type ArticleConfig, type ArticleEnv } from './articleCore';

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

const browserEnv: ArticleEnv = {
  api: apiFetch,
  async saveImage(dataUri, index) {
    try {
      dataUri = await compressBase64Image(dataUri, 1440, 0.85);
    } catch (e) {
      console.warn('Compression failed', e);
    }
    // อัปโหลดขึ้น Supabase Storage ก่อน → บทความเก็บเป็น URL สาธารณะ เปิดได้ทุกเครื่อง
    const publicUrl = await uploadDataUriToStorage(dataUri);
    if (publicUrl) return publicUrl;
    // อัปโหลดไม่ได้ → เก็บในเบราว์เซอร์ (IndexedDB)
    const imageId = `gemini_img_${Date.now()}_${index}`;
    await localforage.setItem(imageId, dataUri);
    return imageId;
  },
};

export function generateArticle(
  keyword: string,
  title: string | undefined,
  config: ArticleConfig,
  onChunk?: (partialText: string, stage: 'text' | 'image' | 'done') => void,
): Promise<string> {
  return generateArticleWith(browserEnv, keyword, title, config, onChunk);
}
