// ข้อมูลแบรนด์: ข้อมูลจริงที่ AI ใช้อ้างตอนเขียน
import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Trash2 } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { supabase } from '@/lib/supabase';
import { apiFetch } from '@/lib/api';
import { getWorkspaceId } from '@/lib/wordpress';
import { listProjects } from '@/lib/autoblog';
import { deleteKnowledge, listKnowledge, saveKnowledge, type Knowledge as Item } from '@/lib/tools';

const field = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-emerald-600';
const quiet = 'inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50';
const primary = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0B8A62] px-5 text-sm font-semibold text-white hover:bg-[#097552] disabled:opacity-60';

export default function Knowledge() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [workspaceId, setWorkspaceId] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [form, setForm] = useState({ title: '', content: '', campaignId: '', url: '' });
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => (user ? setUser(user) : navigate('/', { replace: true })));
  }, [navigate]);

  const load = useCallback(async () => {
    try {
      const id = await getWorkspaceId();
      setWorkspaceId(id);
      const [list, campaigns] = await Promise.all([listKnowledge(id), listProjects(id)]);
      setItems(list);
      setProjects(campaigns);
    } catch (e: any) {
      setError(e.message);
    }
  }, []);
  useEffect(() => { if (user) load(); }, [user, load]);

  const work = async (label: string, job: () => Promise<void>) => {
    setBusy(label); setError('');
    try { await job(); } catch (e: any) { setError(e.message); } finally { setBusy(''); }
  };

  const importUrl = () => work('url', async () => {
    const res = await apiFetch('/api/fetch-url', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: form.url }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.text) throw new Error(data?.error || 'ดึงข้อมูลจากหน้านี้ไม่ได้');
    setForm(f => ({ ...f, content: data.text.slice(0, 6000), title: f.title || new URL(f.url).hostname }));
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    work('save', async () => {
      await saveKnowledge({ workspace_id: workspaceId, campaign_id: form.campaignId || null, title: form.title.trim().slice(0, 100), content: form.content.trim() });
      setForm(f => ({ ...f, title: '', content: '', url: '' }));
      await load();
    });
  };

  if (!user) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="size-6 animate-spin" /></div>;

  return (
    <AppLayout user={user}>
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight text-slate-900">ข้อมูลแบรนด์</h1>
          <p className="mt-1 text-slate-500">ราคา บริการ ที่อยู่ จุดเด่น ที่ AI จะใช้ตอนเขียน จะได้ไม่แต่งเอง</p>
        </div>
        {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}

        <form onSubmit={submit} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap gap-2">
            <input type="url" className={`${field} flex-1`} aria-label="ลิงก์หน้าเว็บ" placeholder="ดึงจากหน้าเว็บ เช่น หน้าเกี่ยวกับเรา (ไม่บังคับ)"
              value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} />
            <button type="button" className={quiet} disabled={!!busy || !form.url} onClick={importUrl}>
              {busy === 'url' && <Loader2 className="size-4 animate-spin" />} ดึงข้อความ
            </button>
          </div>
          <input required className={field} aria-label="ชื่อข้อมูล" placeholder="ชื่อข้อมูล เช่น แพ็กเกจและราคา" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
          <textarea required maxLength={20000} className={`${field} h-36`} aria-label="เนื้อหา" placeholder="พิมพ์หรือวางข้อมูลจริงของแบรนด์" value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select className={`${field} !w-64`} aria-label="ใช้กับโปรเจ็กต์" value={form.campaignId} onChange={e => setForm({ ...form, campaignId: e.target.value })}>
              <option value="">ใช้กับทุกโปรเจ็กต์</option>
              {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <button type="submit" className={primary} disabled={!!busy || !workspaceId}>บันทึก</button>
          </div>
        </form>

        {items.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">ยังไม่มีข้อมูลแบรนด์</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {items.map(item => (
              <li key={item.id} className="flex items-start gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900">{item.title}</p>
                  <p className="line-clamp-2 break-words text-sm text-slate-500">{item.content}</p>
                  <p className="mt-1 text-xs text-slate-400">{projects.find(p => p.id === item.campaign_id)?.name || 'ทุกโปรเจ็กต์'}</p>
                </div>
                <button className={quiet} disabled={!!busy} aria-label={`ลบ ${item.title}`}
                  onClick={() => { if (window.confirm(`ลบ "${item.title}"?`)) work('delete', async () => { await deleteKnowledge(item.id); await load(); }); }}>
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppLayout>
  );
}
