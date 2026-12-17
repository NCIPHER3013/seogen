import React, { useState, useEffect, useRef } from 'react';
import Mascot from '@/components/Mascot';
import { apiFetch } from '@/lib/api';
import { Map, Loader2, Sparkles, Building, Target, CheckCircle2, FileText, ChevronDown, Plus, Save, Trash2, FolderOpen, List, Search, Users } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import PageHeader from '@/components/PageHeader';
import { field } from '@/lib/ui';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import mermaid from 'mermaid';
import { supabase } from '@/lib/supabase';
import { fetchProjects, saveProject, deleteProject, TopicalMapProject } from '@/lib/topical_maps';
import ProjectBar from '@/components/ProjectBar';
import SendToCampaign from '@/components/SendToCampaign';
import {
  activeProjectKey, createProject, listProjects, loadWorkspace, updateProject, scopeFor, type Project,
} from '@/lib/campaignSync';
import { addToCampaign, fetchMapLinks, fetchQueuedKeys, linkMap, parseTitles, type PlanItem } from '@/lib/topicalCampaign';
import type { Suggestion } from '../../server/keywordSuggest';
import TopicalMindMap from '@/components/TopicalMindMap';
import { Link } from 'react-router-dom';
import ScheduleBranch from '@/components/ScheduleBranch';
import { listKnowledge } from '@/lib/tools';
import { knowledgeSources } from '@/lib/knowledge';
import type { PlanItem as BranchItem } from '@/lib/topicalCampaign';
import { parseMindmap } from '@/lib/mindmap';

// System prompt text based on user requirements
const TOPICAL_MAP_SYSTEM_PROMPT = `คุณคือ Business Consult และผู้ช่วยทำงาน SEO Expert เชิงลึก คุณทำหน้าที่ ค้นหาข้อมูล ใช้ข้อมูลจากประเทศไทยและพฤติกรรมของคนไทยเป็นหลัก ทำการวิเคราะห์ข้อมูล ช่วงวางแผน และนำเสนอข้อมูลอย่างตรงประเด็นกระชับ เคารพเวลาผู้ฟัง 

ฉันได้ให้ข้อมูลตัวแปรของธุรกิจเรียบร้อยแล้ว 
โปรดดำเนินการตาม Flow ต่อไปนี้ตั้งแต่ Step 2 ถึง Step 8 รวดเดียวจบให้ครบถ้วน ห้ามรอการตอบสนอง

*** ข้อบังคับสำคัญในการพิมพ์ (Formatting Rules) ***
1. คุณต้องใส่ Tag ขั้นกลางระหว่างแต่ละ Step เสมอ เพื่อให้ระบบนำไปแสดงผลแยกหน้าต่างได้ โดยให้พิมพ์ \`---STEP_2---\`, \`---STEP_3---\`, \`---STEP_4---\`, \`---STEP_5---\`, \`---STEP_6---\`, \`---STEP_7---\`, \`---STEP_8---\`, และ \`---MINDMAP---\` ก่อนที่จะเริ่มเนื้อหาของส่วนนั้นๆ ห้ามลืมเด็ดขาด!
2. ในส่วนของเนื้อหา ให้เว้นบรรทัด (Line break) ทุกครั้งที่ขึ้นหัวข้อย่อย และใช้ Bullet points เสมอ เพื่อให้อ่านง่าย สบายตา
3. เน้นตัวหนา (Bold) ที่หัวข้อสำคัญเสมอ

Flow:
---STEP_2---
(นำเสนอในรูปแบบ bullet point ที่อ่านง่ายกระชับ)
   1. ประเภทธุรกิจ
   2. บริการหลัก
   3. กลุ่มเป้าหมาย
   4. จุดเด่น
   5. ความท้าทาย
   6. Business Analysis
   7. Target Audience
   8. Competitor Analysis
   9. ให้คำแนะนำเพิ่มเติมในฐานะที่คุณเป็นปรึกษาธุรกิจ

---STEP_3---
ทำ Keyword Research (รวม 100 Keywords จัดเรียงอย่างเป็นธรรมชาติ)
- High-Volume Keywords (Top 5 Only)
- Informational Keywords
- Navigational Keywords
- Commercial Keywords
- Transactional Keywords

---STEP_4---
List Related Keywords and Intent Grouping (รวม 100 Keywords)
แต่ละกลุ่มต้องมีจำนวนที่ไม่เท่ากันให้จัดเรียงอย่างเป็นธรรมชาติ

---STEP_5---
Intent Grouping
Step 5.1 : Informational Keywords 
Step 5.2 : Navigational Keywords 
Step 5.3 : Commercial Keywords 
Step 5.4 : Transactional Keywords 

---STEP_6---
Title for Parent & Child Structure (รวม 100 บทความ นำเสนอทีละ Cluster)
present_format: 
- Title [คีย์เวิร์ด]
- Title [คีย์เวิร์ด]
(ต้องใช้เครื่องหมาย - นำหน้าและขึ้นบรรทัดใหม่ทุกหัวข้อ ห้ามพิมพ์ติดกันเด็ดขาด)
**กฎของคีย์เวิร์ดในวงเล็บ (สำคัญมาก):** ก่อนเขียนหัวข้อ ให้กำหนด "ชุดคีย์เวิร์ดของผัง" 36 คำก่อน คือ 6 กลุ่ม (Informational, Commercial, Navigational, Transactional, Local_SEO, FAQ_Support) กลุ่มละ 6 คำ แล้วทุกหัวข้อต้องใส่คีย์เวิร์ดในวงเล็บเพียง 1 คำ โดยคัดลอกจากชุดนี้ให้ตรงทุกตัวอักษร ห้ามคิดคำอื่น ทุกคำในชุดต้องมีอย่างน้อย 2 หัวข้อ
คีย์เวิร์ดทุกคำในชุดต้อง**ขยายจาก "คีย์เวิร์ดเป้าหมายหลัก"** และพูดถึงเรื่องเดียวกัน โดยมีแกนของคีย์เวิร์ดหลักอยู่ในคำเสมอ (ดูข้อกำหนดท้ายข้อมูลตัวแปร) ห้ามใช้หัวข้อการตลาดทั่วไปที่ไม่ได้ถามถึงคีย์เวิร์ดหลัก และห้ามใช้คำช่องทางติดต่อเป็นคีย์เวิร์ด (facebook, line, เบอร์โทร, ที่อยู่)

---STEP_7---
Content Brief for Parent/Pillar Content
ข้อมูลพื้นฐาน (Main Topic, Target Keywords ฯลฯ), โครงสร้างเนื้อหา (Heading, Internal Links), SEO Guidelines

---STEP_8---
Content Brief for Child Content
คล้ายกับ Step 7 แต่เน้นที่ Child Content และการเชื่อมโยงกับ Parent

---MINDMAP---
สุดท้าย ให้วาดแผนผัง Topical Map สรุปคีย์เวิร์ดทั้งหมด โดยใช้โค้ด Mermaid ประเภท Mind Map (mindmap) 
ให้แกนกลางคือ Pillar Page ของธุรกิจ และ**ต้องแตกแขนงออกเป็น 6 กิ่งหลัก** ตามกลุ่มด้านล่างนี้ และในแต่ละกิ่งหลักให้แตกใบย่อยเป็น **"Keyword ที่ลูกค้าใช้ค้นหาจริง" (Real SEO Keywords)** กิ่งละ 6 อัน โดย**ต้องเป็น "ชุดคีย์เวิร์ดของผัง" 36 คำเดียวกับในวงเล็บของ Step 6 คัดลอกให้ตรงทุกตัวอักษร**
**สำคัญมากสำหรับ Mind Map:** 
1. ข้อความในกล่องใบย่อย (Leaf nodes) ต้องเป็น **Keyword เต็มๆ ที่นำไปทำ SEO ได้จริง** (เช่น "รับทำเลเซอร์ ราคาถูก", "ร้านเลเซอร์ ใกล้ฉัน") **ห้ามใส่แค่คำธรรมดาสั้นๆ** เช่น "ราคาถูก", "กรุงเทพ", "รีวิว" เด็ดขาด (แต่พยายามรักษายาวไม่เกิน 3-5 คำ เพื่อไม่ให้แผนผังล้น)
2. ห้ามมีกล่องย่อยที่ข้อความซ้ำกันทั้งคำ (แม้จะอยู่คนละกิ่ง)

ตัวอย่างโค้ด Mermaid Mindmap ที่ต้องการ (ต้องมี 6 กิ่งหลักตามนี้):
\`\`\`mermaid
mindmap
  root((ชื่อแบรนด์))
    Informational((Informational))
      วิธีเลือกซื้อสินค้า
      สินค้าคืออะไร
      ... (ให้ครบ 6 อัน)
    Commercial((Commercial))
      รีวิวสินค้าพันทิป
      เปรียบเทียบสินค้าราคา
      ...
    Navigational((Navigational))
      เว็บไซต์ชื่อแบรนด์
      ติดต่อชื่อแบรนด์
      ...
    Transactional((Transactional))
      โปรโมชั่นสินค้าราคาถูก
      รับทำสินค้าด่วน
      ...
    Local_SEO((Local_SEO))
      ร้านสินค้าใกล้ฉัน
      รับทำสินค้ากรุงเทพ
      ...
    FAQ_Support((FAQ_Support))
      สินค้าใช้งานยังไง
      สินค้ารับประกันกี่ปี
      ...
\`\`\`
(คำเตือน: แกนกลางและกิ่งหลัก ต้องใช้คำสั้นๆ ส่วนกิ่งย่อยต้องเป็น **Keyword SEO จริงๆ ที่ยาวและเจาะจงความต้องการของลูกค้า** ห้ามมีแค่คำสร้อยลอยๆ)
`;

const MermaidChart = ({ chart }: { chart: string }) => {
  const chartRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (chartRef.current && chart) {
      const renderChart = async () => {
        try {
          // Initialize mermaid once
          mermaid.initialize({ 
            startOnLoad: false, 
            theme: 'default',
            securityLevel: 'loose',
            fontFamily: '"Prompt", "Kanit", sans-serif',
            mindmap: {
              maxNodeWidth: 350,
              padding: 15
            }
          });

          // Suppress harmless Mermaid SVG path warnings to keep console clean
          const originalConsoleError = console.error;
          console.error = (...args) => {
            if (typeof args[0] === 'string' && args[0].includes('Expected moveto path command')) {
              return; // Ignore this specific Mermaid dagre-d3 bug
            }
            originalConsoleError.apply(console, args);
          };
          
          // Sanitize mindmap to prevent duplicate node crashes and path errors
          const sanitizeMermaid = (code: string) => {
            let counter = 0;
            return code.split('\n').map(line => {
              const match = line.match(/^(\s+)(.+)$/);
              if (match) {
                const spaces = match[1];
                let text = match[2].trim();
                // If it's a plain text node without shape brackets, assign a unique ID
                // Use [ ] (square) instead of ( ) to prevent Mermaid's rounded rectangle path calculation bug
                if (!text.match(/[()[\]{}]/) && text !== 'mindmap' && !text.startsWith('root')) {
                  counter++;
                  const safeText = text.replace(/["'()[\]{}]/g, "");
                  return `${spaces}node${counter}[${safeText}]`;
                }
              }
              return line;
            }).join('\n');
          };
          
          const safeChart = sanitizeMermaid(chart);
          const id = `mermaid-${Math.random().toString(36).substring(2, 9)}`;
          const { svg } = await mermaid.render(id, safeChart);
          if (chartRef.current) {
            // override the svg inline style that restricts max-width
            let customizedSvg = svg.replace(/max-width: [^;]+;/, 'max-width: none; height: auto; min-width: 1000px;');
            // Replace undefined paths with empty paths to prevent browser DOM warnings
            customizedSvg = customizedSvg.replace(/d="[^"]*undefined[^"]*"/g, 'd="M0,0"');
            chartRef.current.innerHTML = customizedSvg;
          }
        } catch (error: any) {
          const errStr = String(error);
          // Do not spam console during streaming (incomplete strings cause Parse error)
          if (!errStr.includes('Parse error') && !errStr.includes('UnknownDiagramError')) {
            console.error("Mermaid render error:", error);
          }
          
          if (chartRef.current) {
            if (errStr.includes('Parse error') || errStr.includes('UnknownDiagramError')) {
              chartRef.current.innerHTML = `<div class="flex flex-col items-center justify-center text-slate-400 p-8 min-h-[300px]"><div class="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500 mb-4"></div><p>กำลังร่างแผนผัง (Streaming Data)...</p></div>`;
            } else {
              chartRef.current.innerHTML = `<pre class="text-red-500 text-sm overflow-auto p-4">Error rendering diagram</pre><pre class="text-xs p-4">${chart}</pre>`;
            }
          }
        }
      };
      renderChart();
    }
  }, [chart]);
  
  return (
    <div className="w-full overflow-x-auto my-4 bg-slate-50/50 rounded-2xl border border-slate-100 p-2 md:p-8 custom-scrollbar">
      <div 
        className="flex justify-center items-center min-w-[800px] min-h-[400px]" 
        ref={chartRef} 
      />
    </div>
  );
};

export default function TopicalMap() {
  const [projects, setProjects] = useState<TopicalMapProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('new');
  
  const [formData, setFormData] = useState({
    projectName: '',
    keyword: '',
    brand: '',
    businessType: '',
    mainProduct: '',
    targetAudience: '',
    additionalInfo: ''
  });
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [result, setResult] = useState<string>('');
  const [error, setError] = useState('');
  const mermaidRef = useRef<HTMLDivElement>(null);

  // โปรเจ็กต์ชุดเดียวกับหน้าแคมเปญ (null = ยังเชื่อมฐานข้อมูลไม่ได้)
  const [space, setSpace] = useState<{ userId: string; workspaceId: string; projects: Project[]; campaignId: string } | null>(null);
  const [links, setLinks] = useState<Record<string, string[]>>({});
  const [queued, setQueued] = useState<Set<string>>(new Set());
  const [branch, setBranch] = useState<{ label: string; items: BranchItem[] } | null>(null);
  const [brandFacts, setBrandFacts] = useState<string[] | null>(null); // null = ยังโหลดไม่เสร็จ
  useEffect(() => {
    if (!space) return;
    listKnowledge(space.workspaceId)
      .then(list => setBrandFacts(knowledgeSources(list, space.campaignId)))
      .catch(() => setBrandFacts(null));
  }, [space?.workspaceId, space?.campaignId]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [suggestError, setSuggestError] = useState('');

  // Load Projects on Mount
  useEffect(() => {
    loadProjects();
    openSpace();
    mermaid.initialize({ startOnLoad: false, theme: 'default' });
  }, []);

  const fillFrom = (s: Record<string, any> = {}) => setFormData(f => ({
    ...f,
    brand: f.brand || s.brand || '',
    businessType: f.businessType || s.businessType || '',
    mainProduct: f.mainProduct || s.mainProduct || '',
    targetAudience: f.targetAudience || s.audience || '',
  }));

  const openSpace = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { workspaceId, projects: list } = await loadWorkspace();
      const wanted = localStorage.getItem(activeProjectKey(user.id));
      const current = list.find(p => p.id === wanted) || list.find(p => p.is_default) || list[0];
      setLinks(await fetchMapLinks(workspaceId));
      setSpace({ userId: user.id, workspaceId, projects: list, campaignId: current.id });
      fillFrom(current.settings);
      setQueued(await fetchQueuedKeys(current.id));
    } catch (e) {
      console.warn('[TopicalMap] ไม่ได้เชื่อมโปรเจ็กต์:', e);
    }
  };

  const selectCampaign = async (campaignId: string, projectList?: Project[]) => {
    if (!space) return;
    localStorage.setItem(activeProjectKey(space.userId), campaignId);
    setSpace({ ...space, projects: projectList || space.projects, campaignId });
    handleProjectSelect('new', (projectList || space.projects).find(p => p.id === campaignId)?.settings);
    try {
      setQueued(await fetchQueuedKeys(campaignId));
    } catch (e) {
      console.warn('[TopicalMap] อ่านคิวไม่ได้:', e);
    }
  };

  const attachMap = async (mapId: string) => {
    if (!space) return;
    try {
      await linkMap(space.campaignId, mapId);
      setLinks(await fetchMapLinks(space.workspaceId));
    } catch (e) {
      console.warn('[TopicalMap] ผูกแผนกับโปรเจ็กต์ไม่สำเร็จ:', e);
      setError('บันทึกแผนแล้ว แต่จัดเข้าโปรเจ็กต์ไม่สำเร็จ ลองกดย้ายเข้าโปรเจ็กต์จากรายการด้านซ้าย');
    }
  };

  const loadSuggestions = async (seed: string) => {
    if (!seed.trim()) return [] as Suggestion[];
    setLoadingSuggestions(true);
    setSuggestError('');
    try {
      const res = await apiFetch('/api/keywords/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'ดึงคำค้นจาก Google ไม่ได้');
      setSuggestions(data.suggestions);
      return data.suggestions as Suggestion[];
    } catch (e: any) {
      setSuggestError(e.message || 'ดึงคำค้นจาก Google ไม่ได้');
      return [] as Suggestion[];
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const sendToCampaign = async (items: PlanItem[]) => {
    const project = space!.projects.find(p => p.id === space!.campaignId)!;
    const count = await addToCampaign({
      userId: space!.userId, workspaceId: space!.workspaceId, campaignId: project.id, scope: scopeFor(space!.userId, project),
    }, items);
    setQueued(await fetchQueuedKeys(project.id));
    return count;
  };

  const loadProjects = async () => {
    const data = await fetchProjects();
    setProjects(data);
  };

  const handleProjectSelect = (id: string, settings = space?.projects.find(p => p.id === space.campaignId)?.settings) => {
    setSelectedProjectId(id);
    setSuggestions([]);
    setSuggestError('');
    if (id === 'new') {
      setFormData({
        projectName: '',
        keyword: '',
        brand: '',
        businessType: '',
        mainProduct: '',
        targetAudience: '',
        additionalInfo: ''
      });
      setResult('');
      fillFrom(settings);
    } else {
      const p = projects.find(x => x.id === id);
      if (p) {
        setFormData({
          projectName: p.project_name || '',
          keyword: p.keyword || '',
          brand: p.brand || '',
          businessType: p.business_type || '',
          mainProduct: p.main_product || '',
          targetAudience: p.target_audience || '',
          additionalInfo: p.additional_info || ''
        });
        setResult(p.result_text || '');
      }
    }
    setError('');
  };

  const handleSaveProject = async (currentResult: string = result, overrideProjectId?: string) => {
    if (!formData.projectName.trim()) {
      setError('กรุณาตั้งชื่อ Project ก่อนบันทึก');
      return null;
    }
    setIsSaving(true);
    setError('');
    const payload = {
      project_name: formData.projectName,
      keyword: formData.keyword,
      brand: formData.brand,
      business_type: formData.businessType,
      main_product: formData.mainProduct,
      target_audience: formData.targetAudience,
      additional_info: formData.additionalInfo,
      result_text: currentResult
    };

    const targetId = overrideProjectId !== undefined ? overrideProjectId : selectedProjectId;
    const saved = await saveProject(payload, targetId === 'new' ? undefined : targetId);
    if (saved) {
      await loadProjects();
      setSelectedProjectId(saved.id);
      if (targetId === 'new') await attachMap(saved.id);
    } else {
      setError('บันทึกไม่สำเร็จ กรุณาลองใหม่');
    }
    setIsSaving(false);
    return saved?.id;
  };

  const handleDeleteProject = async () => {
    if (selectedProjectId === 'new') return;
    if (confirm('คุณต้องการลบโปรเจกต์นี้ใช่หรือไม่?')) {
      const success = await deleteProject(selectedProjectId);
      if (success) {
        await loadProjects();
        handleProjectSelect('new');
      }
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleGenerate = async () => {
    if (!formData.projectName.trim() || !formData.keyword.trim() || !formData.brand.trim() || !formData.businessType.trim()) {
      setError('กรุณากรอกชื่อ Project, คีย์เวิร์ด, ชื่อแบรนด์ และประเภทธุรกิจ ให้ครบถ้วน');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setError('');
    setIsGenerating(true);
    setResult('');
    
    let currentProjectId = selectedProjectId;
    // Auto-save initial state
    if (currentProjectId === 'new') {
      const newId = await handleSaveProject('', 'new');
      if (newId) currentProjectId = newId;
    }

    try {
      const userData = `ข้อมูลตัวแปร:
1. คีย์เวิร์ดเป้าหมายหลัก: ${formData.keyword}
2. ชื่อแบรนด์/บริษัท: ${formData.brand}
3. ประเภทธุรกิจ: ${formData.businessType}
4. สินค้า/บริการหลัก: ${formData.mainProduct || 'ไม่ระบุ'}
5. กลุ่มลูกค้าเป้าหมาย: ${formData.targetAudience || 'วิเคราะห์ให้เหมาะสมกับธุรกิจ'}
6. ข้อมูลเพิ่มเติม: ${formData.additionalInfo || 'ไม่มี'}${brandFacts?.length ? `\n\n${brandFacts.join('\n')}` : ''}`;

      // แกนของคำหลัก เช่น "บริษัทรับทำเว็บไซต์" → "รับทำเว็บไซต์" ทุกคีย์เวิร์ดต้องมีแกนนี้ จะได้ไม่หลุดเรื่อง
      const core = formData.keyword.trim().replace(/^(บริษัท|โรงงาน|ห้างหุ้นส่วน)\s*/, '') || formData.keyword.trim();
      const keywordRule = `\n\nข้อกำหนดคีย์เวิร์ด (สำคัญที่สุด): คีย์เวิร์ดทุกคำใน Step 6 และ Mind Map ต้องมีคำว่า "${core}" อยู่ในคำแบบตรงตัว เช่น "${core} ราคา", "${core} ที่ไหนดี" ห้ามย่อเหลือแค่คำขยาย`;

      // ใช้คำที่คนค้นจริงเป็นฐานของแผน (ดึงไม่ได้ก็สร้างต่อได้)
      const real = await loadSuggestions(formData.keyword);
      const realData = real.length
        ? `\n\nคำที่คนค้นจริงบน Google ตอนนี้ (ใช้เป็นฐานของ Keyword Research และหัวข้อใน Step 6 ก่อนคำที่คิดเอง และห้ามแต่งตัวเลขยอดค้นหา):\n${real.slice(0, 40).map(s => `- ${s.keyword}`).join('\n')}`
        : '';

      const prompt = `${TOPICAL_MAP_SYSTEM_PROMPT}\n\n${userData}${keywordRule}${realData}\n\nเริ่มทำงานได้เลย ห้ามลืมใส่ Tag ---STEP_2--- ฯลฯ เด็ดขาด`;

      // Scroll down slightly to show the result area starting to load
      setTimeout(() => {
        window.scrollTo({ top: document.getElementById('result-section')?.offsetTop ? document.getElementById('result-section')!.offsetTop - 100 : 500, behavior: 'smooth' });
      }, 100);

      const response = await apiFetch('/api/proxy/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: [{ role: 'user', content: prompt }]
        })
      });

      if (!response.ok) {
        throw new Error('เกิดข้อผิดพลาดในการเชื่อมต่อกับ API');
      }

      if (response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let done = false;
        let finalResult = '';

        let buffer = '';
        while (!done) {
          const { value, done: doneReading } = await reader.read();
          done = doneReading;
          if (value) {
            buffer += decoder.decode(value, { stream: true });
            
            let newlineIndex;
            while ((newlineIndex = buffer.indexOf('\n\n')) >= 0) {
              const line = buffer.slice(0, newlineIndex);
              buffer = buffer.slice(newlineIndex + 2);
              
              if (line.startsWith('data: ')) {
                 const dataStr = line.replace('data: ', '');
                 if (dataStr === '[DONE]') {
                   done = true;
                   break;
                 }
                 try {
                   const parsed = JSON.parse(dataStr);
                   if (parsed.choices?.[0]?.delta?.content) {
                     finalResult += parsed.choices[0].delta.content;
                     setResult(finalResult);
                   } else if (parsed.error) {
                     setError(parsed.error);
                   }
                 } catch (e) {}
              }
            }
          }
        }
        
        // Auto-save when done
        if (finalResult && !error) {
           await handleSaveProject(finalResult, currentProjectId);
        }
      }
    } catch (err: any) {
      setError(err.message || 'เกิดข้อผิดพลาด');
    } finally {
      setIsGenerating(false);
    }
  };

  // Helper function to parse the streamed text into sections
  const parseSteps = (text: string) => {
    const steps: { id: string, title: string, content: string }[] = [];
    const parts = text.split(/---(STEP_[2-8]|MINDMAP)---/);
    
    const titleMap: Record<string, string> = {
      'STEP_2': 'Step 2: วิเคราะห์ธุรกิจ (Business Analysis)',
      'STEP_3': 'Step 3: Keyword Research',
      'STEP_4': 'Step 4: Related Keywords & Grouping',
      'STEP_5': 'Step 5: Intent Grouping Details',
      'STEP_6': 'Step 6: Parent & Child Titles',
      'STEP_7': 'Step 7: Content Brief (Pillar/Parent)',
      'STEP_8': 'Step 8: Content Brief (Child)',
      'MINDMAP': 'Topical Map (Visual Mind Map)'
    };
    
    for (let i = 1; i < parts.length; i += 2) {
      const key = parts[i];
      const content = parts[i + 1] || '';
      steps.push({ 
        id: key, 
        title: titleMap[key] || key, 
        content: content.trim() 
      });
    }
    return steps;
  };

  const parsedSections = parseSteps(result);
  const textSteps = parsedSections.filter(s => s.id !== 'MINDMAP');
  const mindmapStep = parsedSections.find(s => s.id === 'MINDMAP');

  const MarkdownComponents = {
    code({ node, inline, className, children, ...props }: any) {
      const match = /language-(\w+)/.exec(className || '');
      const isMermaid = match && match[1] === 'mermaid';
      
      if (isMermaid) {
        return <MermaidChart chart={String(children).replace(/\n$/, '')} />;
      }
      return (
        <code className={`${className} bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded-md font-mono text-sm border border-slate-200`} {...props}>
          {children}
        </code>
      );
    }
  };

  const activeProject = space?.projects.find(p => p.id === space.campaignId);
  const linkedIds = new Set(Object.values(links).flat());
  const plansHere = space ? projects.filter(p => links[space.campaignId]?.includes(p.id)) : projects;
  const unfiled = space ? projects.filter(p => !linkedIds.has(p.id)) : [];
  const titles = parseTitles(parsedSections.find(s => s.id === 'STEP_6')?.content || '');

  const planRow = (pr: TopicalMapProject, filed: boolean) => {
    const active = pr.id === selectedProjectId;
    return (
      <li key={pr.id} className={`rounded-xl ${active ? 'bg-emerald-50 ring-1 ring-emerald-200' : 'hover:bg-slate-50'}`}>
        <div className="flex items-center">
          <button type="button" onClick={() => handleProjectSelect(pr.id)} disabled={isGenerating} className="min-w-0 flex-1 text-left px-3 py-2.5">
            <span className={`block truncate text-sm font-semibold ${active ? 'text-emerald-800' : 'text-slate-800'}`}>{pr.project_name}</span>
            <span className="block truncate text-xs text-slate-500">{pr.keyword} · {pr.brand}</span>
          </button>
          {active && (
            <button type="button" onClick={handleDeleteProject} title="ลบแผนนี้" className="p-2 mr-1 text-slate-400 hover:text-red-600 rounded-lg"><Trash2 className="w-4 h-4" /></button>
          )}
        </div>
        {!filed && (
          <button type="button" onClick={() => attachMap(pr.id)} className="px-3 pb-2 text-xs font-semibold text-emerald-700 underline underline-offset-2">
            ย้ายเข้าโปรเจ็กต์นี้
          </button>
        )}
      </li>
    );
  };

  const mindMap = mindmapStep ? parseMindmap(mindmapStep.content) : null;

  // ชื่อบทความอยู่ในผังแล้ว กล่องนี้จึงแสดงชื่อเฉพาะตอนอ่านผังไม่ได้
  const googleBox = !isGenerating && (result || suggestions.length > 0) && (
    <SendToCampaign
      key={`${space?.campaignId}-${selectedProjectId}`}
      titles={mindMap ? [] : titles}
      suggestions={suggestions}
      loadingSuggestions={loadingSuggestions}
      suggestError={suggestError}
      onReloadSuggestions={() => loadSuggestions(formData.keyword)}
      queued={queued}
      projectName={activeProject?.name}
      onSend={sendToCampaign}
    />
  );

  const missing = [
    !formData.projectName && 'ชื่อแผน',
    !formData.keyword && 'คีย์เวิร์ดหลัก',
    !formData.brand && 'ชื่อแบรนด์',
    !formData.businessType && 'ประเภทธุรกิจ',
  ].filter(Boolean) as string[];

  const input = (name: keyof typeof formData, title: string, placeholder: string, required = false, wide = false) => (
    <div className={`space-y-1.5 ${wide ? 'sm:col-span-2' : ''}`}>
      <label htmlFor={`map-${name}`} className="flex items-center justify-between text-sm font-semibold text-slate-800">
        {title}
        {required
          ? (formData[name].trim() ? <CheckCircle2 className="size-4 text-emerald-600" aria-label="กรอกแล้ว" /> : <span className="rounded-full bg-amber-100 px-2 text-xs font-semibold text-amber-800">ต้องกรอก</span>)
          : <span className="text-xs font-normal text-slate-400">ไม่บังคับ</span>}
      </label>
      <input id={`map-${name}`} name={name} required={required} value={formData[name]} onChange={handleChange} disabled={isGenerating} placeholder={placeholder} className={field} />
    </div>
  );
  const part = (Icon: typeof Map, title: string, note: string, children: React.ReactNode) => (
    <fieldset className="grid gap-4 p-6 sm:p-8 xl:grid-cols-[230px_minmax(0,1fr)]">
      <legend className="sr-only">{title}</legend>
      <div aria-hidden>
        <span className="flex size-11 items-center justify-center rounded-2xl bg-[#0C2A1E] text-emerald-300"><Icon className="size-5" /></span>
        <p className="mt-3 font-bold text-slate-900">{title}</p>
        <p className="mt-1 text-sm leading-relaxed text-slate-500">{note}</p>
      </div>
      <div className="grid content-start gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
  const done = 4 - missing.length;

  return (
    <AppLayout>
      <div className="relative z-10 flex flex-col gap-6">
        {brandFacts?.length === 0 && (
          <p className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#F2A93B] bg-amber-50 px-5 py-3 text-sm text-amber-900" role="status">
            <b>โปรเจ็กต์นี้ยังไม่มีข้อมูลแบรนด์</b> ใส่ก่อนวางแผน คีย์เวิร์ดจะตรงกับสินค้า ราคา และจุดแข็งของคุณ
            <Link to="/knowledge" className="ml-auto font-semibold underline">ไปใส่ข้อมูลแบรนด์</Link>
          </p>
        )}
        {space && <ScheduleBranch branch={branch} workspaceId={space.workspaceId} campaignId={space.campaignId} onClose={() => setBranch(null)} />}

        {space ? (
          <ProjectBar
            mascot="think"
            title="Topical Map"
            hint="วางแผนหัวข้อเนื้อหาทั้งเว็บให้ครอบคลุมธุรกิจ"
            projects={space.projects}
            activeId={space.campaignId}
            busy={isGenerating}
            busyNote="กำลังสร้างแผนอยู่ สลับโปรเจ็กต์ได้เมื่อสร้างเสร็จ"
            onSelect={id => selectCampaign(id)}
            onCreate={async (name, settings) => {
              const project = await createProject(space.workspaceId, name, settings);
              await selectCampaign(project.id, await listProjects(space.workspaceId));
            }}
            onUpdate={async (name, settings) => {
              await updateProject(space.campaignId, name, settings);
              const list = await listProjects(space.workspaceId);
              setSpace({ ...space, projects: list });
              if (selectedProjectId === 'new') fillFrom(list.find(p => p.id === space.campaignId)?.settings);
            }}
          />
        ) : (
          <PageHeader title="Topical Map" hint="วางแผนหัวข้อเนื้อหาทั้งเว็บให้ครอบคลุมธุรกิจ" />
        )}

        <div className="grid lg:grid-cols-[272px_minmax(0,1fr)] gap-6 items-start">
          {/* รายการแผน */}
          <aside className="plate rounded-2xl p-3 lg:sticky lg:top-6">
            <Button onClick={() => handleProjectSelect('new')} variant={selectedProjectId === 'new' ? 'default' : 'outline'} className="w-full h-11 justify-start">
              <Plus className="w-4 h-4" /> แผนใหม่
            </Button>
            <p className="px-2 pt-4 pb-2 text-xs font-semibold text-slate-500">{space ? 'แผนในโปรเจ็กต์นี้' : 'แผนของคุณ'} ({plansHere.length})</p>
            <ul className="space-y-1 max-h-[46vh] overflow-y-auto">
              {plansHere.length === 0 && <li className="px-2 py-4 text-sm text-slate-500">{space ? 'ยังไม่มีแผนในโปรเจ็กต์นี้' : 'ยังไม่มีแผนที่บันทึกไว้'}</li>}
              {plansHere.map(pr => planRow(pr, true))}
            </ul>
            {unfiled.length > 0 && (
              <details className="mt-3 border-t border-slate-200 pt-3" open={plansHere.length === 0}>
                <summary className="cursor-pointer px-2 text-xs font-semibold text-slate-500">ยังไม่ได้จัดเข้าโปรเจ็กต์ ({unfiled.length})</summary>
                <ul className="mt-2 space-y-1 max-h-[30vh] overflow-y-auto">{unfiled.map(pr => planRow(pr, false))}</ul>
              </details>
            )}
          </aside>

          {/* ฟอร์ม */}
          <section className="min-w-0 divide-y divide-slate-100 rounded-3xl border border-slate-200/80 bg-white shadow-sm" aria-label={selectedProjectId === 'new' ? 'แผนใหม่' : 'แก้ไขแผน'}>
            {part(Target, 'เป้าหมายของแผน', 'คีย์เวิร์ดหลักคือแกนกลางของผัง ทุกหัวข้อจะแตกออกจากคำนี้', <>
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="map-keyword" className="flex items-center justify-between text-sm font-semibold text-slate-800">
                  คีย์เวิร์ดหลัก
                  {formData.keyword.trim() ? <CheckCircle2 className="size-4 text-emerald-600" aria-label="กรอกแล้ว" /> : <span className="rounded-full bg-amber-100 px-2 text-xs font-semibold text-amber-800">ต้องกรอก</span>}
                </label>
                <div className="flex items-center gap-3 rounded-2xl border-2 border-emerald-600/40 bg-emerald-50/40 px-4 focus-within:border-emerald-600">
                  <Search className="size-5 shrink-0 text-emerald-700" />
                  <input id="map-keyword" name="keyword" required value={formData.keyword} onChange={handleChange} disabled={isGenerating} placeholder="เช่น ยิงเลเซอร์โลโก้" className="h-14 min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none placeholder:font-normal" />
                </div>
              </div>
              {input('projectName', 'ชื่อแผน', 'เช่น แผน SEO บริษัท ABC', true, true)}
            </>)}

            {part(Building, 'ธุรกิจของคุณ', 'ให้ AI เสนอหัวข้อที่ตรงกับของที่คุณขายจริง', <>
              {input('brand', 'ชื่อแบรนด์ / บริษัท', 'เช่น บริษัท ABC', true)}
              {input('businessType', 'ประเภทธุรกิจ', 'เช่น ร้านกาแฟ, คลินิกทำฟัน', true)}
              {input('mainProduct', 'สินค้า / บริการหลัก', 'เช่น อเมริกาโน่, จัดฟันใส', false, true)}
            </>)}

            {part(Users, 'ลูกค้าและจุดขาย', 'ช่วยให้หัวข้อพูดกับคนที่ใช่ เว้นว่างได้', <>
              {input('targetAudience', 'กลุ่มลูกค้า', 'เว้นว่างให้ AI คิดให้', false, true)}
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="map-additionalInfo" className="flex items-center justify-between text-sm font-semibold text-slate-800">จุดเด่น / พื้นที่บริการ / โปรโมชัน <span className="text-xs font-normal text-slate-400">ไม่บังคับ</span></label>
                <textarea id="map-additionalInfo" name="additionalInfo" value={formData.additionalInfo} onChange={handleChange} disabled={isGenerating} placeholder="เช่น ส่งฟรีทั่วกรุงเทพ, เปิดมา 10 ปี" className={`${field} !h-24 resize-y py-2.5`} />
              </div>
            </>)}

            {error && <p className="bg-red-50 px-6 py-4 text-sm text-red-700 sm:px-8" role="alert">{error}</p>}

            <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-4 rounded-b-3xl bg-white/95 px-6 py-4 sm:px-8">
              <div className="min-w-48 flex-1">
                <p className="text-sm text-slate-600">{missing.length ? <>เหลือ <b>{missing.join(', ')}</b></> : <b className="text-emerald-700">ครบแล้ว พร้อมสร้างผัง</b>}</p>
                <div className="mt-2 flex max-w-xs gap-1.5" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={4} aria-label="ช่องที่ต้องกรอก">
                  {[0, 1, 2, 3].map(i => <span key={i} className={`h-1.5 flex-1 rounded-full ${i < done ? 'bg-emerald-600' : 'bg-slate-200'}`} />)}
                </div>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => handleSaveProject()} disabled={isGenerating || isSaving || !formData.projectName} className="h-11">
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} บันทึกร่าง
                </Button>
                <Button onClick={handleGenerate} disabled={isGenerating || missing.length > 0} className="h-11 px-6">
                  {isGenerating ? <><Loader2 className="h-4 w-4 animate-spin" /> กำลังวิเคราะห์...</> : <><Sparkles className="h-4 w-4" /> สร้าง Topical Map</>}
                </Button>
              </div>
            </div>
          </section>
        </div>

        {!result && googleBox}

        {/* Section 2: Interactive Result UI */}
        <div id="result-section">
          {(!result && !isGenerating) ? (
            <Card className="border-slate-200 border-dashed shadow-none bg-transparent">
              <CardContent className="p-12 flex flex-col items-center justify-center text-slate-400">
                <div className="bg-white p-6 rounded-full mb-4 plate">
                  <List className="w-10 h-10 text-slate-300" />
                </div>
                <h3 className="text-lg font-semibold text-slate-600 mb-2">ยังไม่มีข้อมูลที่จะแสดงผล</h3>
                <p className="text-center max-w-md text-sm text-slate-500">
                  กรอกข้อมูลธุรกิจด้านบนและกด "Generate" เพื่อให้ระบบเริ่มสร้างโครงสร้าง Topical Map
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              
              {/* Box 2: Dedicated Mind Map */}
              {(mindmapStep || isGenerating) && (
                <Card className="border-slate-200 shadow-sm overflow-hidden" ref={mermaidRef}>
                  <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
                    <CardTitle className="text-lg flex items-center gap-2 text-slate-800">
                      <Map className="w-5 h-5 text-emerald-600" />
                      ผังหัวข้อ (Topical Map)
                    </CardTitle>
                    <CardDescription>
                      แยกกลุ่มตามสิ่งที่คนค้นต้องการ กด + เพิ่มคำเข้าแคมเปญ หรือกดป้าย “ชื่อ” เพื่อดูชื่อบทความแนะนำ
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="p-0 bg-slate-50">
                    {mindMap ? (
                      <div className="p-4 sm:p-6">
                        <TopicalMindMap map={mindMap} titles={titles} queued={queued} onAdd={space && !isGenerating ? sendToCampaign : undefined}
                          onSchedule={space && !isGenerating ? (label, items) => setBranch({ label, items }) : undefined} />
                      </div>
                    ) : mindmapStep?.content ? (
                      <div className="p-6 md:p-10 w-full overflow-x-auto flex justify-center">
                        <div className="prose prose-slate max-w-none w-full">
                          <ReactMarkdown 
                            remarkPlugins={[remarkGfm]}
                            components={MarkdownComponents as any}
                          >
                            {mindmapStep.content}
                          </ReactMarkdown>
                        </div>
                      </div>
                    ) : (
                      <div className="h-[400px] flex flex-col items-center justify-center text-slate-500 p-8 text-center bg-[#F8FAFC]">
                        <Loader2 className="w-12 h-12 animate-spin text-slate-300 mb-4" />
                        <h3 className="text-lg font-medium text-slate-700">กำลังวาดแผนผัง Mind Map...</h3>
                        <p className="text-sm mt-2 max-w-md">
                          ระบบกำลังประมวลผลข้อมูลที่ได้มาประกอบเป็นแผนผังความคิด (Visual Mind Map) 
                          โปรดรอจนกว่าการประมวลผลขั้นตอนสุดท้ายจะเสร็จสิ้น
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {googleBox}

              {/* Box 1: Text Steps (Accordion) */}
              <Card className="border-slate-200 shadow-sm">
                <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2 text-slate-800">
                      <FileText className="w-5 h-5 text-slate-500" />
                      รายละเอียดการวิเคราะห์ (Analysis Data)
                    </CardTitle>
                    <CardDescription>
                      คลิกที่หัวข้อเพื่อเปิด/ปิดดูรายละเอียดแต่ละขั้นตอน
                    </CardDescription>
                  </div>
                  {isGenerating ? (
                    <div className="px-3 py-1.5 rounded-md bg-blue-50 text-blue-700 text-sm font-semibold flex items-center gap-2 border border-blue-200 shadow-sm w-fit">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      กำลังประมวลผล...
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 w-fit">
                      <div className="px-3 py-1.5 rounded-md bg-emerald-100 text-emerald-800 text-sm font-semibold flex items-center gap-2 border border-emerald-200 shadow-sm">
                        <CheckCircle2 className="w-4 h-4" />
                        วิเคราะห์สำเร็จ (บันทึกอัตโนมัติแล้ว)
                      </div>
                    </div>
                  )}
                </CardHeader>
                <CardContent className="p-0">
                  <Accordion multiple className="w-full">
                    {textSteps.map((step) => (
                      <AccordionItem value={step.id} key={step.id} className="border-b border-slate-100 px-6">
                        <AccordionTrigger className="text-left font-semibold text-slate-800 hover:text-emerald-600 transition-colors py-5">
                          {step.title}
                        </AccordionTrigger>
                        <AccordionContent className="pb-6">
                          <div className="prose prose-slate max-w-none prose-emerald prose-p:leading-relaxed prose-li:my-1 text-slate-700 bg-slate-50 p-6 rounded-xl border border-slate-100">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                              {step.content || "*กำลังโหลดข้อมูล...*"}
                            </ReactMarkdown>
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                    {isGenerating && textSteps.length === 0 && (
                      <div className="p-12 flex flex-col items-center justify-center text-slate-500">
                        <Loader2 className="w-10 h-10 animate-spin text-emerald-600 mb-4" />
                        <p>กำลังรวบรวมและวิเคราะห์ข้อมูลธุรกิจของคุณ...</p>
                      </div>
                    )}
                  </Accordion>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
        
      </div>
    </AppLayout>
  );
}
