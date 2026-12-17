// หน้า "เว็บไซต์": เชื่อม WordPress ของลูกค้าด้วย Application Password
import React, { useCallback, useEffect, useState } from 'react';
import Mascot from '@/components/Mascot';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Download, ExternalLink, FileText, Globe, KeyRound, Loader2, Plug, RefreshCw, ScanSearch, Trash2, Webhook } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import AppLayout from '@/components/AppLayout';
import { field, label, panel, primary, quiet } from '@/lib/ui';
import { testWebhook } from '@/lib/tools';
import { addSite, checkSite, deleteSite, getWorkspaceId, listSites, startConnect, takeConnectResult, updateSitePassword, type Site } from '@/lib/wordpress';

const empty = { name: '', url: '', username: '', appPassword: '' };

function WebhookTab() {
  const [url, setUrl] = useState(() => localStorage.getItem('webhook_url') || '');
  const [saved, setSaved] = useState(() => localStorage.getItem('webhook_url') || '');
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [testing, setTesting] = useState(false);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('webhook_url', url.trim());
    setSaved(url.trim());
    setStatus({ ok: true, text: 'บันทึกแล้ว' });
  };
  const test = async () => {
    setTesting(true);
    setStatus(null);
    try {
      await testWebhook(url.trim());
      setStatus({ ok: true, text: 'ปลายทางรับข้อความทดสอบแล้ว ไปดูใน Zapier หรือ Make ได้เลย' });
    } catch (e: any) {
      setStatus({ ok: false, text: e.message });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1fr_1fr]">
      <ol className={`${panel} flex flex-wrap items-center justify-center gap-3 p-5 text-sm font-semibold xl:col-span-2`} aria-label="เส้นทางของบทความ">
        {['กดส่งจากหน้าบทความ', 'ลิงก์ Webhook', 'Make หรือ Zapier', 'ร้านหรือบล็อกของคุณ'].map((text, i) => (
          <React.Fragment key={text}>
            {i > 0 && <li aria-hidden><svg width="48" height="12"><line x1="2" y1="6" x2="46" y2="6" strokeWidth="3" strokeLinecap="round" className="flow-line stroke-emerald-500" /></svg></li>}
            <li className="rounded-full bg-slate-100 px-4 py-2 text-slate-800">{text}</li>
          </React.Fragment>
        ))}
      </ol>
      <form className={`${panel} space-y-4 p-6`} onSubmit={save}>
        <div>
          <h2 className="font-semibold text-slate-900">ส่งบทความไปแพลตฟอร์มอื่น</h2>
          <p className="mt-1 text-sm text-slate-500">สำหรับ Shopify, Webflow, Ghost, Wix หรือระบบของคุณเอง ส่งผ่านลิงก์ Webhook ส่วน WordPress ใช้แท็บ WordPress ได้เลย</p>
        </div>
        <label className={label}>ลิงก์ Webhook
          <input type="url" pattern="https://.*" required className={`${field} mt-1.5 font-normal`} placeholder="https://hooks.zapier.com/..." value={url} onChange={e => { setUrl(e.target.value); setStatus(null); }} />
        </label>
        <div className="flex flex-wrap gap-2">
          <button className={primary}>บันทึก</button>
          <button type="button" className={quiet} disabled={testing || !url.trim().startsWith('https://')} onClick={test}>
            {testing && <Loader2 className="size-4 animate-spin" />} ส่งข้อความทดสอบ
          </button>
          {saved && <button type="button" className={quiet} onClick={() => { localStorage.removeItem('webhook_url'); setSaved(''); setUrl(''); setStatus(null); }}>เอาออก</button>}
        </div>
        {status && <p className={`rounded-lg px-3 py-2 text-sm ${status.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`} role="status">{status.text}</p>}
        <p className="text-xs text-slate-500">ลิงก์เก็บไว้ในเบราว์เซอร์นี้เท่านั้น การส่งอัตโนมัติจาก Autoblog ยังไม่รองรับ</p>
      </form>

      <section className={`${panel} p-6`}>
        <h2 className="mb-3 font-semibold text-slate-900">วิธีใช้</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-600">
          <li>ใน Zapier หรือ Make สร้างขั้นแรกเป็น Webhook แบบรับข้อมูล แล้วคัดลอกลิงก์</li>
          <li>วางลิงก์ที่นี่ กด "ส่งข้อความทดสอบ" แล้วเลือกขั้นต่อไปเป็นแพลตฟอร์มของคุณ</li>
          <li>ไปหน้าบทความ เลือกบทความ แล้วกด "ส่งไป Webhook"</li>
        </ol>
        <p className="mb-1 mt-4 text-sm font-semibold text-slate-800">ข้อมูลที่ส่งไป</p>
        <pre className="overflow-x-auto rounded-lg bg-slate-900 p-4 text-xs leading-relaxed text-slate-100">{'{\n  "title": "ชื่อบทความ",\n  "keyword": "คีย์เวิร์ด",\n  "html": "<h2>…</h2>",\n  "markdown": "## …",\n  "cover_image": "https://…"\n}'}</pre>
      </section>
    </div>
  );
}

export default function Sites() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [workspaceId, setWorkspaceId] = useState('');
  const [sites, setSites] = useState<Site[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [needPlugin, setNeedPlugin] = useState(''); // URL เว็บที่ต้องใช้ปลั๊กอินของเรา
  const [notes, setNotes] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [busyId, setBusyId] = useState('');
  const [passwordFor, setPasswordFor] = useState('');
  const [credentials, setCredentials] = useState({ username: '', appPassword: '' });
  const [tab, setTab] = useState<'wordpress' | 'webhook'>('wordpress');

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setUser(user);
      else navigate('/', { replace: true }); // replace: ไม่ให้ URL ที่อาจมีรหัสค้างในประวัติ
    });
  }, [navigate]);

  const load = useCallback(async () => {
    try {
      const id = await getWorkspaceId();
      setWorkspaceId(id);
      setSites(await listSites(id));
      setLoadError('');
    } catch (e: any) {
      setSites([]);
      setLoadError(e.message);
    }
  }, []);

  useEffect(() => { if (user) load(); }, [user, load]);

  const note = (id: string, ok: boolean, text: string) => setNotes(n => ({ ...n, [id]: { ok, text } }));

  // กลับมาจากหน้าอนุมัติของ WordPress
  useEffect(() => {
    if (!sites) return;
    const result = takeConnectResult();
    if (!result) return;
    if ('error' in result) {
      setFormError(result.error);
      return;
    }
    setSaving(true);
    (async () => {
      const existing = sites.find(s => s.url === result.url && s.workspace_id === result.workspaceId);
      // เว็บเดิม = ต่ออายุรหัส ไม่สร้างรายการซ้ำ
      const saved = existing
        ? { id: existing.id, ...(await updateSitePassword(existing.id, result)) }
        : await addSite(result);
      await load();
      note(saved.id, true, `เชื่อมต่อแล้วในชื่อ ${saved.wpUser}`);
    })()
      .catch((e: any) => setFormError(e.message))
      .finally(() => setSaving(false));
  }, [sites, load]);

  const connect = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    setNeedPlugin('');
    try {
      await startConnect({ workspaceId, url: form.url, name: form.name });
      // สำเร็จ = เบราว์เซอร์กำลังออกจากหน้านี้ ปล่อยปุ่มหมุนค้างไว้
    } catch (err: any) {
      if (err.code === 'app_passwords_disabled') {
        const typed = form.url.trim().replace(/\/+$/, '');
        setNeedPlugin(/^https?:\/\//i.test(typed) ? typed : `https://${typed}`);
      } else setFormError(err.message);
      setSaving(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      const { id, wpUser } = await addSite({ workspaceId, ...form });
      setForm(empty);
      await load();
      note(id, true, `เชื่อมต่อแล้วในชื่อ ${wpUser}`);
    } catch (err: any) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const test = async (site: Site) => {
    setBusyId(site.id);
    try {
      const r = await checkSite(site.id);
      note(site.id, true, `ใช้งานได้ (${r.wpUser}) พบ ${r.categories.length} หมวดหมู่`);
    } catch (e: any) {
      note(site.id, false, e.message);
    } finally {
      setBusyId('');
    }
  };

  const changePassword = async (e: React.FormEvent, site: Site) => {
    e.preventDefault();
    setBusyId(site.id);
    try {
      const { wpUser } = await updateSitePassword(site.id, credentials);
      setPasswordFor('');
      await load();
      note(site.id, true, `บันทึกรหัสใหม่แล้ว (${wpUser})`);
    } catch (err: any) {
      note(site.id, false, err.message);
    } finally {
      setBusyId('');
    }
  };

  const remove = async (site: Site) => {
    if (!window.confirm(`ยกเลิกการเชื่อมต่อ "${site.name}"?\nโพสต์บนเว็บยังอยู่ แต่ประวัติการเผยแพร่จะถูกลบ ถ้าเชื่อมใหม่แล้วส่งบทความเดิมจะได้โพสต์ใหม่อีกอัน`)) return;
    setBusyId(site.id);
    try {
      await deleteSite(site.id);
      await load();
    } catch (e: any) {
      note(site.id, false, e.message);
    } finally {
      setBusyId('');
    }
  };

  const input = (key: keyof typeof empty, text: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <label htmlFor={`site-${key}`} className={label}>{text}</label>
      <input id={`site-${key}`} className={field} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} {...props} />
    </div>
  );

  return (
    <AppLayout user={user}>
      <div className="space-y-6">
        <section className="relative rounded-3xl bg-[#0C2A1E] p-6 text-white sm:p-8">
          <Mascot pose="run" className="absolute right-4 top-2 hidden h-24 md:block" />
          <h1 className="text-3xl font-bold tracking-tight">ต่อท่อส่งบทความ</h1>
          <p className="mt-2 text-sm text-emerald-100/80">เชื่อมครั้งเดียว จากนั้นกดส่งบทความขึ้นเว็บได้จากในนี้เลย</p>
          <div className="mt-6 flex flex-col items-stretch gap-3 md:flex-row md:items-center">
            <div className="flex items-center gap-3 rounded-2xl bg-white/10 px-5 py-4"><FileText className="size-6 text-emerald-300" /><span className="text-sm font-semibold">บทความของคุณ</span></div>
            <svg className="hidden h-6 min-w-16 flex-1 md:block" aria-hidden><line x1="0" y1="12" x2="100%" y2="12" strokeWidth="3" strokeLinecap="round" className={sites?.length ? 'flow-line stroke-emerald-400' : 'stroke-white/25'} strokeDasharray={sites?.length ? undefined : '4 10'} /></svg>
            {sites?.length
              ? <ul className="flex flex-col gap-2">{sites.slice(0, 3).map(x => <li key={x.id} className="flex items-center gap-2 rounded-2xl bg-emerald-400 px-5 py-3 text-sm font-semibold text-[#06231A]"><Globe className="size-5" /> {x.url.replace(/^https?:\/\//, '')}</li>)}{sites.length > 3 && <li className="text-xs text-emerald-100/70">และอีก {sites.length - 3} เว็บ</li>}</ul>
              : <div className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-white/30 px-5 py-4 text-sm text-emerald-100/80"><Globe className="size-6" /> เว็บของคุณ (ยังไม่เชื่อม)</div>}
          </div>
        </section>

        <div className="grid gap-3 sm:grid-cols-2" role="tablist" aria-label="ปลายทาง">
          {([['wordpress', 'WordPress', 'เชื่อมแล้วส่งเป็นโพสต์ได้เลย', Plug], ['webhook', 'แพลตฟอร์มอื่น (Webhook)', 'Shopify, Wix, Ghost ผ่าน Make หรือ Zapier', Webhook]] as const).map(([value, name, text, Icon]) => (
            <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)}
              className={`flex items-center gap-4 rounded-2xl border-2 bg-white p-4 text-left transition-colors ${tab === value ? 'border-emerald-600' : 'border-transparent hover:border-emerald-200'}`}>
              <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${tab === value ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'}`}><Icon className="size-5" /></span>
              <span><span className="block font-semibold text-slate-900">{name}</span><span className="block text-sm text-slate-500">{text}</span></span>
            </button>
          ))}
        </div>

        {tab === 'webhook' ? <WebhookTab /> : <div className="grid gap-5 lg:grid-cols-12">
          <section className="space-y-3 lg:col-span-7" aria-label="เว็บที่เชื่อมไว้">
            {sites === null ? (
              <p className="flex items-center gap-2 py-10 text-sm text-slate-500" role="status"><Loader2 className="size-5 animate-spin" /> กำลังโหลด…</p>
            ) : loadError ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="alert">
                {loadError} <button type="button" onClick={load} className="font-semibold underline">ลองใหม่</button>
              </div>
            ) : sites.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <Globe className="mx-auto mb-3 size-8 text-emerald-600" />
                <p className="font-semibold text-slate-900">ยังไม่มีเว็บที่เชื่อมไว้</p>
                <p className="mt-1 text-sm text-slate-500">กรอกข้อมูลเว็บแรกในแบบฟอร์มเชื่อมต่อ</p>
              </div>
            ) : sites.map(site => (
              <article key={site.id} className={`${panel} overflow-hidden`}>
                <div className="flex items-center gap-1.5 border-b border-slate-200 bg-slate-100 px-4 py-2" aria-hidden>
                  <i className="size-2.5 rounded-full bg-red-400" /><i className="size-2.5 rounded-full bg-amber-400" /><i className="size-2.5 rounded-full bg-emerald-500" />
                  <span className="ml-3 min-w-0 flex-1 truncate rounded-md bg-white px-3 py-1 text-xs text-slate-500">{site.url}</span>
                </div>
                <div className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-lg font-bold uppercase text-emerald-700" aria-hidden>{site.name[0]}</span>
                  <div className="min-w-0 flex-1 basis-40">
                    <h2 className="font-semibold text-slate-900">{site.name}</h2>
                    <a href={site.url} target="_blank" rel="noopener noreferrer" className="break-all text-sm text-emerald-700 hover:underline">{site.url}</a>
                    <p className="mt-0.5 text-xs text-slate-500">ผู้ใช้ WordPress: {site.wp_username}</p>
                  </div>
                  <div className="flex w-full flex-wrap gap-2 border-t border-slate-100 pt-3">
                    <Link to={`/audit?site=${site.id}`} className={quiet}><ScanSearch className="size-4" /> ตรวจเว็บ</Link>
                    <button type="button" className={quiet} disabled={busyId === site.id} onClick={() => test(site)}>
                      {busyId === site.id ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} ทดสอบ
                    </button>
                    <button type="button" className={quiet} onClick={() => { setPasswordFor(passwordFor === site.id ? '' : site.id); setCredentials({ username: site.wp_username || '', appPassword: '' }); }}>
                      <KeyRound className="size-4" /> เปลี่ยนรหัส
                    </button>
                    <button type="button" className={`${quiet} hover:!border-red-200 hover:!bg-red-50 hover:!text-red-600`} disabled={busyId === site.id} onClick={() => remove(site)} aria-label={`ยกเลิกการเชื่อมต่อ ${site.name}`}>
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
                {passwordFor === site.id && (
                  <form onSubmit={e => changePassword(e, site)} className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                    <input required aria-label="ชื่อผู้ใช้ WordPress" className={`${field} !w-40`} value={credentials.username} onChange={e => setCredentials({ ...credentials, username: e.target.value })} />
                    <input required type="password" autoComplete="off" aria-label="Application Password ใหม่" placeholder="Application Password ใหม่" className={`${field} !w-64 max-w-full`} value={credentials.appPassword} onChange={e => setCredentials({ ...credentials, appPassword: e.target.value })} />
                    <button type="submit" className={primary} disabled={busyId === site.id}>บันทึก</button>
                  </form>
                )}
                {notes[site.id] && (
                  <p className={`mt-3 flex items-center gap-1.5 text-sm ${notes[site.id].ok ? 'text-emerald-700' : 'text-red-600'}`} role="status">
                    {notes[site.id].ok && <CheckCircle2 className="size-4 shrink-0" />} {notes[site.id].text}
                  </p>
                )}
                </div>
              </article>
            ))}
          </section>

          <section className={`${panel} h-fit p-6 lg:col-span-5`}>
            <h2 className="mb-4 flex items-center gap-2 font-semibold text-slate-900"><Plug className="size-4 text-emerald-600" /> เชื่อมเว็บ WordPress</h2>
            <ol className="mb-5 flex text-center text-xs text-slate-600">
              {['ใส่ที่อยู่เว็บ', 'กดอนุมัติใน WordPress', 'ส่งบทความได้'].map((text, i) => (
                <li key={text} className="relative flex-1 px-1">
                  {i > 0 && <span className="absolute left-[-50%] top-4 h-0.5 w-full bg-emerald-200" aria-hidden />}
                  <span className="relative mx-auto mb-1.5 flex size-8 items-center justify-center rounded-full bg-emerald-600 text-sm font-bold text-white">{i + 1}</span>{text}
                </li>
              ))}
            </ol>
            <form onSubmit={connect} className="space-y-4">
              {input('url', 'ที่อยู่เว็บ', { required: true, placeholder: 'https://example.com', inputMode: 'url' })}
              {input('name', 'ชื่อเรียก (ไม่บังคับ)', { placeholder: 'เช่น เว็บลูกค้า A', maxLength: 80 })}
              {formError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{formError}</p>}
              {needPlugin && (
                <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm text-slate-700" role="status">
                  <p className="font-semibold text-slate-900">เว็บนี้ต้องติดตั้งปลั๊กอินของเราก่อน (ทำครั้งเดียว)</p>
                  <ol className="space-y-3">
                    <li>
                      <p className="mb-1.5">1. ดาวน์โหลดปลั๊กอิน</p>
                      <a href="/ciphertheseo-connector.zip" download className={quiet}><Download className="size-4" /> ดาวน์โหลดไฟล์ .zip</a>
                    </li>
                    <li>
                      <p className="mb-1.5">2. อัปโหลดไฟล์ แล้วกด Install และ Activate</p>
                      <a href={`${needPlugin}/wp-admin/plugin-install.php?tab=upload`} target="_blank" rel="noopener noreferrer" className={quiet}>
                        <ExternalLink className="size-4" /> เปิดหน้าอัปโหลดปลั๊กอินของเว็บคุณ
                      </a>
                    </li>
                    <li>3. กลับมาหน้านี้ แล้วกด "เชื่อมต่อ WordPress" อีกครั้ง</li>
                  </ol>
                </div>
              )}
              <button type="submit" disabled={saving || !workspaceId} className={`${primary} w-full`}>
                {saving ? <><Loader2 className="size-4 animate-spin" /> กำลังเชื่อมต่อ…</> : 'เชื่อมต่อ WordPress'}
              </button>
              <p className="text-xs text-slate-500">ระบบจะพาไปหน้าเว็บของคุณ ล็อกอินแล้วกดอนุมัติ ก็เชื่อมเสร็จ เราไม่เห็นรหัสผ่านที่คุณใช้ล็อกอิน</p>
            </form>
            <details className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-600">
              <summary className="cursor-pointer font-semibold text-slate-800">ใส่รหัสเอง (ถ้ากดเชื่อมต่อไม่ได้)</summary>
              <form onSubmit={submit} className="mt-3 space-y-4">
                <p className="text-xs text-slate-500">ในหลังบ้าน WordPress ไปที่ ผู้ใช้ &gt; โปรไฟล์ หัวข้อ Application Passwords ตั้งชื่อแล้วกดเพิ่ม จากนั้นคัดลอกรหัสมาใส่ (ใช้ที่อยู่เว็บจากช่องด้านบน)</p>
                {input('username', 'ชื่อผู้ใช้ WordPress', { required: true, autoComplete: 'off' })}
                {input('appPassword', 'Application Password', { required: true, type: 'password', autoComplete: 'off', placeholder: 'xxxx xxxx xxxx xxxx xxxx xxxx' })}
                <button type="submit" disabled={saving || !workspaceId || !form.url.trim()} className={`${quiet} w-full justify-center`}>ทดสอบและบันทึก</button>
              </form>
            </details>
          </section>
        </div>}
      </div>
    </AppLayout>
  );
}
