// สร้างโปรเจ็กต์ (/projects/new) และตั้งค่าโปรเจ็กต์ (/project)
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2, LogOut, Trash2 } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import Mascot from '@/components/Mascot';
import { SetupSteps } from '@/components/ProjectFlow';
import { createProject, updateProject } from '@/lib/campaignSync';
import { loadAutoblog, removeJob, removeSchedule } from '@/lib/autoblog';
import { useProjectState } from '@/lib/project';
import { supabase } from '@/lib/supabase';
import { field, label, panel, primary, quiet } from '@/lib/ui';

const TONES = [['professional', 'ทางการ น่าเชื่อถือ'], ['conversational', 'เป็นกันเอง อ่านง่าย'], ['persuasive', 'เพื่อการขาย'], ['academic', 'วิชาการ'], ['friendly', 'อบอุ่น ให้คำแนะนำ'], ['funny', 'สนุก มีอารมณ์ขัน']];

export default function ProjectForm({ mode }: { mode: 'new' | 'edit' }) {
  const state = useProjectState()!;
  const navigate = useNavigate();
  const current = mode === 'edit' ? state.project : null;
  const s = current?.settings || {};
  const [form, setForm] = useState({
    name: current?.name || '', website: s.website || '', businessType: s.businessType || '', brand: s.brand || '',
    mainProduct: s.mainProduct || '', audience: s.audience || '', language: s.language || 'thai', tone: s.tone || 'professional',
  });
  const [confirmName, setConfirmName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(''); setSaved(false);
    try {
      const { name, website, ...rest } = form;
      const url = website.trim() && !/^https?:\/\//i.test(website.trim()) ? `https://${website.trim()}` : website.trim();
      const settings = { ...rest, website: url };
      let id = current?.id || state.placeholder?.id;
      if (id) await updateProject(id, name.trim(), settings);
      else id = (await createProject(state.workspaceId, name.trim(), settings)).id;
      if (mode === 'new') {
        await state.reload(id);
        navigate('/knowledge?setup=1');
      } else {
        await state.reload(id);
        setSaved(true);
      }
    } catch (err) {
      console.error('[Project] save failed', err);
      setError('บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!current) return;
    setBusy(true); setError('');
    try {
      // หยุดงานที่ตั้งเวลาไว้ก่อน ไม่งั้นเซิร์ฟเวอร์ยังเขียนต่อหลังโปรเจ็กต์หายไป
      const { jobs, blogs } = await loadAutoblog(state.workspaceId);
      for (const blog of blogs.filter(b => b.campaign_id === current.id)) await removeSchedule(blog.id);
      for (const job of jobs.filter(j => j.campaign_id === current.id && ['pending', 'failed'].includes(j.status))) await removeJob(job.id).catch(() => {});
      const { error } = await supabase.from('campaigns').delete().eq('id', current.id);
      if (error) throw error;
      await state.reload();
      navigate('/dashboard');
    } catch (err) {
      console.error('[Project] delete failed', err);
      setError('ลบไม่สำเร็จ ลองใหม่อีกครั้ง');
      setBusy(false);
    }
  };

  const input = (key: keyof typeof form, title: string, placeholder: string, required = false) => (
    <label className={label}>{title}{!required && <span className="font-normal text-slate-400"> (ไม่บังคับ)</span>}
      <input className={`${field} mt-1.5 font-normal`} required={required} maxLength={200} placeholder={placeholder}
        value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );

  const body = (
    <div className="mx-auto max-w-2xl space-y-5">
      {mode === 'new' && <SetupSteps current={0} />}
      <header className="flex items-center gap-4">
        <Mascot pose="rocket" className="size-20 shrink-0" />
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">{mode === 'new' ? (state.projects.length ? 'สร้างโปรเจ็กต์ใหม่' : 'สร้างโปรเจ็กต์แรกของคุณ') : 'ตั้งค่าโปรเจ็กต์'}</h1>
          <p className="text-sm text-slate-500">1 โปรเจ็กต์ = 1 ธุรกิจหรือ 1 เว็บไซต์ ข้อมูลของแต่ละโปรเจ็กต์แยกจากกัน</p>
        </div>
      </header>

      <form onSubmit={submit} className={`${panel} space-y-4 p-6`}>
        {input('name', 'ชื่อโปรเจ็กต์', 'เช่น เว็บร้านเลเซอร์ หรือชื่อลูกค้า', true)}
        {input('website', 'ที่อยู่เว็บไซต์', 'เช่น example.com')}
        <div className="grid gap-4 sm:grid-cols-2">
          {input('businessType', 'ประเภทธุรกิจ', 'เช่น ร้านยิงเลเซอร์', true)}
          {input('brand', 'ชื่อแบรนด์ / บริษัท', 'เช่น Thailasercoating')}
          {input('mainProduct', 'สินค้า / บริการหลัก', 'เช่น ยิงเลเซอร์โลโก้')}
          {input('audience', 'กลุ่มลูกค้า', 'เช่น โรงงาน ร้านของที่ระลึก')}
          <label className={label}>ภาษาของบทความ
            <select className={`${field} mt-1.5 font-normal`} value={form.language} onChange={e => setForm({ ...form, language: e.target.value })}>
              <option value="thai">ไทย</option><option value="english">อังกฤษ</option>
            </select>
          </label>
          <label className={label}>น้ำเสียง
            <select className={`${field} mt-1.5 font-normal`} value={form.tone} onChange={e => setForm({ ...form, tone: e.target.value })}>
              {TONES.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
          </label>
        </div>
        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
        {saved && <p className="text-sm text-emerald-700" role="status">บันทึกแล้ว</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {mode === 'new' && state.projects.length > 0 && <button type="button" className={quiet} onClick={() => navigate('/dashboard')}>ยกเลิก</button>}
          <button type="submit" className={primary} disabled={busy || !form.name.trim() || !form.businessType.trim()}>
            {busy && <Loader2 className="size-4 animate-spin" />} {mode === 'new' ? <>สร้างและไปต่อ <ArrowRight className="size-4" /></> : 'บันทึก'}
          </button>
        </div>
      </form>

      {current && !current.is_default && (
        <section className="rounded-2xl border border-red-200 bg-white p-6">
          <h2 className="font-semibold text-red-700">ลบโปรเจ็กต์</h2>
          <p className="mt-1 text-sm text-slate-600">ข้อมูลธุรกิจ คีย์เวิร์ด และตารางเวลาจะถูกลบถาวร ส่วนบทความจะย้ายไปโปรเจ็กต์แรกของคุณ</p>
          <label className="mt-3 block text-sm text-slate-700">พิมพ์ชื่อ “{current.name}” เพื่อยืนยัน
            <input className={`${field} mt-1.5`} value={confirmName} onChange={e => setConfirmName(e.target.value)} />
          </label>
          <button type="button" onClick={remove} disabled={busy || confirmName !== current.name} className={`${quiet} mt-3 !border-red-300 !text-red-700`}>
            <Trash2 className="size-4" /> ลบโปรเจ็กต์นี้
          </button>
        </section>
      )}
    </div>
  );

  // บัญชีใหม่ยังไม่มีโปรเจ็กต์ จึงยังไม่มีเมนูให้กด
  if (mode === 'new' && !state.project) {
    return (
      <main className="min-h-screen bg-[#F5F8F6] px-4 py-10">
        {body}
        <p className="mt-6 text-center">
          <button type="button" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900" onClick={() => supabase.auth.signOut()}>
            <LogOut className="size-4" /> ออกจากระบบ
          </button>
        </p>
      </main>
    );
  }
  return <AppLayout>{body}</AppLayout>;
}
