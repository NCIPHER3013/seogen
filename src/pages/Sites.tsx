// หน้า "เว็บไซต์": เชื่อม WordPress ของลูกค้าด้วย Application Password
import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Download, ExternalLink, Globe, KeyRound, Loader2, Plug, RefreshCw, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import AppLayout from '@/components/AppLayout';
import { addSite, checkSite, deleteSite, getWorkspaceId, listSites, startConnect, takeConnectResult, updateSitePassword, type Site } from '@/lib/wordpress';

const field = 'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-600';
const label = 'mb-1.5 block text-sm font-semibold text-slate-800';
const quiet = 'inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50';
const primary = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0B8A62] px-5 text-sm font-semibold text-white hover:bg-[#097552] disabled:opacity-60';

const empty = { name: '', url: '', username: '', appPassword: '' };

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
        <header>
          <h1 className="font-heading text-3xl font-bold tracking-tight text-slate-900">เว็บไซต์</h1>
          <p className="mt-1 text-sm text-slate-500">เชื่อม WordPress แล้วส่งบทความขึ้นเว็บได้จากหน้าบทความ</p>
        </header>

        <div className="grid gap-5 lg:grid-cols-12">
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
              <article key={site.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-semibold text-slate-900">{site.name}</h2>
                    <a href={site.url} target="_blank" rel="noopener noreferrer" className="break-all text-sm text-emerald-700 hover:underline">{site.url}</a>
                    <p className="mt-0.5 text-xs text-slate-500">ผู้ใช้ WordPress: {site.wp_username}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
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
              </article>
            ))}
          </section>

          <section className="h-fit rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold text-slate-900"><Plug className="size-4 text-emerald-600" /> เชื่อมเว็บ WordPress</h2>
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
        </div>
      </div>
    </AppLayout>
  );
}
