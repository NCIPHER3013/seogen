import React, { useState, useEffect, useRef } from 'react';
import { Paged } from '@/components/Pager';
import Mascot from '@/components/Mascot';
import { apiFetch } from '@/lib/api';
import {
  ArrowLeft, ArrowRight, Building2, CalendarClock, Check, ChevronRight, Clock, Copy, FolderInput, Lightbulb, List, Loader2,
  MoreHorizontal, Network, PanelRightClose, PanelRightOpen, Plus, RotateCcw, Save, Search, Send, Settings, Sparkles, Trash2,
} from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { field, label, panel, primary, quiet, segment, segmentItem } from '@/lib/ui';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import mermaid from 'mermaid';
import { supabase, currentUser } from '@/lib/supabase';
import { fetchProjects, saveProject, deleteProject, TopicalMapProject } from '@/lib/topical_maps';
import { useProject, useProjectState } from '@/lib/project';
import SendToCampaign from '@/components/SendToCampaign';
import {
  activeProjectKey, loadWorkspace, scopeFor, type Project,
} from '@/lib/campaignSync';
import { addToCampaign, fetchMapLinks, fetchQueuedKeys, linkMap, parseTitles, type PlanItem } from '@/lib/topicalCampaign';
import type { Suggestion } from '../../server/keywordSuggest';
import TopicalMindMap from '@/components/TopicalMindMap';
import { Link, useLocation } from 'react-router-dom';
import ScheduleBranch from '@/components/ScheduleBranch';
import { listKnowledge } from '@/lib/tools';
import { knowledgeSources } from '@/lib/knowledge';
import type { PlanItem as BranchItem } from '@/lib/topicalCampaign';
import { assignTitles, parseMindmap } from '@/lib/mindmap';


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


/* ================= ตัวช่วยอ่านผลที่ AI สร้าง ================= */
const STEP_TITLE: Record<string, string> = {
  STEP_2: 'วิเคราะห์ธุรกิจ',
  STEP_3: 'Keyword Research',
  STEP_4: 'คีย์เวิร์ดที่เกี่ยวข้องและการจัดกลุ่ม',
  STEP_5: 'จัดกลุ่มตามความตั้งใจของคนค้น',
  STEP_6: 'ชื่อบทความแม่และลูก',
  STEP_7: 'บรีฟเนื้อหา (บทความแม่)',
  STEP_8: 'บรีฟเนื้อหา (บทความลูก)',
  MINDMAP: 'วาดผังหัวข้อ',
};
const STEP_ORDER = ['STEP_2', 'STEP_3', 'STEP_4', 'STEP_5', 'STEP_6', 'STEP_7', 'STEP_8', 'MINDMAP'];

function parseSteps(text: string) {
  const steps: { id: string; title: string; content: string }[] = [];
  const parts = text.split(/---(STEP_[2-8]|MINDMAP)---/);
  for (let i = 1; i < parts.length; i += 2) {
    steps.push({ id: parts[i], title: STEP_TITLE[parts[i]] || parts[i], content: (parts[i + 1] || '').trim() });
  }
  return steps;
}

type PlanStatus = 'ready' | 'draft' | 'generating';
const STATUS: Record<PlanStatus, { t: string; c: string }> = {
  ready: { t: 'พร้อมใช้', c: 'bg-[#E6F4EE] text-[#0C2A1E] ring-emerald-200' },
  draft: { t: 'ร่าง ยังไม่มีผัง', c: 'bg-slate-100 text-slate-600 ring-slate-200' },
  generating: { t: 'กำลังสร้าง', c: 'bg-amber-50 text-amber-900 ring-amber-200' },
};
const Chip = ({ s }: { s: PlanStatus }) => (
  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${STATUS[s].c}`}>
    {s === 'generating' && <Loader2 className="size-3 animate-spin" />}{STATUS[s].t}
  </span>
);
const hasMapText = (t?: string) => !!t && t.includes('---STEP_');
const dateTh = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }) : '');

/* ================= ชิ้นส่วนเล็ก ================= */
function Menu({ items, labelText = 'ตัวเลือกเพิ่มเติม' }: { items: { icon: React.ReactNode; text: string; onClick: () => void; danger?: boolean }[]; labelText?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [open]);
  if (items.length === 0) return null;
  return (
    <div ref={ref} className="relative" onKeyDown={e => e.key === 'Escape' && setOpen(false)}>
      <button type="button" aria-label={labelText} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)} className={`${quiet} !w-9 !px-0`}><MoreHorizontal className="size-4" /></button>
      {open && (
        <ul role="menu" className="absolute right-0 z-30 mt-1.5 w-56 rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
          {items.map(it => (
            <li key={it.text} role="none">
              <button type="button" role="menuitem" onClick={() => { setOpen(false); it.onClick(); }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-emerald-600 ${it.danger ? 'text-red-700 hover:bg-red-50' : 'text-slate-700 hover:bg-slate-50'}`}>
                {it.icon}{it.text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Fold({ title, note, children, open: init = false }: { title: string; note?: string; children: React.ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(init);
  return (
    <div className="border-t border-slate-100 pt-3">
      <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="flex w-full items-center gap-2 rounded-lg py-1.5 text-left text-sm font-semibold text-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-600">
        <ChevronRight className={`size-4 text-slate-400 transition-transform motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} />
        {title}{note && <span className="text-xs font-normal text-slate-400">{note}</span>}
      </button>
      {open && <div className="mt-3 grid gap-4">{children}</div>}
    </div>
  );
}

type PlanFormData = { projectName: string; keyword: string; brand: string; businessType: string; mainProduct: string; targetAudience: string; additionalInfo: string };
type View = 'choose' | 'create' | 'plan';
type Tab = 'map' | 'list' | 'settings';

export default function TopicalMap() {
  const [projects, setProjects] = useState<TopicalMapProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('new');

  const [formData, setFormData] = useState<PlanFormData>({
    projectName: '', keyword: '', brand: '', businessType: '', mainProduct: '', targetAudience: '', additionalInfo: '',
  });

  const [view, setView] = useState<View>('choose');
  const [tab, setTab] = useState<Tab>('map');
  const [panelOpen, setPanelOpen] = useState(true);
  const [showBiz, setShowBiz] = useState(false);
  const [listQ, setListQ] = useState('');
  const [filter, setFilter] = useState<'all' | 'ready' | 'draft'>('all');
  const [notice, setNotice] = useState('');
  const noticeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toast = (t: string) => { setNotice(t); clearTimeout(noticeTimer.current); noticeTimer.current = setTimeout(() => setNotice(''), 2800); };
  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  const [isGenerating, setIsGenerating] = useState(false);
  const { project: active } = useProject();
  const projectState = useProjectState();
  useEffect(() => {
    projectState?.setBusy(isGenerating ? 'กำลังสร้างแผนอยู่ สลับโปรเจ็กต์ได้เมื่อเสร็จ' : '');
    return () => projectState?.setBusy('');
  }, [isGenerating]);
  const [isSaving, setIsSaving] = useState(false);
  const [result, setResult] = useState<string>('');
  const [error, setError] = useState('');

  // โปรเจ็กต์ชุดเดียวกับหน้าแคมเปญ (null = ยังเชื่อมฐานข้อมูลไม่ได้)
  const [space, setSpace] = useState<{ userId: string; workspaceId: string; projects: Project[]; campaignId: string } | null>(null);
  const [links, setLinks] = useState<Record<string, string[]>>({});
  const [queued, setQueued] = useState<Set<string>>(new Set());
  const [branch, setBranch] = useState<{ label: string; items: BranchItem[] } | null>(null);
  const [brandFacts, setBrandFacts] = useState<string[] | null>(null); // null = ยังโหลดไม่เสร็จ
  useEffect(() => {
    if (!space) return;
    listKnowledge(space.workspaceId)
      .then(list => setBrandFacts(knowledgeSources(list, space.campaignId, active.is_default, active.settings)))
      .catch(() => setBrandFacts(null));
  }, [space?.workspaceId, space?.campaignId]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [suggestError, setSuggestError] = useState('');

  // คำที่ส่งมาจากหน้าคีย์เวิร์ด: เปิดหน้าสร้าง plan พร้อมเติมคำหลักให้ ไม่สร้างหรือบันทึกอะไรเองจนกว่าผู้ใช้กดปุ่ม
  const location = useLocation();
  const [related, setRelated] = useState<string[]>([]);
  const [fromKeywords, setFromKeywords] = useState(0);
  useEffect(() => {
    const incoming = (location.state as { fromKeywords?: { seed?: string; related?: string[] } } | null)?.fromKeywords;
    const seed = incoming?.seed?.trim();
    if (!seed) return;
    const rest = [...new Set((incoming?.related || []).map(w => w.trim()).filter(w => w && w !== seed))];
    setSelectedProjectId('new');
    setResult('');
    setFormData(f => ({ ...f, keyword: seed, projectName: f.projectName || `แผน ${seed}` }));
    setRelated(rest);
    setFromKeywords(rest.length + 1);
    setView('create');
    window.history.replaceState({ ...window.history.state, usr: null }, '');
  }, [location.key]);

  // Load Projects on Mount
  useEffect(() => {
    loadProjects();
    openSpace();
    mermaid.initialize({ startOnLoad: false, theme: 'default' });
  }, []);

  const profileWords: { term: string; priority: number }[] = space?.projects.find(p => p.id === space.campaignId)?.settings?.seoProfile?.keywords || [];

  const fillFrom = (s: Record<string, any> = {}) => setFormData(f => ({
    ...f,
    brand: f.brand || s.brand || '',
    businessType: f.businessType || s.businessType || '',
    mainProduct: f.mainProduct || s.mainProduct || '',
    targetAudience: f.targetAudience || s.audience || '',
  }));

  const openSpace = async () => {
    try {
      const { data: { user } } = await currentUser();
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

  const attachMap = async (mapId: string) => {
    if (!space) return;
    try {
      await linkMap(space.campaignId, mapId);
      setLinks(await fetchMapLinks(space.workspaceId));
    } catch (e) {
      console.warn('[TopicalMap] ผูกแผนกับโปรเจ็กต์ไม่สำเร็จ:', e);
      setError('บันทึกแผนแล้ว แต่จัดเข้าโปรเจ็กต์ไม่สำเร็จ ลองกดย้ายเข้าโปรเจ็กต์จากเมนู ⋯ ของ plan');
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
      setFormData({ projectName: '', keyword: '', brand: '', businessType: '', mainProduct: '', targetAudience: '', additionalInfo: '' });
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
          additionalInfo: p.additional_info || '',
        });
        setResult(p.result_text || '');
      }
    }
    setError('');
  };

  const handleSaveProject = async (currentResult: string = result, overrideProjectId?: string) => {
    if (!formData.projectName.trim()) {
      setError('กรุณาตั้งชื่อ plan ก่อนบันทึก');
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
      result_text: currentResult,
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

  const handleDeleteProject = async (id: string = selectedProjectId) => {
    if (id === 'new') return;
    if (confirm('คุณต้องการลบ plan นี้ใช่หรือไม่? ผังและชื่อบทความจะหายไป')) {
      const success = await deleteProject(id);
      if (success) {
        await loadProjects();
        if (id === selectedProjectId) handleProjectSelect('new');
        setView('choose');
        toast('ลบ plan แล้ว');
      }
    }
  };

  const handleCopy = async (id: string) => {
    const p = projects.find(x => x.id === id);
    if (!p) return;
    const saved = await saveProject({
      project_name: `${p.project_name} (สำเนา)`, keyword: p.keyword, brand: p.brand, business_type: p.business_type,
      main_product: p.main_product, target_audience: p.target_audience, additional_info: p.additional_info, result_text: p.result_text || '',
    });
    if (!saved) { toast('ทำสำเนาไม่สำเร็จ ลองใหม่อีกครั้ง'); return; }
    await loadProjects();
    await attachMap(saved.id);
    toast('ทำสำเนาแล้ว');
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleGenerate = async () => {
    if (!formData.projectName.trim() || !formData.keyword.trim() || !formData.brand.trim() || !formData.businessType.trim()) {
      setError('กรุณากรอกชื่อ plan, คีย์เวิร์ด, ชื่อแบรนด์ และประเภทธุรกิจ ให้ครบถ้วน');
      return;
    }
    setError('');
    setView('plan');
    setTab('map');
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
      const picked = related.length
        ? `\n\nคำที่ผู้ใช้เลือกไว้จากหน้าคีย์เวิร์ด (ให้ครอบคลุมในผังและชื่อบทความใน Step 6 ด้วย โดยยังต้องมีแกนของคีย์เวิร์ดหลักอยู่ในคำ):\n${related.map(w => `- ${w}`).join('\n')}`
        : '';

      const prompt = `${TOPICAL_MAP_SYSTEM_PROMPT}\n\n${userData}${keywordRule}${realData}${picked}\n\nเริ่มทำงานได้เลย ห้ามลืมใส่ Tag ---STEP_2--- ฯลฯ เด็ดขาด`;

      const response = await apiFetch('/api/proxy/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'user', content: prompt }] }),
      });

      if (!response.ok) {
        throw new Error('เกิดข้อผิดพลาดในการเชื่อมต่อกับ API');
      }

      if (response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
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

  const regenerate = () => {
    if (result && !confirm('สร้างผังใหม่ ผังเดิมของ plan นี้จะถูกแทนที่ ดำเนินการต่อไหม?')) return;
    handleGenerate();
  };

  const parsedSections = parseSteps(result);
  const textSteps = parsedSections.filter(s => s.id !== 'MINDMAP');
  const mindmapStep = parsedSections.find(s => s.id === 'MINDMAP');

  const MarkdownComponents = {
    code({ node, inline, className, children, ...props }: any) {
      const match = /language-(\w+)/.exec(className || '');
      if (match && match[1] === 'mermaid') {
        return <MermaidChart chart={String(children).replace(/\n$/, '')} />;
      }
      return (
        <code className={`${className} bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded-md font-mono text-sm border border-slate-200`} {...props}>
          {children}
        </code>
      );
    },
  };

  const activeProject = space?.projects.find(p => p.id === space.campaignId);
  const linkedIds = new Set(Object.values(links).flat());
  const plansHere = space ? projects.filter(p => links[space.campaignId]?.includes(p.id)) : projects;
  // แผนเก่าที่ยังไม่ผูกโปรเจ็กต์ อยู่กับโปรเจ็กต์แรก
  const unfiled = space && active.is_default ? projects.filter(p => !linkedIds.has(p.id)) : [];
  const titles = parseTitles(parsedSections.find(s => s.id === 'STEP_6')?.content || '');
  const mindMap = mindmapStep ? parseMindmap(mindmapStep.content) : null;
  const isUnfiledSelected = selectedProjectId !== 'new' && unfiled.some(p => p.id === selectedProjectId);

  // กิ่งในผัง ใช้ชื่อบทความจากแผนถ้ามี ไม่มีก็ใช้คีย์เวิร์ด (เหมือนปุ่มบนผัง)
  const byLeaf = mindMap ? assignTitles(mindMap, titles).byLeaf : new Map<string, PlanItem[]>();
  const branchPlan = (leaves: string[]) => leaves.flatMap(k => byLeaf.get(k) || [{ keyword: k, title: '' }]);

  const missing = [
    !formData.projectName.trim() && 'ชื่อ plan',
    !formData.keyword.trim() && 'คีย์เวิร์ดหลัก',
    !formData.brand.trim() && 'ชื่อแบรนด์',
    !formData.businessType.trim() && 'ประเภทธุรกิจ',
  ].filter(Boolean) as string[];

  /* ---------- ฟอร์ม plan (ใช้ทั้งตอนสร้างและตั้งค่า) ---------- */
  const textField = (name: keyof PlanFormData, title: string, placeholder: string, required = false, area = false) => (
    <div>
      <label htmlFor={`map-${name}`} className={`${label} flex items-center justify-between`}>
        {title}
        {required
          ? (formData[name].trim() ? <Check className="size-4 text-emerald-600" aria-label="กรอกแล้ว" /> : <span className="rounded-full bg-amber-100 px-2 text-xs font-semibold text-amber-800">ต้องกรอก</span>)
          : <span className="text-xs font-normal text-slate-400">ไม่บังคับ</span>}
      </label>
      {area
        ? <textarea id={`map-${name}`} name={name} value={formData[name]} onChange={handleChange} disabled={isGenerating} placeholder={placeholder} className={`${field} !h-24 resize-y py-2.5`} />
        : <input id={`map-${name}`} name={name} required={required} value={formData[name]} onChange={handleChange} disabled={isGenerating} placeholder={placeholder} className={field} />}
    </div>
  );

  const planForm = (
    <div className="grid gap-5">
      {textField('projectName', 'ชื่อ plan', 'เช่น แผน SEO บริษัท ABC', true)}
      <div>
        <label htmlFor="map-keyword" className={`${label} flex items-center justify-between`}>
          คีย์เวิร์ดหลัก
          {formData.keyword.trim() ? <Check className="size-4 text-emerald-600" aria-label="กรอกแล้ว" /> : <span className="rounded-full bg-amber-100 px-2 text-xs font-semibold text-amber-800">ต้องกรอก</span>}
        </label>
        <div className="flex items-center gap-3 rounded-xl border-2 border-emerald-600/30 bg-emerald-50/30 px-3.5 focus-within:border-emerald-600">
          <Search className="size-4 shrink-0 text-emerald-700" />
          <input id="map-keyword" name="keyword" required value={formData.keyword} onChange={handleChange} disabled={isGenerating} placeholder="เช่น ยิงเลเซอร์โลโก้" className="h-12 min-w-0 flex-1 bg-transparent text-base font-semibold outline-none placeholder:font-normal" />
        </div>
        <p className="mt-2 text-xs text-slate-500">ทุกหัวข้อในผังจะแตกออกจากคำนี้{profileWords.length > 0 && ' · คำจากข้อมูลธุรกิจ เรียงตามความสำคัญ กดเพื่อใช้'}</p>
        {view === 'create' && fromKeywords > 0 && (
          <div className="mt-3 rounded-xl bg-[#E6F4EE] p-3.5" role="status">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#0C2A1E]">
              <Network className="size-4 text-emerald-700" />นำมาจากหน้าคีย์เวิร์ด {fromKeywords} คำ
              <Link to="/keywords" className="ml-auto text-xs font-semibold text-emerald-800 underline underline-offset-4">กลับไปเลือกคำเพิ่ม</Link>
            </p>
            {related.length > 0 ? (
              <>
                <p className="mt-2 text-xs text-slate-600">คำที่เกี่ยวข้อง — จะส่งให้ AI วางไว้ในผังด้วย กด × เพื่อเอาคำที่ไม่ต้องการออก</p>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {related.map(w => (
                    <li key={w} className="inline-flex max-w-full items-center gap-0.5 rounded-full bg-white py-0.5 pl-3 pr-0.5 text-sm text-emerald-950 ring-1 ring-emerald-200">
                      <span className="truncate">{w}</span>
                      <button type="button" disabled={isGenerating} aria-label={`เอา ${w} ออกจากคำที่เกี่ยวข้อง`} onClick={() => setRelated(r => r.filter(x => x !== w))} className="grid size-6 shrink-0 place-items-center rounded-full text-emerald-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-600">×</button>
                    </li>
                  ))}
                </ul>
              </>
            ) : <p className="mt-1 text-xs text-slate-600">ส่งมาคำเดียว ใช้เป็นคีย์เวิร์ดหลักของ plan นี้</p>}
          </div>
        )}
        {profileWords.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {profileWords.slice(0, 8).map(w => (
              <button key={w.term} type="button" disabled={isGenerating} onClick={() => setFormData(f => ({ ...f, keyword: w.term }))}
                className={`rounded-full border px-3 py-1 text-sm font-medium focus-visible:outline-2 focus-visible:outline-emerald-600 ${formData.keyword === w.term ? 'border-[#0B8A62] bg-[#0B8A62] text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>{w.term}</button>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl bg-slate-50 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <Building2 className="size-4 text-slate-500" />
          <p className="min-w-0 flex-1 text-sm"><b className="text-slate-900">{formData.brand || 'ยังไม่มีชื่อแบรนด์'}</b><span className="text-slate-500"> · {formData.businessType || 'ยังไม่มีประเภทธุรกิจ'}</span></p>
          <button type="button" onClick={() => setShowBiz(e => !e)} aria-expanded={showBiz} className="text-sm font-semibold text-emerald-800 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-emerald-600">{showBiz ? 'ซ่อน' : 'แก้ไข'}</button>
        </div>
        {showBiz && (
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {textField('brand', 'ชื่อแบรนด์ / บริษัท', 'เช่น บริษัท ABC', true)}
            {textField('businessType', 'ประเภทธุรกิจ', 'เช่น ร้านกาแฟ, คลินิกทำฟัน', true)}
          </div>
        )}
      </div>

      <Fold title="ตัวเลือกเพิ่มเติม" note="เว้นว่างได้ AI คิดให้">
        {textField('mainProduct', 'สินค้า / บริการหลัก', 'เช่น อเมริกาโน่, จัดฟันใส')}
        {textField('targetAudience', 'กลุ่มลูกค้า', 'เว้นว่างให้ AI คิดให้')}
        {textField('additionalInfo', 'จุดเด่น / พื้นที่บริการ / โปรโมชัน', 'เช่น ส่งฟรีทั่วกรุงเทพ, เปิดมา 10 ปี', false, true)}
      </Fold>
    </div>
  );

  const errorBar = error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>;

  const header = (title: React.ReactNode, hint: React.ReactNode, children?: React.ReactNode) => (
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 items-center gap-4">
        <Mascot pose="think" className="size-20 shrink-0 sm:size-28" />
        <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-slate-500"><span className="font-semibold text-slate-700">{active.name}</span></p>
        <h1 className="mt-1 text-2xl font-bold text-[#10231B]">{title}</h1>
        <p className="mt-1 text-sm text-slate-600">{hint}</p>
      </div>
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </header>
  );

  const statusOf = (p: TopicalMapProject): PlanStatus => (isGenerating && p.id === selectedProjectId ? 'generating' : hasMapText(p.result_text) ? 'ready' : 'draft');

  const openPlan = (id: string) => { setRelated([]); setFromKeywords(0); handleProjectSelect(id); setTab('map'); setView('plan'); };
  const newPlan = () => { handleProjectSelect('new'); setShowBiz(false); setRelated([]); setFromKeywords(0); setView('create'); };

  /* ================= หน้า 1: เลือก plan ================= */
  const renderChooser = () => {
    const q = listQ.trim().toLowerCase();
    const match = (p: TopicalMapProject) => (filter === 'all' || statusOf(p) === filter) && `${p.project_name} ${p.keyword}`.toLowerCase().includes(q);
    const card = (p: TopicalMapProject, filed: boolean) => {
      const st = statusOf(p);
      const topics = st === 'ready' ? parseTitles(parseSteps(p.result_text || '').find(s => s.id === 'STEP_6')?.content || '').length : 0;
      return (
        <li key={p.id} className={`${panel} flex min-h-48 flex-col p-5 transition-shadow hover:shadow-md`}>
          <div className="flex items-start gap-2">
            <button type="button" onClick={() => openPlan(p.id)} disabled={isGenerating} className="min-w-0 flex-1 rounded-lg text-left focus-visible:outline-2 focus-visible:outline-emerald-600">
              <span className="block truncate text-base font-bold text-[#10231B]">{p.project_name}</span>
              <span className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-slate-500"><Search className="size-3.5 shrink-0" />{p.keyword}</span>
            </button>
            <Menu labelText={`ตัวเลือกของ ${p.project_name}`} items={[
              ...(!filed ? [{ icon: <FolderInput className="size-4" />, text: 'ย้ายเข้าโปรเจ็กต์นี้', onClick: () => attachMap(p.id) }] : []),
              { icon: <Copy className="size-4" />, text: 'ทำสำเนา', onClick: () => handleCopy(p.id) },
              { icon: <Trash2 className="size-4" />, text: 'ลบ plan', onClick: () => handleDeleteProject(p.id), danger: true },
            ]} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2"><Chip s={st} />{!filed && <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900 ring-1 ring-amber-200">ยังไม่อยู่ในโปรเจ็กต์</span>}</div>
          <div className="mt-auto pt-5">
            {st === 'draft'
              ? <p className="text-sm text-slate-500">ยังไม่ได้สร้างผัง เปิดเพื่อสร้างต่อ</p>
              : topics > 0 && <p className="text-sm text-slate-600"><b className="text-base text-slate-900">{topics}</b> ชื่อบทความในแผน</p>}
            <div className="mt-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-xs text-slate-500"><Clock className="size-3" />แก้ล่าสุด {dateTh(p.updated_at || p.created_at)}</span>
              <button type="button" onClick={() => openPlan(p.id)} disabled={isGenerating} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-600">เปิด <ArrowRight className="size-3.5" /></button>
            </div>
          </div>
        </li>
      );
    };
    const shown = plansHere.filter(match);
    const shownUnfiled = unfiled.filter(match);
    return (
      <div className="grid gap-6">
        {header('Topical Map', `เลือก plan ที่จะทำต่อ หรือสร้าง plan ใหม่ให้ AI วางหัวข้อบทความของโปรเจ็กต์ ${active.name}`)}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-56 flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input aria-label="ค้นหา plan" value={listQ} onChange={e => setListQ(e.target.value)} placeholder="ค้นหาชื่อ plan หรือคีย์เวิร์ด" className={`${field} !h-10 pl-9`} />
          </div>
          <div className={segment} role="group" aria-label="กรองตามสถานะ">
            {([['all', 'ทั้งหมด'], ['ready', 'พร้อมใช้'], ['draft', 'ร่าง']] as const).map(([k, t]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={segmentItem(filter === k)}>{t}</button>)}
          </div>
          <p className="ml-auto text-sm text-slate-500">{plansHere.length} plan ในโปรเจ็กต์นี้</p>
        </div>

        <Paged items={shown} resetKey={`${listQ}|${filter}`} pagerClass="!px-0 !py-0">{rows => (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          <li>
            <button type="button" onClick={newPlan} disabled={isGenerating} className="flex h-full min-h-48 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-emerald-300 bg-[#E6F4EE]/50 p-6 text-center transition-colors hover:border-emerald-500 hover:bg-[#E6F4EE] focus-visible:outline-2 focus-visible:outline-emerald-600">
              <Mascot pose="chat" className="h-28" />
              <b className="text-base text-[#10231B]">สร้าง plan ใหม่</b>
              <span className="max-w-56 text-sm text-slate-600">ใส่คีย์เวิร์ดหลักคำเดียว ที่เหลือเติมจากข้อมูลธุรกิจให้แล้ว</span>
            </button>
          </li>
          {rows.map(p => card(p, true))}
        </ul>
        )}</Paged>
        {plansHere.length > 0 && shown.length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">ไม่พบ plan ที่ตรงกับคำค้น ลองล้างคำค้นหรือสร้าง plan ใหม่</p>}

        {unfiled.length > 0 && (
          <section aria-label="plan ที่ยังไม่ได้จัดเข้าโปรเจ็กต์">
            <h2 className="mb-1 text-sm font-bold text-slate-800">ยังไม่ได้จัดเข้าโปรเจ็กต์ ({unfiled.length})</h2>
            <p className="mb-3 text-sm text-slate-500">แผนเก่าที่ยังไม่ผูกกับโปรเจ็กต์ใด กด ⋯ แล้วเลือก “ย้ายเข้าโปรเจ็กต์นี้”</p>
            <Paged items={shownUnfiled} resetKey={`${listQ}|${filter}`} pagerClass="!px-0">{rows => <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{rows.map(p => card(p, false))}</ul>}</Paged>
          </section>
        )}

        {brandFacts?.length === 0 && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-200 pt-4 text-sm text-slate-500" role="status">
            <Lightbulb className="size-4 text-amber-500" />โปรเจ็กต์นี้ยังไม่มีข้อมูลแบรนด์ ใส่ก่อนวางแผน คีย์เวิร์ดจะตรงกับสินค้า ราคา และจุดแข็งของคุณ
            <Link to="/knowledge" className="font-semibold text-emerald-800 underline underline-offset-4">ไปใส่ข้อมูลแบรนด์</Link>
          </p>
        )}
      </div>
    );
  };

  /* ================= หน้า 2: สร้าง plan ================= */
  const renderCreate = () => (
    <div className="grid gap-6">
      <button type="button" onClick={() => setView('choose')} className="inline-flex w-fit items-center gap-1.5 rounded-lg text-sm font-semibold text-slate-600 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-emerald-600"><ArrowLeft className="size-4" />กลับไปเลือก plan</button>
      {header('สร้าง plan ใหม่', 'ใส่ชื่อกับคีย์เวิร์ดหลักก็เริ่มได้ ข้อมูลธุรกิจเติมจากโปรเจ็กต์นี้ให้แล้ว')}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className={`${panel} p-6`} aria-label="รายละเอียด plan">{planForm}</section>
        <aside className={`${panel} p-5 lg:sticky lg:top-6`} aria-label="สรุป plan">
          <div className="flex items-center gap-3"><Mascot pose="think" className="h-14" /><div><h2 className="font-bold text-slate-900">AI จะสร้างให้</h2><p className="text-sm text-slate-500">ใช้เวลาประมาณ 1-2 นาที</p></div></div>
          <ul className="mt-4 grid gap-2 text-sm text-slate-700">
            {['ผังหัวข้อ 6 กลุ่มตามสิ่งที่คนค้นต้องการ', 'ชื่อบทความแนะนำของแต่ละคำ', 'บรีฟเนื้อหาบทความแม่และลูก'].map(t => <li key={t} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />{t}</li>)}
          </ul>
          <dl className="mt-4 grid gap-2 rounded-xl bg-slate-50 p-3 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-slate-500">โปรเจ็กต์</dt><dd className="truncate font-medium text-slate-800">{active.name}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-500">ธุรกิจ</dt><dd className="truncate font-medium text-slate-800">{formData.brand || '-'}</dd></div>
          </dl>
          <p className="mt-4 text-sm text-slate-600" role="status">{missing.length ? <>เหลือ <b>{missing.join(', ')}</b></> : <b className="text-emerald-700">ครบแล้ว พร้อมสร้างผัง</b>}</p>
          {errorBar && <div className="mt-3">{errorBar}</div>}
          <button type="button" disabled={missing.length > 0 || isGenerating} onClick={handleGenerate} className={`${primary} mt-3 w-full`}><Sparkles className="size-4" />สร้าง plan และผัง</button>
          <button type="button" disabled={!formData.projectName.trim() || isSaving || isGenerating} onClick={async () => { const id = await handleSaveProject(''); if (id) { setTab('map'); setView('plan'); toast('บันทึกเป็นร่างแล้ว'); } }} className={`${quiet} mt-2 w-full`}>
            {isSaving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}บันทึกเป็นร่างไว้ก่อน
          </button>
        </aside>
      </div>
    </div>
  );

  /* ================= หน้า 3: พื้นที่ทำงานของ plan ================= */
  const planStatus: PlanStatus = isGenerating ? 'generating' : hasMapText(result) ? 'ready' : 'draft';
  const hasMap = planStatus === 'ready';
  const showPanel = tab === 'map' && !!mindMap;
  const doneSteps = parsedSections.filter(s => s.content).length;

  const renderSidePanel = () => (
    <aside className={`${panel} flex min-h-0 flex-col`} aria-label="รายละเอียดข้างผัง">
      <div className="flex items-center gap-2 border-b border-slate-100 p-4">
        <h2 className="flex-1 text-base font-bold text-[#10231B]">กลุ่มในผัง</h2>
        <button type="button" onClick={() => setPanelOpen(false)} aria-label="ซ่อนแผงข้าง" className={`${quiet} !h-8 !w-8 !px-0`}><PanelRightClose className="size-4" /></button>
      </div>
      <div className="grid min-h-0 flex-1 content-start gap-5 overflow-y-auto p-4 text-sm">
        {mindMap && (
          <ul className="grid gap-1.5">
            {mindMap.branches.map(b => (
              <li key={b.label} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-slate-800">{b.label}<span className="ml-1.5 text-xs text-slate-400">{b.leaves.length} คำ</span></span>
                {space && !isGenerating && b.leaves.length > 0 && (
                  <button type="button" onClick={() => setBranch({ label: b.label, items: branchPlan(b.leaves) })}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-emerald-800 hover:bg-[#E6F4EE] focus-visible:outline-2 focus-visible:outline-emerald-600">
                    <CalendarClock className="size-3.5" />ตั้งเวลาเขียนกิ่งนี้
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500"><Lightbulb className="size-3.5 text-amber-500" />ไอเดียเพิ่มจาก Google</p>
          {loadingSuggestions
            ? <p className="flex items-center gap-2 text-xs text-slate-500" role="status"><Loader2 className="size-3.5 animate-spin" />กำลังดึงคำค้นจาก Google…</p>
            : suggestError
              ? <p className="text-xs text-red-600">{suggestError} <button type="button" onClick={() => loadSuggestions(formData.keyword)} className="font-semibold underline">ลองใหม่</button></p>
              : suggestions.length > 0
                ? <div className="flex flex-wrap gap-1.5">{suggestions.slice(0, 12).map(s => <span key={s.keyword} className="rounded-full bg-white px-2.5 py-1 text-xs text-slate-700 ring-1 ring-slate-200">{s.keyword}</span>)}</div>
                : <button type="button" onClick={() => loadSuggestions(formData.keyword)} disabled={!formData.keyword.trim()} className="text-xs font-semibold text-emerald-800 underline disabled:opacity-50">ดึงคำค้นจาก Google</button>}
          {suggestions.length > 0 && <button type="button" onClick={() => setTab('list')} className="mt-2.5 text-xs font-semibold text-emerald-800 underline">เลือกส่งไปสร้างบทความ</button>}
        </div>
        <p className="text-xs leading-relaxed text-slate-500">กด + ที่คำในผังเพื่อเพิ่มเข้าโปรเจ็กต์ หรือกดป้าย “ชื่อ” เพื่อดูชื่อบทความแนะนำ · ลากเพื่อเลื่อน ใช้สองนิ้วหรือล้อเมาส์เพื่อซูม</p>
      </div>
    </aside>
  );

  const renderMapTab = () => {
    if (isGenerating && !mindMap) {
      return (
        <section className={`${panel} grid place-items-center p-10`} aria-live="polite">
          <div className="w-full max-w-md text-center">
            <Mascot pose="think" className="mx-auto h-24" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">AI กำลังวางแผนหัวข้อ</h2>
            <p className="text-sm text-slate-500">{doneSteps}/{STEP_ORDER.length} ขั้นตอน · ระบบบันทึกให้เองเมื่อเสร็จ</p>
            <ol className="mt-5 grid gap-2 text-left text-sm">
              {STEP_ORDER.map((id, i) => {
                const seen = parsedSections.findIndex(s => s.id === id);
                const finished = seen >= 0 && seen < parsedSections.length - 1;
                const current = seen >= 0 && seen === parsedSections.length - 1;
                return (
                  <li key={id} className={`flex items-center gap-2.5 ${finished ? 'text-slate-700' : current ? 'font-semibold text-slate-900' : 'text-slate-400'}`}>
                    {finished ? <Check className="size-4 text-emerald-600" /> : current || (seen < 0 && i === parsedSections.length) ? <Loader2 className="size-4 animate-spin text-emerald-600" /> : <span className="size-4 rounded-full border border-slate-300" />}{STEP_TITLE[id]}
                  </li>
                );
              })}
            </ol>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#0B8A62] transition-all duration-700 motion-reduce:transition-none" style={{ width: `${(doneSteps / STEP_ORDER.length) * 100}%` }} /></div>
          </div>
        </section>
      );
    }
    if (mindMap) {
      return (
        <div className={`grid gap-4 ${panelOpen ? 'lg:grid-cols-[minmax(0,1fr)_320px]' : ''}`}>
          <div className={`${panel} min-w-0 overflow-hidden p-3`}>
            <TopicalMindMap map={mindMap} titles={titles} queued={queued} onAdd={space && !isGenerating ? sendToCampaign : undefined}
              onSchedule={space && !isGenerating ? (lbl, items) => setBranch({ label: lbl, items }) : undefined} />
          </div>
          {panelOpen && <div className="lg:sticky lg:top-4 lg:max-h-[calc(100vh-8rem)]">{renderSidePanel()}</div>}
        </div>
      );
    }
    if (mindmapStep?.content) {
      return (
        <section className={`${panel} overflow-x-auto p-6`}>
          <div className="prose prose-slate w-full max-w-none">
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={MarkdownComponents as any}>{mindmapStep.content}</ReactMarkdown>
          </div>
        </section>
      );
    }
    return (
      <section className={`${panel} grid place-items-center p-10 text-center`}>
        <div className="max-w-md">
          <Mascot pose="checklist" className="mx-auto h-24" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">plan นี้ยังไม่มีผังหัวข้อ</h2>
          <p className="mt-1 text-sm text-slate-600">ตรวจคีย์เวิร์ด “{formData.keyword}” ในแท็บตั้งค่า แล้วให้ AI สร้างผัง</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" className={primary} disabled={missing.length > 0} onClick={handleGenerate}><Sparkles className="size-4" />สร้างผังหัวข้อ</button>
            <button type="button" className={quiet} onClick={() => setTab('settings')}><Settings className="size-4" />ดูตั้งค่า</button>
          </div>
        </div>
      </section>
    );
  };

  const renderSettingsTab = () => (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className={`${panel} p-6`} aria-label="ตั้งค่า plan">
        <h2 className="mb-5 text-base font-bold text-slate-900">ข้อมูลของ plan</h2>
        {planForm}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-sm text-slate-500">เปลี่ยนคีย์เวิร์ดแล้ว ต้องสร้างผังใหม่ ผังเดิมจะถูกแทนที่</p>
          <div className="flex gap-2">
            <button type="button" onClick={async () => { const id = await handleSaveProject(); if (id) toast('บันทึกแล้ว'); }} disabled={isGenerating || isSaving || !formData.projectName.trim()} className={quiet}>
              {isSaving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}บันทึก
            </button>
            <button type="button" onClick={regenerate} disabled={isGenerating || missing.length > 0} className={quiet}><RotateCcw className="size-4" />สร้างผังใหม่</button>
          </div>
        </div>
        {errorBar && <div className="mt-4">{errorBar}</div>}
      </section>
      <div className="grid gap-4">
        <section className={`${panel} p-5`} aria-label="ผลวิเคราะห์">
          <h2 className="text-base font-bold text-slate-900">ผลวิเคราะห์ของ AI</h2>
          <p className="mb-3 text-sm text-slate-500">ดูเหตุผลเบื้องหลังผัง ไม่ต้องอ่านก็ใช้งานได้</p>
          {textSteps.length === 0
            ? <p className="text-sm text-slate-500">{isGenerating ? 'กำลังวิเคราะห์…' : 'ยังไม่มีผลวิเคราะห์'}</p>
            : textSteps.map(step => (
              <Fold key={step.id} title={step.title}>
                <div className="prose prose-sm prose-slate max-w-none prose-p:leading-relaxed prose-li:my-0.5">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{step.content || '*กำลังโหลดข้อมูล...*'}</ReactMarkdown>
                </div>
              </Fold>
            ))}
        </section>
        {selectedProjectId !== 'new' && (
          <section className="rounded-2xl border border-red-100 bg-white p-5">
            <h2 className="text-sm font-bold text-slate-900">ลบ plan นี้</h2>
            <p className="mt-1 text-sm text-slate-500">ผังและชื่อบทความจะหายไป บทความที่เขียนแล้วไม่ถูกลบ</p>
            <button type="button" onClick={() => handleDeleteProject()} disabled={isGenerating} className={`${quiet} mt-3 !border-red-200 !text-red-700 hover:!bg-red-50`}><Trash2 className="size-4" />ลบ plan</button>
          </section>
        )}
      </div>
    </div>
  );

  const renderWorkspace = () => {
    const tabs: { k: Tab; t: string; icon: React.ReactNode }[] = [
      { k: 'map', t: 'ผัง', icon: <Network className="size-4" /> },
      { k: 'list', t: 'รายการ', icon: <List className="size-4" /> },
      { k: 'settings', t: 'ตั้งค่า', icon: <Settings className="size-4" /> },
    ];
    return (
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <button type="button" onClick={() => setView('choose')} disabled={isGenerating} className={`${quiet} !h-9`}><ArrowLeft className="size-4" />Plan ทั้งหมด</button>
          <Mascot pose="checklist" className="hidden size-20 shrink-0 sm:block" />
          <div className="min-w-0 flex-1">
            <h1 className="flex flex-wrap items-center gap-2 text-xl font-bold text-[#10231B]"><span className="truncate">{formData.projectName || 'plan ใหม่'}</span><Chip s={planStatus} /></h1>
            <p className="truncate text-sm text-slate-500">{active.name} · คีย์เวิร์ดหลัก “{formData.keyword}”{hasMap && titles.length > 0 && <> · {titles.length} ชื่อบทความในแผน</>}</p>
          </div>
          <div className="flex items-center gap-2">
            {hasMap && space && tab !== 'list' && <button type="button" onClick={() => setTab('list')} disabled={isGenerating} className={primary}><Send className="size-4" />ส่งไปสร้างบทความ</button>}
            <Menu items={[
              { icon: <Save className="size-4" />, text: 'บันทึก plan', onClick: async () => { const id = await handleSaveProject(); if (id) toast('บันทึกแล้ว'); } },
              ...(selectedProjectId !== 'new' ? [{ icon: <Copy className="size-4" />, text: 'ทำสำเนา plan', onClick: () => handleCopy(selectedProjectId) }] : []),
              ...(isUnfiledSelected ? [{ icon: <FolderInput className="size-4" />, text: 'ย้ายเข้าโปรเจ็กต์นี้', onClick: () => attachMap(selectedProjectId) }] : []),
              ...(!isGenerating ? [{ icon: <RotateCcw className="size-4" />, text: 'สร้างผังใหม่', onClick: regenerate }] : []),
              ...(selectedProjectId !== 'new' && !isGenerating ? [{ icon: <Trash2 className="size-4" />, text: 'ลบ plan', onClick: () => handleDeleteProject(), danger: true }] : []),
            ]} />
          </div>
        </div>

        {brandFacts?.length === 0 && (
          <p className="flex flex-wrap items-center gap-2 rounded-xl border border-[#F2A93B] bg-amber-50 px-4 py-2.5 text-sm text-amber-900" role="status">
            <b>โปรเจ็กต์นี้ยังไม่มีข้อมูลแบรนด์</b> คีย์เวิร์ดจะตรงกับสินค้าและจุดแข็งของคุณมากขึ้นถ้าใส่ก่อนวางแผน
            <Link to="/knowledge" className="ml-auto font-semibold underline">ไปใส่ข้อมูลแบรนด์</Link>
          </p>
        )}
        {tab !== 'settings' && errorBar}

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
          <div role="tablist" aria-label="มุมมอง" className="flex gap-1">
            {tabs.map(t => (
              <button key={t.k} type="button" role="tab" aria-selected={tab === t.k} onClick={() => setTab(t.k)}
                className={`-mb-px inline-flex h-10 items-center gap-2 border-b-2 px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-emerald-600 ${tab === t.k ? 'border-[#0B8A62] text-emerald-800' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{t.icon}{t.t}</button>
            ))}
          </div>
          {showPanel && !panelOpen && <button type="button" onClick={() => setPanelOpen(true)} className={`${quiet} !h-8 mb-1`}><PanelRightOpen className="size-4" />แสดงรายละเอียด</button>}
        </div>

        {tab === 'map' && renderMapTab()}
        {tab === 'list' && (isGenerating
          ? <p className="flex items-center gap-2 rounded-2xl bg-white p-6 text-sm text-slate-500" role="status"><Loader2 className="size-4 animate-spin" />กำลังสร้างผัง รายการจะพร้อมเมื่อเสร็จ</p>
          : (result || suggestions.length > 0)
            ? <SendToCampaign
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
            : <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">ยังไม่มีรายการ สร้างผังก่อน แล้วเลือกหัวข้อไปสร้างบทความได้ที่นี่</p>)}
        {tab === 'settings' && renderSettingsTab()}
      </div>
    );
  };

  return (
    <AppLayout>
      <div className="relative z-10 flex w-full flex-col gap-6">
        {space && <ScheduleBranch branch={branch} workspaceId={space.workspaceId} campaignId={space.campaignId} onClose={() => setBranch(null)} />}
        {view === 'choose' && renderChooser()}
        {view === 'create' && renderCreate()}
        {view === 'plan' && renderWorkspace()}
        {notice && <p role="status" className="max-md:!bottom-20 fixed bottom-5 left-1/2 z-40 -translate-x-1/2 rounded-xl bg-[#0C2A1E] px-4 py-2.5 text-sm font-medium text-white shadow-lg">{notice}</p>}
      </div>
    </AppLayout>
  );
}
