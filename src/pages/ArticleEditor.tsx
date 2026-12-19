import React, { useState, useEffect, useRef } from 'react';
import Mascot from '@/components/Mascot';
import { apiFetch } from '@/lib/api';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, Save, Eye, Download, Image as ImageIcon, ChevronDown, ChevronUp, Type, List, ListOrdered, Bold, Italic, Quote,
  Link as LinkIcon, Sparkles, Send, CheckCircle2, AlertCircle, Pencil, Copy, Check,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import remarkBreaks from 'remark-breaks';
import localforage from 'localforage';
import { marked } from 'marked';
import TurndownService from 'turndown';
import { supabase, currentUser } from '@/lib/supabase';
import { fetchArticleById, saveArticle, saveMetaDescription } from '@/lib/articles';
import ScoreRing from '@/components/ScoreRing';
import { seoChecks, seoScore, type Check as SeoCheck } from '@/lib/seoScore';
import { writeMeta } from '@/lib/tools';
import { exportArticleToWord } from '@/lib/exportWord';
import PublishDialog from '@/components/PublishDialog';
import ArticleTools from '@/components/ArticleTools';
import { useAdmin } from '@/hooks/useAdmin';

function usePersistentState<T>(key: string, initialValue: T): [T, (value: T | ((prev: T) => T)) => void] {
  const [state, setState] = useState<T>(() => {
    const saved = localStorage.getItem(key);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // Fall through
      }
    }

    // Fallback if the key is 'campaign_config_generatedArticles' but data is in 'generatedArticles'
    if (key === 'campaign_config_generatedArticles') {
      const fallback = localStorage.getItem('generatedArticles');
      if (fallback) {
        try {
          return JSON.parse(fallback);
        } catch (e) {
          // Fall through
        }
      }
    }
    return initialValue;
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch (e) {
      console.warn('Failed to save to localStorage', e);
    }
  }, [key, state]);

  return [state, setState];
}

const MarkdownImage = ({ src, alt, ...props }: any) => {
  const [imgSrc, setImgSrc] = useState<string>(src || '');

  useEffect(() => {
    if (src && src.startsWith('gemini_img_')) {
      localforage.getItem(src).then((dataUri) => {
        if (dataUri) {
          setImgSrc(dataUri as string);
        }
      }).catch(console.error);
    } else {
      setImgSrc(src || '');
    }
  }, [src]);

  return (
    <img
      {...props}
      src={imgSrc}
      alt={alt}
      className={props.className || "max-w-full rounded-xl my-6 mx-auto block shadow-sm"}
      style={props.style}
      referrerPolicy="no-referrer"
    />
  );
};

const compressBase64Image = (dataUri: string, maxWidth = 900, quality = 0.70): Promise<string> => {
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
        console.warn('Compression error:', err);
        resolve(dataUri);
      }
    };
    img.onerror = () => {
      resolve(dataUri);
    };
  });
};

// สร้างรูปด้วย Seedream ผ่าน endpoint ของระบบ (/api/gemini/generate + __GLOBAL_IMAGE__) แล้วคืนเป็น data URI
const generateImageDataUri = async (prompt: string, aspectRatio: string = '16:9'): Promise<string> => {
  const response = await apiFetch('/api/gemini/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': '__USE_GLOBAL__' },
    body: JSON.stringify({ model: '__GLOBAL_IMAGE__', contents: prompt, config: { aspectRatio } })
  });
  const raw = await response.text();
  let data: any;
  try { data = JSON.parse(raw); } catch { throw new Error(`เซิร์ฟเวอร์ตอบกลับไม่ถูกต้อง (HTTP ${response.status})`); }
  if (!response.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'Failed to generate image');
  for (const part of data?.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData?.data) {
      return `data:${part.inlineData.mimeType || 'image/jpeg'};base64,${part.inlineData.data}`;
    }
  }
  throw new Error('ระบบสร้างภาพสำเร็จแต่ไม่พบข้อมูลภาพ');
};

const uploadImageToSupabase = async (src: string, altText: string = ''): Promise<string> => {
  if (!src) return src;
  
  let fallbackReturn = src;
  
  try {
    let file: File | null = null;
    let mime = 'image/jpeg';

    if (src.startsWith('data:image/')) {
      const arr = src.split(',');
      const mimeMatch = arr[0].match(/:(.*?);/);
      mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
      const bstr = atob(arr[1]);
      let n = bstr.length;
      const u8arr = new Uint8Array(n);
      while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
      }
      file = new File([u8arr], `img_${Date.now()}.jpg`, { type: mime });
      fallbackReturn = src;
    } else {
      let fetchSuccess = false;
      
      if (src.startsWith('http') || src.startsWith('/')) {
        const fullUrl = src.startsWith('/') ? window.location.origin + src : src;
        fallbackReturn = fullUrl;
        try {
          const response = await fetch(fullUrl);
          if (response.ok) {
            const blob = await response.blob();
            mime = blob.type || 'image/jpeg';
            if (mime.startsWith('image/')) {
              file = new File([blob], `img_${Date.now()}.jpg`, { type: mime });
              fetchSuccess = true;
            }
          }
        } catch (e) {
          console.warn('Failed to fetch original image URL:', fullUrl);
        }
      }

      if (!fetchSuccess || src.startsWith('gemini_img_')) {
        const keyword = altText || 'industrial forklift';
        const fallbackUrl = '';
        fallbackReturn = fallbackUrl;
        const response = await fetch(fallbackUrl);
        const blob = await response.blob();
        mime = blob.type || 'image/jpeg';
        file = new File([blob], `img_${Date.now()}.jpg`, { type: mime });
      }
    }

    if (!file) return fallbackReturn;

    if (!supabase || !supabase.storage) {
      console.warn('Supabase storage not configured. Using fallback URL.');
      return fallbackReturn;
    }

    const fileName = `articles/${Date.now()}-${Math.random().toString(36).substring(7)}.jpg`;
    
    const { data, error } = await supabase.storage
      .from('images')
      .upload(fileName, file, {
        cacheControl: '3600',
        upsert: false
      });

    if (error) {
      console.error('Supabase upload error:', error);
      return fallbackReturn;
    }

    const { data: publicUrlData } = supabase.storage
      .from('images')
      .getPublicUrl(fileName);

    return publicUrlData.publicUrl;
  } catch (err) {
    console.error('Error uploading image to Supabase:', err);
    return fallbackReturn;
  }
};

const mdToHtml = async (markdown: string): Promise<string> => {
  if (!markdown) return '';
    // Brute-force auto-correction before rendering (SAFE VERSION)
                        markdown = markdown.replace(/สุญญากาศ/g, 'สูญญากาศ').replace(/สูญากาศ/g, 'สูญญากาศ').replace(/สุญากาศ/g, 'สูญญากาศ').replace(/มือาชีพ/g, 'มืออาชีพ').replace(/อาหาร้อน/g, 'อาหารร้อน').replace(/กรไกร/g, 'กรรไกร').replace(/จาการปนเปื้อน/g, 'จากการปนเปื้อน').replace(/จาการซีล/g, 'จากการซีล').replace(/ต้องการะดับ/g, 'ต้องการระดับ').replace(/ข้อควระวัง/g, 'ข้อควรระวัง').replace(/ช่วยับยั้ง/g, 'ช่วยยับยั้ง').replace(/การู้วิธี/g, 'การรู้วิธี').replace(/ช่วยืนยัน/g, 'ช่วยยืนยัน').replace(/พบ่อย/g, 'พบบ่อย').replace(/ช่วยืด/g, 'ช่วยยืด').replace(/โครงสร้างเซล์/g, 'โครงสร้างเซลล์').replace(/ก่อนำ/g, 'ก่อนนำ').replace(/ใน้ำเดือด/g, 'ในน้ำเดือด').replace(/สนิทั้ง/g, 'สนิททั้ง').replace(/การั่วไหล/g, 'การรั่วไหล').replace(/รอย่น/g, 'รอยย่น').replace(/เนื้อาหาร/g, 'เนื้ออาหาร').replace(/เห็ดิบ/g, 'เห็ดดิบ').replace(/หรือาจ/g, 'หรืออาจ').replace(/อย่าง่าย/g, 'อย่างง่าย').replace(/รอยซีลเดิมาซีล/g, 'รอยซีลเดิมมาซีล').replace(/หนึ่งมื้น/g, 'หนึ่งมื้อ').replace(/ออกจากัน/g, 'ออกจากกัน').replace(/กระดูก่อน/g, 'กระดูกก่อน').replace(/ความชื้นี้/g, 'ความชื้นนี้').replace(/ระบไร้อากาศ/g, 'ระบบไร้อากาศ').replace(/การักษา/g, 'การรักษา').replace(/หรือุ่น/g, 'หรืออุ่น').replace(/แบ Sous-vide/g, 'แบบ Sous-vide').replace(/ถูกักไว้/g, 'ถูกกักไว้').replace(/หรืออกซิเจน/g, 'หรือออกซิเจน').replace(/เนื่องจาก๊าซ/g, 'เนื่องจากก๊าซ').replace(/สามารถูกดึง/g, 'สามารถถูกดึง').replace(/แบเรียบ/g, 'แบบเรียบ').replace(/ขั้นตอนี้/g, 'ขั้นตอนนี้').replace(/ตรวจับ/g, 'ตรวจจับ').replace(/ผลัพธ์/g, 'ผลลัพธ์').replace(/หัวดูดึง/g, 'หัวดูด').replace(/ฟุ้ติดลงไป/g, 'รัดติดลงไป').replace(/ดูดสุญากาศ/g, 'ดูดสูญญากาศ').replace(/ธุรกิจำเป็น/g, 'ธุรกิจจำเป็น').replace(/ก้อน้ำแข็ง/g, 'ก้อนน้ำแข็ง').replace(/ฟ่างอากาศ/g, 'ฟองอากาศ').replace(/หรือุณหภูมิ/g, 'หรืออุณหภูมิ').replace(/อุณหูมิห้อง/g, 'อุณหภูมิห้อง').replace(/ปากามาร์คเกอร์/g, 'ปากกามาร์คเกอร์').replace(/แน่นิ่ง/g, 'แนบสนิท').replace(/เปรอฝาแฝด/g, 'เปรอะเปื้อน').replace(/แบไม่มี/g, 'แบบไม่มี').replace(/เช่น้ำซุป/g, 'เช่นน้ำซุป').replace(/เซล์/g, 'เซลล์').replace(/ระบบบบบ/g, 'ระบบ').replace(/ควบคุมมมม/g, 'ควบคุม').replace(/ป้องกัน้ำ/g, 'ป้องกันน้ำ').replace(/ประอุณหภูมิ/g, 'ปรับอุณหภูมิ').replace(/บอบาง/g, 'บอบบาง').replace(/ผักาดหอม/g, 'ผักกาดหอม').replace(/เอื้อำนวย/g, 'เอื้ออำนวย').replace(/แบเต็มที่/g, 'แบบเต็มที่').replace(/เครื่องแบ /g, 'เครื่องแบบ ').replace(/แบ Nozzle/g, 'แบบ Nozzle').replace(/แบ External/g, 'แบบ External').replace(/แบ Chamber/g, 'แบบ Chamber').replace(/ระบ Pulse/g, 'ระบบ Pulse').replace(/ทิชู่/g, 'ทิชชู่').replace(/อาจะเท/g, 'อาจจะเท').replace(/กึ่งแข็งแข็ง/g, 'กึ่งแข็ง').replace(/เติบโตได้อาหาร/g, 'เติบโตได้ อาหาร').replace(/ไม่ได้การซีล/g, 'ไม่ได้ การซีล').replace(/ปลอดภัยิ่ง/g, 'ปลอดภัยยิ่ง').replace(/การับมือ/g, 'การรับมือ').replace(/เมื่อากาศ/g, 'เมื่ออากาศ').replace(/การู้ว่า/g, 'การรู้ว่า').replace(/ตามา/g, 'ตามมา').replace(/สมบูรณ์แบ/g, 'สมบูรณ์แบบ').replace(/เครื่องมือุปกรณ์/g, 'เครื่องมืออุปกรณ์').replace(/ไม่ได้การสูบ/g, 'ไม่ได้ การสูบ')
      .replace(/ห่อาหาร/g, 'ห่ออาหาร')
      .replace(/จุดังกล่าว/g, 'จุดดังกล่าว')
      .replace(/อาหาระบุว่า/g, 'อาหารระบุว่า')
      .replace(/ไม่ได้ถุงเรียบ/g, 'ไม่ได้ ถุงเรียบ')
      .replace(/แบใช้แผ่นดูด/g, 'แบบใช้แผ่นดูด')
      .replace(/ขนอ่นุ่ม/g, 'ขนอ่อนนุ่ม')
      .replace(/ขนอ่น/g, 'ขนอ่อน')
      .replace(/ความั่นใจ/g, 'ความมั่นใจ')
      .replace(/ใน้ำอุ่น/g, 'ในน้ำอุ่น')
      .replace(/อัตราส่วน้ำ/g, 'อัตราส่วนน้ำ')
      .replace(/กลิ่น้ำยา/g, 'กลิ่นน้ำยา')
      .replace(/ถุงลาย่น/g, 'ถุงลายย่น')
      .replace(/หรือุดตัน/g, 'หรืออุดตัน')
      .replace(/เป็นิสัย/g, 'เป็นนิสัย')
      .replace(/การู้คำตอบ/g, 'การรู้คำตอบ')
      .replace(/ข้อจำกัด้าน/g, 'ข้อจำกัดด้าน')
      .replace(/การีไซเคิล/g, 'การรีไซเคิล')
      .replace(/สเปการรับรอง/g, 'สเปกการรับรอง')
      .replace(/ออก่อน/g, 'ออกก่อน')
      .replace(/การักษาสภาพ/g, 'การรักษาสภาพ')
      .replace(/แห้งจี๋/g, 'แห้งสนิท')
      .replace(/ระบโลจิสติกส์/g, 'ระบบโลจิสติกส์')
      .replace(/ควบคุ/g, 'ควบคุม')
      .replace(/ยุคปัจุบัน/g, 'ยุคปัจจุบัน')
      .replace(/หรือาหาร/g, 'หรืออาหาร')
      .replace(/ปัจัย/g, 'ปัจจัย')
      .replace(/ตั้งแต่ต้นั้น/g, 'ตั้งแต่ต้นนั้น')
      .replace(/หลัการ/g, 'หลักการ')
      .replace(/ถูกำจัดออก/g, 'ถูกกำจัดออก')
      .replace(/จาการ/g, 'จากการ')
      .replace(/ถูกสั่งาน/g, 'ถูกสั่งงาน')
      .replace(/รอยับ/g, 'รอยยับ')
      .replace(/ตะขล่วัด/g, 'แถบลวด')
      .replace(/หรือไม่นอกจากนี้/g, 'หรือไม่ นอกจากนี้')
      .replace(/หรือไม่หาก/g, 'หรือไม่ หาก')
      .replace(/แรงดัน้ำ/g, 'แรงดันน้ำ')
      .replace(/แบไม่ทำลาย/g, 'แบบไม่ทำลาย')
      .replace(/ทดสอบไว้หาก/g, 'ทดสอบไว้ หาก')
      .replace(/ทันทีซึ่งช่วย/g, 'ทันที ซึ่งช่วย')
      .replace(/การู้ถึง/g, 'การรู้ถึง')
      .replace(/เครื่องดูดแบ/g, 'เครื่องดูดแบบ')
      .replace(/พลาสติก็มีผล/g, 'พลาสติกก็มีผล')
      .replace(/ดันทะลักทะลาบริเวณ/g, 'ดันทะลักทะลายบริเวณ')
      .replace(/ความัน/g, 'ความมัน')
      .replace(/ก่อให้เกิดรอรั่ว/g, 'ก่อให้เกิดรอยรั่ว')
      .replace(/อย่างเป็นระบ\b/g, 'อย่างเป็นระบบ')
      .replace(/ต้น้ำ/g, 'ต้นน้ำ')
      .replace(/เสร็จึงฟู/g, 'เสร็จจึงฟู')
      .replace(/เกิดการั่วซึม/g, 'เกิดการรั่วซึม')
      .replace(/ได้ซึ่งอาจเกิด/g, 'ได้ ซึ่งอาจเกิด')
      .replace(/ได้จึงควร/g, 'ได้ จึงควร')
      .replace(/เพื่องานี้/g, 'เพื่องานนี้')
      .replace(/เริ่มีอาการ/g, 'เริ่มมีอาการ')
      .replace(/การับประกัน/g, 'การรับประกัน')
      .replace(/น้ำมันเยิ้น/g, 'น้ำมันเยิ้ม')
      .replace(/มิลิเมตร/g, 'มิลลิเมตร')
      .replace(/ตอบแบ/g, 'ตอบแบบ')
      .replace(/ดูดแบเป็น/g, 'ดูดแบบเป็น')
      .replace(/นวัตกรรมาใช้/g, 'นวัตกรรมมาใช้')
      .replace(/ร้านอาหาระดับ/g, 'ร้านอาหารระดับ')
      .replace(/การั่วซึม/g, 'การรั่วซึม')
      .replace(/ออกซิเจนั้น/g, 'ออกซิเจนนั้น')
      .replace(/วงการ้านอาหาร/g, 'วงการร้านอาหาร')
      .replace(/บีบรัด้วย/g, 'บีบรัดด้วย')
      .replace(/ไหล้นออกมา/g, 'ไหลล้นออกมา')
      .replace(/แห้งสนิทุกครั้ง/g, 'แห้งสนิททุกครั้ง')
      .replace(/เกิดจาการ/g, 'เกิดจากการ')
      .replace(/คือาการ/g, 'คืออาการ')
      .replace(/ธุรกิจัดเลี้ยง/g, 'ธุรกิจจัดเลี้ยง')
      .replace(/ความเสียหายัง/g, 'ความเสียหายยัง')
      .replace(/ในที่สุป/g, 'ในที่สุด')
      .replace(/อุตสาหกรรมักจะ/g, 'อุตสาหกรรมมักจะ')
      .replace(/โรงานอุตสาหกรรม/g, 'โรงงานอุตสาหกรรม')
      .replace(/ช่องแช่อย่างไรก็ตาม/g, 'ช่องแช่ อย่างไรก็ตาม')
      .replace(/รักษาคุณภาพสินค้\b/g, 'รักษาคุณภาพสินค้า')
      .replace(/กระดูกคมาก/g, 'กระดูกคมมาก')
      .replace(/คุ้มค่าการลงทุด/g, 'คุ้มค่าการลงทุน')
      .replace(/การปฏิบัติตามาตรฐาน/g, 'การปฏิบัติตามมาตรฐาน')
      .replace(/แรงกดันสูง/g, 'แรงกดดันสูง')
      .replace(/ถุงแบางทั่วไป/g, 'ถุงบางทั่วไป')
      .replace(/มีการะบุความหนา/g, 'มีการระบุความหนา')
      .replace(/ซื้อุปกรณ์/g, 'ซื้ออุปกรณ์')
      .replace(/แบใดีที่สุด/g, 'แบบไหนดีที่สุด')
      .replace(/การะบายแรงดัน/g, 'การระบายแรงดัน')
      .replace(/กระดาษทิชู่/g, 'กระดาษทิชชู่')
      .replace(/คือุปกรณ์/g, 'คืออุปกรณ์')
      .replace(/อาหาระดับ/g, 'อาหารระดับ')
      .replace(/\bโรงาน\b/g, 'โรงงาน')
      .replace(/โรงาน/g, 'โรงงาน')
      .replace(/เหลืออก/g, 'เหลือออก')
      .replace(/การะบายอากาศ/g, 'การระบายอากาศ')
      .replace(/สมบูรณ์แบ\b/g, 'สมบูรณ์แบบ')
      .replace(/ชานไก่การเก็บรักษา/g, 'ชิ้นไก่ การเก็บรักษา')
      .replace(/สีกลิ่น/g, 'สี กลิ่น')
      .replace(/ปัจุบัน/g, 'ปัจจุบัน')
      .replace(/การกลั้น \(Sealing\)/g, 'การปิดผนึก (Sealing)')
      .replace(/การกลั้น/g, 'การปิดผนึก')
      .replace(/จากนั้นำ/g, 'จากนั้นนำ')
      .replace(/วางไข่ในตู้แช่แข็ง/g, 'วางไว้ในตู้แช่แข็ง')
      .replace(/เป็น้ำแข็ง/g, 'เป็นน้ำแข็ง')
      .replace(/คุณภาพของานซีล/g, 'คุณภาพของงานซีล')
      .replace(/เปิด้วย/g, 'เปิดด้วย')
      .replace(/ตั้งใจะนำ/g, 'ตั้งใจจะนำ')
      .replace(/มื้อาหาร/g, 'มื้ออาหาร')
      .replace(/เซล์ผัก/g, 'เซลล์ผัก')
      .replace(/แล้วางไว้/g, 'แล้ววางไว้')
      .replace(/พิจารณาแล้ว่า/g, 'พิจารณาแล้วว่า')
      .replace(/เดียวกันี้/g, 'เดียวกันนี้')
      .replace(/เช่น้ำเลือด/g, 'เช่น น้ำเลือด')
      .replace(/เครื่องใช้ไฟ้า/g, 'เครื่องใช้ไฟฟ้า')
      .replace(/แรงานคน/g, 'แรงงานคน')
      .replace(/สะอาด้วย/g, 'สะอาดด้วย')
      .replace(/สะอาดี/g, 'สะอาดดี')
      .replace(/ผักาด/g, 'ผักกาด');
  const parsedHtml = await marked.parse(markdown);

  // Parse HTML string to DOM to do easy mutations
  const parser = new DOMParser();
  const doc = parser.parseFromString(parsedHtml, 'text/html');
  const images = doc.querySelectorAll('img');

  for (let img of Array.from(images)) {
    const src = img.getAttribute('src');
    if (src && src.startsWith('gemini_img_')) {
      try {
        const dataUri = await localforage.getItem(src);
        if (dataUri) {
          img.setAttribute('src', dataUri as string);
          img.setAttribute('data-original-src', src);
        }
      } catch (e) {
        console.error("Failed to load local image key", src, e);
      }
    }
  }

  return doc.body.innerHTML;
};

const htmlToMd = (html: string): string => {
  const turndownService = new TurndownService({
    headingStyle: 'atx',
    bulletListMarker: '-',
    emDelimiter: '*'
  });

  // Keep image sources mapped back to localforage keys
  turndownService.addRule('images', {
    filter: 'img',
    replacement: function (content, node) {
      const imgNode = node as HTMLImageElement;
      const src = imgNode.getAttribute('data-original-src') || imgNode.getAttribute('src') || '';
      const alt = imgNode.getAttribute('alt') || '';
      return src ? `![${alt}](${src})` : '';
    }
  });

  let md = turndownService.turndown(html);
  return md;
};

interface WysiwygEditorProps {
  content: string;
  onChange: (markdown: string) => void;
}

const WysiwygEditor = ({ content, onChange }: WysiwygEditorProps) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const isUpdatingRef = useRef<boolean>(false);
  const lastContentRef = useRef<string>('');
  
  // Custom dialog states
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [inputValue, setInputValue] = useState('https://');
  const [aiPrompt, setAiPrompt] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [savedRange, setSavedRange] = useState<Range | null>(null);

  // Save selection before opening modal
  const saveSelection = () => {
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      setSavedRange(selection.getRangeAt(0));
    }
  };

  // Restore selection before executing command
  const restoreSelection = () => {
    if (savedRange) {
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(savedRange);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setIsProcessing(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64data = reader.result as string;
        const url = await uploadImageToSupabase(base64data);
        restoreSelection();
        executeCommand('insertImage', url);
        setImageModalOpen(false);
        setIsProcessing(false);
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error(err);
      setIsProcessing(false);
    }
  };

  const handleAIGenerate = async () => {
    if (!aiPrompt.trim()) return;
    setIsProcessing(true);
    try {
      const dataUri = await generateImageDataUri(aiPrompt, '16:9');
      const finalUrl = await uploadImageToSupabase(dataUri, aiPrompt);
      restoreSelection();
      executeCommand('insertImage', finalUrl);
      setImageModalOpen(false);
    } catch (err) {
      console.error(err);
      alert('เกิดข้อผิดพลาดในการสร้างภาพ: ' + (err instanceof Error ? err.message : 'Unknown error'));
    }
    setIsProcessing(false);
  };

  // Synchronize incoming markdown to HTML safely
  useEffect(() => {
    const renderContent = async () => {
      if (isUpdatingRef.current) return;

      const rawHtml = await mdToHtml(content || '');
      if (editorRef.current && rawHtml !== editorRef.current.innerHTML) {
        editorRef.current.innerHTML = rawHtml;
        lastContentRef.current = rawHtml;
      }
    };
    renderContent();
  }, [content]);

  const handleInput = () => {
    if (editorRef.current) {
      const html = editorRef.current.innerHTML;
      if (html === lastContentRef.current) return;
      lastContentRef.current = html;

      isUpdatingRef.current = true;
      const markdown = htmlToMd(html);
      onChange(markdown);
      // Reset the updating guard after dynamic content propagates
      setTimeout(() => {
        isUpdatingRef.current = false;
      }, 50);
    }
  };

  const executeCommand = (command: string, value: string = '') => {
    document.execCommand(command, false, value);
    handleInput();
  };

  const formatBlock = (tag: string) => {
    document.execCommand('formatBlock', false, tag);
    handleInput();
  };

  const handleLink = () => {
    saveSelection();
    setInputValue('https://');
    setLinkModalOpen(true);
  };

  const submitLink = () => {
    if (inputValue && inputValue !== 'https://') {
      restoreSelection();
      executeCommand('createLink', inputValue);
    }
    setLinkModalOpen(false);
  };

  const handleImage = () => {
    saveSelection();
    setInputValue('https://');
    setImageModalOpen(true);
  };

  const submitImage = () => {
    if (inputValue && inputValue !== 'https://') {
      restoreSelection();
      executeCommand('insertImage', inputValue);
    }
    setImageModalOpen(false);
  };

  const tools: ([string, React.ReactNode, () => void] | null)[] = [
    ['หัวข้อใหญ่ (H2)', 'H2', () => formatBlock('<h2>')],
    ['หัวข้อย่อย (H3)', 'H3', () => formatBlock('<h3>')],
    ['ย่อหน้าปกติ', <Type className="size-4" />, () => formatBlock('<p>')],
    null,
    ['ตัวหนา', <Bold className="size-4" />, () => executeCommand('bold')],
    ['ตัวเอียง', <Italic className="size-4" />, () => executeCommand('italic')],
    null,
    ['รายการแบบจุด', <List className="size-4" />, () => executeCommand('insertUnorderedList')],
    ['รายการแบบตัวเลข', <ListOrdered className="size-4" />, () => executeCommand('insertOrderedList')],
    ['อ้างอิง', <Quote className="size-4" />, () => formatBlock('<blockquote>')],
    null,
    ['ใส่ลิงก์', <LinkIcon className="size-4" />, handleLink],
    ['แทรกรูป', <ImageIcon className="size-4" />, handleImage],
  ];

  return (
    <div>
      {/* แถบจัดรูปแบบติดด้านบนตลอด */}
      <div className="sticky -top-3 z-20 sm:-top-6 -mx-6 mb-4 flex flex-wrap items-center gap-0.5 border-y border-slate-100 bg-white px-6 py-2 sm:-mx-12 sm:px-12" role="toolbar" aria-label="จัดรูปแบบข้อความ">
        {tools.map((tool, i) => tool === null
          ? <span key={i} className="mx-1.5 h-5 w-px bg-slate-200" />
          : <button key={i} type="button" title={tool[0]} aria-label={tool[0]} onMouseDown={e => e.preventDefault()} onClick={tool[2]}
              className="flex h-8 min-w-8 items-center justify-center rounded-md px-1.5 text-sm font-bold text-slate-600 hover:bg-emerald-50 hover:text-emerald-800">{tool[1]}</button>)}
      </div>

      <div
        ref={editorRef}
        contentEditable
        onInput={handleInput}
        onBlur={handleInput}
        className="markdown-body min-h-[500px] w-full select-text pb-32 font-sans text-base font-normal text-slate-700 outline-none empty:before:pointer-events-none empty:before:text-slate-400 empty:before:content-[attr(data-placeholder)] [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-slate-900 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-slate-900 [&_li]:text-base [&_p]:text-base [&_p]:leading-[1.85] [&_strong]:font-semibold [&_strong]:text-slate-900"
        data-placeholder="เขียนบทความของคุณตรงนี้..."
        style={{ wordBreak: 'break-word' }}
      />

      {/* Link Modal */}
      <Dialog open={linkModalOpen} onOpenChange={setLinkModalOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-100 rounded-3xl p-6 shadow-xl">
          <h3 className="text-lg font-bold text-slate-800 mb-2">เพิ่มลิงก์ (Insert Link)</h3>
          <p className="text-sm text-slate-500 mb-4">ระบุ URL ปลายทางที่คุณต้องการให้ข้อความลิงก์ไป</p>
          <Input 
            value={inputValue} 
            onChange={(e) => setInputValue(e.target.value)} 
            placeholder="https://example.com"
            className="mb-6 h-12 rounded-xl bg-slate-50 border-slate-200"
            onKeyDown={(e) => { if (e.key === 'Enter') submitLink(); }}
          />
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setLinkModalOpen(false)} className="rounded-xl">ยกเลิก</Button>
            <Button onClick={submitLink} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md">เพิ่มลิงก์</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Image Modal */}
      <Dialog open={imageModalOpen} onOpenChange={setImageModalOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-100 rounded-3xl p-6 shadow-xl">
          <h3 className="text-lg font-bold text-slate-800 mb-4">แทรกรูปภาพ (Insert Image)</h3>
          
          <Tabs defaultValue="url" className="w-full">
            <TabsList className="w-full grid grid-cols-3 mb-4 bg-slate-100 p-1 rounded-xl">
              <TabsTrigger value="url" className="rounded-lg text-xs font-semibold data-[state=active]:bg-white data-[state=active]:shadow-sm">URL</TabsTrigger>
              <TabsTrigger value="upload" className="rounded-lg text-xs font-semibold data-[state=active]:bg-white data-[state=active]:shadow-sm">อัปโหลดจากเครื่อง</TabsTrigger>
              <TabsTrigger value="ai" className="rounded-lg text-xs font-semibold data-[state=active]:bg-white data-[state=active]:shadow-sm">AI (Seeddream)</TabsTrigger>
            </TabsList>

            <TabsContent value="url" className="space-y-4">
              <p className="text-sm text-slate-500">ระบุ URL ของรูปภาพที่คุณต้องการแทรก</p>
              <Input 
                value={inputValue} 
                onChange={(e) => setInputValue(e.target.value)} 
                placeholder="https://example.com/image.jpg"
                className="h-12 rounded-xl bg-slate-50 border-slate-200"
                onKeyDown={(e) => { if (e.key === 'Enter') submitImage(); }}
              />
              <div className="flex justify-end gap-3 mt-2">
                <Button variant="ghost" onClick={() => setImageModalOpen(false)} className="rounded-xl">ยกเลิก</Button>
                <Button onClick={submitImage} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md">แทรกรูปภาพ</Button>
              </div>
            </TabsContent>

            <TabsContent value="upload" className="space-y-4">
              <p className="text-sm text-slate-500">อัปโหลดรูปภาพจากอุปกรณ์ของคุณ (จะถูกอัปโหลดขึ้นเซิร์ฟเวอร์)</p>
              <div className="border-2 border-dashed border-slate-200 rounded-xl p-8 flex flex-col items-center justify-center bg-slate-50 relative hover:bg-slate-100 transition-colors cursor-pointer">
                <ImageIcon className="w-8 h-8 text-slate-400 mb-2" />
                <span className="text-sm font-medium text-slate-600">{isProcessing ? 'กำลังอัปโหลด...' : 'คลิกเพื่อเลือกไฟล์รูปภาพ'}</span>
                <input 
                  type="file" 
                  accept="image/*" 
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed" 
                  onChange={handleFileUpload}
                  disabled={isProcessing}
                />
              </div>
            </TabsContent>

            <TabsContent value="ai" className="space-y-4">
              <p className="text-sm text-slate-500">พิมพ์คำอธิบายรูปภาพ (Prompt) เพื่อให้ AI สร้างให้ใหม่</p>
              <Textarea 
                value={aiPrompt} 
                onChange={(e) => setAiPrompt(e.target.value)} 
                placeholder="เช่น ภาพถ่ายสมจริงของหุ่นยนต์ในโรงงาน..."
                className="min-h-[100px] rounded-xl bg-slate-50 border-slate-200"
              />
              <div className="flex justify-end gap-3 mt-2">
                <Button variant="ghost" onClick={() => setImageModalOpen(false)} className="rounded-xl">ยกเลิก</Button>
                <Button onClick={handleAIGenerate} disabled={isProcessing || !aiPrompt.trim()} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md flex items-center gap-2">
                  {isProcessing ? (
                    <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> กำลังสร้างภาพ...</>
                  ) : (
                    '✨ สร้าง & แทรก'
                  )}
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default function ArticleEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAdmin();
  const [articles, setArticles] = usePersistentState<any[]>('generatedArticles', []);
  const [article, setArticle] = useState<any>(null);
  const latestArticleRef = useRef<any>(null);
  
  useEffect(() => {
    latestArticleRef.current = article;
  }, [article]);

  const [userId, setUserId] = useState<string>('');

  // ดึง user ID เพื่อค้นหา localStorage key ที่ถูกต้อง
  useEffect(() => {
    (async () => {
      try {
        const { data: { user } } = await currentUser();
        if (user?.id) setUserId(user.id);
      } catch {}
    })();
  }, []);
  const [activeTab, setActiveTab] = useState('seo');
  const [isEditing, setIsEditing] = useState<boolean>(true);
  const [isCopying, setIsCopying] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [isExportingWord, setIsExportingWord] = useState<boolean>(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const titleTextareaRef = useRef<HTMLTextAreaElement>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverInfo, setDragOverInfo] = useState<{ index: number, position: 'top' | 'bottom' } | null>(null);
  const [showSaveToast, setShowSaveToast] = useState<boolean>(false);
  const [featuredImageModalOpen, setFeaturedImageModalOpen] = useState(false);
  const [featuredImageUrlInput, setFeaturedImageUrlInput] = useState('https://');
  const [featuredImageAiPrompt, setFeaturedImageAiPrompt] = useState('');
  const [isProcessingFeaturedImage, setIsProcessingFeaturedImage] = useState(false);
  const [isImageModalOpen, setIsImageModalOpen] = useState<boolean>(false);
  const [writingMeta, setWritingMeta] = useState(false);


  const outlineParts = (article?.content || '').split(/(?=^#{2,3}\s)/m);
  const outlineSections = outlineParts.map((part: string, index: number) => {
    const match = part.match(/^(#{2,3})\s([^\n]*)/);
    const level = match ? match[1].length : 1;
    const title = match ? match[2].replace(/\*\*/g, '').trim() : 'บทนำ (Introduction)';
    return {
      id: index,
      title,
      level,
      content: part,
      isHeading: !!match
    };
  }).filter((p: any) => p.content.trim().length > 0);

  const moveSection = (index: number, direction: 'up' | 'down') => {
    const sections = [...outlineSections];
    if (direction === 'up' && index > 0) {
      const temp = sections[index - 1];
      sections[index - 1] = sections[index];
      sections[index] = temp;
    } else if (direction === 'down' && index < sections.length - 1) {
      const temp = sections[index + 1];
      sections[index + 1] = sections[index];
      sections[index] = temp;
    } else {
      return;
    }
    const newContent = sections.map((s, idx) => {
      let content = s.content;
      if (!s.isHeading && idx > 0) {
        content = `## ${s.title}\n\n` + content;
      }
      if (!content.endsWith('\n')) {
        content += '\n';
      }
      return content;
    }).join('');
    handleUpdateField('content', newContent);
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    const position = e.clientY < midY ? 'top' : 'bottom';
    
    if (!dragOverInfo || dragOverInfo.index !== index || dragOverInfo.position !== position) {
      setDragOverInfo({ index, position });
    }
  };
  
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    // Only clear if we actually left the container
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setDragOverInfo(null);
    }
  };
  
  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverInfo(null);
  };

  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || !dragOverInfo) {
      setDraggedIndex(null);
      setDragOverInfo(null);
      return;
    }
    
    const position = dragOverInfo.position;
    setDragOverInfo(null);
    
    let targetIndex = dropIndex;
    if (position === 'bottom') {
      targetIndex += 1;
    }

    const sections = [...outlineSections];
    const [draggedItem] = sections.splice(draggedIndex, 1);
    
    if (draggedIndex < targetIndex) {
      targetIndex -= 1;
    }
    
    sections.splice(targetIndex, 0, draggedItem);
    
    const newContent = sections.map((s, idx) => {
      let content = s.content;
      if (!s.isHeading && idx > 0) {
        content = `## ${s.title}\n\n` + content;
      }
      if (!content.endsWith('\n')) {
        content += '\n';
      }
      return content;
    }).join('');
    
    handleUpdateField('content', newContent);
    setDraggedIndex(null);
  };

  // Auto-grow Title Textarea to fit content precisely
  useEffect(() => {
    const titleTextarea = titleTextareaRef.current;
    if (titleTextarea) {
      titleTextarea.style.height = 'auto';
      titleTextarea.style.height = `${titleTextarea.scrollHeight}px`;
    }
  }, [article?.title]);

  const findArticleInLocalStorage = (id: string, uid: string): any => {
    const keysToTry = [
      ...Object.keys(localStorage).filter(k => k.startsWith(`campaign_config_${uid}_`) && k.endsWith('_generatedArticles')),
      `campaign_config_${uid}_generatedArticles`,
      'campaign_config_generatedArticles',
      'generatedArticles'
    ];
    for (const key of keysToTry) {
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          const found = Array.isArray(parsed) ? parsed.find((a: any) => a.id === id) : null;
          if (found?.content) return found;
        }
      } catch {}
    }
    return null;
  };

  useEffect(() => {
    async function loadArticle() {
      if (!id) return;
      
      let loadedArticle: any = null;
      
      // Try to fetch from Supabase first (skip if temp id)
      let dbArticle = null;
      if (!id.startsWith('temp_')) {
        dbArticle = await fetchArticleById(id);
      }
      if (dbArticle) {
         console.log(`[Editor] Loaded from DB, content length: ${dbArticle.content?.length || 0}`);
         // ถ้า DB มีบทความแต่ content ว่าง ให้ค้น localStorage แทน
         if (!dbArticle.content || dbArticle.content.trim().length === 0) {
           console.log('[Editor] DB content is empty, searching localStorage...');
           const localArticle = await findArticleInLocalStorage(id, userId);
           if (localArticle?.content) {
             loadedArticle = localArticle;
           } else {
             loadedArticle = dbArticle;
           }
         } else {
           loadedArticle = dbArticle;
         }
       } else {
        console.log(`[Editor] DB not found for id: ${id}, searching localStorage...`);

        // Fallback: ค้นหาจาก localStorage หลาย key ที่เป็นไปได้
        const keysToTry = [
      ...Object.keys(localStorage).filter(k => k.startsWith(`campaign_config_${userId}_`) && k.endsWith('_generatedArticles')),
      `campaign_config_${userId}_generatedArticles`,
          'campaign_config_generatedArticles',
          'generatedArticles'
        ];
        for (const key of keysToTry) {
          try {
            const raw = localStorage.getItem(key);
            if (raw) {
              const parsed = JSON.parse(raw);
              const found = Array.isArray(parsed) ? parsed.find((a: any) => a.id === id) : null;
              if (found) {
                loadedArticle = found;
                break;
              }
            }
          } catch {}
        }
      }

      if (loadedArticle) {
        // Extract the first image from markdown to act as cover_image ONLY if it's explicitly the AI-generated Cover Image
        const imageRegex = /!\[(?:Cover Image|Cover|ปกบทความ).*?\]\((.*?)\)/i;
        if (!loadedArticle.cover_image && loadedArticle.content) {
          const match = loadedArticle.content.match(imageRegex);
          if (match) {
            loadedArticle.cover_image = match[1];
            // Remove the cover image from the content so it doesn't show in the WYSIWYG body
            loadedArticle.content = loadedArticle.content.replace(imageRegex, '').trimStart();
          } else {
            // Fallback: If AI used a different Alt text, grab the first image if it's at the top of the article
            const anyImageMatch = loadedArticle.content.match(/!\[.*?\]\((.*?)\)/);
            if (anyImageMatch && loadedArticle.content.indexOf(anyImageMatch[0]) < 500) {
              loadedArticle.cover_image = anyImageMatch[1];
              loadedArticle.content = loadedArticle.content.replace(anyImageMatch[0], '').trimStart();
            }
          }
        }
        
        // Auto-format AI output: Fix squished lists (e.g., "1. foo 2. bar" -> newlines)
        if (loadedArticle.content) {
          loadedArticle.content = loadedArticle.content.replace(/([ก-๙a-zA-Z”"’')>])\s*((?:\*\*)?\d+\.(?:\*\*)?\s+)/g, '$1\n\n$2');
        }
        
        if (loadedArticle) {
          const typos = {
            'สุญญากาศ': 'สูญญากาศ',
            'สูญากาศ': 'สูญญากาศ',
            'มือาชีพ': 'มืออาชีพ',
            'อาหาร้อน': 'อาหารร้อน',
            'กรไกร': 'กรรไกร',
            'จาการปนเปื้อน': 'จากการปนเปื้อน',
            'จาการซีล': 'จากการซีล',
            'ต้องการะดับ': 'ต้องการระดับ',
            'ข้อควระวัง': 'ข้อควรระวัง',
            'ช่วยับยั้ง': 'ช่วยยับยั้ง',
            'การู้วิธี': 'การรู้วิธี',
            'ช่วยืนยัน': 'ช่วยยืนยัน',
            'พบ่อย': 'พบบ่อย',
            'ช่วยืด': 'ช่วยยืด',
            'โครงสร้างเซล์': 'โครงสร้างเซลล์',
            'ก่อนำ': 'ก่อนนำ',
            'ใน้ำเดือด': 'ในน้ำเดือด',
            'สนิทั้ง': 'สนิททั้ง',
            'การั่วไหล': 'การรั่วไหล',
            'รอย่น': 'รอยย่น',
            'เนื้อาหาร': 'เนื้ออาหาร',
            'เห็ดิบ': 'เห็ดดิบ',
            'หรือาจ': 'หรืออาจ',
            'อย่าง่าย': 'อย่างง่าย',
            'รอยซีลเดิมาซีล': 'รอยซีลเดิมมาซีล',
            'หนึ่งมื้น': 'หนึ่งมื้อ',
            'ออกจากัน': 'ออกจากกัน',
            'กระดูก่อน': 'กระดูกก่อน',
            'ความชื้นี้': 'ความชื้นนี้',
            'ระบไร้อากาศ': 'ระบบไร้อากาศ',
            'การักษา': 'การรักษา',
            'หรือุ่น': 'หรืออุ่น',
            'แบ Sous-vide': 'แบบ Sous-vide',
            'ถูกักไว้': 'ถูกกักไว้',
            'หรืออกซิเจน': 'หรือออกซิเจน',
            'เนื่องจาก๊าซ': 'เนื่องจากก๊าซ',
            'สามารถูกดึง': 'สามารถถูกดึง',
            'แบเรียบ': 'แบบเรียบ',
            'ขั้นตอนี้': 'ขั้นตอนนี้',
            'ตรวจับ': 'ตรวจจับ',
            'ผลัพธ์': 'ผลลัพธ์',
            'หัวดูดึง': 'หัวดูด',
            'ฟุ้ติดลงไป': 'รัดติดลงไป',
            'ดูดสุญากาศ': 'ดูดสูญญากาศ',
            'ธุรกิจำเป็น': 'ธุรกิจจำเป็น',
            'ก้อน้ำแข็ง': 'ก้อนน้ำแข็ง',
            'ฟ่างอากาศ': 'ฟองอากาศ',
            'หรือุณหภูมิ': 'หรืออุณหภูมิ',
            'อุณหูมิห้อง': 'อุณหภูมิห้อง',
            'ปากามาร์คเกอร์': 'ปากกามาร์คเกอร์',
            'แน่นิ่ง': 'แนบสนิท',
            'เปรอฝาแฝด': 'เปรอะเปื้อน',
            'แบไม่มี': 'แบบไม่มี',
            'สุญากาศ': 'สูญญากาศ',
            'เช่น้ำซุป': 'เช่นน้ำซุป',
            'เซล์': 'เซลล์',
            'ระบบบบบ': 'ระบบ',
            'ควบคุมมมม': 'ควบคุม',
            'ป้องกัน้ำ': 'ป้องกันน้ำ',
            'ประอุณหภูมิ': 'ปรับอุณหภูมิ',
            'บอบาง': 'บอบบาง',
            'ผักาดหอม': 'ผักกาดหอม',
            'เอื้อำนวย': 'เอื้ออำนวย',
            'แบเต็มที่': 'แบบเต็มที่',
            'เครื่องแบ ': 'เครื่องแบบ ',
            'แบ Nozzle': 'แบบ Nozzle',
            'แบ External': 'แบบ External',
            'แบ Chamber': 'แบบ Chamber',
            'ระบ Pulse': 'ระบบ Pulse',
            'ทิชู่': 'ทิชชู่',
            'อาจะเท': 'อาจจะเท',
            'กึ่งแข็งแข็ง': 'กึ่งแข็ง',
            'เติบโตได้อาหาร': 'เติบโตได้ อาหาร',
            'ไม่ได้การซีล': 'ไม่ได้ การซีล',
            'ปลอดภัยิ่ง': 'ปลอดภัยยิ่ง',
            'การับมือ': 'การรับมือ'
          };
          
          if (loadedArticle.content) {
            Object.keys(typos).forEach(k => {
              loadedArticle.content = loadedArticle.content.replace(new RegExp(k, 'g'), typos[k as keyof typeof typos]);
            });
          }
          if (loadedArticle.title) {
            Object.keys(typos).forEach(k => {
              loadedArticle.title = loadedArticle.title.replace(new RegExp(k, 'g'), typos[k as keyof typeof typos]);
            });
          }
        }
        setArticle(loadedArticle);

      }
    }
    loadArticle();
  }, [id, userId]);

  useEffect(() => {
    const handleGlobalCopy = async (e: ClipboardEvent) => {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return;

      const container = document.createElement('div');
      for (let i = 0; i < selection.rangeCount; i++) {
        container.appendChild(selection.getRangeAt(i).cloneContents());
      }

      const images = container.querySelectorAll('img');
      let hasLocalImages = false;
      for (const img of Array.from(images)) {
        const src = img.getAttribute('src');
        if (src && (src.startsWith('gemini_img_') || src.startsWith('data:image/') || src.startsWith('http'))) {
          hasLocalImages = true;
          break;
        }
      }

      if (!hasLocalImages) return;

      e.preventDefault();

      await Promise.all(
        Array.from(images).map(async (img) => {
          let src = img.getAttribute('src') || '';
          const alt = img.getAttribute('alt') || '';
          if (src.startsWith('gemini_img_')) {
            const dataUri = await localforage.getItem(src);
            if (dataUri) {
              src = dataUri as string;
            }
          }
          if (src) {
            const compressed = await compressBase64Image(src, 900, 0.70);
            const publicUrl = await uploadImageToSupabase(compressed, alt);
            img.setAttribute('src', publicUrl);
          }
        })
      );

      const htmlContent = container.innerHTML;
      const textContent = selection.toString();

      if (e.clipboardData) {
        e.clipboardData.setData('text/html', htmlContent);
        e.clipboardData.setData('text/plain', textContent);
      }
    };

    document.addEventListener('copy', handleGlobalCopy);
    return () => {
      document.removeEventListener('copy', handleGlobalCopy);
    };
  }, []);

  if (!article) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#020617]">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500 mx-auto"></div>
          <p className="text-slate-400 font-medium">กำลังโหลดบทความ...</p>
        </div>
      </div>
    );
  }

  const handleUpdateField = (field: string, value: string) => {
    latestArticleRef.current = { ...latestArticleRef.current, [field]: value };
    setArticle((prev: any) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    const currentArticle = latestArticleRef.current || article;
    if (!currentArticle) return;

    // Save to local state just in case
    setArticles(prev => prev.map(a => a.id === currentArticle.id ? currentArticle : a));
    
    // Save to Supabase
    try {
      let contentToSave = currentArticle.content || '';
      if (currentArticle.cover_image) {
        contentToSave = `![Cover Image](${currentArticle.cover_image})\n\n` + contentToSave;
      }
      const saved = await saveArticle(currentArticle.title, contentToSave, 'Completed', currentArticle.id);
      if (!saved) throw new Error('save returned nothing');
      if (typeof currentArticle.meta_description === 'string') await saveMetaDescription(saved.id, currentArticle.meta_description);
      setShowSaveToast(true);
      setTimeout(() => setShowSaveToast(false), 3000);
    } catch (e) {
      console.error('Failed to save to Supabase:', e);
      alert('บันทึกในเครื่องสำเร็จ แต่ไม่สามารถบันทึกลงฐานข้อมูลได้');
    }
  };

  // เผยแพร่ใช้เนื้อหาจาก DB จึงต้องบันทึกการแก้ล่าสุดให้สำเร็จก่อน
  const saveBeforePublish = async () => {
    const current = latestArticleRef.current || article;
    const cover = current.cover_image ? `![Cover Image](${current.cover_image})\n\n` : '';
    const saved = await saveArticle(current.title, cover + (current.content || ''), 'Completed', current.id);
    if (!saved) throw new Error('บันทึกบทความไม่สำเร็จ จึงยังไม่ได้เผยแพร่');
    if (typeof current.meta_description === 'string') await saveMetaDescription(saved.id, current.meta_description);
  };

  const handleExportWord = async () => {
    if (isExportingWord) return;
    setIsExportingWord(true);
    try {
      const current = latestArticleRef.current || article;
      await exportArticleToWord(current.title || 'article', current.content || '', { coverImage: current.cover_image || undefined });
    } catch (e) {
      console.error('Export Word failed:', e);
      alert('Export Word ไม่สำเร็จ: ' + (e instanceof Error ? e.message : 'Unknown error'));
    }
    setIsExportingWord(false);
  };

  // คัดลอกบทความตามที่เห็นบนหน้าจอ (หัวเรื่อง + เนื้อหา + รูป) ไม่อัปโหลดรูปใหม่
  const handleCopyToWordNotion = async () => {
    try {
      setIsCopying(true);
      const titleHtml = `<h1>${article.title}</h1>`;
      const bodyHtml = await mdToHtml(article.content || '');
      const combinedHtml = `${titleHtml}
${bodyHtml}`;
      const plainText = `# ${article.title}

${article.content || ''}`;
      if (navigator.clipboard && (window as any).ClipboardItem) {
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': new Blob([combinedHtml], { type: 'text/html' }),
            'text/plain': new Blob([plainText], { type: 'text/plain' }),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(plainText);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error('Failed to copy', e);
      alert('คัดลอกไม่สำเร็จ ลองใหม่อีกครั้ง');
    } finally {
      setIsCopying(false);
    }
  };

  const meta = String(article.meta_description || '');
  const checks: SeoCheck[] = [
    ...seoChecks(article.title || '', article.content || '', article.keyword || '', [], !!article.cover_image)
      .filter(c => c.label !== 'มีลิงก์ภายในเว็บ'),
    { label: 'มีคำอธิบายใต้ชื่อยาวพอดี', ok: meta.length >= 100 && meta.length <= 170, hint: `ตอนนี้ ${meta.length} ตัว ควรอยู่ที่ 100–170` },
  ];
  const score = seoScore(checks);
  const characters = String(article.content || '').replace(/!\[[^\]]*\]\([^)]*\)|[#*_>|`\s-]/g, '').length;
  const slug = String(article.keyword || article.title || '').trim().replace(/\s+/g, '-').slice(0, 40);

  const askMeta = async () => {
    setWritingMeta(true);
    try {
      const { description } = await writeMeta({ title: article.title, content: article.content, keyword: article.keyword });
      handleUpdateField('meta_description', description);
    } catch (e: any) {
      alert(e.message);
    } finally {
      setWritingMeta(false);
    }
  };

  const bar = 'inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-colors disabled:opacity-50';
  const card = 'rounded-xl border border-slate-200 bg-white p-4';
  const input = 'w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-600';

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-[#EEF2F0] font-sans text-slate-800">
      <header className="flex shrink-0 flex-wrap items-center gap-2 bg-[#0C2A1E] px-3 py-2 text-white sm:px-4">
        <Mascot pose="book" className="hidden size-12 shrink-0 md:block" />
        <button type="button" onClick={() => navigate(-1)} className={`${bar} !px-2 hover:bg-white/10`} aria-label="ย้อนกลับ"><ArrowLeft className="size-5" /></button>
        <div className="min-w-0 flex-1 basis-40">
          <Link to="/articles" className="block text-xs text-emerald-200/80 hover:text-white">บทความ</Link>
          <p className="truncate text-sm font-semibold">{article.title || 'ยังไม่มีชื่อ'}</p>
        </div>
        <div className="flex rounded-lg bg-white/10 p-0.5">
          {([[true, 'เขียน', Pencil], [false, 'ดูตัวอย่าง', Eye]] as const).map(([value, text, Icon]) => (
            <button key={text} type="button" onClick={() => setIsEditing(value)} aria-pressed={isEditing === value}
              className={`${bar} !h-8 ${isEditing === value ? 'bg-white text-[#0C2A1E]' : 'text-emerald-50 hover:bg-white/10'}`}><Icon className="size-4" /> {text}</button>
          ))}
        </div>
        <button type="button" onClick={() => setToolsOpen(true)} className={`${bar} bg-white/10 hover:bg-white/20`}><Sparkles className="size-4" /> เครื่องมือ AI</button>
        <button type="button" onClick={handleSave} className={`${bar} bg-white/10 hover:bg-white/20`}><Save className="size-4" /> บันทึก</button>
        <button type="button" onClick={() => setPublishOpen(true)} className={`${bar} bg-emerald-400 text-[#06231A] hover:bg-emerald-300`}><Send className="size-4" /> เผยแพร่</button>
        <ArticleTools open={toolsOpen} onClose={() => setToolsOpen(false)} article={article} onApply={content => handleUpdateField('content', content)} />
        <PublishDialog articles={publishOpen ? [{ id: article.id, title: article.title }] : []} onClose={() => setPublishOpen(false)} beforePublish={saveBeforePublish} />
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        {/* โครงบทความ */}
        <nav className="hidden w-64 shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-white p-3 xl:flex" aria-label="โครงบทความ">
          <p className="px-2 pb-2 text-sm font-bold text-slate-900">โครงบทความ</p>
          <p className="px-2 pb-3 text-xs text-slate-500">ลากเพื่อสลับลำดับ</p>
          <div className="space-y-0.5" onDragLeave={handleDragLeave}>
            {outlineSections.map((sec, idx) => (
              <div key={idx} draggable onDragStart={e => handleDragStart(e, idx)} onDragOver={e => handleDragOver(e, idx)} onDrop={e => handleDrop(e, idx)} onDragEnd={handleDragEnd}
                className={`group relative flex cursor-grab items-center rounded-lg border-y-2 border-transparent px-2 py-1.5 text-[13px] hover:bg-emerald-50 ${draggedIndex === idx ? 'opacity-30' : ''} ${dragOverInfo?.index === idx ? (dragOverInfo.position === 'top' ? '!border-t-emerald-500' : '!border-b-emerald-500') : ''}`}>
                <span className={`truncate ${sec.level === 3 ? 'pl-4 text-slate-500' : 'font-semibold text-slate-700'}`} title={sec.title}>{sec.title}</span>
                <span className="absolute right-1 hidden rounded-md border border-slate-200 bg-white group-focus-within:flex group-hover:flex">
                  <button type="button" aria-label="เลื่อนขึ้น" onClick={() => moveSection(idx, 'up')} disabled={idx === 0} className="p-1 disabled:opacity-30"><ChevronUp className="size-3.5" /></button>
                  <button type="button" aria-label="เลื่อนลง" onClick={() => moveSection(idx, 'down')} disabled={idx === outlineSections.length - 1} className="p-1 disabled:opacity-30"><ChevronDown className="size-3.5" /></button>
                </span>
              </div>
            ))}
            {outlineSections.length === 0 && <p className="px-2 text-xs text-slate-400">ยังไม่มีหัวข้อ ใช้ปุ่ม H2 หรือ H3</p>}
          </div>
        </nav>

        {/* หน้ากระดาษ */}
        <main className="min-w-0 shrink-0 p-3 sm:p-6 lg:flex-1 lg:shrink lg:overflow-y-auto">
          <article className="mx-auto max-w-[880px] rounded-2xl bg-white px-6 pb-6 pt-8 shadow-sm sm:px-12">
            {isEditing ? (
              <textarea ref={titleTextareaRef} rows={1} value={article.title || ''} onChange={e => handleUpdateField('title', e.target.value)}
                aria-label="ชื่อบทความ" placeholder="ชื่อบทความ"
                className="mb-2 w-full resize-none overflow-hidden rounded-lg bg-transparent text-3xl font-bold leading-snug text-slate-900 outline-none placeholder:text-slate-300 focus:bg-emerald-50/50" />
            ) : (
              <h1 className="mb-2 text-3xl font-bold leading-snug text-slate-900">{article.title || 'ยังไม่มีชื่อ'}</h1>
            )}
            <p className="mb-5 text-xs text-slate-500">
              {new Date(Number(article.date) || article.created_at || article.date || Date.now()).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })} · {characters.toLocaleString()} ตัวอักษร
            </p>
            {isEditing ? (
              <WysiwygEditor content={article.content || ''} onChange={markdown => handleUpdateField('content', markdown)} />
            ) : (
              <div className="markdown-body max-w-none pb-16 text-base leading-relaxed text-slate-700">
                <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]} rehypePlugins={[rehypeRaw]} components={{ img: MarkdownImage }}>
                  {article.content || ''}
                </ReactMarkdown>
              </div>
            )}
          </article>
        </main>

        {/* แผงข้าง */}
        <aside className="w-full shrink-0 space-y-4 border-t border-slate-200 bg-slate-50 p-4 lg:w-[360px] lg:overflow-y-auto lg:border-l lg:border-t-0">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-1">
            {([['seo', 'SEO'], ['media', 'รูปปกและไฟล์']] as const).map(([value, text]) => (
              <button key={value} type="button" onClick={() => setActiveTab(value)} aria-pressed={activeTab === value}
                className={`h-8 rounded-md text-sm font-semibold ${activeTab === value ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-600'}`}>{text}</button>
            ))}
          </div>

          {activeTab === 'seo' ? (
            <>
              <div className={`${card} flex items-center gap-4`}>
                <ScoreRing value={score} size={84} label="" />
                <div>
                  <p className="font-bold text-slate-900">คะแนน SEO</p>
                  <p className="text-sm text-slate-500">ผ่าน {checks.filter(c => c.ok).length} จาก {checks.length} ข้อ</p>
                </div>
              </div>

              <label className="block text-sm font-semibold text-slate-800">คีย์เวิร์ดหลัก
                <input className={`${input} mt-1.5 h-10 font-normal`} value={article.keyword || ''} onChange={e => handleUpdateField('keyword', e.target.value)} placeholder="เช่น ยิงเลเซอร์โลโก้" />
              </label>

              <div className={card} aria-label="ตัวอย่างผลค้นหา">
                <p className="mb-2 text-xs font-semibold text-slate-500">ตัวอย่างบน Google</p>
                <p className="truncate text-xs text-slate-600">เว็บของคุณ › {slug || '…'}</p>
                <p className="line-clamp-1 text-[17px] leading-snug text-[#1a0dab]">{article.title || 'ชื่อบทความ'}</p>
                <p className="line-clamp-2 text-[13px] leading-relaxed text-slate-600">{meta || 'ยังไม่มีคำอธิบาย Google จะหยิบข้อความจากหน้าเอง'}</p>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="ed-meta" className="text-sm font-semibold text-slate-800">คำอธิบายใต้ชื่อ</label>
                  <button type="button" onClick={askMeta} disabled={writingMeta} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 disabled:opacity-50">
                    <Sparkles className={`size-3.5 ${writingMeta ? 'animate-pulse' : ''}`} /> {writingMeta ? 'กำลังเขียน…' : 'ให้ AI เขียน'}
                  </button>
                </div>
                <textarea id="ed-meta" className={`${input} h-28 resize-none py-2`} value={meta} onChange={e => handleUpdateField('meta_description', e.target.value)} placeholder="สรุป 1–2 ประโยคให้คนอยากคลิก" />
                <p className="mt-1 text-right text-xs tabular-nums text-slate-400">{meta.length}/160</p>
              </div>

              <ul className={`${card} space-y-2.5`}>
                {[...checks].sort((a, b) => Number(a.ok) - Number(b.ok)).map(c => (
                  <li key={c.label} className="flex items-start gap-2 text-[13px]">
                    {c.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-label="ผ่าน" /> : <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-500" aria-label="ควรแก้" />}
                    <span className={c.ok ? 'text-slate-500' : 'font-medium text-slate-800'}>{c.label}{!c.ok && <span className="block text-xs font-normal text-slate-500">{c.hint}</span>}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <div className={card}>
                <p className="mb-2 text-sm font-semibold text-slate-800">ภาพปก</p>
                {article.cover_image ? (
                  <button type="button" onClick={() => setIsImageModalOpen(true)} className="block aspect-video w-full overflow-hidden rounded-lg border border-slate-200" aria-label="ดูภาพเต็ม">
                    <MarkdownImage src={article.cover_image} alt="ภาพปก" className="m-0 h-full w-full object-cover" />
                  </button>
                ) : <div className="flex aspect-video items-center justify-center rounded-lg border border-dashed border-slate-300 text-sm text-slate-400">ยังไม่มีภาพปก</div>}
                <button type="button" onClick={() => setFeaturedImageModalOpen(true)} className={`${bar} mt-3 w-full justify-center border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>
                  <ImageIcon className="size-4" /> {article.cover_image ? 'เปลี่ยนภาพปก' : 'เพิ่มภาพปก'}
                </button>
              </div>
              <div className={`${card} space-y-2`}>
                <p className="text-sm font-semibold text-slate-800">นำบทความออกไปใช้ที่อื่น</p>
                <button type="button" onClick={handleCopyToWordNotion} disabled={isCopying} className={`${bar} w-full justify-center border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>
                  {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />} {isCopying ? 'กำลังคัดลอก…' : copied ? 'คัดลอกแล้ว' : 'คัดลอกทั้งบทความ'}
                </button>
                <button type="button" onClick={handleExportWord} disabled={isExportingWord} className={`${bar} w-full justify-center border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`}>
                  <Download className="size-4" /> {isExportingWord ? 'กำลังสร้างไฟล์…' : 'ดาวน์โหลด Word'}
                </button>
              </div>
            </>
          )}
        </aside>
      </div>

      {/* Save Success Toast */}
      {showSaveToast && (
        <div className="max-md:!bottom-20 fixed bottom-6 right-6 z-[100] flex items-center gap-3 bg-white text-slate-900 px-5 py-3.5 rounded-xl shadow-2xl animate-in slide-in-from-bottom-5 fade-in duration-300">
          <div className="bg-green-500/20 p-1.5 rounded-full">
            <CheckCircle2 className="w-5 h-5 text-green-400" />
          </div>
          <div>
            <p className="text-[14px] font-bold">บันทึกเสร็จสิ้น</p>
            <p className="text-[12px] text-slate-700">อัปเดตบทความลงฐานข้อมูลเรียบร้อยแล้ว</p>
          </div>
        </div>
      )}

      {/* Image Modal */}
      <Dialog open={isImageModalOpen} onOpenChange={setIsImageModalOpen}>
        <DialogContent className="max-w-5xl bg-transparent border-0 shadow-none p-0 sm:p-0 flex items-center justify-center overflow-hidden">
          <div className="relative group w-full flex justify-center">
            <MarkdownImage 
              src={article?.cover_image || ''} 
              alt="Full Cover" 
              className="max-w-full max-h-[85vh] rounded-3xl shadow-2xl object-contain border-4 border-white/20"
              style={{ margin: 0, boxShadow: 'none' }}
            />
          </div>
        </DialogContent>
      </Dialog>

      {/* Featured Image Editor Modal */}
      <Dialog open={featuredImageModalOpen} onOpenChange={setFeaturedImageModalOpen}>
        <DialogContent className="max-w-md bg-white border border-slate-100 rounded-3xl p-6 shadow-xl">
          <h3 className="text-lg font-bold text-slate-800 mb-4">เปลี่ยนรูปภาพปก (Featured Image)</h3>
          
          <Tabs defaultValue="url" className="w-full">
            <TabsList className="w-full grid grid-cols-3 mb-4 bg-slate-100 p-1 rounded-xl">
              <TabsTrigger value="url" className="rounded-lg text-xs font-semibold data-[state=active]:bg-white data-[state=active]:shadow-sm">URL</TabsTrigger>
              <TabsTrigger value="upload" className="rounded-lg text-xs font-semibold data-[state=active]:bg-white data-[state=active]:shadow-sm">อัปโหลด</TabsTrigger>
              <TabsTrigger value="ai" className="rounded-lg text-xs font-semibold data-[state=active]:bg-white data-[state=active]:shadow-sm">AI</TabsTrigger>
            </TabsList>

            <TabsContent value="url" className="space-y-4">
              <p className="text-sm text-slate-500">ระบุ URL ของรูปภาพปกใหม่</p>
              <Input 
                value={featuredImageUrlInput} 
                onChange={(e) => setFeaturedImageUrlInput(e.target.value)} 
                placeholder="https://example.com/image.jpg"
                className="h-12 rounded-xl bg-slate-50 border-slate-200"
                onKeyDown={(e) => { 
                  if (e.key === 'Enter' && featuredImageUrlInput !== 'https://') { 
                    handleUpdateField('cover_image', featuredImageUrlInput); 
                    setFeaturedImageModalOpen(false); 
                  } 
                }}
              />
              <div className="flex justify-end gap-3 mt-2">
                <Button variant="ghost" onClick={() => setFeaturedImageModalOpen(false)} className="rounded-xl">ยกเลิก</Button>
                <Button onClick={() => { if (featuredImageUrlInput !== 'https://') { handleUpdateField('cover_image', featuredImageUrlInput); setFeaturedImageModalOpen(false); } }} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md">ตั้งเป็นภาพปก</Button>
              </div>
            </TabsContent>

            <TabsContent value="upload" className="space-y-4">
              <p className="text-sm text-slate-500">อัปโหลดรูปภาพจากเครื่องของคุณ</p>
              <div className="border-2 border-dashed border-slate-200 rounded-xl p-8 flex flex-col items-center justify-center bg-slate-50 relative hover:bg-slate-100 transition-colors cursor-pointer">
                <ImageIcon className="w-8 h-8 text-slate-400 mb-2" />
                <span className="text-sm font-medium text-slate-600">{isProcessingFeaturedImage ? 'กำลังอัปโหลด...' : 'คลิกเพื่อเลือกไฟล์รูปภาพ'}</span>
                <input 
                  type="file" 
                  accept="image/*" 
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed" 
                  disabled={isProcessingFeaturedImage}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setIsProcessingFeaturedImage(true);
                    try {
                      const reader = new FileReader();
                      reader.onloadend = async () => {
                        const base64data = reader.result as string;
                        const url = await uploadImageToSupabase(base64data);
                        handleUpdateField('cover_image', url);
                        setFeaturedImageModalOpen(false);
                        setIsProcessingFeaturedImage(false);
                      };
                      reader.readAsDataURL(file);
                    } catch (err) {
                      console.error(err);
                      setIsProcessingFeaturedImage(false);
                    }
                  }}
                />
              </div>
            </TabsContent>

            <TabsContent value="ai" className="space-y-4">
              <p className="text-sm text-slate-500">สร้างภาพปกใหม่ด้วย AI (Seeddream)</p>
              <Textarea 
                value={featuredImageAiPrompt} 
                onChange={(e) => setFeaturedImageAiPrompt(e.target.value)} 
                placeholder="อธิบายภาพปกที่คุณต้องการ..."
                className="min-h-[100px] rounded-xl bg-slate-50 border-slate-200"
              />
              <div className="flex justify-end gap-3 mt-2">
                <Button variant="ghost" onClick={() => setFeaturedImageModalOpen(false)} className="rounded-xl">ยกเลิก</Button>
                <Button 
                  disabled={isProcessingFeaturedImage || !featuredImageAiPrompt.trim()} 
                  onClick={async () => {
                    if (!featuredImageAiPrompt.trim()) return;
                    setIsProcessingFeaturedImage(true);
                    try {
                      const dataUri = await generateImageDataUri(featuredImageAiPrompt, '16:9');
                      const finalUrl = await uploadImageToSupabase(dataUri, featuredImageAiPrompt);
                      handleUpdateField('cover_image', finalUrl);
                      setFeaturedImageModalOpen(false);
                    } catch (err) {
                      console.error(err);
                      alert('เกิดข้อผิดพลาดในการสร้างภาพ: ' + (err instanceof Error ? err.message : 'Unknown error'));
                    }
                    setIsProcessingFeaturedImage(false);
                  }} 
                  className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md flex items-center gap-2"
                >
                  {isProcessingFeaturedImage ? (
                    <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> กำลังสร้างภาพ...</>
                  ) : (
                    '✨ สร้างเป็นภาพปก'
                  )}
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
}
