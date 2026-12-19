// สร้างอัตโนมัติ: คัดลอก popup จาก CampaignSetup.tsx แบบตรงตัว เพื่อใช้ในตัวอย่างดีไซน์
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

export interface ArticleConfig {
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

export interface ArticleItem {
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

export function AddKeywordsDialog({ open, onOpenChange, onAdd }: { open: boolean; onOpenChange: (v: boolean) => void; onAdd: (rows: { keyword: string; title: string }[]) => void }) {
  const [pendingInputs, setPendingInputs] = useState([{ id: '1', keyword: '', title: '' }]);
  const isAddModalOpen = open;
  const setIsAddModalOpen = onOpenChange;
  const handleAddKeyword = () => {
    const rows = pendingInputs.filter(i => i.keyword.trim() !== '').map(i => ({ keyword: i.keyword.trim(), title: i.title.trim() }));
    if (!rows.length) return;
    onAdd(rows);
    setPendingInputs([{ id: Date.now().toString(), keyword: '', title: '' }]);
    setIsAddModalOpen(false);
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

  return (
    <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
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
  );
}
