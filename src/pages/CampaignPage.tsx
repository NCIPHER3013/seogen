// เตรียมข้อมูลโปรเจ็กต์จากฐานข้อมูลก่อนเปิดหน้าแคมเปญ และมีตัวสลับโปรเจ็กต์
import React, { useCallback, useEffect, useState } from 'react';
import Mascot from '@/components/Mascot';
import { CloudOff, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import AppLayout from '@/components/AppLayout';
import CampaignSetup from './CampaignSetup';
import ProjectBar from '@/components/ProjectBar';
import {
  activeProjectKey, createProject, listProjects, loadWorkspace, pullCampaign, updateProject, scopeFor,
  type CampaignContext, type Project,
} from '@/lib/campaignSync';

const TIMEOUT_MS = 8000;

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS)),
  ]);
}

type State =
  | { status: 'loading' }
  | { status: 'local' } // ต่อฐานข้อมูลไม่ได้ ใช้ข้อมูลในเครื่องเหมือนเดิม
  | { status: 'ready'; context: CampaignContext; projects: Project[] };

export default function CampaignPage() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const requestRef = React.useRef(0);

  const open = useCallback(async (projectId?: string) => {
    const request = ++requestRef.current;
    setState({ status: 'loading' });
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('not signed in'); // CampaignSetup จะพากลับหน้าแรกเอง

      const next = await withTimeout((async () => {
        const { workspaceId, projects } = await loadWorkspace();
        const wanted = projectId || localStorage.getItem(activeProjectKey(user.id));
        const project = projects.find(p => p.id === wanted) || projects.find(p => p.is_default) || projects[0];
        const context: CampaignContext = {
          userId: user.id, workspaceId, campaignId: project.id, scope: scopeFor(user.id, project),
        };
        await pullCampaign(context);
        localStorage.setItem(activeProjectKey(user.id), project.id);
        return { status: 'ready' as const, context, projects };
      })());

      if (request === requestRef.current) setState(next);
    } catch (e) {
      console.warn('[Campaign] ใช้ข้อมูลในเครื่อง:', e);
      if (request === requestRef.current) setState({ status: 'local' });
    }
  }, []);

  useEffect(() => { open(); }, [open]);

  if (state.status === 'loading') {
    return (
      <AppLayout>
        <div className="flex items-center justify-center gap-2 py-24 text-sm text-slate-500" role="status">
          <Loader2 className="size-5 animate-spin" /> กำลังโหลดโปรเจ็กต์…
        </div>
      </AppLayout>
    );
  }

  if (state.status === 'local') {
    return (
      <CampaignSetup
        key="local"
        projectBar={() => (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
            <CloudOff className="size-4 shrink-0" />
            <span>ยังเชื่อมฐานข้อมูลไม่ได้ ข้อมูลแคมเปญเก็บไว้ในเครื่องนี้เท่านั้น</span>
            <button type="button" onClick={() => open()} className="font-semibold underline underline-offset-2">ลองใหม่</button>
          </div>
        )}
      />
    );
  }

  const { context, projects } = state;
  return (
    <CampaignSetup
      key={context.campaignId}
      context={context}
      projectBar={(busy, syncFailed) => (
        <ProjectBar
          mascot="checklist"
          projects={projects}
          activeId={context.campaignId}
          busy={busy}
          syncFailed={syncFailed}
          onSelect={id => open(id)}
          onCreate={async (name, settings) => {
            const project = await createProject(context.workspaceId, name, settings);
            await open(project.id);
          }}
          onUpdate={async (name, settings) => {
            await updateProject(context.campaignId, name, settings);
            await open(context.campaignId);
          }}
        />
      )}
    />
  );
}
