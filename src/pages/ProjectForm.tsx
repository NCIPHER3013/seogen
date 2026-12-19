// สร้างโปรเจ็กต์ (/projects/new) และตั้งค่าโปรเจ็กต์ (/project)
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Briefcase, Check, FolderOpen, Globe, Languages, Loader2, LogOut, MessageCircle, Package, PenLine, Store, Tag, Trash2, Users } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import Mascot from '@/components/Mascot';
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

  // กรอบช่องกรอก: ชื่อช่องอยู่บน ไอคอนอยู่ในช่อง
  // ช่องจำเป็นช่องถัดไปที่ยังว่าง = จุดที่ให้ตามองก่อน กรอกครบแล้วย้ายไปที่ปุ่ม
  const next = !form.name.trim() ? 'name' : !form.businessType.trim() ? 'businessType' : null;
  const box = (title: string, Icon: typeof Globe, control: React.ReactNode, optional = false, here = false) => (
    <label className={`${label} !mb-0`}>{title}{optional && <span className="font-normal text-slate-400"> (ไม่บังคับ)</span>}
      {here && <span className="float-right rounded-full bg-[#F2A93B] px-2.5 py-0.5 text-xs font-bold text-[#10231B]">กรอกช่องนี้</span>}
      <span className="relative mt-1.5 block">
        <Icon className="pointer-events-none absolute left-3.5 top-1/2 size-4.5 -translate-y-1/2 text-[#0B8A62]" />
        {control}
      </span>
    </label>
  );
  const control = `${field} !h-12 !pl-11 font-normal`;
  const input = (key: keyof typeof form, title: string, Icon: typeof Globe, placeholder: string, required = false) => box(title, Icon,
    <input className={`${control} ${next === key ? 'look-here' : ''}`} required={required} maxLength={200} placeholder={placeholder}
      value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} />, !required, next === key);

  const group = (title: string, children: React.ReactNode) => (
    <fieldset className="grid gap-4 border-t border-slate-100 pt-6 first:border-0 first:pt-0 sm:grid-cols-2">
      <legend className="float-left w-full text-base font-bold text-[#10231B] sm:col-span-2">{title}</legend>
      {children}
    </fieldset>
  );

  const heading = mode === 'new' ? (state.projects.length ? 'สร้างโปรเจ็กต์ใหม่' : 'สร้างโปรเจ็กต์แรกของคุณ') : 'ตั้งค่าโปรเจ็กต์';
  const STEPS = [
    ['โปรเจ็กต์', 'ตั้งชื่อและบอกว่าทำธุรกิจอะไร', FolderOpen],
    ['ข้อมูลธุรกิจ', 'ให้ AI อ่านเว็บแล้วคุณตรวจ', Briefcase],
    ['เชื่อมเว็บ', 'ส่งบทความขึ้นเว็บได้ในคลิกเดียว', Globe],
  ] as const;

  const body = (
    <div className="space-y-5">
      <div className={`${panel} grid overflow-hidden !rounded-3xl fill-screen lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]`}>
        <header className="relative flex flex-col overflow-hidden bg-[#0C2A1E] p-6 text-white sm:p-10">
          <span aria-hidden className="absolute -right-24 -top-24 size-72 rounded-full bg-[#0B8A62]/30" />
          <Mascot pose={mode === 'new' ? 'rocket' : 'gear'} className="relative mb-4 h-28 self-start sm:h-36" />
          <h1 className="relative text-3xl font-bold leading-snug">{heading}</h1>
          <p className="relative mt-3 max-w-md text-emerald-100/85">1 โปรเจ็กต์คือ 1 ธุรกิจหรือ 1 เว็บไซต์ ข้อมูลของแต่ละโปรเจ็กต์แยกจากกัน</p>
          {mode === 'new' && (
            <ol className="relative my-8 hidden gap-3 sm:grid" aria-label="ขั้นตอนตั้งโปรเจ็กต์">
              {STEPS.map(([name, hint, Icon], i) => (
                <li key={name} aria-current={i === 0 ? 'step' : undefined} className={`flex items-center gap-3.5 rounded-2xl p-3 ${i === 0 ? 'bg-white text-[#10231B]' : 'border border-white/15'}`}>
                  <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${i === 0 ? 'bg-[#0B8A62] text-white' : 'bg-white/10 text-emerald-200'}`}><Icon className="size-5" /></span>
                  <span><b className="block">{i + 1}. {name}</b><span className={`block text-sm ${i === 0 ? 'text-slate-500' : 'text-emerald-100/70'}`}>{hint}</span></span>
                </li>
              ))}
            </ol>
          )}
          {mode === 'new' && !state.project && (
            <button type="button" className="relative mt-auto inline-flex cursor-pointer items-center gap-1.5 self-start pt-4 text-sm text-emerald-100/70 hover:text-white" onClick={() => supabase.auth.signOut()}>
              <LogOut className="size-4" /> ออกจากระบบ
            </button>
          )}
        </header>

        <form onSubmit={submit} className="flex flex-col justify-center gap-6 p-6 sm:p-10">
          {group('โปรเจ็กต์ของคุณ', <>
            {input('name', 'ชื่อโปรเจ็กต์', FolderOpen, 'เช่น เว็บร้านเลเซอร์ หรือชื่อลูกค้า', true)}
            {input('website', 'ที่อยู่เว็บไซต์', Globe, 'เช่น example.com')}
          </>)}
          {group('ธุรกิจ', <>
            {input('businessType', 'ประเภทธุรกิจ', Store, 'เช่น ร้านยิงเลเซอร์', true)}
            {input('brand', 'ชื่อแบรนด์ / บริษัท', Tag, 'เช่น Thailasercoating')}
            {input('mainProduct', 'สินค้า / บริการหลัก', Package, 'เช่น ยิงเลเซอร์โลโก้')}
            {input('audience', 'กลุ่มลูกค้า', Users, 'เช่น โรงงาน ร้านของที่ระลึก')}
          </>)}
          {group('บทความ', <>
            {box('ภาษาของบทความ', Languages,
              <select className={control} value={form.language} onChange={e => setForm({ ...form, language: e.target.value })}>
                <option value="thai">ไทย</option><option value="english">อังกฤษ</option>
              </select>)}
            {box('น้ำเสียง', MessageCircle,
              <select className={control} value={form.tone} onChange={e => setForm({ ...form, tone: e.target.value })}>
                {TONES.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
              </select>)}
          </>)}
          {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
          {saved && <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700" role="status"><Check className="size-4" />บันทึกแล้ว</p>}
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            {mode === 'new' && state.projects.length > 0 && <button type="button" className={`${quiet} !h-12 !rounded-xl sm:w-52`} onClick={() => navigate('/dashboard')}>ยกเลิก</button>}
            <button type="submit" className={`${primary} !h-12 sm:w-52 ${mode === 'new' && !next ? 'look-here' : ''}`} disabled={busy || !form.name.trim() || !form.businessType.trim()}>
              {busy && <Loader2 className="size-4 animate-spin" />} {mode === 'new' ? <>สร้างและไปต่อ <ArrowRight className="size-4" /></> : <><PenLine className="size-4" />บันทึก</>}
            </button>
          </div>
        </form>
      </div>

      {current && !current.is_default && (
        <section className="flex flex-col gap-4 rounded-3xl border border-red-200 bg-white p-6 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-red-50 text-red-700"><Trash2 className="size-5" /></span>
            <div>
              <h2 className="font-bold text-red-700">ลบโปรเจ็กต์</h2>
              <p className="mt-1 max-w-xl text-sm text-slate-600">ข้อมูลธุรกิจ คีย์เวิร์ด และตารางเวลาจะถูกลบถาวร ส่วนบทความจะย้ายไปโปรเจ็กต์แรกของคุณ</p>
            </div>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
            <label className="block text-sm text-slate-700">พิมพ์ชื่อ “{current.name}” เพื่อยืนยัน
              <input className={`${field} mt-1.5 sm:!w-64`} value={confirmName} onChange={e => setConfirmName(e.target.value)} />
            </label>
            <button type="button" onClick={remove} disabled={busy || confirmName !== current.name} className={`${quiet} !h-11 !rounded-xl !border-red-300 !text-red-700`}>
              <Trash2 className="size-4" /> ลบโปรเจ็กต์นี้
            </button>
          </div>
        </section>
      )}
    </div>
  );

  // หน้าสร้างโปรเจ็กต์ไม่มีเมนูซ้าย ให้โฟกัสที่การกรอกอย่างเดียว (กลับออกได้ด้วยปุ่มยกเลิก)
  if (mode === 'new') {
    return <main className="min-h-screen bg-[#F5F8F6] p-4 [--pull:0px] lg:p-8">{body}</main>;
  }
  return <AppLayout>{body}</AppLayout>;
}
