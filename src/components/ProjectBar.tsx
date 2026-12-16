// ตัวสลับโปรเจ็กต์ ใช้ร่วมกันระหว่างหน้าแคมเปญและ Topical Map
import React, { useState } from 'react';
import { Check, Cloud, CloudOff, Loader2, Pencil, Plus, X } from 'lucide-react';
import type { Project } from '@/lib/campaignSync';

interface ProjectBarProps {
  projects: Project[];
  activeId: string;
  busy?: boolean;
  busyNote?: string;
  syncFailed?: boolean;
  onSelect: (id: string) => void;
  onCreate: (name: string) => Promise<void>;
  onRename: (name: string) => Promise<void>;
}

export default function ProjectBar({ projects, activeId, busy = false, busyNote = 'กำลังสร้างบทความอยู่ สลับโปรเจ็กต์ได้เมื่อสร้างเสร็จ', syncFailed = false, onSelect, onCreate, onRename }: ProjectBarProps) {
  const [mode, setMode] = useState<'idle' | 'create' | 'rename'>('idle');
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const active = projects.find(p => p.id === activeId);

  const start = (next: 'create' | 'rename') => {
    setName(next === 'rename' ? active?.name || '' : '');
    setError('');
    setMode(next);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setError('');
    try {
      await (mode === 'create' ? onCreate(name.trim()) : onRename(name.trim()));
      setMode('idle');
    } catch (err) {
      console.error('[Project] save failed', err);
      setError('บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง');
    } finally {
      setSaving(false);
    }
  };

  const control = 'h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-50';

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
      <label htmlFor="project-select" className="text-sm font-semibold text-[#10231B]">โปรเจ็กต์</label>

      {mode === 'idle' ? (
        <>
          <select
            id="project-select"
            value={activeId}
            disabled={busy}
            onChange={e => onSelect(e.target.value)}
            className={`${control} min-w-48 max-w-full font-medium`}
          >
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button type="button" onClick={() => start('rename')} className={`${control} inline-flex items-center gap-1.5 text-slate-600 hover:bg-slate-50`}>
            <Pencil className="size-4" /> เปลี่ยนชื่อ
          </button>
          <button type="button" onClick={() => start('create')} disabled={busy} className={`${control} inline-flex items-center gap-1.5 text-slate-600 hover:bg-slate-50`}>
            <Plus className="size-4" /> โปรเจ็กต์ใหม่
          </button>
        </>
      ) : (
        <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
          <input
            id="project-select"
            autoFocus
            value={name}
            maxLength={80}
            onChange={e => setName(e.target.value)}
            placeholder="ชื่อโปรเจ็กต์ เช่น ชื่อเว็บไซต์ลูกค้า"
            className={`${control} w-64 max-w-full`}
          />
          <button type="submit" disabled={saving || !name.trim()} className="h-10 rounded-lg bg-[#0B8A62] px-4 text-sm font-semibold text-white hover:bg-[#097552] disabled:opacity-50 inline-flex items-center gap-1.5">
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
            {mode === 'create' ? 'สร้างโปรเจ็กต์' : 'บันทึกชื่อ'}
          </button>
          <button type="button" onClick={() => setMode('idle')} aria-label="ยกเลิก" className={`${control} text-slate-600`}>
            <X className="size-4" />
          </button>
        </form>
      )}

      <p className={`ml-auto flex items-center gap-1.5 text-xs ${syncFailed ? 'text-amber-700' : 'text-slate-500'}`} role="status">
        {syncFailed ? <CloudOff className="size-4" /> : <Cloud className="size-4" />}
        {syncFailed ? 'บันทึกขึ้นคลาวด์ไม่สำเร็จ ข้อมูลยังอยู่ในเครื่องนี้' : 'บันทึกลงบัญชีอัตโนมัติ'}
      </p>
      {busy && <p className="w-full text-xs text-slate-500">{busyNote}</p>}
      {error && <p className="w-full text-xs text-red-600">{error}</p>}
    </div>
  );
}
