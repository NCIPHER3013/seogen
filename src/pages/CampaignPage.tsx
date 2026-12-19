// ห่อหน้าสร้างบทความ: ดึงคีย์เวิร์ดและการตั้งค่าของโปรเจ็กต์ที่เลือกก่อนเปิด
import React, { useCallback, useEffect, useState } from 'react';
import { CloudOff, Loader2 } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import PageHeader from '@/components/PageHeader';
import CampaignSetup from '@/pages/CampaignSetup';
import { pullCampaign, scopeFor, type CampaignContext } from '@/lib/campaignSync';
import { useProject } from '@/lib/project';

export default function CampaignPage() {
  const { userId, workspaceId, project } = useProject();
  const [context, setContext] = useState<CampaignContext | null>(null);
  const [failed, setFailed] = useState(false);

  const open = useCallback(async () => {
    setFailed(false);
    const next = { userId, workspaceId, campaignId: project.id, scope: scopeFor(userId, project) };
    try {
      await pullCampaign(next);
      setContext(next);
    } catch (e) {
      console.warn('[Campaign]', e);
      setFailed(true);
    }
  }, [userId, workspaceId, project.id]);

  useEffect(() => { open(); }, [open]);

  if (!context) {
    return (
      <AppLayout>
        {failed ? (
          <p className="flex flex-wrap items-center justify-center gap-2 py-24 text-sm text-amber-800" role="alert">
            <CloudOff className="size-4" /> โหลดคิวของโปรเจ็กต์ไม่สำเร็จ
            <button type="button" onClick={open} className="font-semibold underline">ลองใหม่</button>
          </p>
        ) : (
          <p className="flex items-center justify-center gap-2 py-24 text-sm text-slate-500" role="status">
            <Loader2 className="size-5 animate-spin" /> กำลังโหลดหน้าสร้างบทความ…
          </p>
        )}
      </AppLayout>
    );
  }

  return (
    <CampaignSetup
      context={context}
      projectBar={(busy, syncFailed) => (
        <PageHeader mascot="checklist" title="สร้างบทความ"
          hint={syncFailed ? 'บันทึกขึ้นคลาวด์ไม่สำเร็จ ข้อมูลยังอยู่ในเครื่องนี้' : busy ? 'กำลังเขียนอยู่ อย่าปิดหน้านี้' : `โปรเจ็กต์ ${project.name} · บันทึกอัตโนมัติ`} />
      )}
    />
  );
}
