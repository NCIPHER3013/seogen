// โปรเจ็กต์ที่กำลังทำ: ทุกหน้าใช้ค่าจากที่นี่ที่เดียว ข้อมูลไม่ปนข้ามโปรเจ็กต์
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { supabase, currentUser } from './supabase';
import { activeProjectKey, loadWorkspace, type Project } from './campaignSync';

export interface ProjectState {
  userId: string;
  workspaceId: string;
  /** เฉพาะโปรเจ็กต์ที่ผู้ใช้สร้างแล้ว */
  projects: Project[];
  project: Project | null;
  /** แถวว่างที่ฐานข้อมูลสร้างให้ตอนสมัคร ใช้ตอนผู้ใช้สร้างโปรเจ็กต์แรก */
  placeholder: Project | null;
  busy: string;
  setBusy: (note: string) => void;
  select: (id: string) => void;
  reload: (selectId?: string) => Promise<void>;
}

const Context = createContext<ProjectState | null>(null);
/** หน้าที่อยู่นอกโปรเจ็กต์ (แอดมิน) จะได้ null */
export const useProjectState = () => useContext(Context);
export function useProject() {
  const state = useContext(Context);
  if (!state?.project) throw new Error('useProject ใช้ได้เฉพาะหน้าที่อยู่ในโปรเจ็กต์');
  return state as ProjectState & { project: Project };
}

/** ของเก่าที่ยังไม่ผูกโปรเจ็กต์ ให้อยู่ในโปรเจ็กต์แรกของบัญชี */
/** ลิงก์ Webhook ของโปรเจ็กต์ (ค่าเก่าที่ไม่แยกโปรเจ็กต์เป็นของโปรเจ็กต์แรก) */
export const webhookKey = (project: Project) => `webhook_url_${project.id}`;
export const readWebhook = (project: Project) =>
  localStorage.getItem(webhookKey(project)) ?? (project.is_default ? localStorage.getItem('webhook_url') : null) ?? '';

export const inProject = (campaignId: string | null | undefined, project: Project) =>
  campaignId === project.id || (!campaignId && project.is_default);

// แถว "โปรเจ็กต์แรก" ที่ยังไม่มีอะไรเลย = ผู้ใช้ยังไม่ได้สร้างโปรเจ็กต์
async function isUntouched(project: Project, userId: string, workspaceId: string) {
  const s = project.settings || {};
  if (!project.is_default || project.name !== 'โปรเจ็กต์แรก' || s.brand || s.businessType) return false;
  // เคยเจอข้อมูลแล้ว ไม่ต้องนับใหม่ทุกครั้งที่เปิดเว็บ
  const usedKey = `project_used_${project.id}`;
  if (localStorage.getItem(usedKey)) return false;
  const head = { count: 'exact' as const, head: true };
  const found = await Promise.all([
    supabase.from('articles').select('id', head).eq('user_id', userId),
    supabase.from('keywords').select('id', head).eq('campaign_id', project.id),
    supabase.from('knowledge_items').select('id', head).eq('workspace_id', workspaceId),
  ]);
  if (found.some(r => r.count)) localStorage.setItem(usedKey, '1');
  return found.every(r => !r.error && !r.count);
}

async function load(userId: string) {
  const { workspaceId, projects } = await loadWorkspace();
  const empty = (await Promise.all(projects.map(p => isUntouched(p, userId, workspaceId)))).indexOf(true);
  const placeholder = empty >= 0 ? projects[empty] : null;
  return { userId, workspaceId, placeholder, projects: projects.filter(p => p !== placeholder) };
}

const Center = ({ children }: { children: React.ReactNode }) =>
  <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F5F8F6] p-6 text-center text-sm text-slate-600">{children}</div>;

export function ProjectProvider() {
  const navigate = useNavigate();
  // navigate เปลี่ยนตัวทุกครั้งที่เปลี่ยนหน้า เก็บใน ref ไม่ให้โหลดโปรเจ็กต์ซ้ำ
  const go = useRef(navigate);
  go.current = navigate;
  const { pathname } = useLocation();
  const [data, setData] = useState<Awaited<ReturnType<typeof load>> | null>(null);
  const [activeId, setActiveId] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const reload = useCallback(async (selectId?: string) => {
    setError('');
    try {
      const { data: { user } } = await currentUser();
      if (!user) return go.current('/login', { replace: true });
      if (selectId) localStorage.setItem(activeProjectKey(user.id), selectId);
      const next = await load(user.id);
      setData(next);
      setActiveId(selectId || localStorage.getItem(activeProjectKey(user.id)) || '');
    } catch (e) {
      console.warn('[Project]', e);
      setError('เชื่อมต่อฐานข้อมูลไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง');
    }
  }, []);

  useEffect(() => {
    reload();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(event => {
      if (event !== 'SIGNED_OUT') return;
      // ข้อมูลที่ไม่ได้แยกบัญชี ต้องไม่ค้างให้คนถัดไปที่ใช้เครื่องนี้เห็น
      ['campaign_inputs', 'campaign_config_generatedArticles', 'generatedArticles', 'webhook_url', 'report_brand', 'report_agency']
        .forEach(key => localStorage.removeItem(key));
      go.current('/', { replace: true });
    });
    return () => subscription.unsubscribe();
  }, [reload]);

  if (error) {
    return <Center><p role="alert">{error}</p><button type="button" className="font-semibold text-emerald-700 underline" onClick={() => reload()}>ลองใหม่</button></Center>;
  }
  if (!data) return <Center><Loader2 className="size-6 animate-spin" aria-label="กำลังโหลด" /></Center>;

  const project = data.projects.find(p => p.id === activeId) || data.projects.find(p => p.is_default) || data.projects[0] || null;
  if (!project && pathname !== '/projects/new') return <Navigate to="/projects/new" replace />;

  const value: ProjectState = {
    ...data, project, busy, setBusy, reload,
    select: id => {
      localStorage.setItem(activeProjectKey(data.userId), id);
      setActiveId(id);
      if (pathname.startsWith('/article/')) navigate('/articles');
    },
  };
  return (
    <Context.Provider value={value}>
      {/* สลับโปรเจ็กต์ = เริ่มหน้าใหม่ ไม่ให้ข้อมูลเก่าค้าง */}
      <Outlet key={pathname === '/projects/new' ? 'new' : project?.id} />
    </Context.Provider>
  );
}
