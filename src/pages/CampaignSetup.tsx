// Replace all of App default export with CampaignSetup default export + wrap Link to dashboard logic
import Mascot from '@/components/Mascot';
import { KeyRound as TabKeyRoundIcon, History as TabHistoryIcon, Send as TabSendIcon, Settings2 as TabSettings2Icon } from 'lucide-react';
import { Paged } from '@/components/Pager';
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
import { supabase, currentUser } from '@/lib/supabase';
import AppLayout from '@/components/AppLayout';
import { listKnowledge } from '@/lib/tools';
import { knowledgeSources, siteList } from '@/lib/knowledge';
import PublicationList from '@/components/PublicationList';
import { generateArticle } from '@/services/ai';
import { saveArticle, fetchUserArticles, fetchArticleById } from '@/lib/articles';
import { pushCampaign, type CampaignContext } from '@/lib/campaignSync';
import { inProject, useProjectState } from '@/lib/project';
import { saveGenSnapshot, getGenSnapshot } from '@/lib/genSnapshots';
import { exportArticleToWord } from '@/lib/exportWord';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import localforage from 'localforage';

import { PopupPreview, SeoSettings, analyze, type ArticleItem, type Key, type Values } from '@/components/campaign/seo';
import CheckDialog from '@/components/campaign/CheckDialog';
import PublishDialog from '@/components/PublishDialog';
import { listPublications, STATUS_LABEL } from '@/lib/wordpress';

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
interface CampaignSetupProps {
  /** มีค่าเมื่อเชื่อมฐานข้อมูลได้ — ไม่มี = เก็บในเครื่องอย่างเดียว */
  context?: CampaignContext;
  projectBar?: (busy: boolean, syncFailed: boolean) => React.ReactNode;
}

export default function CampaignSetup({ context, projectBar }: CampaignSetupProps = {}) {
  const navigate = useNavigate();
  const projectState = useProjectState();
  const project = projectState?.project;
  const [user, setUser] = useState<any>(null);
  // ส่วนท้าย key ใน localStorage ของโปรเจ็กต์ที่เปิดอยู่
  const scope: string | undefined = user?.id ? (context?.scope ?? user.id) : undefined;
  const articleMeta = (configSnapshot?: Record<string, any>) =>
    context ? { workspaceId: context.workspaceId, campaignId: context.campaignId, configSnapshot } : undefined;

  useEffect(() => {
    currentUser().then(({ data: { user }, error }) => {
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

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [checkingIds, setCheckingIds] = useState<string[]>([]);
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
      setCheckingIds(newItems.map(i => i.id));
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
    const keyScope = scope;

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
        const all = await fetchUserArticles();
        const dbArticles = project ? all.filter(a => inProject(a.campaign_id, project)) : all;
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

  // ===== ค่าที่ผู้ใช้ตั้งเอง ทับค่าที่ระบบเลือกจากคีย์เวิร์ด =====
  // ช่องเดิม (tone, pov, ...) ยังเขียนคู่กัน เพราะ Autoblog ฝั่งเซิร์ฟเวอร์อ่านจากช่องเดิม
  const [seoManual, setSeoManual] = usePersistentState<Values>('seoManual', {});
  const legacy: Partial<Record<Key, [unknown, unknown, (v: any) => void]>> = {
    secondaryKeywords: [secondaryKeywords, [], setSecondaryKeywords],
    audience: [audience, '', setAudience],
    tone: [tone, 'professional', setTone],
    copywritingFramework: [copywritingFramework, '', setCopywritingFramework],
    pov: [pov, 'third', setPov],
    language: [language, 'thai', setLanguage],
    lengthWords: [lengthWords[0], 1500, v => setLengthWords([v])],
    coverToggle: [coverToggle, true, setCoverToggle],
    imageStyle: [imageStyle, 'realistic', setImageStyle],
    aspectRatio: [aspectRatio, '16:9', setAspectRatio],
    inlineCount: [inlineCount[0], 3, v => setInlineCount([v])],
    sitemaps: [sitemaps, [], setSitemaps],
  };
  const manual: Values = {
    ...Object.fromEntries(Object.entries(legacy).filter(([, [v, d]]) => JSON.stringify(v) !== JSON.stringify(d)).map(([k, [v]]) => [k, v])),
    ...seoManual,
  };
  const setSetting = (k: Key, v: any) => {
    setSeoManual(m => { const next: any = { ...m }; if (v === undefined) delete next[k]; else next[k] = v; return next; });
    const old = legacy[k];
    if (old) old[2](v === undefined ? old[1] : v);
  };
  const autoLinks = siteList(project?.settings).filter(x => x.use && x.url).map(x => x.url as string).slice(0, 2);
  const autoFor = (keyword: string): Values => ({ ...analyze(keyword, autoLinks), ...manual });

  // Refs สำหรับเก็บ config ล่าสุด เพื่อให้ worker อ่านค่าได้ตลอดโดยไม่เกิด closure stale
  const latest = { manual, autoLinks, customApiKey, customOpenAiApiKey, textApiModel, textApiBaseUrl, textApiPrompt, imageApiPrompt };
  const configRef = React.useRef(latest);
  configRef.current = latest;

  // ลำดับ: ตั้งเฉพาะบทความ > ตั้งของโปรเจ็กต์ > ระบบเลือกจากคีย์เวิร์ด
  const buildActiveConfig = (input: ArticleItem, cfg: typeof latest) => {
    const own = Object.fromEntries(Object.entries(input.overrides || {}).filter(([k, v]) => k !== 'reviewed' && v !== undefined && v !== ''));
    const { manual: chosen, autoLinks: links, ...api } = cfg;
    return { ...analyze(input.keyword, links), ...chosen, ...own, ...api } as any;
  };

  // เลือกว่าจะใช้ข้อมูลจากเว็บไหนตอนเขียน (null = เว็บที่เปิดสวิตช์ใช้ไว้ในหน้าข้อมูลธุรกิจ)
  const [pickedSites, setPickedSites] = useState<string[] | null>(null);
  const pickedSitesRef = React.useRef<string[] | null>(null);
  pickedSitesRef.current = pickedSites;
  useEffect(() => {
    if (!scope) return;
    try { const v = JSON.parse(localStorage.getItem(`campaign_sites_${scope}`) || 'null'); setPickedSites(Array.isArray(v) ? v : null); } catch { setPickedSites(null); }
  }, [scope]);
  const siteChoices = siteList(project?.settings);
  const choosableSites = pickedSites ?? siteChoices.filter(s => s.use).map(s => s.id);
  const toggleSite = (id: string) => {
    const next = choosableSites.includes(id) ? choosableSites.filter(x => x !== id) : [...choosableSites, id];
    setPickedSites(next);
    if (scope) try { localStorage.setItem(`campaign_sites_${scope}`, JSON.stringify(next)); } catch { /* เต็ม ไม่เป็นไร */ }
  };

  // แนบข้อมูลแบรนด์ของโปรเจ็กต์ โหลดไม่ได้ก็เจนต่อแบบไม่มี
  const addKnowledge = async (config: any) => {
    if (!context) return;
    const list = await listKnowledge(context.workspaceId).catch(() => []);
    config.includeSources = [...(config.includeSources || []), ...knowledgeSources(list, context.campaignId, !!project?.is_default, project?.settings, pickedSitesRef.current)];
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
          language: activeConfig.language,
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
          language: activeConfig.language,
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

  const queueInputs = (ids: string[]) => {
    const list = inputs.filter(i => ids.includes(i.id) && !generatingQueue.some(q => q.id === i.id));
    setCheckingIds([]);
    if (!list.length) return;
    setGeneratingQueue(prev => [...prev, ...list]);
    setInputs(prev => prev.filter(i => !ids.includes(i.id)));
    setSelectedInputIds([]);
    setActiveTab('generations');
    notify(`เพิ่ม ${list.length} บทความเข้าคิวการสร้างแล้ว`);
  };
  const madeBefore = (keyword: string) => {
    const norm = (t: string) => (t || '').replace(/\s/g, '').toLowerCase();
    return generatedArticles.find(a => norm(a.keyword) === norm(keyword) && !a.id.startsWith('temp_'));
  };

  // สถานะการเผยแพร่ของบทความในประวัติ
  const [publishing, setPublishing] = useState<{ id: string; title: string }[]>([]);
  const [published, setPublished] = useState<Record<string, string>>({});
  const savedIds = generatedArticles.map(a => a.id).filter(id => !id.startsWith('temp_')).join(',');
  useEffect(() => {
    if (!context || activeTab !== 'generations' || !savedIds || publishing.length) return;
    listPublications(context.workspaceId, savedIds.split(','))
      .then(list => setPublished(Object.fromEntries([...list].reverse().filter(p => p.status).map(p => [p.article_id, STATUS_LABEL[p.status!]]))))
      .catch(e => console.warn('[Publications] load failed', e));
  }, [context?.workspaceId, activeTab, savedIds, publishing.length]);

  // ระหว่างเขียน ห้ามสลับโปรเจ็กต์ ไม่งั้นคิวที่กำลังทำจะหาย
  const writing = generatingQueue.length > 0 || regeneratingIds.length > 0;
  useEffect(() => {
    projectState?.setBusy(writing ? 'กำลังเขียนบทความอยู่ สลับโปรเจ็กต์ได้เมื่อเสร็จ' : '');
    return () => projectState?.setBusy('');
  }, [writing]);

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
    textApiModel, textApiBaseUrl, textApiPrompt, imageApiPrompt, customReplacements, seoManual,
  ]);
  // ออกจากหน้า/สลับโปรเจ็กต์ก่อนครบเวลาหน่วง ให้ส่งทันที
  useEffect(() => () => { if (context) pushCampaign(context).catch(() => {}); }, [context?.campaignId]);

  // Edit Row State
  const [editingItem, setEditingItem] = useState<ArticleItem | null>(null);

  if(!user) return <div>Loading...</div>;

  return (
    <AppLayout user={user}>
      <div className="flex-1 w-full overflow-hidden min-h-[calc(100vh-8rem)]">
        
        {/* Main Content Area */}
        <main className="flex-1 overflow-auto relative z-10 h-full hide-scrollbar">
          <div className="w-full space-y-6">
            
            {projectBar?.(generatingQueue.length > 0 || regeneratingIds.length > 0, syncFailed)}

            {siteChoices.length > 0 && (
              <details className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
                <summary className="cursor-pointer font-semibold text-slate-800">ใช้ข้อมูลจากเว็บ ({choosableSites.filter(id => siteChoices.some(s => s.id === id)).length}/{siteChoices.length}) <span className="font-normal text-slate-500">เลือกว่า AI จะใช้ข้อมูลของเว็บไหนตอนเขียน</span></summary>
                <div className="mt-3 flex flex-wrap gap-2">
                  {siteChoices.map(s => (
                    <label key={s.id} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5">
                      <input type="checkbox" checked={choosableSites.includes(s.id)} onChange={() => toggleSite(s.id)} className="size-4 accent-[#0B8A62]" />{s.name}
                    </label>
                  ))}
                </div>
              </details>
            )}

            {/* หัวหน้า: ชื่อ + ปุ่มหลักอยู่บรรทัดเดียว */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <h1 className="font-heading text-3xl font-bold tracking-tight text-slate-900">คีย์เวิร์ดและบทความ</h1>
                <p className="mt-1 text-sm text-slate-500 flex items-center gap-2">
                  <span className="size-2 rounded-full bg-emerald-500" /> พร้อมทำงาน · เพิ่มคีย์เวิร์ดแล้วเลือกสร้างบทความได้เลย
                </p>
              </div>
              <div className="flex items-center gap-2">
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
                <TabsList className="bg-transparent shadow-none h-auto p-0 grid w-full grid-cols-4 gap-0 [&>*]:px-1 [&>*]:text-xs sm:flex sm:w-auto sm:gap-1 sm:[&>*]:px-4 sm:[&>*]:text-sm">
                  <TabsTrigger value="inputs" className="rounded-none bg-transparent shadow-none border-0 border-b-2 border-transparent -mb-px py-3 px-4 font-semibold text-slate-500 hover:text-slate-900 data-[state=active]:border-emerald-600 data-[state=active]:text-emerald-700 data-[state=active]:bg-transparent data-[state=active]:shadow-none">
                    <TabKeyRoundIcon className="mr-2 hidden size-4 sm:inline" />คีย์เวิร์ด <Badge className="ml-1 sm:ml-2 bg-emerald-100/50 text-emerald-700 font-bold px-1.5 py-0 rounded-md border-0">{inputs.length}</Badge>
                  </TabsTrigger>
                  <TabsTrigger value="generations" className="rounded-none bg-transparent shadow-none border-0 border-b-2 border-transparent -mb-px py-3 px-4 font-semibold text-slate-500 hover:text-slate-900 data-[state=active]:border-emerald-600 data-[state=active]:text-emerald-700 data-[state=active]:bg-transparent data-[state=active]:shadow-none">
                    <TabHistoryIcon className="mr-2 hidden size-4 sm:inline" />ประวัติสร้าง <Badge className="ml-1 sm:ml-2 bg-emerald-100/50 text-emerald-700 font-bold px-1.5 py-0 rounded-md border-0">{generatedArticles.length + generatingQueue.length}</Badge>
                  </TabsTrigger>
                  <TabsTrigger value="publications" className="rounded-none bg-transparent shadow-none border-0 border-b-2 border-transparent -mb-px py-3 px-4 font-semibold text-slate-500 hover:text-slate-900 data-[state=active]:border-emerald-600 data-[state=active]:text-emerald-700 data-[state=active]:bg-transparent data-[state=active]:shadow-none">
                    <TabSendIcon className="mr-2 hidden size-4 sm:inline" />เผยแพร่
                  </TabsTrigger>
                  <TabsTrigger value="configuration" className="rounded-none bg-transparent shadow-none border-0 border-b-2 border-transparent -mb-px py-3 px-4 font-semibold text-slate-500 hover:text-slate-900 data-[state=active]:border-emerald-600 data-[state=active]:text-emerald-700 data-[state=active]:bg-transparent data-[state=active]:shadow-none">
                    <TabSettings2Icon className="mr-2 hidden size-4 sm:inline" />การตั้งค่า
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
                    <Paged items={inputs} pagerClass="border-t border-slate-100">{rows => (
                    <ul className="divide-y divide-slate-100">
                      {rows.map((input) => {
                        const isSelected = selectedInputIds.includes(input.id);
                        const queued = generatingQueue.some(i => i.id === input.id);
                        const activeLang = input.overrides?.language || autoFor(input.keyword).language;
                        const ready = !!input.overrides?.reviewed;
                        const customized = !!input.overrides && Object.entries(input.overrides).some(([k, v]) => k !== 'reviewed' && (Array.isArray(v) ? v.length > 0 : !!v));
                        return (
                          <li key={input.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap transition-colors ${isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'}`}>
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={(checked) => setSelectedInputIds(prev => checked ? [...prev, input.id] : prev.filter(id => id !== input.id))}
                              aria-label={`เลือก ${input.keyword}`}
                            />
                            <button type="button" onClick={() => setEditingItem(input)} className="min-w-0 flex-1 basis-[calc(100%-3rem)] text-left rounded-lg sm:basis-0">
                              <span className="flex flex-wrap items-center gap-2">
                                <span className="max-w-full font-semibold text-slate-900 truncate">{input.keyword}</span>
                                <span className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold bg-slate-100 text-slate-600">{activeLang === 'thai' ? 'TH' : 'EN'}</span>
                                {madeBefore(input.keyword) && <span className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold bg-rose-100 text-rose-700">เคยสร้างแล้ว</span>}
                                {customized && <span className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold bg-amber-100 text-amber-700">ตั้งค่าเฉพาะ</span>}
                              </span>
                              <span className="block text-sm text-slate-500 truncate">{input.title || 'ให้ AI ตั้งชื่อให้อัตโนมัติ'}</span>
                            </button>
                            <Button variant="ghost" size="icon" className="ml-auto size-9 text-slate-500 sm:ml-0" onClick={() => setEditingItem(input)} title="ตั้งค่าบทความนี้"><Edit3 className="w-4 h-4" /></Button>
                            <Button variant="ghost" size="icon" className="size-9 text-slate-400 hover:text-red-600 hover:bg-red-50" onClick={() => removeInput(input.id)} title="ลบ"><Trash2 className="w-4 h-4" /></Button>
                            <Button className="h-9 w-28 text-sm" onClick={() => setCheckingIds([input.id])} disabled={queued} title="ตรวจการตั้งค่าแล้วสร้างบทความ">
                              {queued ? <><Loader2 className="w-4 h-4 animate-spin" /> ในคิว</> : <><Sparkles className="w-4 h-4" /> สร้าง</>}
                            </Button>
                          </li>
                        );
                      })}
                    </ul>
                    )}</Paged>
                  </div>
                )}

                {selectedInputIds.length > 0 && (
                  <div className="max-md:!bottom-20 fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 rounded-2xl bg-slate-900 text-white pl-5 pr-2 py-2 shadow-sm animate-in fade-in slide-in-from-bottom-4">
                    <span className="text-sm font-semibold">เลือก {selectedInputIds.length} รายการ</span>
                    <Button variant="ghost" className="h-10 text-slate-300 hover:text-white hover:bg-white/10" onClick={() => setSelectedInputIds([])}>ล้าง</Button>
                    <Button className="h-10" onClick={() => setCheckingIds(selectedInputIds)}><Sparkles className="w-4 h-4" /> สร้างบทความที่เลือก</Button>
                  </div>
                )}
                <Mascot pose="beanbag" className="mx-auto mt-6 h-36 sm:h-40" />
              </TabsContent>

              {/* Tab: Configuration */}
              <TabsContent value="configuration" className="outline-none pt-4">
                <SeoSettings auto={analyze(inputs[0]?.keyword || 'บริษัททำความสะอาด', autoLinks)} manual={manual} set={setSetting} sample={inputs[0]?.keyword || 'บริษัททำความสะอาด'} />
              </TabsContent>

              {/* Tab: Generations */}
              <TabsContent value="generations" className="outline-none pt-2">
                <div className="bg-white text-sm rounded-3xl border-0 shadow-sm overflow-hidden px-4 sm:px-6 py-6">
                <Paged items={generatedArticles}>{rows => (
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
                    rows.map((article, idx) => (
                      <div key={`${article.id}-${idx}`} className="group bg-white rounded-3xl p-6 border border-emerald-100 shadow-sm hover:shadow-md transition-all relative overflow-hidden flex flex-col h-[280px]">
                        <div className="flex justify-between items-start mb-4">
                          <Badge variant="outline" className="text-emerald-700 border-emerald-200 bg-emerald-50 font-bold px-3 py-1 rounded-xl">
                            {regeneratingIds.includes(article.id)
                              ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> กำลังเจนใหม่...</>
                              : <><CheckCircle2 className="w-4 h-4 mr-2" /> {published[article.id] || 'รอตรวจ'}</>}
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
                )}</Paged>
                </div>
              </TabsContent>
              <TabsContent value="publications" className="bg-white text-sm rounded-3xl border-0 shadow-sm outline-none pt-2">
                <PublicationList />
              </TabsContent>

            </Tabs>
          </div>
        </main>

      <CheckDialog
        items={inputs.filter(i => checkingIds.includes(i.id))}
        open={checkingIds.length > 0 && !editingItem && inputs.some(i => checkingIds.includes(i.id))}
        values={input => buildActiveConfig(input, latest)}
        made={madeBefore}
        onEdit={setEditingItem}
        onOpenOld={old => {
          const article = generatedArticles.find(a => a.id === old.id);
          if (!article) return;
          setCheckingIds([]);
          setGeneratedArticle({ ...article, markdown: article.content });
          setArticleModalOpen(true);
        }}
        onDrop={id => setCheckingIds(ids => ids.filter(x => x !== id))}
        onClose={() => setCheckingIds([])}
        onConfirm={() => queueInputs(checkingIds)}
      />
      <PopupPreview
        item={editingItem}
        auto={autoFor(editingItem?.keyword || '')}
        onClose={() => setEditingItem(null)}
        onSave={item => {
          setInputs(list => list.map(i => i.id === item.id ? { ...item, language: item.overrides?.language || i.language } : i));
          setEditingItem(null);
        }}
      />
      <PublishDialog articles={publishing} onClose={() => setPublishing([])} />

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
              {generatedArticle && !generatedArticle.id.startsWith('temp_') && (
                <Button variant="outline" onClick={() => { setPublishing([{ id: generatedArticle.id, title: generatedArticle.title }]); setArticleModalOpen(false); }}>
                  เผยแพร่ / ตั้งเวลา
                </Button>
              )}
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
