// ข้อมูลแบรนด์: AI อ่านเว็บ/PDF แล้วสรุปเป็นข้อเท็จจริงที่ใช้ตอนเขียน
import React, { useCallback, useEffect, useState } from 'react';
import Mascot from '@/components/Mascot';
import { useNavigate } from 'react-router-dom';
import { Check, FileUp, Globe, Loader2, PenLine, Plus, Sparkles, Trash2 } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import Folder from '@/components/reactbits/Folder';
import { supabase } from '@/lib/supabase';
import { apiFetch } from '@/lib/api';
import { getWorkspaceId } from '@/lib/wordpress';
import { listProjects } from '@/lib/autoblog';
import { pdfText } from '@/lib/pdf';
import { field, label, panel, primary, quiet, segment, segmentItem } from '@/lib/ui';
import { deleteKnowledge, listKnowledge, saveKnowledge, summarizeBrand, summarizeCompetitor, type Knowledge as Item } from '@/lib/tools';

const SOURCES = [['url', 'จากหน้าเว็บ', Globe], ['pdf', 'จากไฟล์ PDF', FileUp], ['type', 'พิมพ์เอง', PenLine]] as const;
// สิ่งที่ AI ควรรู้ก่อนเขียนแทนแบรนด์ ดูจากคำในข้อมูลที่บันทึกไว้
const FACTS: [string, RegExp][] = [
  ['ชื่อบริษัท', /ชื่อบริษัท|บริษัท|ห้างหุ้นส่วน|ร้าน/],
  ['สินค้าหลัก', /สินค้าหลัก|บริการหลัก|สินค้าและบริการ|จำหน่าย|ให้บริการ/],
  ['สินค้ารอง', /สินค้ารอง|บริการเสริม|อื่นๆ/],
  ['ราคา', /ราคา|บาท|ฟรี/],
  ['จุดแข็ง', /จุดแข็ง|จุดเด่น|ประสบการณ์|รับประกัน|ยาวนาน|เชี่ยวชาญ/],
  ['ช่องทางติดต่อ', /ติดต่อ|โทร|LINE|ไลน์|ที่อยู่|อีเมล/i],
];
const empty = { title: '', content: '', campaignId: '', url: '' };

export default function Knowledge() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [workspaceId, setWorkspaceId] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [projects, setProjects] = useState<{ id: string; name: string }[]>([]);
  const [source, setSource] = useState<'url' | 'pdf' | 'type'>('url');
  const [form, setForm] = useState(empty);
  const [raw, setRaw] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [open, setOpen] = useState('');
  const [rival, setRival] = useState({ url: '', summary: '' });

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

  const work = async (name: string, job: () => Promise<void>) => {
    setBusy(name); setError('');
    try { await job(); } catch (e: any) { setError(e.message); } finally { setBusy(''); }
  };

  // อ่านต้นฉบับ แล้วให้ AI สรุป ถ้าสรุปไม่ได้ยังเหลือข้อความดิบให้แก้เอง
  const digest = async (text: string, title: string) => {
    setRaw(text);
    setForm(f => ({ ...f, title: f.title || title, content: '' }));
    setBusy('ai');
    try {
      const { summary } = await summarizeBrand(text);
      setForm(f => ({ ...f, content: summary }));
    } catch (e: any) {
      setForm(f => ({ ...f, content: text.slice(0, 6000) }));
      throw new Error(`สรุปไม่สำเร็จ (${e.message}) จึงใส่ข้อความต้นฉบับให้แทน`);
    }
  };

  const importUrl = (e: React.FormEvent) => {
    e.preventDefault();
    work('read', async () => {
      const res = await apiFetch('/api/fetch-url', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: form.url }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.text) throw new Error(data?.error || 'อ่านหน้านี้ไม่ได้');
      await digest(data.text, new URL(form.url).hostname);
    });
  };

  const importPdf = (file: File) => work('read', async () => {
    await digest(await pdfText(file, 30000), file.name.replace(/\.pdf$/i, ''));
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    work('save', async () => {
      await saveKnowledge({ workspace_id: workspaceId, campaign_id: form.campaignId || null, title: form.title.trim().slice(0, 100), content: form.content.trim() });
      setForm(empty);
      setRaw('');
      await load();
    });
  };

  const scanRival = (e: React.FormEvent) => {
    e.preventDefault();
    work('rival', async () => {
      const res = await apiFetch('/api/fetch-url', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: rival.url }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.text) throw new Error(data?.error || 'อ่านหน้านี้ไม่ได้');
      const { summary } = await summarizeCompetitor(data.text, items.map(i => i.content).join('\n'));
      setRival(r => ({ ...r, summary }));
    });
  };

  if (!user) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="size-6 animate-spin" /></div>;

  const reading = busy === 'read' || busy === 'ai';
  const all = items.map(i => i.content).join('\n');
  const known = FACTS.filter(([, re]) => re.test(all)).length;
  const addFact = (name: string) => {
    setSource('type');
    setRaw('');
    setForm(f => ({ ...f, title: name, content: `- ${name}: ` }));
    document.getElementById('brand-add')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <AppLayout user={user}>
      <div className="space-y-6">
        <section className="grid items-center gap-6 rounded-3xl bg-[#0C2A1E] p-6 text-white sm:p-8 lg:grid-cols-[minmax(0,1fr)_300px_minmax(0,1fr)]">
          <div>
            <Mascot pose="sit" className="mb-2 h-28" />
            <h1 className="text-3xl font-bold tracking-tight">แฟ้มของแบรนด์คุณ</h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-emerald-100/80">AI เปิดแฟ้มนี้ก่อนเขียนทุกครั้ง ยิ่งครบ บทความยิ่งพูดถูกเรื่องราคา บริการ และจุดเด่น ไม่ต้องเดาเอง</p>
            <p className="mt-5 text-sm"><b className="text-4xl text-emerald-300">{items.length}</b> ชิ้นในแฟ้ม</p>
          </div>
          <div className="flex h-52 items-end justify-center" aria-hidden>
            <Folder theme="dark" color="#12a073" size={0.9} draggable={false} zoomOnClick={false} openOn="hover"
              label="ข้อมูลแบรนด์" items={(items.length ? items : [{ title: 'ยังว่าง', content: '' }]).slice(0, 3).map(i => ({ title: i.title, description: i.content.slice(0, 60) }))} />
          </div>
          <div>
            <p className="mb-2 font-semibold">AI รู้แล้ว {known} จาก {FACTS.length} เรื่อง</p>
            <ul className="space-y-1.5">
              {FACTS.map(([name, re]) => re.test(all)
                ? <li key={name} className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm"><Check className="size-4 text-emerald-300" /> {name}</li>
                : <li key={name}><button type="button" onClick={() => addFact(name)} className="flex w-full items-center gap-2 rounded-lg border border-dashed border-[#F2A93B]/70 px-3 py-2 text-left text-sm text-amber-100 hover:bg-white/5"><Plus className="size-4" /> ยังไม่รู้เรื่อง{name} กดเพื่อเพิ่ม</button></li>)}
            </ul>
          </div>
        </section>
        {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}

        <details className={`${panel} p-5`}>
          <summary className="cursor-pointer font-semibold text-slate-900">สแกนเว็บคู่แข่ง</summary>
          <p className="mt-1 text-sm text-slate-500">AI สรุปสินค้า ราคา จุดแข็ง และช่องว่างที่ทำคอนเทนต์แข่งได้ ผลนี้ใช้ดูประกอบ ไม่ถูกบันทึกเป็นข้อมูลของแบรนด์คุณ</p>
          <form onSubmit={scanRival} className="mt-3 flex flex-wrap gap-2">
            <input type="url" required className={`${field} !w-auto min-w-0 flex-1`} aria-label="ลิงก์เว็บคู่แข่ง" placeholder="https://เว็บคู่แข่ง.com"
              value={rival.url} onChange={e => setRival({ url: e.target.value, summary: '' })} />
            <button className={primary} disabled={!!busy}>{busy === 'rival' ? <Loader2 className="size-4 animate-spin" /> : <Globe className="size-4" />} สแกน</button>
          </form>
          {rival.summary && <p className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">{rival.summary}</p>}
        </details>

        <div className="grid items-start gap-5 xl:grid-cols-[minmax(380px,480px)_1fr]">
          <section className={`${panel} space-y-4 p-5`} id="brand-add" aria-label="เพิ่มข้อมูล">
            <div className={`${segment} w-full`}>
              {SOURCES.map(([value, text, Icon]) => (
                <button key={value} type="button" className={`${segmentItem(source === value)} flex flex-1 items-center justify-center gap-1.5`} onClick={() => setSource(value)}>
                  <Icon className="size-4" /> {text}
                </button>
              ))}
            </div>

            {source === 'url' && (
              <form onSubmit={importUrl} className="flex gap-2">
                <input type="url" required className={`${field} !w-auto min-w-0 flex-1`} aria-label="ลิงก์หน้าเว็บ" placeholder="https://เว็บของคุณ.com/about"
                  value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} />
                <button className={primary} disabled={!!busy}><Sparkles className="size-4" /> อ่านและสรุป</button>
              </form>
            )}
            {source === 'pdf' && (
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 py-8 text-center hover:border-emerald-500 hover:bg-emerald-50/50">
                <FileUp className="size-7 text-emerald-700" />
                <span className="text-sm font-semibold text-slate-800">เลือกไฟล์ PDF</span>
                <span className="text-xs text-slate-500">โบรชัวร์ ใบราคา โปรไฟล์บริษัท (ไม่เกิน 15 MB)</span>
                <input type="file" accept="application/pdf,.pdf" className="sr-only" disabled={!!busy}
                  onChange={e => { const file = e.target.files?.[0]; if (file) importPdf(file); e.target.value = ''; }} />
              </label>
            )}

            {reading && (
              <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900" role="status">
                <Loader2 className="size-4 animate-spin" /> {busy === 'ai' ? 'AI กำลังทำความเข้าใจและสรุป…' : 'กำลังอ่าน…'}
              </p>
            )}

            <form onSubmit={submit} className="space-y-3 border-t border-slate-100 pt-4">
              <label className={label}>ชื่อข้อมูล
                <input required className={`${field} mt-1.5 font-normal`} placeholder="เช่น บริการและราคา" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
              </label>
              <label className={label}>{source === 'type' ? 'เนื้อหา' : 'ข้อเท็จจริงที่สรุปได้ (แก้ได้)'}
                <textarea required maxLength={20000} className={`${field} mt-1.5 !h-72 py-2.5 font-normal leading-relaxed`} placeholder={source === 'type' ? 'พิมพ์ข้อมูลจริงของแบรนด์' : 'ผลสรุปจะขึ้นตรงนี้'}
                  value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} />
              </label>
              {raw && source !== 'type' && (
                <details className="text-xs text-slate-500">
                  <summary className="cursor-pointer font-semibold text-emerald-700">ดูข้อความต้นฉบับ</summary>
                  <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3">{raw}</p>
                </details>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <select className={`${field} !w-52 max-w-full`} aria-label="ใช้กับโปรเจ็กต์" value={form.campaignId} onChange={e => setForm({ ...form, campaignId: e.target.value })}>
                  <option value="">ใช้กับทุกโปรเจ็กต์</option>
                  {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <button type="submit" className={primary} disabled={!!busy || !workspaceId}>บันทึก</button>
              </div>
            </form>
          </section>

          {items.length === 0 ? (
            <div className={`${panel} flex flex-col items-center gap-2 p-14 text-center`}>
              <Sparkles className="size-8 text-emerald-600" />
              <p className="font-semibold text-slate-900">ยังไม่มีข้อมูลแบรนด์</p>
              <p className="max-w-sm text-sm text-slate-500">เริ่มจากหน้า "เกี่ยวกับเรา" หรือใบราคา AI จะสรุปให้ คุณแค่ตรวจแล้วกดบันทึก</p>
            </div>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {items.map(item => (
                <li key={item.id} className={`${panel} flex flex-col gap-3 p-5`}>
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="min-w-0 break-words font-semibold text-slate-900">{item.title}</h2>
                    <button className={quiet} disabled={!!busy} aria-label={`ลบ ${item.title}`}
                      onClick={() => { if (window.confirm(`ลบ "${item.title}"?`)) work('delete', async () => { await deleteKnowledge(item.id); await load(); }); }}>
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  <p className={`whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600 ${open === item.id ? '' : 'line-clamp-6'}`}>{item.content}</p>
                  <div className="mt-auto flex items-center justify-between text-xs">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">{projects.find(p => p.id === item.campaign_id)?.name || 'ทุกโปรเจ็กต์'}</span>
                    <button className="font-semibold text-emerald-700" onClick={() => setOpen(open === item.id ? '' : item.id)}>{open === item.id ? 'ย่อ' : 'อ่านทั้งหมด'}</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
