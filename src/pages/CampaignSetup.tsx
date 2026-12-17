// Replace all of App default export with CampaignSetup default export + wrap Link to dashboard logic
import React, { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import { 
  Settings2, FileText, Image as ImageIcon, Link as LinkIcon, 
  ChevronRight, LayoutDashboard, Feather, Sparkles, Plus, X, User,
  Search, PlaySquare, Video, SearchCode, Edit3, Trash2, Loader2, Copy, GripVertical, ChevronUp, ChevronDown,
  AlignLeft, List, BookOpen, Type, Layout, ExternalLink,
  MoreHorizontal, Eye, Send, Newspaper, Youtube, Menu,
  Users, BarChart3, UploadCloud, CheckCircle2, Hash, RefreshCw, Download
} from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import AppLayout from '@/components/AppLayout';
import { listKnowledge } from '@/lib/tools';
import { knowledgeSources } from '@/lib/knowledge';
import PublicationList from '@/components/PublicationList';
import { generateArticle } from '@/services/ai';
import { saveArticle, fetchUserArticles, fetchArticleById } from '@/lib/articles';
import { pushCampaign, type CampaignContext } from '@/lib/campaignSync';
import { saveGenSnapshot, getGenSnapshot } from '@/lib/genSnapshots';
import { exportArticleToWord } from '@/lib/exportWord';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import localforage from 'localforage';

const MarkdownImage = ({ src, alt, ...props }: any) => {
  const [imgSrc, setImgSrc] = useState<string>(src || '');

  useEffect(() => {
    if (src && src.startsWith('gemini_img_')) {
      localforage.getItem(src).then((dataUri) => {
        if (dataUri) {
          setImgSrc(dataUri as string);
        }
      }).catch(console.error);
    }
  }, [src]);

  return (
    <img 
      {...props} 
      src={imgSrc} 
      alt={alt}
      style={{ maxWidth: '100%', borderRadius: '8px', margin: '1rem auto', display: 'block' }} 
      referrerPolicy="no-referrer" 
    />
  );
};

// Data models
interface ArticleConfig {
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
  reviewed?: boolean; // ตั้งค่า SEO แล้ว กดสร้างได้

  keyTakeaways?: boolean;
  aeo?: boolean;
  conclusion?: boolean;
  faqs?: boolean;
  articleSize?: string;
  linksPerH2?: number;
  autoExternalLinks?: boolean;
  autoYoutube?: boolean;
  imageProvider?: string;
  imageStyle?: string;
  customApiKey?: string;
  customOpenAiApiKey?: string;
  textApiPrompt?: string;
  imageApiPrompt?: string;
  customReplacements?: string;
}

interface ArticleItem {
  id: string;
  keyword: string;
  title: string;
  language: string; // The active language (either from template or overridden)
  overrides?: Partial<ArticleConfig>; // Custom settings just for this row
}

const TagInput = ({ tags, setTags, placeholder }: { tags: string[], setTags: (t: string[]) => void, placeholder: string }) => {
  const [input, setInput] = useState('');
  
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && input.trim()) {
      e.preventDefault();
      if (!tags.includes(input.trim()) && tags.length < 5) {
        setTags([...tags, input.trim()]);
        setInput('');
      }
    }
  };

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  return (
    <div className="flex flex-col gap-2 relative">
      <div className="flex flex-wrap gap-2 mb-2 min-h-[32px]">
        {tags.map(tag => (
          <Badge key={tag} className="bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 flex items-center gap-1.5 rounded-md text-xs font-medium transition-colors shadow-none">
            {tag}
            <X className="w-3 h-3 cursor-pointer text-emerald-400 hover:text-emerald-600" onClick={() => removeTag(tag)} />
          </Badge>
        ))}
      </div>
      <Input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={tags.length >= 5 ? "จำกัดคีย์เวิร์ดสูงสุดแล้ว" : placeholder}
        disabled={tags.length >= 5}
        className="bg-white border-slate-100 rounded-lg focus-visible:ring-emerald-500"
      />
      <p className="text-xs text-slate-500 mt-1 text-right">{tags.length} / 5 keywords</p>
    </div>
  );
};

const InlineTagInput = ({ tags, setTags, placeholder, buttonText, maxTags = 10 }: { tags: string[], setTags: (t: string[]) => void, placeholder: string, buttonText?: string, maxTags?: number }) => {
  const [input, setInput] = useState('');
  
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && input.trim()) {
      e.preventDefault();
      if (!tags.includes(input.trim()) && tags.length < maxTags) {
        setTags([...tags, input.trim()]);
        setInput('');
      }
    }
  };

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {tags.map((tag, idx) => (
          <div key={`${tag}-${idx}`} className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-lg group hover:bg-slate-200 transition-colors">
            <span className="text-sm text-slate-700 font-medium">{tag}</span>
            <X className="w-4 h-4 cursor-pointer text-slate-500 hover:text-red-500" onClick={() => removeTag(tag)} />
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={tags.length >= maxTags ? "Reached limit" : placeholder}
          disabled={tags.length >= maxTags}
          className="flex-1 rounded-xl h-12"
        />
        <Button 
          onClick={() => {
            if (input.trim() && tags.length < maxTags) {
              setTags([...tags, input.trim()]);
              setInput('');
            }
          }}
          disabled={!input.trim() || tags.length >= maxTags}
          className="bg-emerald-600 hover:bg-emerald-700 text-slate-900 rounded-xl px-6 h-12"
        >
          {buttonText || "Add"}
        </Button>
      </div>
      <p className="text-xs text-slate-500">{tags.length} / {maxTags} items</p>
    </div>
  );
};

// ตัวแก้โครงหัวข้อ: เรียงลำดับได้ (ลากหรือปุ่มลูกศร), เลือกระดับ H2/H3, แก้ข้อความในแถวได้ทันที
// เก็บเป็น string[] เดิม: หัวข้อ H3 ขึ้นต้นด้วย "### " ส่วน H2 เก็บเป็นข้อความเปล่าๆ
const OUTLINE_SUGGESTIONS = ['บทนำ', 'คืออะไร', 'ข้อดี', 'วิธีเลือกซื้อ', 'ข้อควรระวัง', 'ราคา', 'คำถามที่พบบ่อย', 'สรุป'];
const OutlineEditor = ({ items, setItems, max = 20 }: { items: string[]; setItems: (t: string[]) => void; max?: number }) => {
  const [draft, setDraft] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const isH3 = (t: string) => t.startsWith('### ');
  const textOf = (t: string) => (isH3(t) ? t.slice(4) : t);
  const make = (text: string, h3: boolean) => (h3 ? `### ${text}` : text);
  const update = (i: number, next: string) => { const c = [...items]; c[i] = next; setItems(c); };
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const c = [...items]; const [x] = c.splice(from, 1); c.splice(to, 0, x); setItems(c);
  };
  const add = (text: string) => {
    const t = text.trim();
    if (!t || items.length >= max || items.some(i => textOf(i) === t)) return;
    setItems([...items, t]); setDraft('');
  };
  let h2n = 0;
  return (
    <div className="space-y-4">
      {items.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-5 py-6 text-center">
          <p className="font-semibold text-slate-800">ยังไม่ได้กำหนดหัวข้อ</p>
          <p className="text-sm text-slate-500 mt-1">AI จะวางโครงให้เองโดยอัตโนมัติ หรือเลือกหัวข้อที่ใช้บ่อยด้านล่างเพื่อเริ่มต้น</p>
        </div>
      ) : (
        <ol className="space-y-2">
          {items.map((it, i) => {
            const h3 = isH3(it);
            if (!h3) h2n += 1;
            return (
              <li
                key={i}
                draggable
                onDragStart={() => setDragIdx(i)}
                onDragOver={(e) => { e.preventDefault(); setOverIdx(i); }}
                onDragEnd={() => { setDragIdx(null); setOverIdx(null); }}
                onDrop={() => { if (dragIdx !== null) move(dragIdx, i); setDragIdx(null); setOverIdx(null); }}
                className={`group flex items-center gap-2 rounded-xl border bg-white pl-1.5 pr-2 py-1.5 transition ${h3 ? 'ml-8' : ''} ${overIdx === i && dragIdx !== null && dragIdx !== i ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-slate-200'} ${dragIdx === i ? 'opacity-40' : ''}`}
              >
                <span className="cursor-grab active:cursor-grabbing text-slate-300 group-hover:text-slate-500 px-1" title="ลากเพื่อเรียงลำดับ"><GripVertical className="w-4 h-4" /></span>
                <button
                  type="button"
                  onClick={() => update(i, make(textOf(it), !h3))}
                  title="สลับระหว่างหัวข้อหลัก (H2) และหัวข้อย่อย (H3)"
                  className={`shrink-0 h-7 min-w-9 rounded-md px-2 text-xs font-bold ${h3 ? 'bg-sky-100 text-sky-700' : 'bg-emerald-100 text-emerald-700'}`}
                >{h3 ? 'H3' : 'H2'}</button>
                <input
                  value={textOf(it)}
                  onChange={(e) => update(i, make(e.target.value, h3))}
                  className="flex-1 min-w-0 bg-transparent text-[15px] font-medium text-slate-900 outline-none px-1 py-1.5 rounded focus:bg-slate-50"
                  aria-label={`หัวข้อที่ ${i + 1}`}
                />
                <span className="flex items-center opacity-60 group-hover:opacity-100 transition">
                  <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} className="p-1.5 text-slate-500 hover:text-slate-900 disabled:opacity-20" title="เลื่อนขึ้น"><ChevronUp className="w-4 h-4" /></button>
                  <button type="button" onClick={() => move(i, i + 1)} disabled={i === items.length - 1} className="p-1.5 text-slate-500 hover:text-slate-900 disabled:opacity-20" title="เลื่อนลง"><ChevronDown className="w-4 h-4" /></button>
                  <button type="button" onClick={() => setItems(items.filter((_, k) => k !== i))} className="p-1.5 text-slate-400 hover:text-red-600" title="ลบหัวข้อ"><Trash2 className="w-4 h-4" /></button>
                </span>
              </li>
            );
          })}
        </ol>
      )}

      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(draft); } }}
          placeholder={items.length >= max ? `ครบ ${max} หัวข้อแล้ว` : 'พิมพ์หัวข้อ แล้วกด Enter เพื่อเพิ่ม'}
          disabled={items.length >= max}
          className="well flex-1 h-11 rounded-lg px-3.5 text-sm"
        />
        <Button type="button" onClick={() => add(draft)} disabled={!draft.trim() || items.length >= max} className="h-11"><Plus className="w-4 h-4" /> เพิ่ม</Button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-slate-500 mr-1">เพิ่มด่วน:</span>
        {OUTLINE_SUGGESTIONS.filter(sg => !items.some(i => textOf(i) === sg)).map(sg => (
          <button key={sg} type="button" onClick={() => add(sg)} disabled={items.length >= max} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 hover:border-emerald-400 hover:text-emerald-700 hover:bg-emerald-50 transition disabled:opacity-40">+ {sg}</button>
        ))}
        <span className="ml-auto text-xs text-slate-400 tabular-nums">{items.length}/{max}</span>
      </div>
    </div>
  );
};

const DynamicInputList = ({ items, setItems, placeholder, buttonText, maxItems = 10 }: { items: string[], setItems: (t: string[]) => void, placeholder: string, buttonText: string, maxItems?: number }) => {
  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <div key={index} className="flex items-center gap-2">
          <Input
            value={item}
            onChange={(e) => {
              const newItems = [...items];
              newItems[index] = e.target.value;
              setItems(newItems);
            }}
            placeholder={placeholder}
            className="flex-1 rounded-lg"
          />
          <button 
            onClick={() => {
              const newItems = [...items];
              newItems.splice(index, 1);
              setItems(newItems);
            }} 
            className="text-slate-700 hover:text-red-600 p-2 shrink-0 transition-colors"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      ))}
      {items.length < maxItems && (
        <div 
          onClick={() => setItems([...items, ""])}
          className="flex items-center text-emerald-600 font-semibold cursor-pointer pt-1 hover:underline underline-offset-2 w-max"
        >
          <Plus className="w-4 h-4 mr-1.5" />
          {buttonText}
        </div>
      )}
    </div>
  );
};

interface CampaignSetupProps {
  /** มีค่าเมื่อเชื่อมฐานข้อมูลได้ — ไม่มี = เก็บในเครื่องอย่างเดียว */
  context?: CampaignContext;
  projectBar?: (busy: boolean, syncFailed: boolean) => React.ReactNode;
}

export default function CampaignSetup({ context, projectBar }: CampaignSetupProps = {}) {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  // ส่วนท้าย key ใน localStorage ของโปรเจ็กต์ที่เปิดอยู่
  const scope: string | undefined = user?.id ? (context?.scope ?? user.id) : undefined;
  const articleMeta = (configSnapshot?: Record<string, any>) =>
    context ? { workspaceId: context.workspaceId, campaignId: context.campaignId, configSnapshot } : undefined;

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user }, error }) => {
      // Intentionally ignoring network errors to prevent overlays
      if (user) {
        setUser(user);
      } else {
        navigate('/');
      }
    }).catch(() => {
      // Ignore uncaught fetch errors silently
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        navigate('/');
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  // Automatic Seeding Logic for empty state
  useEffect(() => {
    if (!user) return; // Wait until auth state is loaded

    // ONLY seed the forklift undercarriage campaign if logged in as kaojaonew@gmail.com
    if (user.email === 'kaojaonew@gmail.com') {
      const isSeeded = localStorage.getItem('campaign_forklift_under_seeded');

      if (!isSeeded) {
        const dataToImport = [
          { keyword: "อะไหล่ช่วงล่างรถโฟล์คลิฟท์", title: "อะไหล่ช่วงล่างรถโฟล์คลิฟท์การตรวจสอบและเปลี่ยน" },
          { keyword: "ยางรถโฟล์คลิฟท์ชนิดต่างๆ", title: "ควรเลือกอย่างไรสำหรับยางรถโฟล์คลิฟท์ชนิดต่างๆ แข็ง นิ่ม โฟม" },
          { keyword: "ล้อและแบริ่งรถโฟล์คลิฟท์", title: "ล้อและแบริ่งรถโฟล์คลิฟท์ เมื่อไหร่ควรเปลี่ยน" },
          { keyword: "ระบบบังคับเลี้ยว", title: "ระบบบังคับเลี้ยวและอะไหล่รถโฟล์คลิฟท์การดูแลให้คล่องตัว" },
          { keyword: "โช้คอัพรถโฟล์คลิฟท์", title: "โช้คอัพรถโฟล์คลิฟท์ ความรู้ด้านลดการสั่นสะเทือน" },
          { keyword: "เพลาและข้อต่อรถโฟล์คลิฟท์", title: "เพลาและข้อต่อรถโฟล์คลิฟท์ควรตรวจสอบอย่างไร" }
        ];
        const newItems = dataToImport.map((item, index) => {
          const base = {
            id: 'forklift-under-auto-' + Date.now() + '-' + index,
            keyword: item.keyword,
            title: item.title,
            language: 'thai'
          };
          if (index > 0) {
            return {
              ...base,
              overrides: {
                secondaryKeywords: ["อะไหล่ช่วงล่างรถโฟล์คลิฟท์"],
                language: "thai",
                targetCountry: "thailand",
                tone: "professional",
                pov: "third",
                formality: "formal",
                autoExternalLinks: false
              }
            };
          }
          return base;
        });
        setInputs(newItems);
        localStorage.setItem('campaign_inputs', JSON.stringify(newItems));
        localStorage.setItem('campaign_forklift_under_seeded', 'true');
      }

      const isVacuumSeeded = localStorage.getItem('campaign_vacuum_seeded');
      if (!isVacuumSeeded) {
        const dataToImport = [
          { keyword: "เครื่องซีลสูญญากาศสำหรับอาหาร", title: "เครื่องซีลสูญญากาศสำหรับอาหาร ยืดอายุได้จริงแค่ไหน" },
          { keyword: "เครื่องซีลสูญญากาศยืดอายุอาหารได้จริงไหม", title: "เครื่องซีลสูญญากาศยืดอายุอาหารได้จริงไหม หลักการทางวิทยาศาสตร์" },
          { keyword: "อาหารที่เหมาะซีลสูญญากาศ", title: "อาหารที่เหมาะซีลสูญญากาศ มีอะไรบ้าง" },
          { keyword: "อาหารที่ห้ามซีลสูญญากาศ", title: "อาหารที่ห้ามซีลสูญญากาศ อันตรายถ้าทำผิด" },
          { keyword: "เครื่องซีลสูญญากาศใช้กับผักผลไม้เพื่อยืดความสดได้ไหม", title: "เครื่องซีลสูญญากาศใช้กับผักผลไม้เพื่อยืดความสดได้ไหม" },
          { keyword: "เครื่องซีลสูญญากาศอาหารแห้ง", title: "เครื่องซีลสูญญากาศอาหารแห้ง กรอบได้นานแค่ไหน" },
          { keyword: "เครื่องซีลสูญญากาศอาหารแช่แข็ง", title: "เครื่องซีลสูญญากาศอาหารแช่แข็งกับการป้องกัน Freezer Burn" },
          { keyword: "เครื่องซีลสูญญากาศสำหรับร้านอาหาร", title: "เครื่องซีลสูญญากาศสำหรับร้านอาหารการเพิ่มประสิทธิภาพครัว" },
          { keyword: "เครื่องซีลสูญญากาศโรงงานอาหาร", title: "เครื่องซีลสูญญากาศโรงงานอาหาร มาตรฐาน GMP" },
          { keyword: "เครื่องซีลสูญญากาศ Sous Vide", title: "เครื่องซีลสูญญากาศ Sous Vide ใช้ร่วมกันอย่างไร" }
        ];
        const newItems = dataToImport.map((item, index) => {
          const base = {
            id: 'vacuum-auto-' + Date.now() + '-' + index,
            keyword: item.keyword,
            title: item.title,
            language: 'thai'
          };
          if (index > 0) {
            return {
              ...base,
              overrides: {
                secondaryKeywords: ["เครื่องซีลสูญญากาศสำหรับอาหาร"],
                language: "thai",
                targetCountry: "thailand",
                tone: "professional",
                pov: "third",
                formality: "formal",
                autoExternalLinks: false
              }
            };
          }
          return base;
        });

        const saved = localStorage.getItem('campaign_inputs');
        let current = [];
        if (saved) {
          try {
            current = JSON.parse(saved);
          } catch (e) {}
        }
        const existingKeywords = new Set(current.map((c) => c.keyword));
        const nonDuplicateNewItems = newItems.filter(item => !existingKeywords.has(item.keyword));
        const updated = [...current, ...nonDuplicateNewItems];

        setInputs(updated);
        localStorage.setItem('campaign_inputs', JSON.stringify(updated));
        localStorage.setItem('campaign_vacuum_seeded', 'true');
      }

      const isVacuumLv2ForcedSeeded = localStorage.getItem('campaign_vacuum_lv2_forced_seeded');
      if (!isVacuumLv2ForcedSeeded) {
        const dataToImport = [
          { keyword: "เครื่องซีลสูญญากาศยืดอายุอาหารได้จริงไหม", title: "เครื่องซีลสูญญากาศยืดอายุอาหารได้จริงไหม หลักการทางวิทยาศาสตร์" },
          { keyword: "อาหารที่เหมาะซีลสูญญากาศ", title: "อาหารที่เหมาะซีลสูญญากาศ มีอะไรบ้าง" },
          { keyword: "อาหารที่ห้ามซีลสูญญากาศ", title: "อาหารที่ห้ามซีลสูญญากาศ อันตรายถ้าทำผิด" },
          { keyword: "เครื่องซีลสูญญากาศใช้กับผักผลไม้เพื่อยืดความสดได้ไหม", title: "เครื่องซีลสูญญากาศใช้กับผักผลไม้เพื่อยืดความสดได้ไหม" },
          { keyword: "เครื่องซีลสูญญากาศอาหารแห้ง", title: "เครื่องซีลสูญญากาศอาหารแห้ง กรอบได้นานแค่ไหน" },
          { keyword: "เครื่องซีลสูญญากาศอาหารแช่แข็ง", title: "เครื่องซีลสูญญากาศอาหารแช่แข็งกับการป้องกัน Freezer Burn" },
          { keyword: "เครื่องซีลสูญญากาศสำหรับร้านอาหาร", title: "เครื่องซีลสูญญากาศสำหรับร้านอาหารการเพิ่มประสิทธิภาพครัว" },
          { keyword: "เครื่องซีลสูญญากาศโรงงานอาหาร", title: "เครื่องซีลสูญญากาศโรงงานอาหาร มาตรฐาน GMP" },
          { keyword: "เครื่องซีลสูญญากาศ Sous Vide", title: "เครื่องซีลสูญญากาศ Sous Vide ใช้ร่วมกันอย่างไร" }
        ];
        const newItems = dataToImport.map((item, index) => {
          return {
            id: 'vacuum-lv2-force-' + Date.now() + '-' + index,
            keyword: item.keyword,
            title: item.title,
            language: 'thai',
            overrides: {
              secondaryKeywords: ["เครื่องซีลสูญญากาศสำหรับอาหาร"],
              language: "thai",
              targetCountry: "thailand",
              tone: "professional",
              pov: "third",
              formality: "formal",
              autoExternalLinks: false
            }
          };
        });

        const saved = localStorage.getItem('campaign_inputs');
        let current = [];
        if (saved) {
          try {
            current = JSON.parse(saved);
          } catch (e) {}
        }
        const existingKeywords = new Set(current.map((c) => c.keyword));
        const nonDuplicateNewItems = newItems.filter(item => !existingKeywords.has(item.keyword));
        const updated = [...current, ...nonDuplicateNewItems];

        setInputs(updated);
        localStorage.setItem('campaign_inputs', JSON.stringify(updated));
        localStorage.setItem('campaign_vacuum_lv2_forced_seeded', 'true');
      }
    }

    const isSafetySeeded = localStorage.getItem('campaign_safetyForklift_seeded');
    if (!isSafetySeeded) {
      const safetyData = [
        { keyword: "อุปกรณ์ความปลอดภัยของรถโฟล์คลิฟท์", title: "อุปกรณ์ความปลอดภัยของรถโฟล์คลิฟท์ ต้องมีอะไรบ้าง", level: 1 },
        { keyword: "พนักพิงโหลดของรถโฟล์คลิฟท์", title: "พนักพิงโหลดของรถโฟล์คลิฟท์กับมาตรฐานและความสำคัญ", level: 2 },
        { keyword: "หลังคาป้องกันรถโฟล์คลิฟท์ Overhead Guard", title: "หลังคาป้องกันรถโฟล์คลิฟท์ Overhead Guard คืออะไร", level: 2 },
        { keyword: "ไฟเตือนและสัญญาณเสียงรถโฟล์คลิฟท์", title: "ไฟเตือนและสัญญาณเสียงรถโฟล์คลิฟท์ตามที่กฎหมายกำหนด", level: 2 },
        { keyword: "ระบบเบรคฉุกเฉินรถโฟล์คลิฟท์", title: "ระบบเบรคฉุกเฉินรถโฟล์คลิฟท์นั้นทำงานอย่างไร", level: 2 },
        { keyword: "กระจกมองหลังของรถโฟล์คลิฟท์", title: "กระจกมองหลังของรถโฟล์คลิฟท์ จำเป็นไหมในทุกสภาพงาน", level: 2 }
      ];
      
      const newItems = safetyData.map(item => ({
        id: 'safety-' + Math.random().toString(36).substr(2, 9),
        keyword: item.keyword,
        title: item.title,
        language: 'thai',
        overrides: {
          secondaryKeywords: ["อุปกรณ์ความปลอดภัยของรถโฟล์คลิฟท์"],
          language: "thai",
          targetCountry: "thailand",
          tone: "professional",
          pov: "third",
          formality: "formal",
          autoExternalLinks: false
        }
      }));

      const saved = localStorage.getItem('campaign_inputs');
      let current: any[] = [];
      if (saved) {
        try { current = JSON.parse(saved); } catch (e) {}
      }
      const existingKeywords = new Set(current.map((c) => c.keyword));
      const nonDuplicateNewItems = newItems.filter(item => !existingKeywords.has(item.keyword));
      const updated = [...current, ...nonDuplicateNewItems];

      setInputs(updated);
      localStorage.setItem('campaign_inputs', JSON.stringify(updated));
      localStorage.setItem('campaign_safetyForklift_seeded', 'true');
    }

    const isSafetyPillarForcedSeeded = localStorage.getItem('campaign_safetyPillar_forced_seeded_v2');
    if (!isSafetyPillarForcedSeeded) {
      const kw = "อุปกรณ์ความปลอดภัยของรถโฟล์คลิฟท์ ต้องมีอะไรบ้าง";
      const newItem = {
        id: 'safety-pillar-' + Math.random().toString(36).substr(2, 9),
        keyword: kw,
        title: kw,
        language: 'thai',
        overrides: {
          secondaryKeywords: ["อุปกรณ์ความปลอดภัยของรถโฟล์คลิฟท์"],
          language: "thai",
          targetCountry: "thailand",
          tone: "professional",
          pov: "third",
          formality: "formal",
          autoExternalLinks: false
        }
      };
      const saved = localStorage.getItem('campaign_inputs');
      let current: any[] = [];
      if (saved) {
        try { current = JSON.parse(saved); } catch (e) {}
      }
      const updated = [...current, newItem];
      setInputs(updated);
      localStorage.setItem('campaign_inputs', JSON.stringify(updated));
      localStorage.setItem('campaign_safetyPillar_forced_seeded_v2', 'true');
    }

    const savedArticles = localStorage.getItem('campaign_config_generatedArticles');
    let hasArticles = false;
    if (savedArticles) {
      try {
        const parsed = JSON.parse(savedArticles);
        if (Array.isArray(parsed) && parsed.length > 0) {
          hasArticles = true;
          
          // Migration to replace old watermarked images for forklift shaft article with new clean images
          let modified = false;
          const updatedArticles = parsed.map(article => {
            if (article.keyword === "เพลาและข้อต่อรถโฟล์คลิฟท์" || article.title === "เพลาและข้อต่อรถโฟล์คลิฟท์ควรตรวจสอบอย่างไร") {
              if (article.content.includes('/shaft_image_0.jpg')) {
                return article; // already migrated
              }
              const imgPattern = /gemini_img_\w+/g;
              const matches = article.content.match(imgPattern) || [];
              let content = article.content;
              for (let i = 0; i < Math.min(matches.length, 4); i++) {
                content = content.replace(matches[i], `/shaft_image_${i}.jpg`);
              }
              modified = true;
              return { ...article, content };
            }
            return article;
          });
          if (modified) {
            localStorage.setItem('campaign_config_generatedArticles', JSON.stringify(updatedArticles));
            setTimeout(() => {
              setGeneratedArticles(updatedArticles);
            }, 100);
          }
        }
      } catch (e) {}
    }

    if (!hasArticles) {
      const seedArt = {
        id: 'seal-guide-seo-' + Date.now(),
        title: 'คู่มือการเลือกเครื่องซีลตามประเภทธุรกิจ ทำให้ใช่ตั้งแต่ครั้งแรก',
        keyword: 'เลือกเครื่องซีลตามธุรกิจ',
        language: 'thai',
        content: `# คู่มือการเลือกเครื่องซีลตามประเภทธุรกิจ: ทำให้ใช่และคุ้มค่าที่สุดตั้งแต่ครั้งแรก\n\nการเลือกซื้อเครื่องมือสำหรับธุรกิจบรรจุภัณฑ์หรืออุตสาหกรรมอาหาร สิ่งหนึ่งที่เป็นหัวใจสำคัญอย่างยิ่งคือ **"เครื่องซีล"** (Sealing Machine) เพราะการซีลปิดปากถุงหรือบรรจุภัณฑ์ที่ไม่ได้มาตรฐาน ไม่เพียงแต่ส่งผลต่อความสดใหม่และความสะอาดของสินค้าเท่านั้น แต่ยังอาจสร้างความเสียหายต่อภาพลักษณ์แบรนด์และความไว้วางใจของลูกค้าได้อีกด้วย\n\nวันนี้เราจะพาคุณมาเจาะลึกคู่มือวิธีการ **เลือกเครื่องซีลตามธุรกิจ** เพื่อช่วยให้คุณตัดสินใจลงทุนได้อย่างคุ้มค่า ตอบโจทย์กำลังการผลิต และสร้างยอดขายได้อย่างยั่งยืนครับ\n\n![การซีลสินค้าสวยงาม](gemini_img_cover_forklift)\n\n---\n\n## สรุปประเด็นสำคัญเพื่อการตัดสินใจอย่างรวดเร็ว (Key Takeaways)\n* **ธุรกิจเริ่มต้น / ร้านค้าออนไลน์ขนาดเล็ก**: แนะนำ **เครื่องซีลมือกด** หรือ **เครื่องซีลตั้งโต๊ะขนาดเล็ก** เน้นความประหยัดและคล่องตัวสูง\n* **ธุรกิจขนาดกลาง / SME / ร้านเบเกอรี่**: แนะนำ **เครื่องซีลสายพานต่อเนื่อง** ช่วยประหยัดเวลาและซีลได้รวดเร็วทันใจ\n* **ธุรกิจอาหารสด / อาหารแช่แข็ง**: แนะนำ **เครื่องซีลสูญญากาศ** เพื่อถนอมอาหาร ยืดอายุการจัดเก็บ และทนต่ออุณหภูมิต่ำ\n* **อุตสาหกรรมขนาดใหญ่ / โรงงานแปรรูปเนื้อสัตว์**: แนะนำ **เครื่องซีลสูญญากาศแบบห้องคู่ (Double Chamber)** หรือ **เครื่องซีลสายพานอัตโนมัติอุตสาหกรรม** เพื่อความรวดเร็วและทนทานสูงสุด\n\n---\n\n## ลักษณะการทำงานและขอบเขตการใช้งานของเครื่องซีลแต่ละประเภท\n\nเพื่อให้ง่ายต่อการประเมินความคุ้มค่า ลองมาดูการจัดกลุ่มประเภทเครื่องซีลที่เหมาะสมกับธุรกิจแต่ละประเภทกันครับ:\n\n### A. เครื่องซีลมือกด (Impulse Hand Sealer)\nเหมาะอย่างยิ่งสำหรับ **ผู้เริ่มต้นธุรกิจ** หรือร้านค้าออนไลน์ที่มีกำลังการผลิตต่อวันไม่สูงมาก (ต่ำกว่า 500 ถุงต่อวัน)\n* **จุดเด่น**: ราคาเริ่มต้นประหยัดมาก ใช้งานง่าย เสียบปลั๊กแล้วใช้งานได้ทันที น้ำหนักเบา\n* **ถุงที่รองรับ**: ถุงพลาสติกทั่วไป ถุงแก้ว ถุง PP, PE\n\n![การซีลมือกดเบื้องต้น](gemini_img_inline_pallet)\n\n### B. เครื่องซีลสายพานต่อเนื่อง (Band Sealer)\nเหมาะสำหรับ **ธุรกิจ SME, ร้านเบเกอรี่ และธุรกิจที่เริ่มเติบโต** มีกำลังการผลิตระดับปานกลางขึ้นไป (1,000 - 5,000 ถุงต่อวัน)\n* **จุดเด่น**: ทำงานได้อย่างต่อเนื่อง รวดเร็ว ปรับอุณหภูมิและความเร็วของสายพานได้ สามารถพิมพ์วันที่ผลิต/วันหมดอายุลงบนรอยซีลได้ในเครื่องเดียว\n* **ถุงที่รองรับ**: ถุงฟอยล์, ถุงคราฟท์, ถุงอลูมิเนียม และถุงพลาสติกหนาๆ\n\n![เครื่องซีลสายพานต่อเนื่อง](gemini_img_inline_forklift)\n\n### C. เครื่องซีลสูญญากาศ (Vacuum Sealer)\nเหมาะสำหรับ **ร้านอาหาร, ธุรกิจอาหารแช่แข็ง, โรงงานแปรรูปเนื้อสัตว์ และผักผลไม้สด**\n* **จุดเด่น**: ดูดอากาศออกจนเกลี้ยง ป้องกันการเกิดเชื้อราและแบคทีเรีย ยืดอายุสินค้าได้ยาวนานขึ้นถึง 3-5 เท่า ป้องกันการเกิดปฏิกิริยาออกซิเดชันของอาหาร\n* **ถุงที่รองรับ**: ถุงซีลสูญญากาศลายนูน หรือถุงซีลสูญญากาศผิวเรียบ (ขึ้นอยู่กับสเปกของเครื่อง)\n\n![การซีลถุงสูญญากาศถนอมอาหาร](gemini_img_inline_warehouse)\n\n---\n\n## ตารางเปรียบเทียบคุณสมบัติเครื่องซีลประเภทต่างๆ\n\n| ประเภทเครื่องซีล | ระดับกำลังการผลิต | ต้นทุนเริ่มต้น | ความเร็วในการทำงาน | จุดประสงค์หลัก |\n| :--- | :--- | :--- | :--- | :--- |\n| **เครื่องซีลมือกด** | ต่ำ (100 - 500 ถุง/วัน) | ต่ำมาก (หลักร้อยถึงพัน) | ช้า (กดทีละถุง) | ปิดปากถุงทั่วไป ประหยัดงบ |\n| **เครื่องซีลสายพาน** | ปานกลาง-สูง (1,000+ ถุง/วัน) | ปานกลาง (หลักพันถึงหมื่น) | เร็วมาก (วางไหลตามสายพาน) | เน้นความเร็ว พิมพ์วันที่ได้ |\n| **เครื่องซีลสูญญากาศ** | ปานกลาง-สูง (แล้วแต่รุ่น) | ปานกลาง-สูง (หลักพันถึงแสน) | ปานกลาง (ดูดอากาศแล้วซีล) | ถนอมอาหารแช่แข็ง/ของสด |\n\n---\n\n## 3 ปัจจัยหลักในการเลือกซื้อเครื่องซีลให้เหมาะสม\n\nหากคุณกำลังตัดสินใจเลือกซื้อเครื่องซีล ลองพิจารณาปัจจัยสำคัญ 3 ประการนี้ร่วมด้วยเพื่อไม่ให้เป็นการลงทุนที่เสียเปล่าครับ:\n\n### 1. ชนิดและความหนาของบรรจุภัณฑ์ (ถุง)\nถุงแต่ละชนิดต้องการความร้อนและระยะเวลาในการซีลที่แตกต่างกัน ถุงพลาสติกบางทั่วไปสามารถใช้เครื่องซีลมือกดราคาประหยัดได้ แต่หากเป็น **ถุงคราฟท์หนา ถุงอลูมิเนียมฟอยล์ หรือถุงกาแฟมีวาล์ว** คุณจำเป็นต้องใช้เครื่องซีลที่ให้ความร้อนคงที่และปรับอุณหภูมิได้อย่างแม่นยำ เช่น เครื่องซีลแบบสายพานต่อเนื่อง หรือเครื่องซีลเท้าเหยียบที่ใช้ระบบความร้อนคงที่ (Direct Heat Sealer)\n\n### 2. กำลังการผลิตและอัตราการผลิตต่อชั่วโมง\nถ้าธุรกิจของคุณต้องซีลสินค้าวันละหลายพันชิ้น การเลือกเครื่องซีลมือกดจะทำให้พนักงานเหนื่อยล้าสะสม ทำงานช้า และรอยซีลอาจไม่สม่ำเสมอ การขยับขึ้นมาลงทุนใน **เครื่องซีลสายพานต่อเนื่อง** จะช่วยย่นระยะเวลาการทำงานลงได้มากกว่า 3 เท่านั้น และได้รอยซีลที่สวยงาม สม่ำเสมอเท่ากันทุกถุง\n\n### 3. สภาพแวดล้อมของสินค้าและพื้นที่จัดเก็บ\nหากสินค้าของคุณมีลักษณะเป็นของเหลว ผงแป้ง หรืออาหารแช่แข็งที่ต้องทนอุณหภูมิต่ำ การซีลปิดปากถุงแบบปกติอาจไม่เพียงพอ การเลือกใช้ **เครื่องซีลสำหรับอาหารแช่แข็งโดยเฉพาะ** หรือเครื่องซีลสูญญากาศจะช่วยป้องกันการรั่วซึมและการปนเปื้อนได้อย่างมีประสิทธิภาพสูงสุด\n\n---\n\n## บทสรุป\nการเข้าใจความต้องการของธุรกิจ รู้วัตถุดิบและข้อจำกัดของสินค้า ถือเป็นกุญแจสำคัญที่จะช่วยให้คุณ **เลือกเครื่องซีลตามธุรกิจ** ได้อย่างแม่นยำ ทำให้มั่นใจได้ว่าสินค้าของคุณจะถึงมือลูกค้าอย่างปลอดภัยและมีคุณภาพดีที่สุดตั้งแต่กล่องแรกครับ!`,
        date: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true })
      };
      setGeneratedArticles([seedArt]);
      localStorage.setItem('campaign_config_generatedArticles', JSON.stringify([seedArt]));
    }
  }, [user]);

  // Campaign Inputs State
  const [inputs, setInputs] = useState<ArticleItem[]>([]);

  // Load inputs when user is loaded
  useEffect(() => {
    if (user?.id) {
      const saved = localStorage.getItem(`campaign_inputs_${scope}`);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setInputs(parsed);
          } else {
            setInputs([]);
          }
        } catch (e) {
          setInputs([]);
        }
      } else {
        setInputs([]);
      }
    } else if (user === null) {
      setInputs([]);
    }
  }, [user]);

  // Save inputs when they change
  useEffect(() => {
    if (user?.id) {
      try {
        localStorage.setItem(`campaign_inputs_${scope}`, JSON.stringify(inputs));
      } catch(e) {}
    }
  }, [inputs, user]);
  const [selectedInputIds, setSelectedInputIds] = useState<string[]>([]);

  useEffect(() => {
    localStorage.setItem('campaign_inputs', JSON.stringify(inputs));
  }, [inputs]);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [pendingInputs, setPendingInputs] = useState([{ id: Date.now().toString(), keyword: '', title: '' }]);

  const handleAddKeyword = () => {
    const validInputs = pendingInputs.filter(item => item.keyword.trim() !== '');
    if (validInputs.length > 0) {
      const newItems = validInputs.map(item => ({
        id: item.id || Date.now().toString() + Math.random(),
        keyword: item.keyword.trim(),
        title: item.title.trim(),
        language: language === 'english' ? 'English (US)' : 'thai'
      }));
      setInputs([
        ...inputs,
        ...newItems
      ]);
      setPendingInputs([{ id: Date.now().toString(), keyword: '', title: '' }]);
      setIsAddModalOpen(false);
    }
  };

  const handleAddField = () => {
    setPendingInputs([...pendingInputs, { id: Date.now().toString() + Math.random(), keyword: '', title: '' }]);
  };

  const handleRemoveField = (id: string) => {
    if (pendingInputs.length > 1) {
      setPendingInputs(pendingInputs.filter(item => item.id !== id));
    }
  };

  const handleFieldChange = (id: string, field: 'keyword' | 'title', value: string) => {
    setPendingInputs(pendingInputs.map(item => 
      item.id === id ? { ...item, [field]: value } : item
    ));
  };

  const removeInput = (id: string) => {
    setInputs(inputs.filter(i => i.id !== id));
  };

  // Configuration State
  const usePersistentState = <T,>(key: string, initialValue: T): [T, React.Dispatch<React.SetStateAction<T>>] => {
    const [state, setState] = useState<T>(initialValue);
    const isFirstRender = React.useRef(true);
    // บทความที่สร้างแล้วเป็นของบัญชี (หน้า บทความ/ภาพรวม อ่าน key นี้) ที่เหลือแยกตามโปรเจ็กต์
    const keyScope = key === 'generatedArticles' ? user?.id : scope;

    useEffect(() => {
      if (user?.id) {
        let saved = localStorage.getItem(`campaign_config_${keyScope}_${key}`);
        
        if (saved !== null) {
          try {
            let parsed: any = JSON.parse(saved);
            
            // Migration: แก้ค่า URL เก่าที่ผิดอัตโนมัติ
            if (typeof parsed === 'string') {
              if (parsed.includes('SeoCipher') || parsed.includes('seocipher')) {
                console.warn(`[Migration] Fixing broken baseUrl for ${key}: ${parsed}`);
                parsed = 'https://api.z.ai/api/coding/paas/v4';
              }
              if (parsed.includes('bytepluses.com/api/v3/images/generations')) {
                console.warn(`[Migration] Fixing image baseUrl for ${key}: ${parsed}`);
                parsed = 'https://ark.ap-southeast.bytepluses.com/api/v3';
              }
            }
            if (Array.isArray(parsed) ? parsed.length > 0 : (parsed !== null && parsed !== '')) {
              setState(parsed);
            } else {
              setState(initialValue);
            }
          } catch (e) {
            setState(initialValue);
          }
        } else {
          setState(initialValue);
        }
      } else if (user === null) {
        setState(initialValue);
      }
    }, [user?.id, key]);

    useEffect(() => {
      if (isFirstRender.current) {
        isFirstRender.current = false;
        return;
      }
      if (user?.id) {
        try {
          localStorage.setItem(`campaign_config_${keyScope}_${key}`, JSON.stringify(state));
        } catch (error) {
          console.warn('Failed to save to localStorage:', error);
        }
      }
    }, [key, state, user?.id]);

    return [state, setState];
  };

  const [secondaryKeywords, setSecondaryKeywords] = usePersistentState<string[]>('secondaryKeywords', []);
  const [audience, setAudience] = usePersistentState('audience', '');
  
  const [tone, setTone] = usePersistentState('tone', 'professional');
  const [copywritingFramework, setCopywritingFramework] = usePersistentState('copywritingFramework', '');
  const [pov, setPov] = usePersistentState('pov', 'third');
  const [language, setLanguage] = usePersistentState('language', 'thai');
  const [lengthWords, setLengthWords] = usePersistentState<number[]>('lengthWords', [1500]);
  
  const [coverToggle, setCoverToggle] = usePersistentState('coverToggle', true);
  const [imageStyle, setImageStyle] = usePersistentState('imageStyle', 'realistic');
  const [aspectRatio, setAspectRatio] = usePersistentState('aspectRatio', '16:9');
  const [inlineCount, setInlineCount] = usePersistentState<number[]>('inlineCount', [3]);
  const [placement, setPlacement] = usePersistentState('placement', 'after-h2');
  
  const [internalLinks, setInternalLinks] = usePersistentState('internalLinks', '');
  const [sitemaps, setSitemaps] = usePersistentState<string[]>('sitemaps', []);
  const [customApiKey, setCustomApiKey] = usePersistentState('customApiKey', '');
  const [customOpenAiApiKey, setCustomOpenAiApiKey] = usePersistentState('customOpenAiApiKey', '');
  const [textApiModel, setTextApiModel] = usePersistentState('textApiModel', 'deepseek-v4-flash-260425');
  const [textApiBaseUrl, setTextApiBaseUrl] = usePersistentState('textApiBaseUrl', 'https://ark.ap-southeast.bytepluses.com/api/v3');
  const [textApiPrompt, setTextApiPrompt] = usePersistentState('textApiPrompt', '');
  const [imageApiPrompt, setImageApiPrompt] = usePersistentState('imageApiPrompt', '');
  const [customReplacements, setCustomReplacements] = usePersistentState('customReplacements', '');

  const [isTestingText, setIsTestingText] = useState(false);
  const [testTextStatus, setTestTextStatus] = useState<{success: boolean, message: string} | null>(null);

  useEffect(() => {
    // ล้าง API key เก่าที่ค้างใน localStorage (บังคับใช้ global settings จาก admin แล้ว)
    // ทำครั้งเดียวตอน mount เพื่อเคลียร์ค่า key จริงที่เคยเก็บไว้
    try {
      ['customApiKey', 'customOpenAiApiKey'].forEach(k => {
        const v = localStorage.getItem(k);
        if (v && v !== '""' && v !== 'null') {
          localStorage.removeItem(k);
        }
      });
    } catch (e) { /* ignore */ }

    // ล้าง temp articles ทั้งหมดที่ค้างใน localStorage — เก็บเฉพาะบทความที่บันทึกลง DB แล้ว (id เป็น UUID)
    // เหตุผล: temp article ทั้งหมดจะถูกบันทึกลง DB เมื่อ generate เสร็จ ดังนั้นลบ temp ที่ค้างได้เลย
    // นี่จะแก้ปัญหา duplicate key อย่างเด็ดขาด
    try {
      const raw = localStorage.getItem('generatedArticles');
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length > 0) {
          // เก็บเฉพาะ article ที่ไม่ใช่ temp_* (คือบทความที่บันทึกลง DB แล้ว id เป็น UUID)
          const cleaned = arr.filter((a: any) => {
            if (!a || typeof a !== 'object') return false;
            if (a.id && typeof a.id === 'string' && a.id.startsWith('temp_')) {
              return false; // ลบ temp ทั้งหมด
            }
            return true;
          });
          // Dedup โดย id
          const seen = new Set<string>();
          const deduped = cleaned.filter((a: any) => {
            if (!a.id) return false;
            if (seen.has(a.id)) return false;
            seen.add(a.id);
            return true;
          });
          if (deduped.length !== arr.length) {
            localStorage.setItem('generatedArticles', JSON.stringify(deduped));
            setGeneratedArticles(deduped);
          }
        }
      }
    } catch (e) { /* ignore */ }

    // Migrate model/baseUrl ให้เป็น DeepSeek + ByteDance Ark (ค่าเริ่มต้นของระบบ)
    if (!textApiModel || textApiModel === 'auto' || textApiModel === 'GLM-5-Turbo' || textApiModel === 'glm-5-turbo' || textApiModel === 'glm-4.5') {
      setTextApiModel('deepseek-v4-flash-260425');
    }
    if (!textApiBaseUrl || textApiBaseUrl === 'https://open.bigmodel.cn/api/paas/v4' || textApiBaseUrl === 'https://api.z.ai/api/coding/paas/v4' || textApiBaseUrl.includes('SeoCipher') || textApiBaseUrl.includes('seocipher')) {
      setTextApiBaseUrl('https://ark.ap-southeast.bytepluses.com/api/v3');
    }
  }, []);

  const testTextApi = async () => {
    if (!customApiKey) {
      setTestTextStatus({ success: false, message: 'กรุณาใส่ API Key สำหรับ Text ก่อน' });
      return;
    }
    setIsTestingText(true);
    setTestTextStatus(null);
    try {
    let requestModel = textApiModel;
    if (textApiModel === 'auto') {
      if (customApiKey.includes('.')) {
        requestModel = 'glm-4-flash';
      } else if (customApiKey.startsWith('sk-')) {
        requestModel = 'gpt-4o-mini';
      } else {
        requestModel = 'gemini-1.5-flash';
      }
    }
      const response = await apiFetch('/api/gemini/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': customApiKey.trim() },
        body: JSON.stringify({
          model: requestModel,
          contents: 'Say "hello, api works!"',
          config: { baseUrl: textApiBaseUrl }
        })
      });
      if (!response.ok) {
        let errorMsg = 'API request failed';
        try {
          const errorText = await response.text();
          try {
            const errorData = JSON.parse(errorText);
            errorMsg = typeof errorData.error === 'string' ? errorData.error : (errorData.error?.message || errorData.message || errorText);
          } catch(e) {
            errorMsg = errorText || 'API request failed';
          }
        } catch (e) {}
        throw new Error(errorMsg);
      }
      const data = await response.json();
      if (data.text || data.candidates) {
        setTestTextStatus({ success: true, message: 'เชื่อมต่อ Text API สำเร็จ!' });
      } else {
        throw new Error('Invalid response format');
      }
    } catch (err: any) {
      setTestTextStatus({ success: false, message: 'เกิดข้อผิดพลาด: ' + (err.message || 'Unknown error') });
    } finally {
      setIsTestingText(false);
    }
  };

  // Persistent Generated Articles
  const [generatedArticles, setGeneratedArticles] = usePersistentState<Array<{id: string, title: string, keyword: string, language: string, content: string, date: string}>>('generatedArticles', []);

  // Fetch from Supabase on mount to merge with local storage
  useEffect(() => {
    async function loadDbArticles() {
      try {
        const dbArticles = await fetchUserArticles();
        if (dbArticles && dbArticles.length > 0) {
          const mappedArticles = dbArticles.map(a => ({
            id: a.id,
            title: a.title,
            keyword: a.keyword || a.title,
            language: a.language || 'English (US)',
            content: a.content,
            date: new Date(a.created_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true })
          }));
          
          setGeneratedArticles(prev => {
             const merged = [...prev];
             mappedArticles.forEach(dbA => {
                const existingIdx = merged.findIndex(p => p.id === dbA.id);
                if (existingIdx === -1) {
                  merged.push(dbA);
                } else {
                  // Update existing item with latest data from DB
                  merged[existingIdx] = dbA;
                }
             });
             // Sort by date descending roughly
             return merged.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
          });
        }
      } catch (e) {
        console.error('Failed to load DB articles:', e);
      }
    }
    loadDbArticles();
  }, []);

  // Generation State
  const [activeTab, setActiveTab] = useState("inputs");
  const [generatingQueue, setGeneratingQueue] = usePersistentState<ArticleItem[]>('generatingQueue', []);
  const [generatedArticle, setGeneratedArticle] = useState<{id: string, title: string, markdown: string, content?: string, keyword?: string, language?: string} | null>(null);
  const [articleModalOpen, setArticleModalOpen] = useState(false);


  // === Concurrent Article Generation ===
  const MAX_CONCURRENT_ARTICLES = 10;
  const activeWorkersRef = React.useRef(new Set<string>());
  const cancelledWorkersRef = React.useRef(new Set<string>());
  const [activeWorkerIds, setActiveWorkerIds] = React.useState<Set<string>>(new Set());
  const updateActiveWorkers = (add: boolean, id: string) => {
    activeWorkersRef.current[add ? 'add' : 'delete'](id);
    setActiveWorkerIds(new Set(activeWorkersRef.current));
  };

  // Refs สำหรับเก็บ config ล่าสุด เพื่อให้ worker อ่านค่าได้ตลอดโดยไม่เกิด closure stale
  const configRef = React.useRef({
    language, tone, copywritingFramework, pov, lengthWords, audience,
    secondaryKeywords, coverToggle, inlineCount, aspectRatio, sitemaps,
    internalLinks, customApiKey, customOpenAiApiKey, textApiModel,
    textApiBaseUrl, textApiPrompt, imageApiPrompt
  });
  
  configRef.current = {
    language, tone, copywritingFramework, pov, lengthWords, audience,
    secondaryKeywords, coverToggle, inlineCount, aspectRatio, sitemaps,
    internalLinks, customApiKey, customOpenAiApiKey, textApiModel,
    textApiBaseUrl, textApiPrompt, imageApiPrompt
  };

  // รวมค่าตั้งค่าหลักของแคมเปญ + ค่า override รายบทความ เป็น config ที่ใช้เจนจริง
  const buildActiveConfig = (input: ArticleItem, cfg: typeof configRef.current) => ({
        language: input.overrides?.language || cfg.language,
        tone: input.overrides?.tone || cfg.tone,
        copywritingFramework: input.overrides?.copywritingFramework || cfg.copywritingFramework,
        pov: input.overrides?.pov || cfg.pov,
        lengthWords: input.overrides?.lengthWords || cfg.lengthWords[0],
        audience: input.overrides?.audience || cfg.audience,
        secondaryKeywords: input.overrides?.secondaryKeywords || cfg.secondaryKeywords,
        coverToggle: input.overrides?.coverToggle !== undefined ? input.overrides.coverToggle : cfg.coverToggle,
        inlineCount: input.overrides?.inlineCount !== undefined ? input.overrides.inlineCount : cfg.inlineCount[0],
        aspectRatio: input.overrides?.aspectRatio || cfg.aspectRatio,
        outline: input.overrides?.outline,
        sitemaps: input.overrides?.sitemaps || cfg.sitemaps,
        includeLinks: input.overrides?.includeLinks,
        includeSources: input.overrides?.includeSources,
        excludeSources: input.overrides?.excludeSources,
        targetCountry: input.overrides?.targetCountry,
        formality: input.overrides?.formality,
        formattingBold: input.overrides?.formattingBold,
        formattingItalics: input.overrides?.formattingItalics,
        formattingTables: input.overrides?.formattingTables,
        formattingQuotes: input.overrides?.formattingQuotes,
        formattingLists: input.overrides?.formattingLists,
        headingCase: input.overrides?.headingCase,
        knowledgeMode: input.overrides?.knowledgeMode,
        cta: input.overrides?.cta,
        keyTakeaways: input.overrides?.keyTakeaways,
        aeo: input.overrides?.aeo,
        conclusion: input.overrides?.conclusion,
        faqs: input.overrides?.faqs,
        articleSize: input.overrides?.articleSize,
        linksPerH2: input.overrides?.linksPerH2,
        autoExternalLinks: input.overrides?.autoExternalLinks,
        autoYoutube: input.overrides?.autoYoutube,
        customApiKey: cfg.customApiKey,
        customOpenAiApiKey: cfg.customOpenAiApiKey,
        textApiModel: cfg.textApiModel,
        textApiBaseUrl: cfg.textApiBaseUrl,
        textApiPrompt: cfg.textApiPrompt,
        imageApiPrompt: cfg.imageApiPrompt
  });

  // แนบข้อมูลแบรนด์ของโปรเจ็กต์ โหลดไม่ได้ก็เจนต่อแบบไม่มี
  const addKnowledge = async (config: any) => {
    if (!context) return;
    const list = await listKnowledge(context.workspaceId).catch(() => []);
    config.includeSources = [...(config.includeSources || []), ...knowledgeSources(list, context.campaignId)];
  };

  const processItem = React.useCallback((input: ArticleItem) => {
    if (activeWorkersRef.current.has(input.id)) return;
    updateActiveWorkers(true, input.id);
    
    console.log(`[Worker] Start: ${input.keyword} (active: ${activeWorkersRef.current.size})`);
    
    (async () => {
      try {
        const cfg = configRef.current;
        // Merge global configuration with row-specific overrides
        const activeConfig = buildActiveConfig(input, cfg);
        await addKnowledge(activeConfig);

        const tempArticleId = `temp_${input.id}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        const placeholderArticle = {
          id: tempArticleId,
          title: input.title || input.keyword,
          keyword: input.keyword,
          language: input.overrides?.language || cfg.language || 'English (US)',
          content: '...',
          date: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true })
        };
        
        // Dedup ก่อน add: ลบ temp article เก่าที่มี id เดียวกันออกก่อน (กัน duplicate key)
        setGeneratedArticles(prev => {
          const filtered = prev.filter(a => a.id !== tempArticleId);
          return [placeholderArticle, ...filtered];
        });

        // Throttle onChunk เพื่อลด React re-render ระหว่าง concurrent streaming
        let latestPartialText = '';
        let throttleTimer: ReturnType<typeof setTimeout> | null = null;
        const throttledUpdate = () => {
          if (throttleTimer) return;
          throttleTimer = setTimeout(() => {
            throttleTimer = null;
            if (cancelledWorkersRef.current.has(input.id)) return;
            setGeneratedArticles(prev => {
              const idx = prev.findIndex(a => a.id === tempArticleId);
              if (idx >= 0 && latestPartialText) {
                const updated = [...prev];
                updated[idx] = { ...updated[idx], content: latestPartialText };
                return updated;
              }
              return prev;
            });
          }, 200);
        };

        const content = await generateArticle(input.keyword, input.title, activeConfig, (partialText) => {
          if (cancelledWorkersRef.current.has(input.id)) return;
          latestPartialText = partialText;
          throttledUpdate();
        });

        // Flush ข้อความสุดท้ายหลัง generate เสร็จ
        if (throttleTimer) { clearTimeout(throttleTimer); throttleTimer = null; }
        if (latestPartialText) {
          setGeneratedArticles(prev => {
            const idx = prev.findIndex(a => a.id === tempArticleId);
            if (idx >= 0) {
              const updated = [...prev];
              updated[idx] = { ...updated[idx], content: latestPartialText };
              return updated;
            }
            return prev;
          });
        }

        if (cancelledWorkersRef.current.has(input.id)) {
          console.log(`[Worker] Cancelled: ${input.keyword}`);
          cancelledWorkersRef.current.delete(input.id);
          updateActiveWorkers(false, input.id);
          return;
        }

        if (!content || content.trim().length === 0) {
          throw new Error('AI ไม่ได้ส่งเนื้อหาบทความกลับมา');
        }

        const newArticle = {
          id: tempArticleId,
          title: input.title || input.keyword,
          keyword: input.keyword,
          language: input.overrides?.language || cfg.language || 'English (US)',
          content: content,
          date: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true })
        };

        try {
          console.log(`[Worker] Saving article, content length: ${newArticle.content?.length || 0}`);
          const savedDbArticle = await saveArticle(newArticle.title, newArticle.content, 'Completed', undefined, newArticle.keyword, newArticle.language, articleMeta(activeConfig));
          if (savedDbArticle) {
            console.log(`[Worker] Saved to DB, returned content length: ${savedDbArticle.content?.length || 0}`);
            newArticle.id = savedDbArticle.id;
          } else {
            console.error(`[Worker] saveArticle returned null!`);
          }
        } catch (dbErr) {
          console.error('[Worker] Failed to save to Supabase', dbErr);
        }

        // จำค่าตั้งค่าที่ใช้เจนบทความนี้ไว้ เพื่อให้กด "เจนใหม่" ได้ด้วยค่าเดิม
        saveGenSnapshot(newArticle.id, input.keyword, input.title || input.keyword, activeConfig);

        setGeneratedArticles(prev => {
          const filtered = prev.filter(a => a.id !== tempArticleId);
          return [newArticle, ...filtered];
        });

        const toast = document.createElement('div');
        toast.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 bg-white text-slate-900 rounded-full px-6 py-3 text-sm font-medium shadow-xl flex items-center gap-3 z-50 animate-in fade-in slide-in-from-bottom-4';
        toast.innerHTML = `<svg class="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg> บทความ "${newArticle.title}" สร้างเสร็จแล้ว`;
        document.body.appendChild(toast);
        setTimeout(() => {
          toast.classList.add('fade-out', 'slide-out-to-bottom-4');
          setTimeout(() => toast.remove(), 300);
        }, 3000);

      } catch (err: any) {
        console.error('Generation failed:', err);
        // Restore input back to inputs list on failure
        setInputs(prev => {
          if (prev.some(i => i.id === input.id)) return prev;
          return [...prev, input];
        });
        
        const toast = document.createElement('div');
        toast.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 bg-red-600 text-white rounded-xl px-4 py-3 text-sm font-medium shadow-2xl z-[9999]';
        toast.innerHTML = `ข้อผิดพลาด: ${err.message}`;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 5000);
      } finally {
        updateActiveWorkers(false, input.id);
        setGeneratingQueue(prev => prev.filter(a => a.id !== input.id));
      }
    })();
  }, [setGeneratedArticles, setGeneratingQueue, setInputs]);

  useEffect(() => {
    const idleItems = generatingQueue.filter(item => !activeWorkersRef.current.has(item.id));
    const slotsAvailable = Math.max(0, MAX_CONCURRENT_ARTICLES - activeWorkersRef.current.size);
    const toStart = idleItems.slice(0, slotsAvailable);
    toStart.forEach(item => processItem(item));
  }, [generatingQueue, processItem]);

  // ===== เจนบทความที่สร้างแล้วใหม่ (ใช้ค่าตั้งค่าเดิม) + Export Word =====
  const [regeneratingIds, setRegeneratingIds] = useState<string[]>([]);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const notify = (message: string, isError = false) => {
    const toast = document.createElement('div');
    toast.className = `fixed bottom-4 left-1/2 -translate-x-1/2 ${isError ? 'bg-red-600 text-white' : 'bg-white text-slate-900'} rounded-xl px-5 py-3 text-sm font-medium shadow-2xl z-[9999]`;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), isError ? 6000 : 3500);
  };

  const regenerateArticle = async (article: { id: string; title: string; keyword: string; language: string }) => {
    if (regeneratingIds.includes(article.id)) return;
    let snap: { keyword: string; title: string; config: Record<string, any> } | null = getGenSnapshot(article.id);
    // สร้างจากเครื่องอื่น: ใช้ค่าตั้งค่าที่เก็บไว้กับบทความใน DB
    if (!snap && context && !article.id.startsWith('temp_')) {
      const stored = await fetchArticleById(article.id);
      if (stored?.config_snapshot) {
        snap = { keyword: stored.keyword || article.keyword, title: stored.title, config: stored.config_snapshot };
      }
    }
    const keyword = snap?.keyword || article.keyword || article.title;
    const title = snap?.title || article.title;

    const confirmText = snap
      ? `เจนบทความ "${article.title}" ใหม่ด้วยค่าตั้งค่าเดิม?\nเนื้อหาเดิมจะถูกแทนที่ด้วยเนื้อหาใหม่`
      : `บทความนี้ถูกสร้างก่อนเปิดระบบจำค่าตั้งค่า จึงจะใช้ "การตั้งค่าแคมเปญปัจจุบัน" เจนใหม่แทน\nเนื้อหาเดิมจะถูกแทนที่ ต้องการดำเนินการต่อหรือไม่?`;
    if (!window.confirm(confirmText)) return;

    const config: any = snap?.config
      ? { ...snap.config }
      : buildActiveConfig({ id: article.id, keyword, title } as unknown as ArticleItem, configRef.current);

    setRegeneratingIds(prev => [...prev, article.id]);
    notify(`เริ่มเจน "${title}" ใหม่ — ใช้เวลาสักครู่`);
    try {
      // ค่าเดิมอาจมีข้อมูลแบรนด์ชุดเก่าติดมา
      config.includeSources = (config.includeSources || []).filter((s: string) => !s.startsWith('ข้อมูลจริงของแบรนด์'));
      await addKnowledge(config);
      const content = await generateArticle(keyword, title, config);
      if (!content || !content.trim()) throw new Error('AI ไม่ได้ส่งเนื้อหาบทความกลับมา');

      let savedId = article.id;
      let dbSaved = false;
      try {
        const saved = await saveArticle(title, content, 'Completed', article.id.startsWith('temp_') ? undefined : article.id, keyword, article.language, articleMeta(config));
        if (saved) { savedId = saved.id; dbSaved = true; }
      } catch (e) { console.error('[Regenerate] save failed', e); }

      saveGenSnapshot(savedId, keyword, title, config);
      const date = new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: true });
      setGeneratedArticles(prev => prev.map(a => a.id === article.id ? { ...a, id: savedId, content, date } : a));
      setGeneratedArticle(prev => prev && prev.id === article.id ? { ...prev, id: savedId, content, markdown: content } : prev);
      notify(dbSaved ? `เจน "${title}" ใหม่เสร็จแล้ว` : `เจนใหม่เสร็จ แต่บันทึกลงฐานข้อมูลไม่สำเร็จ (ข้อมูลอยู่ในเครื่องนี้)`, !dbSaved);
    } catch (err: any) {
      console.error('[Regenerate] failed', err);
      notify(`เจนใหม่ไม่สำเร็จ: ${err?.message || 'Unknown error'} (เนื้อหาเดิมยังอยู่)`, true);
    } finally {
      setRegeneratingIds(prev => prev.filter(id => id !== article.id));
    }
  };

  const handleExportWord = async (article: { id: string; title: string; content?: string; markdown?: string }) => {
    if (exportingId) return;
    setExportingId(article.id);
    try {
      await exportArticleToWord(article.title, article.content || article.markdown || '');
      notify('ดาวน์โหลดไฟล์ Word แล้ว');
    } catch (err: any) {
      console.error('[ExportWord] failed', err);
      notify(`Export Word ไม่สำเร็จ: ${err?.message || 'Unknown error'}`, true);
    } finally {
      setExportingId(null);
    }
  };

  // เปิดบทความในแท็บใหม่ (เปิดแท็บเปล่าทันทีตอนคลิกเพื่อไม่ให้เบราว์เซอร์บล็อก แล้วค่อยบันทึกและพาไปหน้าแก้ไข)
  const openGeneratedInNewTab = async () => {
    if (!generatedArticle) return;
    const tab = window.open('', '_blank');
    try {
      let articleId = generatedArticle.id;
      const saved = await saveArticle(generatedArticle.title, generatedArticle.content, 'Completed', articleId?.startsWith('temp_') ? undefined : articleId, generatedArticle.keyword, generatedArticle.language, articleMeta());
      if (saved) {
        articleId = saved.id;
        setGeneratedArticles(prev => prev.map(a => a.id === generatedArticle.id ? { ...a, id: saved.id } : a));
      }
      const url = `${window.location.origin}/article/${articleId}`;
      if (tab) tab.location.href = url; else window.open(url, '_blank');
    } catch (e) {
      console.error('Save before open failed:', e);
      tab?.close();
      notify('เปิดบทความไม่สำเร็จ ลองใหม่อีกครั้ง');
    }
  };

  const startGenerating = (input: ArticleItem) => {
    // Only queue if not already queued
    if (generatingQueue.some(item => item.id === input.id)) return;
    
    setGeneratingQueue(prev => [...prev, input]);
    setInputs(prev => prev.filter(i => i.id !== input.id));
    setActiveTab("generations"); // Switch tab immediately
    
    // Toast notification
    const toast = document.createElement('div');
    toast.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 bg-white text-slate-900 rounded-full px-6 py-3 text-sm font-medium shadow-xl flex items-center gap-3 z-50 animate-in fade-in slide-in-from-bottom-4';
    toast.innerHTML = `<svg class="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg> เพิ่ม "${input.keyword}" เข้าคิวคิวการสร้างแล้ว`;
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('fade-out', 'slide-out-to-bottom-4');
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  };

  const generateSelectedInputs = () => {
    const selectedInputs = inputs.filter(input => selectedInputIds.includes(input.id));
    const newInputsToQueue = selectedInputs.filter(input => !generatingQueue.some(item => item.id === input.id));
    const unset = newInputsToQueue.filter(input => !input.overrides?.reviewed).length;
    if (unset && !window.confirm(`มี ${unset} บทความที่ยังไม่ได้ตั้งค่า SEO
กด ตกลง เพื่อข้าม และใช้ค่ามาตรฐานของแคมเปญ`)) return;
    
    if (newInputsToQueue.length > 0) {
      setGeneratingQueue(prev => [...prev, ...newInputsToQueue]);
      setInputs(prev => prev.filter(input => !selectedInputIds.includes(input.id)));
      setActiveTab("generations");
      setSelectedInputIds([]); // Clear selection after generating
      
      const toast = document.createElement('div');
      toast.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 bg-white text-slate-900 rounded-full px-6 py-3 text-sm font-medium shadow-xl flex items-center gap-3 z-50 animate-in fade-in slide-in-from-bottom-4';
      toast.innerHTML = `<svg class="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg> เพิ่ม ${newInputsToQueue.length} บทความเข้าคิวการสร้างแล้ว`;
      document.body.appendChild(toast);
      setTimeout(() => {
        toast.classList.add('fade-out', 'slide-out-to-bottom-4');
        setTimeout(() => toast.remove(), 300);
      }, 3000);
    }
  };

  // ===== ซิงก์การตั้งค่า + คีย์เวิร์ดขึ้นฐานข้อมูล =====
  const [syncFailed, setSyncFailed] = useState(false);
  useEffect(() => {
    if (!context) return;
    const timer = setTimeout(() => {
      pushCampaign(context)
        .then(() => setSyncFailed(false))
        .catch(e => { console.error('[Sync] failed', e); setSyncFailed(true); });
    }, 1200);
    return () => clearTimeout(timer);
  }, [
    context, inputs, generatingQueue, secondaryKeywords, audience, tone, copywritingFramework, pov, language,
    lengthWords, coverToggle, imageStyle, aspectRatio, inlineCount, placement, internalLinks, sitemaps,
    textApiModel, textApiBaseUrl, textApiPrompt, imageApiPrompt, customReplacements,
  ]);
  // ออกจากหน้า/สลับโปรเจ็กต์ก่อนครบเวลาหน่วง ให้ส่งทันที
  useEffect(() => () => { if (context) pushCampaign(context).catch(() => {}); }, [context?.campaignId]);

  // Edit Row State
  const [editingItem, setEditingItem] = useState<ArticleItem | null>(null);
  const [activeModalTab, setActiveModalTab] = useState('details');
  const editingId = editingItem?.id;
  useEffect(() => { if (editingId) setActiveModalTab('details'); }, [editingId]);

  const saveOverrides = () => {
    if (!editingItem) return;
    setInputs(inputs.map(i => i.id === editingItem.id ? { ...editingItem, overrides: { ...(editingItem.overrides || {}), reviewed: true } } : i));
    setEditingItem(null);
  };

  const revertToTemplate = () => {
    if (!editingItem) return;
    setInputs(inputs.map(i => i.id === editingItem.id ? { ...i, overrides: undefined } : i));
    setEditingItem(null);
  }

  if(!user) return <div>Loading...</div>;

  return (
    <AppLayout user={user}>
      <div className="flex-1 w-full overflow-hidden min-h-[calc(100vh-8rem)]">
        
        {/* Main Content Area */}
        <main className="flex-1 overflow-auto p-4 sm:p-6 md:p-8 lg:p-10 relative z-10 h-full hide-scrollbar">
          <div className="max-w-[1400px] mx-auto w-full space-y-6">
            
            {projectBar?.(generatingQueue.length > 0 || regeneratingIds.length > 0, syncFailed)}

            {/* หัวหน้า: ชื่อ + ปุ่มหลักอยู่บรรทัดเดียว */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <h1 className="font-heading text-3xl font-bold tracking-tight text-slate-900">แคมเปญบทความ</h1>
                <p className="mt-1 text-sm text-slate-500 flex items-center gap-2">
                  <span className="size-2 rounded-full bg-emerald-500" /> พร้อมทำงาน · เพิ่มคีย์เวิร์ดแล้วเลือกสร้างบทความได้เลย
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" className="h-11 text-slate-600"><FileText className="w-4 h-4" /> คู่มือ</Button>
                <Button variant="ghost" className="h-11 text-slate-600"><PlaySquare className="w-4 h-4" /> วิดีโอสอน</Button>
                <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
                <DialogTrigger className="key bg-primary text-white rounded-xl px-5 h-11 font-bold inline-flex items-center justify-center gap-2">
                  <Plus className="w-5 h-5" /> เพิ่มคีย์เวิร์ด
                </DialogTrigger>
                <DialogContent className="sm:max-w-[700px] gap-0 !p-0 sm:!p-0 overflow-hidden bg-white rounded-3xl">
                  
                  <div className="p-10 pb-6 relative overflow-hidden">
                    {/* Decorative glow */}
                    
                    <div className="relative z-10">
                      <h2 className="text-4xl font-bold tracking-tight mb-2">เพิ่มคีย์เวิร์ด SEO</h2>
                      <p className="text-base font-medium text-slate-500">พิมพ์คีย์เวิร์ดที่คุณต้องการ หรืออัปโหลดไฟล์เพื่อให้ระบบจัดการให้</p>
                    </div>
                  </div>
                  
                  <Tabs defaultValue="manual" className="w-full flex flex-col relative z-10">
                    <div className="px-10 pb-2">
                      <TabsList className="bg-slate-900/5 p-1.5 gap-2 rounded-2xl inline-flex w-full sm:w-auto shadow-inner">
                        <TabsTrigger value="manual" className="flex-1 sm:flex-none data-[state=active]:bg-white data-[state=active]:shadow-md rounded-xl py-3 px-8 font-bold text-slate-500 data-[state=active]:text-slate-900 transition-all duration-300">
                          กรอกเอง
                        </TabsTrigger>
                        <TabsTrigger value="import" className="flex-1 sm:flex-none data-[state=active]:bg-white data-[state=active]:shadow-md rounded-xl py-3 px-8 font-bold text-slate-500 data-[state=active]:text-slate-900 transition-all duration-300">
                          อัปโหลดไฟล์
                        </TabsTrigger>
                      </TabsList>
                    </div>
                    
                    <TabsContent value="manual" className="p-10 pt-4 m-0 border-none outline-none max-h-[50vh] overflow-y-auto hide-scrollbar">
                      <div className="space-y-5">
                        {pendingInputs.map((item, index) => (
                          <div key={item.id} className="flex gap-4 items-center group relative bg-white/50 hover:bg-white rounded-2xl p-2 pr-4 transition-all duration-300 shadow-sm border border-white hover:shadow-md">
                            <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center shrink-0 ml-2 shadow-inner">
                              <span className="text-emerald-700 font-bold text-sm">{index + 1}</span>
                            </div>
                            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <Input 
                                placeholder="คีย์เวิร์ดหลัก..." 
                                value={item.keyword}
                                onChange={(e) => handleFieldChange(item.id, 'keyword', e.target.value)}
                                className="h-14 rounded-2xl bg-transparent border-0 focus-visible:ring-0 shadow-none font-bold text-lg text-slate-900 placeholder:text-slate-300 px-2"
                              />
                              <Input 
                                placeholder="หัวข้อบทความ (ไม่บังคับ)..." 
                                value={item.title}
                                onChange={(e) => handleFieldChange(item.id, 'title', e.target.value)}
                                className="h-14 rounded-2xl bg-transparent border-0 focus-visible:ring-0 shadow-none font-medium text-slate-500 placeholder:text-slate-300 px-2"
                              />
                            </div>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-12 w-12 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-2xl transition-all shrink-0 opacity-0 group-hover:opacity-100" 
                              disabled={pendingInputs.length === 1}
                              onClick={() => handleRemoveField(item.id)}
                            >
                              <Trash2 className="w-5 h-5" />
                            </Button>
                          </div>
                        ))}
                        
                        <Button 
                          variant="ghost" 
                          onClick={handleAddField}
                          className="w-full text-emerald-600 bg-emerald-50/50 hover:bg-emerald-100 hover:text-emerald-700 h-16 font-extrabold rounded-2xl mt-4 transition-all border border-emerald-100 border-dashed"
                        >
                          <Plus className="w-6 h-6 mr-2" /> เพิ่มช่องคีย์เวิร์ด
                        </Button>
                      </div>
                    </TabsContent>
                    <TabsContent value="import" className="p-10 pt-4 m-0">
                      <div className="flex flex-col items-center justify-center py-16 text-slate-500 border-2 border-dashed border-slate-200 rounded-3xl bg-white/40 hover:bg-white/80 hover:border-emerald-300 hover:shadow-lg hover:shadow-emerald-500/10 transition-all cursor-pointer group">
                        <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-lg shadow-slate-200/50 mb-6 group-hover:scale-110 group-hover:bg-emerald-50 transition-all duration-300">
                          <UploadCloud className="w-10 h-10 text-emerald-500 group-hover:animate-bounce" />
                        </div>
                        <h4 className="text-2xl font-bold text-slate-900 mb-2">ลากไฟล์ CSV มาวางที่นี่</h4>
                        <p className="text-base font-medium text-slate-500">หรือคลิกเพื่อเลือกไฟล์จากคอมพิวเตอร์ของคุณ</p>
                      </div>
                    </TabsContent>
                  </Tabs>

                  <div className="px-10 py-6 m-0 border-t border-white/40 bg-white/60 flex justify-between items-center z-20 relative rounded-b-[2.5rem]">
                    <span className="text-sm font-bold text-slate-400">Total: {pendingInputs.filter(p => p.keyword.trim() !== '').length} keywords</span>
                    <div className="flex gap-4">
                      <Button variant="ghost" onClick={() => setIsAddModalOpen(false)} className="rounded-2xl font-bold hover:bg-slate-200/50 text-slate-500 px-8 h-14">ยกเลิก</Button>
                      <Button onClick={handleAddKeyword} className="bg-slate-900 hover:bg-slate-800 text-white rounded-2xl shadow-sm font-bold px-10 h-14 transition-all hover:scale-105">สร้างบทความเลย</Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
              </div>
            </div>

            {/* Campaign Tabs */}
            <Tabs value={activeTab} onValueChange={(val) => {
              setActiveTab(val);
            }} className="w-full space-y-6">
              <div className="border-b border-slate-200 flex w-full overflow-x-auto overflow-y-hidden hide-scrollbar">
                <TabsList className="bg-transparent shadow-none h-auto p-0 flex gap-1 min-w-max">
                  <TabsTrigger value="inputs" className="rounded-none bg-transparent shadow-none border-0 border-b-2 border-transparent -mb-px py-3 px-4 font-semibold text-slate-500 hover:text-slate-900 data-[state=active]:border-emerald-600 data-[state=active]:text-emerald-700 data-[state=active]:bg-transparent data-[state=active]:shadow-none">
                    คีย์เวิร์ด <Badge className="ml-2 bg-emerald-100/50 text-emerald-700 font-bold px-1.5 py-0 rounded-md border-0">{inputs.length}</Badge>
                  </TabsTrigger>
                  <TabsTrigger value="generations" className="rounded-none bg-transparent shadow-none border-0 border-b-2 border-transparent -mb-px py-3 px-4 font-semibold text-slate-500 hover:text-slate-900 data-[state=active]:border-emerald-600 data-[state=active]:text-emerald-700 data-[state=active]:bg-transparent data-[state=active]:shadow-none">
                    ประวัติสร้าง <Badge className="ml-2 bg-emerald-100/50 text-emerald-700 font-bold px-1.5 py-0 rounded-md border-0">{generatedArticles.length + generatingQueue.length}</Badge>
                  </TabsTrigger>
                  <TabsTrigger value="publications" className="rounded-none bg-transparent shadow-none border-0 border-b-2 border-transparent -mb-px py-3 px-4 font-semibold text-slate-500 hover:text-slate-900 data-[state=active]:border-emerald-600 data-[state=active]:text-emerald-700 data-[state=active]:bg-transparent data-[state=active]:shadow-none">
                    เผยแพร่
                  </TabsTrigger>
                  <TabsTrigger value="configuration" className="rounded-none bg-transparent shadow-none border-0 border-b-2 border-transparent -mb-px py-3 px-4 font-semibold text-slate-500 hover:text-slate-900 data-[state=active]:border-emerald-600 data-[state=active]:text-emerald-700 data-[state=active]:bg-transparent data-[state=active]:shadow-none">
                    การตั้งค่า
                  </TabsTrigger>
                </TabsList>
              </div>

              {/* Tab: Inputs */}
              <TabsContent value="inputs" className="outline-none">
                {inputs.length === 0 ? (
                  <div className="plate rounded-3xl px-6 py-16 flex flex-col items-center text-center">
                    <div className="size-16 rounded-2xl bg-emerald-50 flex items-center justify-center mb-5"><SearchCode className="w-8 h-8 text-emerald-600" /></div>
                    <h3 className="font-heading text-xl font-bold text-slate-900">เริ่มจากเพิ่มคีย์เวิร์ดแรก</h3>
                    <p className="text-slate-500 mt-1 max-w-sm">พิมพ์คีย์เวิร์ดที่อยากให้ติดอันดับ หรืออัปโหลดไฟล์เป็นชุด แล้วระบบจะเขียนบทความให้</p>
                    <Button onClick={() => setIsAddModalOpen(true)} size="lg" className="mt-6"><Plus className="w-5 h-5" /> เพิ่มคีย์เวิร์ด</Button>
                  </div>
                ) : (
                  <div className="plate rounded-2xl overflow-hidden">
                    <div className="flex items-center gap-3 px-4 py-3 bg-slate-50/80 border-b border-slate-200 text-sm">
                      <Checkbox
                        checked={selectedInputIds.length === inputs.length}
                        onCheckedChange={(c) => setSelectedInputIds(c ? inputs.map(i => i.id) : [])}
                        aria-label="เลือกทั้งหมด"
                      />
                      <span className="font-semibold text-slate-700">{selectedInputIds.length > 0 ? `เลือกแล้ว ${selectedInputIds.length} จาก ${inputs.length}` : `${inputs.length} คีย์เวิร์ด`}</span>
                      <span className="ml-auto text-slate-500 hidden sm:inline">ติ๊กเลือกหลายรายการเพื่อสร้างพร้อมกัน</span>
                    </div>
                    <ul className="divide-y divide-slate-100">
                      {inputs.map((input) => {
                        const isSelected = selectedInputIds.includes(input.id);
                        const queued = generatingQueue.some(i => i.id === input.id);
                        const activeLang = input.overrides?.language || language;
                        const ready = !!input.overrides?.reviewed;
                        const customized = !!input.overrides && Object.entries(input.overrides).some(([k, v]) => k !== 'reviewed' && (Array.isArray(v) ? v.length > 0 : !!v));
                        return (
                          <li key={input.id} className={`flex items-center gap-3 px-4 py-3 transition-colors ${isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'}`}>
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={(checked) => setSelectedInputIds(prev => checked ? [...prev, input.id] : prev.filter(id => id !== input.id))}
                              aria-label={`เลือก ${input.keyword}`}
                            />
                            <button type="button" onClick={() => setEditingItem(input)} className="min-w-0 flex-1 text-left rounded-lg">
                              <span className="flex items-center gap-2">
                                <span className="font-semibold text-slate-900 truncate">{input.keyword}</span>
                                <span className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold bg-slate-100 text-slate-600">{activeLang === 'thai' ? 'TH' : 'EN'}</span>
                                {customized && <span className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold bg-amber-100 text-amber-700">ตั้งค่าเฉพาะ</span>}
                              </span>
                              <span className="block text-sm text-slate-500 truncate">{input.title || 'ให้ AI ตั้งชื่อให้อัตโนมัติ'}</span>
                            </button>
                            <Button variant="ghost" size="icon" className="size-9 text-slate-500" onClick={() => setEditingItem(input)} title="ตั้งค่าบทความนี้"><Edit3 className="w-4 h-4" /></Button>
                            <Button variant="ghost" size="icon" className="size-9 text-slate-400 hover:text-red-600 hover:bg-red-50" onClick={() => removeInput(input.id)} title="ลบ"><Trash2 className="w-4 h-4" /></Button>
                            {!ready && !queued && (
                              <>
                                <Button variant="outline" className="h-9 px-3 text-sm border-emerald-600 text-emerald-700" onClick={() => setEditingItem(input)}>ตั้งค่า SEO</Button>
                                <button type="button" className="text-sm font-medium text-slate-500 underline hover:text-slate-900" onClick={() => startGenerating(input)} title="ใช้ค่าตั้งค่ามาตรฐานของแคมเปญ แล้วสร้างทันที">ข้าม สร้างเลย</button>
                              </>
                            )}
                            <Button className="h-9 px-4 text-sm" onClick={() => startGenerating(input)} disabled={queued || !ready} title={ready ? undefined : 'ตั้งค่า SEO และบันทึกก่อน หรือกด "ข้าม สร้างเลย"'}>
                              {queued ? <><Loader2 className="w-4 h-4 animate-spin" /> ในคิว</> : <><Sparkles className="w-4 h-4" /> สร้าง</>}
                            </Button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                {selectedInputIds.length > 0 && (
                  <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 rounded-2xl bg-slate-900 text-white pl-5 pr-2 py-2 shadow-sm animate-in fade-in slide-in-from-bottom-4">
                    <span className="text-sm font-semibold">เลือก {selectedInputIds.length} รายการ</span>
                    <Button variant="ghost" className="h-10 text-slate-300 hover:text-white hover:bg-white/10" onClick={() => setSelectedInputIds([])}>ล้าง</Button>
                    <Button className="h-10" onClick={generateSelectedInputs}><Sparkles className="w-4 h-4" /> สร้างบทความที่เลือก</Button>
                  </div>
                )}
              </TabsContent>

              {/* Tab: Configuration (Bento Grid) */}
              {/* Tab: Configuration (Spatial Layout) */}
              <TabsContent value="configuration" className="outline-none pt-4">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  {/* Left Column - Main Settings */}
                  <div className="lg:col-span-2 space-y-8">
                    {/* Block 1: Target Settings */}
                    <div className="plate rounded-3xl p-8 lg:p-10 relative overflow-hidden group">
                      <h3 className="text-xl font-bold tracking-tight text-slate-900 mb-8 flex items-center gap-3">
                        <div className="bg-emerald-100/50 p-2.5 rounded-2xl text-emerald-600">
                          <Settings2 className="w-5 h-5" />
                        </div>
                        การตั้งค่าเป้าหมาย
                      </h3>
                      
                      <div className="space-y-8">
                        <div className="space-y-3">
                          <Label className="text-lg font-bold tracking-tight text-slate-900">คีย์เวิร์ดรอง (Secondary Keywords)</Label>
                          <div className="well rounded-xl p-2">
                            <TagInput 
                              tags={secondaryKeywords} 
                              setTags={setSecondaryKeywords} 
                              placeholder="พิมพ์แล้วกด Enter..." 
                            />
                          </div>
                          <p className="text-sm font-medium text-slate-400 ml-2">คำที่ต้องการเน้นรองลงมา เพื่อเพิ่มโอกาสในการติดหน้าแรก</p>
                        </div>
                        <div className="space-y-3">
                          <Label htmlFor="audience" className="text-lg font-bold tracking-tight text-slate-900">กลุ่มเป้าหมาย (Target Audience)</Label>
                          <Input 
                            id="audience" 
                            placeholder="เช่น คนที่ค้นหาข้อมูลสินค้าในอินเทอร์เน็ต" 
                            value={audience}
                            onChange={(e) => setAudience(e.target.value)}
                            className="font-medium text-slate-800 placeholder:text-slate-300 h-12 text-base"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Block 2: Internal Linking & Sitemaps */}
                    <div className="plate rounded-3xl p-8 lg:p-10 relative overflow-hidden group">
                      <h3 className="text-xl font-bold tracking-tight text-slate-900 mb-8 flex items-center gap-3">
                        <div className="bg-teal-100/50 p-2.5 rounded-2xl text-teal-600">
                          <LinkIcon className="w-5 h-5" />
                        </div>
                        ลิงก์ภายในและ Sitemap (Internal Linking)
                      </h3>
                      
                      <div className="space-y-8">
                        <div className="space-y-3">
                          <Label className="text-lg font-bold tracking-tight text-slate-900">Reference URLs</Label>
                          <Textarea 
                            placeholder="https://...&#10;https://..." 
                            value={internalLinks}
                            onChange={(e) => setInternalLinks(e.target.value)}
                            className="min-h-[120px] text-base font-medium text-slate-800 placeholder:text-slate-300 resize-none font-mono leading-relaxed px-4 py-3 text-base"
                          />
                          <p className="text-sm font-medium text-slate-400 ml-2">ใส่ลิงก์ของคุณเพื่อให้ AI แทรกเข้าบทความอัตโนมัติ</p>
                        </div>

                        <div className="space-y-3">
                          <Label className="text-lg font-bold tracking-tight text-slate-900 flex items-center gap-2">
                            Sitemaps <span className="text-emerald-500 font-bold bg-emerald-50 px-2 py-0.5 rounded-lg text-xs uppercase tracking-widest">Optional</span>
                          </Label>
                          <div className="well rounded-xl p-2">
                            <InlineTagInput 
                              tags={sitemaps} 
                              setTags={setSitemaps} 
                              placeholder="https://example.com/sitemap.xml" 
                              buttonText="เพิ่ม Sitemap"
                            />
                          </div>
                          <p className="text-sm font-medium text-slate-400 ml-2">เพิ่ม Sitemap เพื่อให้ AI ค้นหาลิงก์ภายในได้ครอบคลุมมากขึ้น</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Column - Rules & Settings */}
                  <div className="space-y-8">
                    <div className="plate rounded-3xl p-8 relative overflow-hidden group">
                      <h3 className="text-xl font-bold tracking-tight text-slate-900 mb-8 flex items-center gap-3">
                        <div className="bg-sky-100/50 p-2.5 rounded-2xl text-sky-600">
                          <Feather className="w-5 h-5" />
                        </div>
                        กฎเกณฑ์เนื้อหา
                      </h3>
                      
                      <div className="space-y-6">
                        <div className="space-y-2">
                          <Label className="text-base font-bold text-slate-700 ml-2">น้ำเสียง</Label>
                          <Select value={tone} onValueChange={setTone}>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="เลือกสไตล์" />
                            </SelectTrigger>
                            <SelectContent className="rounded-2xl border border-slate-100 shadow-sm p-2">
                              <SelectItem value="professional" className="rounded-xl py-2.5 cursor-pointer">ทางการ น่าเชื่อถือ</SelectItem>
                              <SelectItem value="conversational" className="rounded-xl py-2.5 cursor-pointer">เป็นกันเอง อ่านง่าย</SelectItem>
                              <SelectItem value="persuasive" className="rounded-xl py-2.5 cursor-pointer">เพื่อการขาย ชวนให้ติดต่อ</SelectItem>
                              <SelectItem value="academic" className="rounded-xl py-2.5 cursor-pointer">วิชาการ อ้างอิงเหตุผล</SelectItem>
                              <SelectItem value="friendly" className="rounded-xl py-2.5 cursor-pointer">อบอุ่น ให้คำแนะนำ</SelectItem>
                              <SelectItem value="funny" className="rounded-xl py-2.5 cursor-pointer">สนุก มีอารมณ์ขัน</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        
                        <div className="space-y-2">
                          <Label className="text-base font-bold text-slate-700 ml-2">โครงสร้างบทความ</Label>
                          <Select value={copywritingFramework || 'standard'} onValueChange={(val) => setCopywritingFramework(val === 'standard' ? '' : val)}>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="ปกติ (มาตรฐาน SEO)" />
                            </SelectTrigger>
                            <SelectContent className="rounded-2xl border border-slate-100 shadow-sm p-2">
                              <SelectItem value="auto" className="rounded-xl py-2.5 cursor-pointer text-emerald-700 font-bold bg-emerald-50/50 mb-1">✨ Auto AI โครงสร้างอัตโนมัติ</SelectItem>
                              <SelectItem value="standard" className="rounded-xl py-2.5 cursor-pointer">ปกติ (มาตรฐาน SEO)</SelectItem>
                              <SelectItem value="AIDA" className="rounded-xl py-2.5 cursor-pointer">AIDA (Attention, Interest...)</SelectItem>
                              <SelectItem value="PAS" className="rounded-xl py-2.5 cursor-pointer">PAS (Problem, Agitate, Solve)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        
                        <div className="space-y-2">
                          <Label className="text-base font-bold text-slate-700 ml-2">มุมมองผู้เล่า</Label>
                          <Select value={pov} onValueChange={setPov}>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="เลือกมุมมอง" />
                            </SelectTrigger>
                            <SelectContent className="rounded-2xl border border-slate-100 shadow-sm p-2">
                              <SelectItem value="first" className="rounded-xl py-2.5 cursor-pointer">บุรุษที่ 1 (เรา)</SelectItem>
                              <SelectItem value="second" className="rounded-xl py-2.5 cursor-pointer">บุรุษที่ 2 (คุณ)</SelectItem>
                              <SelectItem value="third" className="rounded-xl py-2.5 cursor-pointer">บุรุษที่ 3 (เขา ผู้ใช้ ลูกค้า)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        
                        <div className="space-y-2">
                          <Label className="text-base font-bold text-slate-700 ml-2">ภาษาของบทความ</Label>
                          <Select value={language} onValueChange={setLanguage}>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="เลือกภาษา" />
                            </SelectTrigger>
                            <SelectContent className="rounded-2xl border border-slate-100 shadow-sm p-2">
                              <SelectItem value="english" className="rounded-xl py-2.5 cursor-pointer">อังกฤษ</SelectItem>
                              <SelectItem value="thai" className="rounded-xl py-2.5 cursor-pointer">ไทย</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-6 pt-6 border-t border-slate-100">
                          <div className="flex items-center justify-between ml-2">
                            <Label className="text-base font-bold text-slate-700">ความยาวเนื้อหา</Label>
                            <span className="text-sm font-bold text-emerald-600 bg-emerald-100 px-3 py-1 rounded-xl">~{lengthWords[0]} คำ</span>
                          </div>
                          <Slider value={lengthWords} onValueChange={(val: any) => setLengthWords(val as number[])} max={3000} min={500} step={100} className="py-2 px-2" />
                        </div>
                      </div>
                    </div>

                    <div className="plate rounded-3xl p-8 relative overflow-hidden group">
                      <h3 className="text-xl font-bold tracking-tight text-slate-900 mb-8 flex items-center gap-3">
                        <div className="bg-amber-100/50 p-2.5 rounded-2xl text-amber-600">
                          <ImageIcon className="w-5 h-5" />
                        </div>
                        สื่อประกอบเนื้อหา
                      </h3>
                      
                      <div className="space-y-8">
                        <div className="flex justify-between items-center bg-white/80 p-5 rounded-2xl plate hover:border-emerald-200 transition-colors">
                          <Label className="text-base font-bold text-slate-800">สร้างภาพปก AI</Label>
                          <Switch checked={coverToggle} onCheckedChange={setCoverToggle} className="scale-110 data-[state=checked]:bg-emerald-500" />
                        </div>
                        
                        <div className={`space-y-3 transition-opacity duration-300 ${!coverToggle ? 'opacity-40 pointer-events-none' : ''}`}>
                          <Label className="text-base font-bold text-slate-700 ml-2">สัดส่วนภาพ</Label>
                          <Select value={aspectRatio} onValueChange={setAspectRatio} disabled={!coverToggle}>
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="สัดส่วนภาพ" />
                            </SelectTrigger>
                            <SelectContent className="rounded-2xl border border-slate-100 shadow-sm p-2">
                              <SelectItem value="16:9" className="rounded-xl py-2.5 cursor-pointer">16:9 (แนวนอน)</SelectItem>
                              <SelectItem value="1:1" className="rounded-xl py-2.5 cursor-pointer">1:1 (จัตุรัส)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        
                        <div className="space-y-6 pt-6 border-t border-slate-100">
                           <div className="flex items-center justify-between ml-2">
                            <Label className="text-base font-bold text-slate-700">จำนวนภาพแทรกในบทความ</Label>
                            <span className="text-sm font-bold text-emerald-600 bg-emerald-100 px-3 py-1 rounded-xl">{inlineCount[0]} ภาพ</span>
                          </div>
                          <Slider value={inlineCount} onValueChange={(val: any) => setInlineCount(val as number[])} max={5} min={0} step={1} className="px-2" />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* Tab: Generations */}
              <TabsContent value="generations" className="outline-none pt-2">
                <div className="bg-white text-sm rounded-3xl border-0 shadow-sm overflow-hidden px-4 sm:px-6 py-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 px-4 py-4 sm:px-6">
                  {generatingQueue.map((queueItem, index) => {
                    const isActive = activeWorkerIds.has(queueItem.id);
                    return (
                    <div key={`queue-${queueItem.id}`} className="group bg-white rounded-3xl p-6 border border-orange-100 shadow-sm relative overflow-hidden flex flex-col h-[280px]">
                      <div className="flex justify-between items-start mb-4">
                        <Badge variant="outline" className={`${isActive ? "text-orange-600 border-orange-200 bg-orange-50" : "text-slate-500 border-slate-200 bg-slate-50"} font-bold px-3 py-1 rounded-xl`}>
                          {isActive ? (
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-slate-400 mr-2" />
                          )}
                          {isActive ? 'กำลังสร้าง...' : `คิว #${index + 1}`}
                        </Badge>
                        <Badge variant="secondary" className="font-medium bg-slate-100 text-slate-600 px-2 py-0.5 rounded-lg border-0">
                          {queueItem.overrides?.language === 'thai' ? 'TH' : 'EN'}
                        </Badge>
                      </div>

                      <div className="mb-auto">
                        <h4 className="text-xl font-bold text-slate-900 mb-2 line-clamp-2 leading-tight">
                          {queueItem.keyword}
                        </h4>
                        <div className="flex items-center text-xs font-medium text-slate-400 mt-2">
                          <SearchCode className="w-3.5 h-3.5 mr-1.5" /> Input Keyword
                        </div>
                      </div>

                      <div className="pt-4 border-t border-slate-100 flex items-center justify-between mt-4">
                        <span className="text-xs font-medium text-slate-400">
                          {new Date().toLocaleString('th-TH', { month: 'short', day: 'numeric', hour: 'numeric', minute: 'numeric' })}
                        </span>

                      </div>
                    </div>
                    );
                  })}

                  {generatedArticles.length === 0 && generatingQueue.length === 0 ? (
                    <div className="col-span-full bg-white text-sm rounded-3xl border border-slate-100 shadow-sm p-12 flex flex-col items-center justify-center min-h-[400px]">
                      <div className="flex flex-col items-center justify-center text-slate-500 space-y-6">
                        <div className="w-24 h-24 rounded-3xl bg-slate-50 flex items-center justify-center relative overflow-hidden group border border-slate-100">
                          <FileText className="w-12 h-12 text-slate-400 relative z-10" />
                        </div>
                        <div className="space-y-2 text-center">
                          <h3 className="text-xl font-bold text-slate-900">ยังไม่มีบทความที่สร้างเสร็จ</h3>
                          <p className="text-slate-500 max-w-sm mx-auto leading-relaxed font-medium">บทความที่สร้างสำเร็จจะถูกเก็บไว้ที่นี่ชั่วคราว</p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    generatedArticles.map((article, idx) => (
                      <div key={`${article.id}-${idx}`} className="group bg-white rounded-3xl p-6 border border-emerald-100 shadow-sm hover:shadow-md transition-all relative overflow-hidden flex flex-col h-[280px]">
                        <div className="flex justify-between items-start mb-4">
                          <Badge variant="outline" className="text-emerald-700 border-emerald-200 bg-emerald-50 font-bold px-3 py-1 rounded-xl">
                            {regeneratingIds.includes(article.id)
                              ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> กำลังเจนใหม่...</>
                              : <><CheckCircle2 className="w-4 h-4 mr-2" /> เสร็จสิ้น</>}
                          </Badge>
                          <Badge variant="secondary" className="font-medium bg-slate-100 text-slate-600 px-2 py-0.5 rounded-lg border-0">
                            {article.language === 'thai' ? 'TH' : 'EN'}
                          </Badge>
                        </div>

                        <div className="mb-auto">
                          <h4 className="text-xl font-bold text-slate-900 mb-2 line-clamp-2 leading-tight">
                            {article.title}
                          </h4>
                          <div className="flex items-center text-xs font-medium text-slate-400 mt-2">
                            <SearchCode className="w-3.5 h-3.5 mr-1.5 text-emerald-500" /> {article.keyword}
                          </div>
                        </div>

                        <div className="pt-4 border-t border-slate-100 flex items-center justify-between mt-4">
                          <span className="text-xs font-medium text-slate-400">
                            {article.date}
                          </span>
                          <div className="flex items-center justify-end gap-1.5">
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-9 w-9 rounded-xl bg-slate-50 text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                              onClick={() => {
                                setGeneratedArticle({ ...article, markdown: article.content });
                                setArticleModalOpen(true);
                              }}
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="เจนบทความนี้ใหม่ (ใช้ค่าตั้งค่าเดิม)"
                              disabled={regeneratingIds.includes(article.id)}
                              className="h-9 w-9 rounded-xl bg-slate-50 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                              onClick={() => regenerateArticle(article)}
                            >
                              <RefreshCw className={`w-4 h-4 ${regeneratingIds.includes(article.id) ? 'animate-spin text-emerald-600' : ''}`} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="ดาวน์โหลดเป็น Word (.docx)"
                              disabled={exportingId === article.id}
                              className="h-9 w-9 rounded-xl bg-slate-50 text-slate-600 hover:text-blue-700 hover:bg-blue-50 transition-colors"
                              onClick={() => handleExportWord(article)}
                            >
                              {exportingId === article.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-9 w-9 rounded-xl bg-slate-50 text-slate-600 hover:text-red-600 hover:bg-red-50 transition-colors"
                              onClick={() => setGeneratedArticles(prev => prev.filter(a => a.id !== article.id))}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                </div>
              </TabsContent>
              <TabsContent value="publications" className="bg-white text-sm rounded-3xl border-0 shadow-sm outline-none pt-2">
                <PublicationList />
              </TabsContent>

            </Tabs>
          </div>
        </main>

      {/* Item Settings (Overrides) Modal - Slide-over Bento */}
      <Dialog open={!!editingItem} onOpenChange={(open) => !open && setEditingItem(null)}>
        <DialogContent className="!max-w-[1000px] w-[95vw] h-[88vh] !rounded-3xl bg-slate-50 overflow-hidden flex flex-col p-0 sm:p-0 z-50">
          
          {/* Decorative Background Orbs */}

          <DialogHeader className="pl-6 sm:pl-8 pr-14 py-5 border-b border-slate-200 bg-white rounded-t-3xl flex-shrink-0 relative z-10 flex flex-row justify-between items-center">
            <div>
              <DialogTitle className="font-heading text-2xl font-bold tracking-tight text-slate-900">ปรับแต่งรายละเอียด SEO</DialogTitle>
              <DialogDescription className="mt-1 text-slate-500 text-sm max-w-lg">
                กำหนดค่าการสร้างบทความแบบเจาะจง หรือปล่อยให้เป็นไปตาม <span className="text-emerald-600 font-bold hover:underline cursor-pointer transition-all">การตั้งค่าแคมเปญหลัก</span>
              </DialogDescription>
            </div>
            <div className="flex gap-2 shrink-0">
              <Button variant="ghost" onClick={() => setEditingItem(null)} className="h-11 px-5 font-semibold text-slate-600">ยกเลิก</Button>
              <Button onClick={saveOverrides} className="h-11 px-6 font-bold">บันทึกและอัปเดต</Button>
            </div>
          </DialogHeader>
          
          <div className="flex flex-col md:flex-row flex-1 overflow-hidden bg-transparent px-4 sm:px-8 py-5 gap-6 bg-slate-50">
            {/* Floating Navigation Sidebar */}
            <div className="w-full md:w-[230px] shrink-0 flex md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto hide-scrollbar pb-3 md:pb-10">
              <Button variant="ghost" onClick={() => setActiveModalTab('details')} className={`md:w-full shrink-0 justify-start font-semibold text-sm rounded-xl h-11 px-3.5 transition-all duration-200 ${activeModalTab === 'details' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent'}`}>
                <AlignLeft className={`w-[18px] h-[18px] mr-3 ${activeModalTab === 'details' ? 'text-emerald-400' : 'text-slate-400'}`} /> <span className="whitespace-nowrap">ข้อมูลหลัก</span>
              </Button>
              <Button variant="ghost" onClick={() => setActiveModalTab('outline')} className={`md:w-full shrink-0 justify-start font-semibold text-sm rounded-xl h-11 px-3.5 transition-all duration-200 ${activeModalTab === 'outline' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent'}`}>
                <List className={`w-[18px] h-[18px] mr-3 ${activeModalTab === 'outline' ? 'text-emerald-400' : 'text-slate-400'}`} /> <span className="whitespace-nowrap">โครงหัวข้อ</span>{(editingItem?.overrides?.outline?.length || 0) > 0 && <span className="ml-auto rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold px-2 py-0.5">{editingItem?.overrides?.outline?.length}</span>}
              </Button>
              <Button variant="ghost" onClick={() => setActiveModalTab('content')} className={`md:w-full shrink-0 justify-start font-semibold text-sm rounded-xl h-11 px-3.5 transition-all duration-200 ${activeModalTab === 'content' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent'}`}>
                <FileText className={`w-[18px] h-[18px] mr-3 ${activeModalTab === 'content' ? 'text-emerald-400' : 'text-slate-400'}`} /> <span className="whitespace-nowrap">ภาษาและน้ำเสียง</span>
              </Button>

              <Button variant="ghost" onClick={() => setActiveModalTab('formatting')} className={`md:w-full shrink-0 justify-start font-semibold text-sm rounded-xl h-11 px-3.5 transition-all duration-200 ${activeModalTab === 'formatting' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent'}`}>
                <Type className={`w-[18px] h-[18px] mr-3 ${activeModalTab === 'formatting' ? 'text-emerald-400' : 'text-slate-400'}`} /> <span className="whitespace-nowrap">การจัดรูปแบบ</span>
              </Button>
              <Button variant="ghost" onClick={() => setActiveModalTab('structure')} className={`md:w-full shrink-0 justify-start font-semibold text-sm rounded-xl h-11 px-3.5 transition-all duration-200 ${activeModalTab === 'structure' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent'}`}>
                <Layout className={`w-[18px] h-[18px] mr-3 ${activeModalTab === 'structure' ? 'text-emerald-400' : 'text-slate-400'}`} /> <span className="whitespace-nowrap">องค์ประกอบบทความ</span>
              </Button>
              <Button variant="ghost" onClick={() => setActiveModalTab('internal-linking')} className={`md:w-full shrink-0 justify-start font-semibold text-sm rounded-xl h-11 px-3.5 transition-all duration-200 ${activeModalTab === 'internal-linking' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent'}`}>
                <LinkIcon className={`w-[18px] h-[18px] mr-3 ${activeModalTab === 'internal-linking' ? 'text-emerald-400' : 'text-slate-400'}`} /> <span className="whitespace-nowrap">ลิงก์ภายใน</span>
              </Button>
              <Button variant="ghost" onClick={() => setActiveModalTab('external-linking')} className={`md:w-full shrink-0 justify-start font-semibold text-sm rounded-xl h-11 px-3.5 transition-all duration-200 ${activeModalTab === 'external-linking' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent'}`}>
                <ExternalLink className={`w-[18px] h-[18px] mr-3 ${activeModalTab === 'external-linking' ? 'text-emerald-400' : 'text-slate-400'}`} /> <span className="whitespace-nowrap">ลิงก์ภายนอก</span>
              </Button>
              <Button variant="ghost" onClick={() => setActiveModalTab('images')} className={`md:w-full shrink-0 justify-start font-semibold text-sm rounded-xl h-11 px-3.5 transition-all duration-200 ${activeModalTab === 'images' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent'}`}>
                <ImageIcon className={`w-[18px] h-[18px] mr-3 ${activeModalTab === 'images' ? 'text-emerald-400' : 'text-slate-400'}`} /> <span className="whitespace-nowrap">รูปภาพ</span>
              </Button>
              <Button variant="ghost" onClick={() => setActiveModalTab('videos')} className={`md:w-full shrink-0 justify-start font-semibold text-sm rounded-xl h-11 px-3.5 transition-all duration-200 ${activeModalTab === 'videos' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent'}`}>
                <PlaySquare className={`w-[18px] h-[18px] mr-3 ${activeModalTab === 'videos' ? 'text-emerald-400' : 'text-slate-400'}`} /> <span className="whitespace-nowrap">วิดีโอ</span>
              </Button>
            </div>

            {/* Content Area - Floating Card */}
            <div className="flex-1 overflow-y-auto bg-white rounded-2xl border border-slate-200 px-6 sm:px-8 hide-scrollbar">
              <div className="max-w-3xl pb-6">
                
                {/* Details Section */}
                {activeModalTab === 'details' && (
                <div className="divide-y divide-slate-200 animate-in fade-in duration-200">
                  <div className="space-y-3 py-6">
                    <Label className="text-[15px] font-semibold text-slate-900 flex items-center">
                      <span className="bg-emerald-100 text-emerald-600 p-1.5 rounded-lg mr-2.5"><AlignLeft className="w-4 h-4"/></span>
                      คีย์เวิร์ดหลัก <span className="text-rose-500 ml-1">*</span>
                    </Label>
                    <Input 
                      value={editingItem?.keyword || ''} 
                      onChange={(e) => setEditingItem(prev => prev ? {...prev, keyword: e.target.value} : null)}
                      className="font-bold text-slate-900 h-12 text-base"
                    />
                    <p className="text-[13px] text-slate-500">บทความจะเขียนโดยยึดคีย์เวิร์ดนี้เป็นหลัก</p>
                  </div>

                  <div className="space-y-3 py-6">
                    <div className="flex justify-between items-center">
                      <Label className="text-[15px] font-semibold text-slate-900 flex items-center">
                        <span className="bg-blue-100 text-blue-600 p-1.5 rounded-lg mr-2.5"><Type className="w-4 h-4"/></span>
                        ชื่อบทความ
                      </Label>
                      <Button variant="ghost" onClick={() => alert('ปุ่มนี้ยังไม่เปิดใช้งาน')} className="text-emerald-700 font-semibold h-9 px-3 text-sm rounded-lg bg-emerald-50 hover:bg-emerald-100 hover:text-emerald-700 transition-colors shadow-sm">
                        <Sparkles className="w-4 h-4 mr-1.5"/> ให้ AI คิดชื่อ
                      </Button>
                    </div>
                    <Input 
                      value={editingItem?.title || ''} 
                      onChange={(e) => setEditingItem(prev => prev ? {...prev, title: e.target.value} : null)}
                      placeholder="เว้นว่างไว้ให้ AI คิดชื่อให้อัตโนมัติ"
                      className="font-bold text-slate-900 placeholder:text-slate-300 placeholder:font-medium h-12 text-base"
                    />
                    <p className="text-[13px] text-slate-500">เว้นว่างได้ AI จะตั้งชื่อให้พร้อมกับตอนเขียนบทความ</p>
                  </div>

                  <div className="space-y-3 py-6">
                    <div className="flex justify-between items-center">
                      <Label className="text-[15px] font-semibold text-slate-900 flex items-center">
                        <span className="bg-amber-100 text-amber-600 p-1.5 rounded-lg mr-2.5"><Hash className="w-4 h-4"/></span>
                        คีย์เวิร์ดที่ต้องใส่ในบทความ
                      </Label>
                      <Button variant="ghost" onClick={() => alert('ปุ่มนี้ยังไม่เปิดใช้งาน')} className="text-emerald-700 font-semibold h-9 px-3 text-sm rounded-lg bg-emerald-50 hover:bg-emerald-100 hover:text-emerald-700 transition-colors shadow-sm">
                        <Sparkles className="w-4 h-4 mr-1.5"/> ให้ AI แนะนำ
                      </Button>
                    </div>
                    <DynamicInputList 
                      items={editingItem?.overrides?.secondaryKeywords || []} 
                      setItems={(items) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), secondaryKeywords: items}} : null)} 
                      placeholder="เช่น ยิงเลเซอร์โลโก้ ราคา" 
                      buttonText="เพิ่มคีย์เวิร์ด"
                    />
                    <p className="text-[13px] text-slate-500 pt-2 leading-relaxed">AI จะแทรกคำเหล่านี้ลงในบทความ ควรเป็นคำที่เกี่ยวกับหัวข้อและสะกดให้ถูกต้อง</p>
                  </div>
                </div>
                )}

                {/* Content Section (Overrides) */}
                {activeModalTab === 'content' && (
                <div className="divide-y divide-slate-200 animate-in fade-in duration-200">
                  <div className="space-y-3 py-6">
                    <Label className="text-[15px] font-semibold text-slate-900 flex items-center">
                      <span className="bg-emerald-100 text-emerald-600 p-1.5 rounded-lg mr-2.5"><FileText className="w-4 h-4"/></span>
                      ภาษาของบทความ
                    </Label>
                    <Select 
                      value={editingItem?.overrides?.language || language} 
                      onValueChange={(val) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), language: val}} : null)}>
                      <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="english" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">อังกฤษ</SelectItem>
                        <SelectItem value="thai" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">ไทย</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-[13px] text-slate-500">บทความจะเขียนเป็นภาษานี้</p>
                  </div>

                  <div className="space-y-3 py-6">
                    <Label className="text-[15px] font-semibold text-slate-900 flex items-center">
                      <span className="bg-blue-100 text-blue-600 p-1.5 rounded-lg mr-2.5"><BookOpen className="w-4 h-4"/></span>
                      ประเทศเป้าหมาย
                    </Label>
                    <Select 
                      value={editingItem?.overrides?.targetCountry || "thailand"} 
                      onValueChange={(val) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), targetCountry: val}} : null)}>
                      <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="united_states" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">สหรัฐอเมริกา</SelectItem>
                        <SelectItem value="thailand" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">ไทย</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-[13px] text-slate-500">เนื้อหาจะอ้างอิงบริบทของประเทศนี้</p>
                  </div>
                  
                  <div className="space-y-3 py-6">
                    <Label className="text-[15px] font-semibold text-slate-900 flex items-center">
                      <span className="bg-amber-100 text-amber-600 p-1.5 rounded-lg mr-2.5"><Type className="w-4 h-4"/></span>
                      น้ำเสียง
                    </Label>
                    <Select
                      value={editingItem?.overrides?.tone || tone}
                      onValueChange={(val) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), tone: val}} : null)}>
                      <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="professional" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">ทางการ น่าเชื่อถือ</SelectItem>
                        <SelectItem value="conversational" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">เป็นกันเอง อ่านง่าย</SelectItem>
                        <SelectItem value="persuasive" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">เพื่อการขาย ชวนให้ติดต่อ</SelectItem>
                        <SelectItem value="academic" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">วิชาการ อ้างอิงเหตุผล</SelectItem>
                        <SelectItem value="friendly" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">อบอุ่น ให้คำแนะนำ</SelectItem>
                        <SelectItem value="funny" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">สนุก มีอารมณ์ขัน</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-[13px] text-slate-500">ลักษณะการพูดกับคนอ่าน</p>
                  </div>

                  <div className="space-y-3 py-6">
                    <Label className="text-[15px] font-semibold text-slate-900 flex items-center">
                      <span className="bg-rose-100 text-rose-600 p-1.5 rounded-lg mr-2.5"><Layout className="w-4 h-4"/></span>
                      มุมมองผู้เล่า
                    </Label>
                    <Select 
                      value={editingItem?.overrides?.pov || pov} 
                      onValueChange={(val) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), pov: val}} : null)}>
                      <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="automatic" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">ให้ AI เลือก</SelectItem>
                        <SelectItem value="first" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">บุรุษที่ 1 (เรา)</SelectItem>
                        <SelectItem value="second" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">บุรุษที่ 2 (คุณ)</SelectItem>
                        <SelectItem value="third" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">บุรุษที่ 3 (เขา ผู้ใช้ ลูกค้า)</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-[13px] text-slate-500">กำหนดคำสรรพนามที่ใช้ในบทความ</p>
                  </div>

                  <div className="space-y-3 py-6">
                    <Label className="text-[15px] font-semibold text-slate-900 flex items-center">
                      <span className="bg-amber-100 text-amber-600 p-1.5 rounded-lg mr-2.5"><Hash className="w-4 h-4"/></span>
                      ระดับภาษา
                    </Label>
                    <Select 
                      value={editingItem?.overrides?.formality || "automatic"} 
                      onValueChange={(val) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), formality: val}} : null)}>
                      <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="automatic" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">ให้ AI เลือก</SelectItem>
                        <SelectItem value="formal" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">ภาษาทางการ</SelectItem>
                        <SelectItem value="informal" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">ภาษาพูด</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-[13px] text-slate-500">ใช้ภาษาเขียนสุภาพ หรือภาษาแบบพูดคุย</p>
                  </div>
                </div>
                )}

                {/* Formatting Section (Overrides) */}
                {activeModalTab === 'formatting' && (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="flex items-center justify-between gap-6 py-6 transition-all duration-300 hover:-translate-y-0.5 group">
                    <div className="space-y-2 pr-6">
                      <Label className="text-[15px] font-semibold text-slate-900 flex items-center">
                        <span className="bg-emerald-100 text-emerald-600 p-1.5 rounded-lg mr-2.5 group-hover:bg-emerald-500 group-hover:text-white transition-colors"><Type className="w-4 h-4"/></span>
                        ตัวหนา
                      </Label>
                      <p className="text-sm text-slate-500 pl-14">ทำคำสำคัญให้เป็นตัวหนา</p>
                    </div>
                    <Switch 
                      className="data-[state=checked]:bg-emerald-500 mr-2"
                      checked={editingItem?.overrides?.formattingBold !== undefined ? editingItem.overrides.formattingBold : true}
                      onCheckedChange={(checked) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), formattingBold: checked}} : null)}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between gap-6 py-6 transition-all duration-300 hover:-translate-y-0.5 group">
                    <div className="space-y-2 pr-6">
                      <Label className="text-[15px] font-semibold text-slate-900 flex items-center">
                        <span className="bg-blue-100 text-blue-600 p-1.5 rounded-lg mr-2.5 group-hover:bg-blue-500 group-hover:text-white transition-colors"><Type className="w-4 h-4 italic"/></span>
                        ตัวเอียง
                      </Label>
                      <p className="text-sm text-slate-500 pl-14">ใช้ตัวเอียงเน้นข้อความเบาๆ</p>
                    </div>
                    <Switch 
                      className="data-[state=checked]:bg-blue-500 mr-2"
                      checked={editingItem?.overrides?.formattingItalics !== undefined ? editingItem.overrides.formattingItalics : true}
                      onCheckedChange={(checked) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), formattingItalics: checked}} : null)}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-6 py-6 transition-all duration-300 hover:-translate-y-0.5 group">
                    <div className="space-y-2 pr-6">
                      <Label className="text-[15px] font-semibold text-slate-900 flex items-center">
                        <span className="bg-amber-100 text-amber-600 p-1.5 rounded-lg mr-2.5 group-hover:bg-amber-500 group-hover:text-white transition-colors"><Layout className="w-4 h-4"/></span>
                        ตาราง
                      </Label>
                      <p className="text-sm text-slate-500 pl-14">ใส่ตารางเมื่อเนื้อหาเหมาะ</p>
                    </div>
                    <Switch 
                      className="data-[state=checked]:bg-primary mr-2"
                      checked={editingItem?.overrides?.formattingTables !== undefined ? editingItem.overrides.formattingTables : true}
                      onCheckedChange={(checked) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), formattingTables: checked}} : null)}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-6 py-6 transition-all duration-300 hover:-translate-y-0.5 group">
                    <div className="space-y-2 pr-6">
                      <Label className="text-[15px] font-semibold text-slate-900 flex items-center">
                        <span className="bg-rose-100 text-rose-600 p-1.5 rounded-lg mr-2.5 group-hover:bg-rose-500 group-hover:text-white transition-colors"><AlignLeft className="w-4 h-4"/></span>
                        กล่องคำแนะนำ
                      </Label>
                      <p className="text-sm text-slate-500 pl-14">ใส่คำแนะนำหรือข้อความอ้างอิงเมื่อเหมาะ</p>
                    </div>
                    <Switch 
                      className="data-[state=checked]:bg-rose-500 mr-2"
                      checked={editingItem?.overrides?.formattingQuotes !== undefined ? editingItem.overrides.formattingQuotes : true}
                      onCheckedChange={(checked) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), formattingQuotes: checked}} : null)}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-6 py-6 transition-all duration-300 hover:-translate-y-0.5 group">
                    <div className="space-y-2 pr-6">
                      <Label className="text-[15px] font-semibold text-slate-900 flex items-center">
                        <span className="bg-amber-100 text-amber-600 p-1.5 rounded-lg mr-2.5 group-hover:bg-amber-500 group-hover:text-white transition-colors"><List className="w-4 h-4"/></span>
                        รายการหัวข้อย่อย
                      </Label>
                      <p className="text-sm text-slate-500 pl-14">ใส่รายการแบบจุดหรือตัวเลขเมื่อเหมาะ</p>
                    </div>
                    <Switch 
                      className="data-[state=checked]:bg-amber-500 mr-2"
                      checked={editingItem?.overrides?.formattingLists !== undefined ? editingItem.overrides.formattingLists : true}
                      onCheckedChange={(checked) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), formattingLists: checked}} : null)}
                    />
                  </div>

                  <div className="space-y-4 py-6">
                    <Label className="text-[15px] font-semibold text-slate-900">ตัวพิมพ์ของหัวข้อ (ภาษาอังกฤษ)</Label>
                    <Select 
                      value={editingItem?.overrides?.headingCase || "title"} 
                      onValueChange={(val) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), headingCase: val}} : null)}>
                      <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="title" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">ขึ้นต้นตัวใหญ่ทุกคำ</SelectItem>
                        <SelectItem value="sentence" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">ตัวใหญ่เฉพาะตัวแรก</SelectItem>
                        <SelectItem value="lower" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">ตัวเล็กทั้งหมด</SelectItem>
                      </SelectContent>
                    </Select>
                    <div className="bg-white/80 p-6 rounded-2xl border border-white shadow-sm">
                      <p className="text-sm text-slate-500 mb-2">ตัวอย่าง:</p>
                      <p className="text-xl font-bold text-slate-800">
                        {editingItem?.overrides?.headingCase === 'sentence' ? 'How to build a website for your small business in new york' : 
                         editingItem?.overrides?.headingCase === 'lower' ? 'how to build a website for your small business in new york' : 
                         'How to Build a Website for Your Small Business in New York'}
                      </p>
                    </div>
                  </div>
                </div>
                )}

                {/* Outline Section (Overrides) */}
                {activeModalTab === 'outline' && (
                <div className="animate-in fade-in duration-200 py-6 space-y-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-semibold text-slate-900">โครงหัวข้อบทความ</h3>
                      <p className="text-sm text-slate-500 mt-1 max-w-md">เรียงหัวข้อที่อยากให้มีในบทความ AI จะเขียนตามลำดับนี้ ถ้าปล่อยว่าง AI จะวางโครงให้เอง</p>
                    </div>
                    <Button variant="outline" onClick={() => alert('ฟีเจอร์นี้กำลังจะมาเร็วๆ นี้')} className="shrink-0 h-9 px-3 text-sm"><Sparkles className="w-4 h-4" /> ให้ AI ร่างให้</Button>
                  </div>
                  <OutlineEditor
                    items={editingItem?.overrides?.outline || []}
                    setItems={(items) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), outline: items}} : null)}
                  />
                </div>
                )}

                {/* Structure Section */}
                {activeModalTab === 'structure' && (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="py-6 space-y-4 transition-all duration-300 hover:-translate-y-0.5">
                    <Label className="text-[15px] font-semibold text-slate-900">ลิงก์ชวนติดต่อ (Call to action)</Label>
                    <Input 
                      placeholder="https://mywebsite.com/" 
                      value={editingItem?.overrides?.cta || ''}
                      onChange={(e) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), cta: e.target.value}} : null)}
                      className="font-bold text-slate-800 h-12 text-base"
                    />
                    <p className="text-[13px] text-slate-500">เพิ่มหัวข้อชวนให้คลิกไปลิงก์นี้ เว้นว่างได้ถ้าไม่ต้องการ</p>
                  </div>

                  <div className="flex items-center justify-between gap-6 py-6 transition-all duration-300 hover:-translate-y-0.5 group">
                    <div className="space-y-2 pr-6">
                      <Label className="text-[15px] font-semibold text-slate-900 flex items-center">สรุปประเด็นสำคัญ</Label>
                      <p className="text-sm text-slate-500">ใส่ไว้ต้นบทความ</p>
                    </div>
                    <Switch 
                      className="data-[state=checked]:bg-emerald-500 mr-2"
                      checked={editingItem?.overrides?.keyTakeaways !== undefined ? editingItem.overrides.keyTakeaways : true}
                      onCheckedChange={(checked) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), keyTakeaways: checked}} : null)}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-6 py-6 transition-all duration-300 hover:-translate-y-0.5 group">
                    <div className="space-y-2 pr-6">
                      <Label className="text-[15px] font-semibold text-slate-900 flex items-center">บทสรุป</Label>
                      <p className="text-sm text-slate-500">ใส่ไว้ท้ายบทความ</p>
                    </div>
                    <Switch 
                      className="data-[state=checked]:bg-emerald-500 mr-2"
                      checked={editingItem?.overrides?.conclusion !== undefined ? editingItem.overrides.conclusion : true}
                      onCheckedChange={(checked) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), conclusion: checked}} : null)}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-6 py-6">
                    <div className="space-y-2 pr-6">
                      <Label className="text-[15px] font-semibold text-slate-900 flex items-center">ให้ AI ค้นหาหยิบไปตอบได้ (AEO / AIO)</Label>
                      <p className="text-sm text-slate-500">ตั้งหัวข้อเป็นคำถาม และตอบตรงประเด็นในสองประโยคแรก</p>
                    </div>
                    <Switch
                      className="data-[state=checked]:bg-emerald-500 mr-2"
                      checked={editingItem?.overrides?.aeo !== false}
                      onCheckedChange={(checked) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), aeo: checked}} : null)}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-6 py-6 transition-all duration-300 hover:-translate-y-0.5 group">
                    <div className="space-y-2 pr-6">
                      <Label className="text-[15px] font-semibold text-slate-900 flex items-center">คำถามที่พบบ่อย</Label>
                      <p className="text-sm text-slate-500">ใส่ไว้ท้ายบทความ</p>
                    </div>
                    <Switch 
                      className="data-[state=checked]:bg-emerald-500 mr-2"
                      checked={editingItem?.overrides?.faqs !== undefined ? editingItem.overrides.faqs : true}
                      onCheckedChange={(checked) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), faqs: checked}} : null)}
                    />
                  </div>

                  <div className="py-6 space-y-4 transition-all duration-300 hover:-translate-y-0.5">
                    <Label className="text-[15px] font-semibold text-slate-900">ขนาดบทความ</Label>
                    <Select 
                      value={editingItem?.overrides?.articleSize || "medium"} 
                      onValueChange={(val) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), articleSize: val}} : null)}>
                      <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="small" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">สั้น (3–5 หัวข้อ)</SelectItem>
                        <SelectItem value="medium" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">กลาง (5–8 หัวข้อ)</SelectItem>
                        <SelectItem value="large" className="rounded-2xl py-4 px-4 text-lg cursor-pointer focus:bg-emerald-50 focus:text-emerald-700 font-bold transition-colors">ยาว (8 หัวข้อขึ้นไป)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                )}

                {/* Internal Linking Section */}
                {activeModalTab === 'internal-linking' && (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="py-6 space-y-4 transition-all duration-300 hover:-translate-y-0.5">
                    <div className="flex justify-between items-center mb-6">
                      <Label className="text-[15px] font-semibold text-slate-900">Sitemap ของเว็บ <span className="text-slate-400 font-bold ml-2">(ไม่บังคับ)</span></Label>
                      <Button variant="ghost" onClick={() => alert('การค้นหา Sitemap อัตโนมัติยังไม่เปิดใช้งาน')} className="text-emerald-600 bg-emerald-50 rounded-2xl font-bold h-12 px-6 hover:bg-emerald-100 hover:text-emerald-700 transition-colors">
                        <SearchCode className="w-5 h-5 mr-2"/> ค้นหา Sitemap
                      </Button>
                    </div>
                    <DynamicInputList 
                      items={editingItem?.overrides?.sitemaps || []} 
                      setItems={(items) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), sitemaps: items}} : null)} 
                      placeholder="https://example.com/sitemap.xml" 
                      buttonText="Add Sitemap"
                    />
                    <div className="pt-4">
                      <p className="text-sm text-slate-500">ใส่ Sitemap เพื่อให้บทความลิงก์ไปหน้าอื่นในเว็บของคุณ</p>
                      <p className="text-sm font-bold text-emerald-600 underline cursor-pointer pt-2 hover:text-emerald-700 transition-colors" onClick={() => alert('การทดสอบลิงก์ยังไม่เปิดใช้งาน')}>ทดสอบและดูลิงก์</p>
                    </div>
                  </div>

                  <div className="py-6 space-y-4 transition-all duration-300 hover:-translate-y-0.5">
                    <div className="flex items-center justify-between mb-4">
                      <Label className="text-[15px] font-semibold text-slate-900">จำนวนลิงก์ต่อหัวข้อ</Label>
                      <span className="text-sm font-bold text-emerald-600 bg-emerald-50 px-4 py-2 rounded-xl">{editingItem?.overrides?.linksPerH2 !== undefined ? editingItem.overrides.linksPerH2 : 2} ลิงก์</span>
                    </div>
                    <div className="pt-4 pb-4">
                       <Slider 
                        value={[editingItem?.overrides?.linksPerH2 !== undefined ? editingItem.overrides.linksPerH2 : 2]} 
                        onValueChange={(val: any) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), linksPerH2: val[0]}} : null)}
                        max={5} min={0} step={1} 
                        className="py-2 [&_[role=slider]]:bg-emerald-500 [&_[role=slider]]:border-4 [&_[role=slider]]:border-white [&_[role=slider]]:w-8 [&_[role=slider]]:h-8 [&_[role=slider]]:shadow-lg [&_.bg-primary]:bg-emerald-500"
                      />
                    </div>
                    <p className="text-sm text-slate-500">ระบบแบ่งระหว่างลิงก์ภายในและลิงก์ภายนอก</p>
                  </div>
                </div>
                )}

                {/* External Linking Section */}
                {activeModalTab === 'external-linking' && (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="py-6 space-y-4 transition-all duration-300 hover:-translate-y-0.5">
                    <Label className="text-[15px] font-semibold text-slate-900">ลิงก์ที่ต้องใส่</Label>
                    <DynamicInputList 
                      items={editingItem?.overrides?.includeLinks || []} 
                      setItems={(items) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), includeLinks: items}} : null)} 
                      placeholder="https://example.com" 
                      buttonText="เพิ่มลิงก์"
                    />
                    <p className="text-sm text-slate-500">ใส่ลิงก์เหล่านี้ในบทความ</p>
                  </div>

                  <div className="flex items-center justify-between gap-6 py-6 transition-all duration-300 hover:-translate-y-0.5 group">
                    <div className="space-y-2 pr-6">
                      <Label className="text-[15px] font-semibold text-slate-900 flex items-center">ลิงก์ภายนอกอัตโนมัติ</Label>
                      <p className="text-sm text-slate-500">อ้างอิงแหล่งข้อมูลที่เกี่ยวข้องในภาษาเดียวกัน</p>
                    </div>
                    <Switch 
                      className="data-[state=checked]:bg-emerald-500 mr-2"
                      checked={editingItem?.overrides?.autoExternalLinks !== undefined ? editingItem.overrides.autoExternalLinks : true}
                      onCheckedChange={(checked) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), autoExternalLinks: checked}} : null)}
                    />
                  </div>

                  <div className="py-6 space-y-4 transition-all duration-300 hover:-translate-y-0.5">
                    <Label className="text-[15px] font-semibold text-slate-900">ใช้เฉพาะเว็บเหล่านี้เป็นแหล่งอ้างอิง</Label>
                    <DynamicInputList 
                      items={editingItem?.overrides?.includeSources || []} 
                      setItems={(items) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), includeSources: items}} : null)} 
                      placeholder="example.com" 
                      buttonText="เพิ่มเว็บไซต์"
                    />
                    <p className="text-sm text-slate-500">เว้นว่างได้ถ้าใช้ได้ทุกเว็บ</p>
                  </div>

                  <div className="py-6 space-y-4 transition-all duration-300 hover:-translate-y-0.5">
                    <Label className="text-[15px] font-semibold text-slate-900">ห้ามอ้างอิงเว็บเหล่านี้</Label>
                    <DynamicInputList 
                      items={editingItem?.overrides?.excludeSources || []} 
                      setItems={(items) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), excludeSources: items}} : null)} 
                      placeholder="competitor.com" 
                      buttonText="เพิ่มเว็บไซต์"
                    />
                    <p className="text-sm text-slate-500">จะไม่ใส่ลิงก์ไปเว็บเหล่านี้</p>
                  </div>
                </div>
                )}

                {/* Videos Section */}
                {activeModalTab === 'videos' && (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="flex items-center justify-between gap-6 py-6 transition-all duration-300 hover:-translate-y-0.5 group">
                    <div className="space-y-2 pr-6">
                      <Label className="text-[15px] font-semibold text-slate-900 flex items-center">
                        <span className="bg-red-100 text-red-600 p-1.5 rounded-lg mr-2.5 group-hover:bg-red-500 group-hover:text-white transition-colors"><Youtube className="w-4 h-4"/></span>
                        แทรกวิดีโอ YouTube
                      </Label>
                      <p className="text-sm text-slate-500 pl-14">หาวิดีโอที่เกี่ยวข้องมาแทรกให้อัตโนมัติ</p>
                    </div>
                    <Switch 
                      className="data-[state=checked]:bg-red-500 mr-2"
                      checked={editingItem?.overrides?.autoYoutube !== undefined ? editingItem.overrides.autoYoutube : false}
                      onCheckedChange={(checked) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), autoYoutube: checked}} : null)}
                    />
                  </div>
                </div>
                )}

                {/* Images Section (Overrides) */}
                {activeModalTab === 'images' && (
                <div className="divide-y divide-slate-200 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between gap-6 py-6">
                    <div>
                      <h3 className="text-[15px] font-semibold text-slate-900">ภาพปกบทความ</h3>
                      <p className="text-sm text-slate-500 mt-0.5">ให้ AI สร้างภาพปกไว้ด้านบนของบทความ</p>
                    </div>
                    <Switch
                      checked={editingItem?.overrides?.coverToggle !== undefined ? editingItem.overrides.coverToggle : coverToggle}
                      onCheckedChange={(checked) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), coverToggle: checked}} : null)}
                    />
                  </div>

                  <div className="py-6 space-y-3">
                    <div>
                      <h3 className="text-[15px] font-semibold text-slate-900">จำนวนภาพในเนื้อหา</h3>
                      <p className="text-sm text-slate-500 mt-0.5">ระบบจะกระจายภาพไปตามหัวข้อต่างๆ ของบทความ</p>
                    </div>
                    {(() => {
                      const cur = editingItem?.overrides?.inlineCount !== undefined ? editingItem.overrides.inlineCount : inlineCount[0];
                      return (
                        <div className="inline-grid grid-flow-col rounded-xl bg-slate-100 p-1 gap-1" role="radiogroup" aria-label="จำนวนภาพในเนื้อหา">
                          {[0, 1, 2, 3, 4, 5].map(n => (
                            <button key={n} type="button" role="radio" aria-checked={cur === n}
                              onClick={() => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), inlineCount: n}} : null)}
                              className={`h-10 w-12 rounded-lg text-sm font-bold transition ${cur === n ? 'bg-white text-emerald-700 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-900'}`}
                            >{n === 0 ? 'ไม่ใส่' : n}</button>
                          ))}
                        </div>
                      );
                    })()}
                  </div>

                  <div className="py-6 space-y-3">
                    <div>
                      <h3 className="text-[15px] font-semibold text-slate-900">สไตล์ภาพ <span className="font-normal text-slate-500">(ไม่บังคับ)</span></h3>
                      <p className="text-sm text-slate-500 mt-0.5">บอกลักษณะภาพที่ต้องการเพิ่มเติม ถ้าเว้นว่าง AI จะเลือกให้เหมาะกับเนื้อหา</p>
                    </div>
                    <Input
                      placeholder="เช่น ภาพถ่ายสมจริง แสงธรรมชาติ พื้นหลังสะอาด"
                      value={editingItem?.overrides?.imageStyle || ""}
                      onChange={(e) => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), imageStyle: e.target.value}} : null)}
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {['ภาพถ่ายสมจริง', 'ภาพประกอบแนวแบน', 'สไตล์มินิมอล', '3D เรนเดอร์'].map(sg => (
                        <button key={sg} type="button" onClick={() => setEditingItem(prev => prev ? {...prev, overrides: {...(prev.overrides || {}), imageStyle: sg}} : null)} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 hover:border-emerald-400 hover:text-emerald-700 hover:bg-emerald-50">{sg}</button>
                      ))}
                    </div>
                  </div>
                </div>
                )}
              </div>
            </div>
          </div>


        </DialogContent>
      </Dialog>


      {/* Generated Article Modal */}
      <Dialog open={articleModalOpen} onOpenChange={setArticleModalOpen}>
        <DialogContent className="w-[95vw] max-w-4xl sm:max-w-4xl h-[88vh] flex flex-col gap-0 overflow-hidden bg-slate-50 p-0 sm:p-0">
          <DialogHeader className="shrink-0 bg-white border-b border-slate-200 pl-6 pr-14 py-4">
            <DialogTitle className="font-heading text-lg font-bold leading-snug line-clamp-2">{generatedArticle?.title || 'บทความ'}</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {generatedArticle?.keyword ? `คีย์เวิร์ด: ${generatedArticle.keyword} · ` : ''}ตัวอย่างบทความที่สร้างเสร็จ
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8" id="preview-article-content-wrap">
            <article id="preview-article-content" className="mx-auto max-w-2xl rounded-2xl bg-white border border-slate-200 px-6 py-8 sm:px-10 sm:py-10 shadow-sm">
              <div className="markdown-body max-w-none">
                <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw]} components={{ img: MarkdownImage }}>
                  {generatedArticle?.content || generatedArticle?.markdown || ''}
                </ReactMarkdown>
              </div>
            </article>
          </div>

          <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 sm:px-6 py-3">
            <Button variant="ghost" onClick={() => setArticleModalOpen(false)} className="text-slate-600">ปิด</Button>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" onClick={() => {
                const el = document.getElementById('preview-article-content');
                if (!el) return;
                const range = document.createRange();
                range.selectNodeContents(el);
                const sel = window.getSelection();
                sel?.removeAllRanges();
                sel?.addRange(range);
                document.execCommand('copy');
                sel?.removeAllRanges();
                notify('คัดลอกบทความแล้ว');
              }}>
                <Copy className="w-4 h-4" /> คัดลอก
              </Button>
              <Button variant="outline" disabled={!generatedArticle || exportingId === generatedArticle.id} onClick={() => generatedArticle && handleExportWord(generatedArticle)}>
                <Download className="w-4 h-4" /> Word
              </Button>
              <Button onClick={openGeneratedInNewTab}>
                <ExternalLink className="w-4 h-4" /> เปิดแก้ไขในแท็บใหม่
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      </div>
    </AppLayout>
  );
}
