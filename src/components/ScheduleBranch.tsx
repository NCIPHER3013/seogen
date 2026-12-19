// ตั้งเวลาเขียนทั้งกิ่งของ Topical Map โดยส่งเข้าคิว Autoblog
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { listSites, type Site } from '@/lib/wordpress';
import { addJobs, bkkDate, fromBkk, MODE_LABEL, type Mode } from '@/lib/autoblog';
import type { PlanItem } from '@/lib/topicalCampaign';
import { field, label, primary, quiet } from '@/lib/ui';
import { useProjectState } from '@/lib/project';

export default function ScheduleBranch({ branch, workspaceId, campaignId, onClose }: {
  branch: { label: string; items: PlanItem[] } | null;
  workspaceId: string;
  campaignId: string;
  onClose: () => void;
}) {
  const [sites, setSites] = useState<Site[]>([]);
  const [siteId, setSiteId] = useState(useProjectState()?.project?.site_id || '');
  const [mode, setMode] = useState<Mode>('review');
  const [date, setDate] = useState(() => bkkDate(Date.now() + 86400000));
  const [time, setTime] = useState('09:00');
  const [everyDays, setEveryDays] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  useEffect(() => {
    if (!branch) return;
    setError('');
    setDone('');
    listSites(workspaceId).then(setSites).catch(() => setSites([]));
  }, [branch, workspaceId]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { added, warnings } = await addJobs({
        workspaceId, campaignId, siteId: siteId || null, mode, items: branch!.items, runAt: fromBkk(date, time), everyDays,
      });
      setDone(`ตั้งเวลาแล้ว ${added} บทความ${warnings.length ? ` · คำที่อาจชนกับบทความเดิม: ${warnings.join(', ')}` : ''}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={!!branch} onOpenChange={open => !open && onClose()}>
      <DialogContent className="max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle>ตั้งเวลาเขียนกิ่ง “{branch?.label}”</DialogTitle>
          <DialogDescription>{branch?.items.length} บทความ เรียงตามลำดับในผัง</DialogDescription>
        </DialogHeader>

        {done ? (
          <div className="space-y-3">
            <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900" role="status">{done}</p>
            <div className="flex justify-end gap-2">
              <button type="button" className={quiet} onClick={onClose}>ปิด</button>
              <Link to="/autoblog" className={primary}>ดูปฏิทินใน Autoblog</Link>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <label className={label}>วันเริ่ม
                <input type="date" required min={bkkDate(Date.now())} className={`${field} mt-1 font-normal`} value={date} onChange={e => setDate(e.target.value)} />
              </label>
              <label className={label}>เวลา
                <input type="time" required className={`${field} mt-1 font-normal`} value={time} onChange={e => setTime(e.target.value)} />
              </label>
            </div>
            <label className={label}>เว้นระยะ
              <select className={`${field} mt-1 font-normal`} value={everyDays} onChange={e => setEveryDays(Number(e.target.value))}>
                <option value={1}>วันละ 1 บทความ</option>
                <option value={2}>ทุก 2 วัน</option>
                <option value={3}>ทุก 3 วัน</option>
                <option value={7}>สัปดาห์ละ 1 บทความ</option>
              </select>
            </label>
            <label className={label}>เมื่อเขียนเสร็จ
              <select className={`${field} mt-1 font-normal`} value={mode} onChange={e => setMode(e.target.value as Mode)}>
                {(Object.keys(MODE_LABEL) as Mode[]).map(m => <option key={m} value={m}>{MODE_LABEL[m]}</option>)}
              </select>
            </label>
            <label className={label}>เว็บไซต์
              <select className={`${field} mt-1 font-normal`} value={siteId} required={mode !== 'review'} onChange={e => setSiteId(e.target.value)}>
                <option value="">{mode === 'review' ? 'ยังไม่ส่งขึ้นเว็บ' : 'เลือกเว็บไซต์'}</option>
                {sites.map(s => <option key={s.id} value={s.id}>{s.name || s.url}</option>)}
              </select>
            </label>
            {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className={quiet} onClick={onClose}>ยกเลิก</button>
              <button type="submit" className={primary} disabled={busy}>{busy ? 'กำลังตั้งเวลา…' : 'ตั้งเวลา'}</button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
