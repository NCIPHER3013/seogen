// หน้า "เว็บไซต์": เลือกแพลตฟอร์มที่จะลงบทความ แล้วแต่ละเว็บมีแดชบอร์ดของตัวเอง
// WordPress เชื่อมตรงด้วย Application Password / ตัวช่วย  ส่วนแพลตฟอร์มอื่นส่งผ่าน Webhook
import { Paged } from '@/components/Pager';
import React, { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, ArrowRight, Check, CheckCircle2, Download, ExternalLink, FileText, Globe, KeyRound,
  Loader2, Plus, RefreshCw, ScanSearch, Send, Trash2,
} from 'lucide-react';
import Mascot from '@/components/Mascot';
import AppLayout from '@/components/AppLayout';
import { PlatformLogo } from '@/components/PlatformLogos';
import { NextStep } from '@/components/ProjectFlow';
import { supabase, currentUser } from '@/lib/supabase';
import { field, label, panel, primary, quiet, segment, segmentItem } from '@/lib/ui';
import { testWebhook } from '@/lib/tools';
import { setProjectSite, unlinkSite } from '@/lib/campaignSync';
import { readWebhook, useProject, webhookKey } from '@/lib/project';
import {
  addSite, checkSite, deleteSite, getWorkspaceId, listPublications, listSites, startConnect, STATUS_LABEL,
  takeConnectResult, updateSitePassword, type Publication, type Site,
} from '@/lib/wordpress';

const empty = { name: '', url: '', username: '', appPassword: '' };
const ring = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600';
const clean = (u: string) => u.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
const when = (iso: string | null | undefined) => iso ? new Date(iso).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

const PLATFORMS = [
  { id: 'wp', name: 'WordPress', d: 'เชื่อมตรง ลงบทความให้เอง', tag: 'แนะนำ' },
  { id: 'shopify', name: 'Shopify', d: 'ส่งผ่าน Webhook', tag: '' },
  { id: 'wix', name: 'Wix', d: 'ส่งผ่าน Webhook', tag: '' },
  { id: 'ghost', name: 'Ghost', d: 'ส่งผ่าน Webhook', tag: '' },
  { id: 'webflow', name: 'Webflow', d: 'ส่งผ่าน Webhook', tag: '' },
  { id: 'other', name: 'ระบบอื่นๆ', d: 'ส่งผ่าน Webhook', tag: '' },
];
const pfName = (id: string) => PLATFORMS.find(p => p.id === id)?.name || 'ระบบอื่นๆ';
const platformKey = (projectId: string) => `webhook_platform_${projectId}`;

/* ───────── ชิ้นส่วนร่วม ───────── */
type Tone = 'slate' | 'sky' | 'emerald' | 'amber';
const toneCls: Record<Tone, string> = { slate: 'bg-slate-100 text-slate-600', sky: 'bg-sky-50 text-sky-800', emerald: 'bg-emerald-50 text-emerald-800', amber: 'bg-amber-50 text-amber-900' };
const dotCls: Record<Tone, string> = { slate: 'bg-slate-400', sky: 'bg-sky-500', emerald: 'bg-emerald-500', amber: 'bg-amber-500' };

function Chip({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${toneCls[tone]}`}><span className={`size-1.5 rounded-full ${dotCls[tone]}`} />{children}</span>;
}
function Notice({ ok, children }: { ok: boolean; children: ReactNode }) {
  return <p role="status" className={`flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-sm ${ok ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>
    {ok ? <Check className="mt-0.5 size-4 shrink-0" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0" />}<span>{children}</span></p>;
}
function Card({ title, aside, children, className = '' }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`${panel} ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5"><h2 className="font-semibold text-slate-900">{title}</h2>{aside}</div>
      {children}
    </section>
  );
}
function Stat({ name, value, hint, tone = 'slate' }: { name: string; value: ReactNode; hint: string; tone?: Tone }) {
  return (
    <div className={`${panel} p-4`}>
      <p className="text-xs font-semibold text-slate-500">{name}</p>
      <p className={`mt-1 truncate text-xl font-bold ${tone === 'amber' ? 'text-amber-800' : 'text-slate-900'}`}>{value}</p>
      <p className="truncate text-xs text-slate-500">{hint}</p>
    </div>
  );
}
function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      <Mascot pose="sleep" className="h-24 w-auto" />
      <p className="font-semibold text-slate-800">{title}</p>
      <p className="max-w-sm text-sm text-slate-500">{text}</p>
    </div>
  );
}

/** ไปต่อที่ขั้นข้างเคียง: เบาๆ ไม่บังคับ */
function Neighbours({ host, siteId }: { host?: string; siteId?: string }) {
  const items = [
    { to: siteId ? `/audit?site=${siteId}` : '/audit', icon: ScanSearch, t: 'ตรวจเว็บ', d: host ? `ตรวจ ${host} หาจุดอ่อน SEO` : 'ใส่เว็บก่อนก็ตรวจได้ ไม่ต้องเชื่อมก็ได้' },
    { to: '/campaign/new', icon: FileText, t: 'สร้างบทความ', d: 'ตั้งค่าแล้วสั่ง AI เขียนบทความ' },
    { to: '/articles', icon: Send, t: 'เผยแพร่', d: host ? 'เลือกบทความแล้วส่งขึ้นเว็บนี้' : 'เลือกบทความแล้วตั้งเวลาลงเว็บ' },
  ];
  return (
    <section className={`${panel} p-5`} aria-label="ไปต่อ">
      <h2 className="font-semibold text-slate-900">ไปต่อที่ไหนก็ได้</h2>
      <ul className="mt-3 space-y-1.5">
        {items.map(({ to, icon: Icon, t, d }) => (
          <li key={t}><Link to={to} className={`flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-2.5 hover:border-emerald-400 hover:bg-emerald-50/50 ${ring}`}>
            <Icon className="size-4 shrink-0 text-emerald-700" /><span className="min-w-0 flex-1"><b className="block text-sm text-slate-900">{t}</b><span className="block truncate text-xs text-slate-500">{d}</span></span><ArrowRight className="size-4 text-slate-400" />
          </Link></li>
        ))}
      </ul>
      <Mascot pose="phone" className="mx-auto mt-4 h-32" />
    </section>
  );
}

/* ───────── ประวัติการส่งจริง (จากตารางเผยแพร่) ───────── */
function PubTable({ rows }: { rows: Publication[] }) {
  return (
    <Paged items={rows} pagerClass="border-t border-slate-100">{page => (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] text-left text-sm">
        <thead className="text-xs text-slate-500"><tr><th className="px-5 py-2 font-semibold">เวลา</th><th className="px-3 py-2 font-semibold">บทความ</th><th className="px-3 py-2 font-semibold">ผล</th><th className="px-5 py-2" /></tr></thead>
        <tbody className="divide-y divide-slate-100">
          {page.map(r => (
            <tr key={r.article_id + r.updated_at}>
              <td className="whitespace-nowrap px-5 py-3 text-slate-500">{when(r.updated_at)}</td>
              <td className="px-3 py-3"><b className="block max-w-md truncate font-semibold text-slate-900">{r.articles?.title || 'บทความ'}</b>
                <span className="text-xs text-slate-500">{r.error ? r.error : `${r.status ? STATUS_LABEL[r.status] || r.status : 'ส่งแล้ว'}${r.wp_post_id ? ` · โพสต์ #${r.wp_post_id}` : ''}`}</span></td>
              <td className="px-3 py-3"><Chip tone={r.error ? 'amber' : 'emerald'}>{r.error ? 'ไม่สำเร็จ' : 'สำเร็จ'}</Chip></td>
              <td className="px-5 py-3 text-right">
                {r.wp_url && !r.error
                  ? <a href={r.wp_url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-emerald-700 hover:underline">เปิดบนเว็บ</a>
                  : <Link to={`/article/${r.article_id}`} className="text-sm font-semibold text-emerald-700 hover:underline">ดูบทความ</Link>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    )}</Paged>
  );
}

/* ───────── แดชบอร์ด WordPress ───────── */
function WpDashboard({ site, pubs, note, busy, passwordOpen, credentials, onBack, onTest, onTogglePassword, onCredentials, onChangePassword, onRemove }: {
  site: Site; pubs: Publication[] | null; note?: { ok: boolean; text: string }; busy: boolean; passwordOpen: boolean;
  credentials: { username: string; appPassword: string }; onBack: () => void; onTest: () => void; onTogglePassword: () => void;
  onCredentials: (c: { username: string; appPassword: string }) => void; onChangePassword: (e: React.FormEvent) => void; onRemove: () => void;
}) {
  const [tab, setTab] = useState<'home' | 'posts'>('home');
  const [sure, setSure] = useState(false);
  const mine = (pubs || []).filter(p => p.site_id === site.id);
  const sent = mine.filter(p => !p.error && p.status);
  const failed = mine.filter(p => p.error).length;
  const host = clean(site.url);
  const needsRenew = note ? !note.ok : false;

  return (
    <div className="space-y-5">
      <header className="space-y-4">
        <button type="button" onClick={onBack} className={`inline-flex items-center gap-1.5 rounded text-sm font-semibold text-slate-600 hover:text-emerald-700 ${ring}`}><ArrowLeft className="size-4" /> เว็บไซต์ทั้งหมด</button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Mascot pose="tools" className="hidden size-24 shrink-0 sm:block" />
            <PlatformLogo id="wp" size={56} />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">แดชบอร์ดเว็บ · WordPress</p>
              <h1 className="break-words text-2xl font-bold text-slate-900">{site.name}</h1>
              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                <a href={site.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all hover:text-emerald-700 hover:underline"><Globe className="size-3.5" />{host}</a>
                <Chip tone={needsRenew ? 'amber' : 'emerald'}>{needsRenew ? 'ต้องตรวจสอบ' : 'เชื่อมต่อแล้ว'}</Chip>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={`${quiet} !h-11 !rounded-xl`} onClick={onTest} disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} ทดสอบการเชื่อมต่อ</button>
            <Link to={`/audit?site=${site.id}`} className={`${quiet} !h-11 !rounded-xl`}><ScanSearch className="size-4" /> ตรวจเว็บ</Link>
            <Link to="/articles" className={primary}><Send className="size-4" /> ส่งบทความไปเว็บนี้</Link>
          </div>
        </div>
      </header>

      {note && <Notice ok={note.ok}>{note.text}</Notice>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat name="สถานะเว็บ" value={needsRenew ? 'ต้องตรวจสอบ' : 'เชื่อมต่อแล้ว'} hint={host} tone={needsRenew ? 'amber' : 'emerald'} />
        <Stat name="ส่งขึ้นเว็บแล้ว" value={pubs === null ? '…' : `${sent.length} บทความ`} hint={pubs === null ? 'กำลังโหลด' : failed ? `ส่งไม่สำเร็จ ${failed} รายการ` : 'นับจากประวัติล่าสุด'} />
        <Stat name="ทดสอบล่าสุด" value={when(site.last_checked_at)} hint="กดทดสอบได้ตลอด" />
        <Stat name="ผู้ใช้ WordPress" value={site.wp_username || '—'} hint="ผู้ที่อนุมัติการเชื่อมต่อ" />
      </div>

      <div className={segment} role="tablist" aria-label="ส่วนของแดชบอร์ด">
        {([['home', 'ภาพรวมและการเชื่อมต่อ'], ['posts', 'บทความและประวัติการส่ง']] as const).map(([k, t]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={segmentItem(tab === k)}>{t}</button>
        ))}
      </div>

      {tab === 'home' && (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="space-y-5">
            <Card title="ส่งขึ้นเว็บนี้ล่าสุด" aside={<button type="button" onClick={() => setTab('posts')} className="text-sm font-semibold text-emerald-700 hover:underline">ดูทั้งหมด</button>}>
              {pubs === null ? <p className="flex items-center gap-2 px-5 py-8 text-sm text-slate-500" role="status"><Loader2 className="size-4 animate-spin" /> กำลังโหลด…</p>
                : mine.length === 0 ? <Empty title="ยังไม่มีประวัติการส่งของเว็บนี้" text="กด “ส่งบทความไปเว็บนี้” แล้วรายการจะมาโชว์ที่นี่" />
                : <PubTable rows={mine.slice(0, 3)} />}
            </Card>
          </div>
          <div className="space-y-5">
            <Card title="รายละเอียดการเชื่อมต่อ">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-4 p-5 text-sm">
                <div><dt className="text-xs text-slate-500">วิธีเชื่อม</dt><dd className="font-medium text-slate-900">WordPress (เชื่อมตรง)</dd></div>
                <div><dt className="text-xs text-slate-500">ผู้ใช้ที่อนุมัติ</dt><dd className="break-all font-medium text-slate-900">{site.wp_username || '—'}</dd></div>
                <div className="col-span-2"><dt className="text-xs text-slate-500">ที่อยู่เว็บ</dt><dd className="break-all font-medium text-slate-900">{site.url}</dd></div>
                <div><dt className="text-xs text-slate-500">ทดสอบล่าสุด</dt><dd className="font-medium text-slate-900">{when(site.last_checked_at)}</dd></div>
              </dl>
              <div className="space-y-3 border-t border-slate-100 p-5">
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={needsRenew ? `${primary} !h-9 !rounded-lg` : quiet} onClick={onTogglePassword}><KeyRound className="size-4" /> ต่ออายุสิทธิ์</button>
                  <button type="button" className={`${quiet} hover:!border-red-200 hover:!bg-red-50 hover:!text-red-600`} onClick={() => setSure(true)} disabled={busy}><Trash2 className="size-4" /> ยกเลิกเชื่อมเว็บนี้</button>
                </div>
                {passwordOpen && (
                  <form onSubmit={onChangePassword} className="flex flex-wrap items-center gap-2">
                    <input required aria-label="ชื่อผู้ใช้ WordPress" className={`${field} !w-40`} value={credentials.username} onChange={e => onCredentials({ ...credentials, username: e.target.value })} />
                    <input required type="password" autoComplete="off" aria-label="Application Password ใหม่" placeholder="Application Password ใหม่" className={`${field} !w-64 max-w-full`} value={credentials.appPassword} onChange={e => onCredentials({ ...credentials, appPassword: e.target.value })} />
                    <button type="submit" className={primary} disabled={busy}>บันทึก</button>
                  </form>
                )}
                {sure && (
                  <div role="alertdialog" aria-label="ยืนยันยกเลิกเชื่อม" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
                    <p>ยกเลิกการเชื่อมต่อ "{site.name}"? โพสต์บนเว็บยังอยู่ แต่ประวัติการเผยแพร่ของเว็บนี้จะถูกลบ ถ้าเชื่อมใหม่แล้วส่งบทความเดิมจะได้โพสต์ใหม่อีกอัน</p>
                    <div className="mt-2.5 flex gap-2">
                      <button type="button" className="h-9 rounded-lg bg-red-600 px-3 text-sm font-semibold text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-red-600" onClick={() => { setSure(false); onRemove(); }}>ยกเลิกการเชื่อมต่อ</button>
                      <button type="button" className={quiet} onClick={() => setSure(false)}>ไม่ยกเลิก</button>
                    </div>
                  </div>
                )}
              </div>
            </Card>
            <Neighbours host={host} siteId={site.id} />
          </div>
        </div>
      )}

      {tab === 'posts' && (
        <Card title="ประวัติการส่งของเว็บนี้" aside={<span className="text-xs text-slate-500">{mine.length} รายการล่าสุด</span>}>
          {pubs === null ? <p className="flex items-center gap-2 px-5 py-8 text-sm text-slate-500" role="status"><Loader2 className="size-4 animate-spin" /> กำลังโหลด…</p>
            : mine.length === 0 ? <Empty title="ยังไม่เคยส่งบทความไปเว็บนี้" text="เลือกบทความแล้วกด “ส่งขึ้นเว็บ” ได้จากหน้าบทความ" />
            : <PubTable rows={mine} />}
        </Card>
      )}
    </div>
  );
}

/* ───────── แดชบอร์ด Webhook (Shopify / Wix / Ghost / Webflow / อื่นๆ) ───────── */
function HookDashboard({ pf, url, onBack, onChanged }: { pf: string; url: string; onBack: () => void; onChanged: () => void }) {
  const { project } = useProject();
  const [testing, setTesting] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [sure, setSure] = useState(false);
  const host = (() => { try { return new URL(url).hostname; } catch { return url; } })();
  const test = async () => {
    setTesting(true); setNote(null);
    try {
      await testWebhook(url);
      setNote({ ok: true, text: 'ปลายทางรับข้อความทดสอบแล้ว ไปดูใน Zapier หรือ Make ได้เลย' });
    } catch (e: any) {
      setNote({ ok: false, text: e.message });
    } finally {
      setTesting(false);
    }
  };
  const remove = () => {
    localStorage.setItem(webhookKey(project), '');
    localStorage.removeItem(platformKey(project.id));
    onChanged();
    onBack();
  };
  return (
    <div className="space-y-5">
      <header className="space-y-4">
        <button type="button" onClick={onBack} className={`inline-flex items-center gap-1.5 rounded text-sm font-semibold text-slate-600 hover:text-emerald-700 ${ring}`}><ArrowLeft className="size-4" /> เว็บไซต์ทั้งหมด</button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Mascot pose="tools" className="hidden size-24 shrink-0 sm:block" />
            <PlatformLogo id={pf} size={56} />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500">แดชบอร์ดเว็บ · {pfName(pf)} · ส่งผ่าน Webhook</p>
              <h1 className="break-words text-2xl font-bold text-slate-900">{pfName(pf)} ของโปรเจ็กต์นี้</h1>
              <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-slate-500"><span className="break-all">{host}</span><Chip tone="emerald">ตั้งค่าลิงก์แล้ว</Chip></p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={`${quiet} !h-11 !rounded-xl`} onClick={test} disabled={testing}>{testing ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} ส่งข้อความทดสอบ</button>
            <Link to="/articles" className={primary}><Send className="size-4" /> ส่งบทความไปเว็บนี้</Link>
          </div>
        </div>
      </header>
      {note && <Notice ok={note.ok}>{note.text}</Notice>}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card title="รายละเอียดการเชื่อมต่อ">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-4 p-5 text-sm">
              <div><dt className="text-xs text-slate-500">วิธีเชื่อม</dt><dd className="font-medium text-slate-900">Webhook ({pfName(pf)})</dd></div>
              <div><dt className="text-xs text-slate-500">ที่เก็บลิงก์</dt><dd className="font-medium text-slate-900">เบราว์เซอร์นี้เท่านั้น</dd></div>
              <div className="col-span-2"><dt className="text-xs text-slate-500">ลิงก์ Webhook</dt><dd className="break-all font-medium text-slate-900">{url}</dd></div>
            </dl>
            <div className="space-y-3 border-t border-slate-100 p-5">
              <button type="button" className={`${quiet} hover:!border-red-200 hover:!bg-red-50 hover:!text-red-600`} onClick={() => setSure(true)}><Trash2 className="size-4" /> เอาลิงก์ออก</button>
              {sure && (
                <div role="alertdialog" aria-label="ยืนยันเอาลิงก์ออก" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
                  <p>เอาลิงก์ Webhook ของโปรเจ็กต์นี้ออก? บทความที่เคยส่งไปแล้วไม่ถูกลบ</p>
                  <div className="mt-2.5 flex gap-2">
                    <button type="button" className="h-9 rounded-lg bg-red-600 px-3 text-sm font-semibold text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-red-600" onClick={remove}>เอาออก</button>
                    <button type="button" className={quiet} onClick={() => setSure(false)}>ไม่เอาออก</button>
                  </div>
                </div>
              )}
            </div>
          </Card>
          <Card title="ประวัติการส่ง"><Empty title="ยังไม่บันทึกประวัติการส่งผ่าน Webhook" text="ดูผลการรับข้อมูลได้ใน Zapier หรือ Make ของคุณ การส่งอัตโนมัติจาก Autoblog ยังไม่รองรับ" /></Card>
        </div>
        <div className="space-y-5">
          <Card title="ข้อมูลที่ส่งไป">
            <div className="p-5">
              <pre className="overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs leading-relaxed text-slate-100">{'{\n  "title": "ชื่อบทความ",\n  "keyword": "คีย์เวิร์ด",\n  "html": "<h2>…</h2>",\n  "markdown": "## …",\n  "cover_image": "https://…"\n}'}</pre>
            </div>
          </Card>
          <Neighbours />
        </div>
      </div>
    </div>
  );
}

/* ───────── ฟอร์มเพิ่ม Webhook ───────── */
function HookConnect({ pf, onDone, onBack }: { pf: string; onDone: () => void; onBack: () => void }) {
  const { project } = useProject();
  const [hook, setHook] = useState(() => readWebhook(project));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const valid = hook.trim().startsWith('https://') && hook.trim().length > 12;
  const test = async () => {
    setTesting(true); setMsg(null);
    try {
      await testWebhook(hook.trim());
      setMsg({ ok: true, text: 'ปลายทางรับข้อความทดสอบแล้ว ไปดูใน Zapier หรือ Make ได้เลย' });
    } catch (e: any) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setTesting(false);
    }
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) { setMsg({ ok: false, text: 'ลิงก์ต้องขึ้นต้นด้วย https://' }); return; }
    localStorage.setItem(webhookKey(project), hook.trim());
    localStorage.setItem(platformKey(project.id), pf);
    onDone();
  };
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <Card title={`เชื่อม ${pfName(pf)} ผ่าน Webhook`} aside={<Chip tone="slate">ยังไม่เชื่อม</Chip>}>
        <form onSubmit={submit} className="space-y-4 p-5">
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700"><PlatformLogo id={pf} size={36} /><p>{pfName(pf)} ยังไม่มีการเชื่อมต่อตรง ให้ส่งบทความผ่านลิงก์ Webhook ของ Zapier หรือ Make แล้วให้ตัวกลางลงในร้านหรือบล็อกของคุณอีกที</p></div>
          <div><label htmlFor="h-hook" className={label}>ลิงก์ Webhook</label><input id="h-hook" type="url" required className={field} placeholder="https://hooks.zapier.com/..." value={hook} onChange={e => { setHook(e.target.value); setMsg(null); }} /></div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`${quiet} !h-11 !rounded-xl`} disabled={testing || !valid} onClick={test}>{testing ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} ส่งข้อความทดสอบ</button>
            <button type="submit" className={primary}>บันทึกและเปิดแดชบอร์ด <ArrowRight className="size-4" /></button>
            <button type="button" className={`${quiet} !h-11 !rounded-xl`} onClick={onBack}>ยกเลิก</button>
          </div>
          {msg && <Notice ok={msg.ok}>{msg.text}</Notice>}
          <p className="text-xs text-slate-500">ลิงก์เก็บไว้ในเบราว์เซอร์นี้เท่านั้น การส่งอัตโนมัติจาก Autoblog ยังไม่รองรับ</p>
        </form>
      </Card>
      <Card title="วิธีตั้งค่าและข้อมูลที่ส่งไป">
        <div className="space-y-4 p-5 text-sm text-slate-600">
          <ol className="list-decimal space-y-2 pl-5">
            <li>ใน Zapier หรือ Make สร้างขั้นแรกเป็น Webhook แบบรับข้อมูล แล้วคัดลอกลิงก์</li>
            <li>วางลิงก์ที่นี่ กด "ส่งข้อความทดสอบ" แล้วเลือกขั้นต่อไปเป็น {pfName(pf)} ของคุณ</li>
            <li>ไปหน้าบทความ เลือกบทความ แล้วกด "ส่งไป Webhook"</li>
          </ol>
          <pre className="overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs leading-relaxed text-slate-100">{'{\n  "title": "ชื่อบทความ",\n  "keyword": "คีย์เวิร์ด",\n  "html": "<h2>…</h2>",\n  "markdown": "## …",\n  "cover_image": "https://…"\n}'}</pre>
        </div>
      </Card>
    </div>
  );
}

/* ───────── หน้าเว็บไซต์ ───────── */
export default function Sites() {
  const { project, reload } = useProject();
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [workspaceId, setWorkspaceId] = useState('');
  const [sites, setSites] = useState<Site[] | null>(null);
  const [pubs, setPubs] = useState<Publication[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [form, setForm] = useState({ ...empty, name: project.name, url: project.settings?.website || '' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [needPlugin, setNeedPlugin] = useState(''); // URL เว็บที่ต้องใช้ปลั๊กอินของเรา
  const [notes, setNotes] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [busyId, setBusyId] = useState('');
  const [passwordFor, setPasswordFor] = useState('');
  const [credentials, setCredentials] = useState({ username: '', appPassword: '' });
  const [view, setView] = useState('overview'); // 'overview' | 'connect:<pf>' | 'wp' | 'hook'
  const [hookTick, setHookTick] = useState(0); // บังคับอ่าน localStorage ใหม่หลังบันทึก/ลบ Webhook

  // เว็บของโปรเจ็กต์นี้ กับเว็บอื่นในบัญชีที่หยิบมาใช้ได้
  const mine = sites?.filter(s => s.id === project.site_id) || [];
  const others = sites?.filter(s => s.id !== project.site_id) || [];
  const wp = mine[0];
  const hookUrl = hookTick >= 0 ? readWebhook(project) : '';
  const hookPf = localStorage.getItem(platformKey(project.id)) || 'other';

  const link = async (siteId: string) => {
    try {
      await setProjectSite(project.id, siteId);
      await reload();
    } catch (e: any) {
      setFormError(e.message || 'ผูกเว็บกับโปรเจ็กต์ไม่สำเร็จ');
    }
  };

  useEffect(() => {
    currentUser().then(({ data: { user } }) => {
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
      listPublications(id).then(setPubs).catch(() => setPubs([]));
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
      setView('connect:wp');
      return;
    }
    setSaving(true);
    setView('connect:wp');
    (async () => {
      const existing = sites.find(s => s.url === result.url && s.workspace_id === result.workspaceId);
      // เว็บเดิม = ต่ออายุรหัส ไม่สร้างรายการซ้ำ
      const saved = existing
        ? { id: existing.id, ...(await updateSitePassword(existing.id, result)) }
        : await addSite(result);
      await load();
      await link(saved.id);
      note(saved.id, true, `เชื่อมต่อแล้วในชื่อ ${saved.wpUser}`);
      setView('wp');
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
      await link(id);
      note(id, true, `เชื่อมต่อแล้วในชื่อ ${wpUser}`);
      setView('wp');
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
      note(site.id, true, `ใช้งานได้ (${r.wpUser}) พบ ${r.categories.length} หมวดหมู่ ส่งบทความขึ้นเว็บได้เลย`);
      load();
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
    setBusyId(site.id);
    try {
      await unlinkSite(site.id);
      await deleteSite(site.id);
      await load();
      await reload();
      setView('overview');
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

  const [kind, key] = view.split(':');
  let body: ReactNode;

  if (kind === 'wp' && wp) {
    body = (
      <WpDashboard site={wp} pubs={pubs} note={notes[wp.id]} busy={busyId === wp.id} passwordOpen={passwordFor === wp.id} credentials={credentials}
        onBack={() => setView('overview')} onTest={() => test(wp)}
        onTogglePassword={() => { setPasswordFor(passwordFor === wp.id ? '' : wp.id); setCredentials({ username: wp.wp_username || '', appPassword: '' }); }}
        onCredentials={setCredentials} onChangePassword={e => changePassword(e, wp)} onRemove={() => remove(wp)} />
    );
  } else if (kind === 'hook' && hookUrl) {
    body = <HookDashboard pf={hookPf} url={hookUrl} onBack={() => setView('overview')} onChanged={() => setHookTick(t => t + 1)} />;
  } else if (kind === 'connect') {
    const pf = key;
    const step = needPlugin ? 1 : 0;
    body = (
      <div className="space-y-5">
        <header className="space-y-4">
          <button type="button" onClick={() => setView('overview')} className={`inline-flex items-center gap-1.5 rounded text-sm font-semibold text-slate-600 hover:text-emerald-700 ${ring}`}><ArrowLeft className="size-4" /> เว็บไซต์ทั้งหมด</button>
          <div className="flex items-center gap-4"><Mascot pose="gear" className="hidden size-24 shrink-0 sm:block" /><PlatformLogo id={pf} size={52} /><div><h1 className="text-2xl font-bold text-slate-900">เชื่อมเว็บ {pfName(pf)}</h1><p className="mt-0.5 text-sm text-slate-600">เชื่อมเสร็จแล้วเว็บนี้จะมีแดชบอร์ดของตัวเอง แยกจากเว็บอื่น</p></div></div>
        </header>
        {pf !== 'wp' ? (
          <HookConnect pf={pf} onBack={() => setView('overview')} onDone={() => { setHookTick(t => t + 1); setView('hook'); }} />
        ) : sites === null ? (
          <p className="flex items-center gap-2 py-10 text-sm text-slate-500" role="status"><Loader2 className="size-5 animate-spin" /> กำลังโหลด…</p>
        ) : (
          <div className="space-y-5">
            <ol className="grid gap-2 sm:grid-cols-3" aria-label="เช็กลิสต์การเชื่อมต่อ">
              {['บอกที่อยู่เว็บ', 'ติดตั้งตัวช่วย (ถ้าเว็บยังไม่มี)', 'กดอนุมัติใน WordPress'].map((t, i) => {
                const done = i < step, active = i === step || (i === 2 && saving && !needPlugin);
                return (
                  <li key={t} aria-current={active ? 'step' : undefined} className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 ${active ? 'border-emerald-300 bg-emerald-50/70' : 'border-slate-200 bg-white'}`}>
                    <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${done ? 'bg-[#0B8A62] text-white' : active ? 'border-2 border-emerald-600 text-emerald-700' : 'border-2 border-slate-300 text-slate-400'}`}>{done ? <Check className="size-3.5" /> : i + 1}</span>
                    <b className={`text-sm ${done ? 'text-slate-500' : 'text-slate-900'}`}>{t}</b>
                  </li>
                );
              })}
            </ol>
            <Card title="เชื่อม WordPress" aside={<Chip tone={saving ? 'sky' : 'slate'}>{saving ? 'กำลังเชื่อม' : needPlugin ? 'รอติดตั้งตัวช่วย' : 'ยังไม่เชื่อม'}</Chip>}>
              <div className="grid gap-5 p-5 xl:grid-cols-[minmax(0,1fr)_14rem]">
                <div className="space-y-5">
                  {loadError && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="alert">{loadError} <button type="button" onClick={load} className="font-semibold underline">ลองใหม่</button></div>}
                  {!needPlugin ? (
                    <form onSubmit={connect} className="grid gap-4 md:grid-cols-2">
                      {input('url', 'ที่อยู่เว็บของคุณ', { required: true, placeholder: 'https://example.com', inputMode: 'url' })}
                      {input('name', 'ชื่อเรียก (ไม่บังคับ)', { placeholder: 'เช่น เว็บลูกค้า A', maxLength: 80 })}
                      {formError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 md:col-span-2" role="alert">{formError}</p>}
                      <div className="flex flex-wrap items-center gap-3 md:col-span-2">
                        <button type="submit" disabled={saving || !workspaceId} className={primary}>
                          {saving ? <><Loader2 className="size-4 animate-spin" /> กำลังเชื่อมต่อ…</> : <>เชื่อมต่อ WordPress <ArrowRight className="size-4" /></>}
                        </button>
                        <span className="text-xs text-slate-500">ระบบจะพาไปหน้าเว็บของคุณ ล็อกอินแล้วกดอนุมัติ ก็เชื่อมเสร็จ เราไม่เห็นรหัสผ่านที่คุณใช้ล็อกอิน</span>
                      </div>
                    </form>
                  ) : (
                    <div className="space-y-4 text-sm leading-relaxed text-slate-700">
                      <p>เว็บ <b className="break-all">{needPlugin.replace(/^https?:\/\//, '')}</b> ต้องมี "ตัวช่วยเชื่อมต่อ" ของเราก่อน เป็นปลั๊กอินเล็กๆ ติดตั้งครั้งเดียว ไม่แตะเนื้อหาเดิมของเว็บ</p>
                      <ol className="space-y-3">
                        <li className="flex flex-wrap items-center gap-3"><b className="w-5">1.</b><span>ดาวน์โหลดไฟล์</span><a href="/ciphertheseo-connector.zip" download className={quiet}><Download className="size-4" /> ตัวช่วย .zip</a></li>
                        <li className="flex flex-wrap items-center gap-3"><b className="w-5">2.</b><span>ใน WordPress กด "อัปโหลดปลั๊กอิน" เลือกไฟล์ กด "ติดตั้ง" แล้ว "เปิดใช้งาน"</span>
                          <a href={`${needPlugin}/wp-admin/plugin-install.php?tab=upload`} target="_blank" rel="noopener noreferrer" className={quiet}><ExternalLink className="size-4" /> เปิดหน้าอัปโหลด</a></li>
                        <li className="flex flex-wrap items-center gap-3"><b className="w-5">3.</b><span>กลับมากดเช็กอีกครั้ง</span>
                          <button type="button" className={primary} disabled={saving} onClick={e => connect(e as unknown as React.FormEvent)}>
                            {saving ? <><Loader2 className="size-4 animate-spin" /> กำลังเช็ก…</> : <><RefreshCw className="size-4" /> ติดตั้งแล้ว เช็กอีกครั้ง</>}
                          </button></li>
                      </ol>
                      {formError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{formError}</p>}
                      <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-amber-900">ไม่สะดวกทำเอง? ทักแชททีมงาน เราเข้าไปช่วยติดตั้งให้ได้ ใช้เวลาไม่ถึง 5 นาที</p>
                    </div>
                  )}
                  <details className="text-sm text-slate-600">
                    <summary className="cursor-pointer font-semibold text-slate-800">กดเชื่อมต่อไม่ได้? ใส่รหัสเอง</summary>
                    <form onSubmit={submit} className="mt-3 max-w-xl space-y-4">
                      <p className="text-xs text-slate-500">ในหลังบ้าน WordPress ไปที่ ผู้ใช้ &gt; โปรไฟล์ หัวข้อ Application Passwords ตั้งชื่อแล้วกดเพิ่ม จากนั้นคัดลอกรหัสมาใส่ (ใช้ที่อยู่เว็บจากข้อ 1)</p>
                      {input('username', 'ชื่อผู้ใช้ WordPress', { required: true, autoComplete: 'off' })}
                      {input('appPassword', 'Application Password', { required: true, type: 'password', autoComplete: 'off', placeholder: 'xxxx xxxx xxxx xxxx xxxx xxxx' })}
                      <button type="submit" disabled={saving || !workspaceId || !form.url.trim()} className={quiet}>ทดสอบและบันทึก</button>
                    </form>
                  </details>
                </div>
                <div className="hidden items-center justify-center rounded-2xl bg-emerald-50/60 p-3 xl:flex"><Mascot pose={needPlugin ? 'tools' : 'laptop'} className="h-36 w-auto" /></div>
              </div>
            </Card>
          </div>
        )}
      </div>
    );
  } else {
    /* ภาพรวม: ลิสต์เว็บที่เชื่อมไว้ + เลือกแพลตฟอร์ม */
    const cards: { id: string; pf: string; name: string; host: string; status: string; tone: Tone; line: string; go: string }[] = [];
    if (wp) cards.push({ id: 'wp', pf: 'wp', name: wp.name, host: clean(wp.url), status: 'เชื่อมต่อแล้ว', tone: 'emerald', line: `ทดสอบล่าสุด ${when(wp.last_checked_at)}`, go: 'wp' });
    if (hookUrl) cards.push({ id: 'hook', pf: hookPf, name: `${pfName(hookPf)} (Webhook)`, host: (() => { try { return new URL(hookUrl).hostname; } catch { return hookUrl; } })(), status: 'ตั้งค่าลิงก์แล้ว', tone: 'emerald', line: 'ส่งผ่าน Webhook', go: 'hook' });
    const count = (pf: string) => cards.filter(s => s.pf === pf).length;

    body = (
      <div className="space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Mascot pose="globe" className="size-20 shrink-0 sm:size-28" />
            <div className="min-w-0">
            <p className="text-sm text-slate-500">โปรเจ็กต์ <b className="text-slate-800">{project.name}</b></p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">เว็บไซต์</h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">เชื่อมเว็บที่จะลงบทความ แต่ละเว็บมีแดชบอร์ดของตัวเอง ตรวจการเชื่อมต่อ ดูประวัติการส่ง ยังไม่เชื่อมก็เขียนบทความและตรวจเว็บไปก่อนได้</p>
          </div>
          </div>
          <button type="button" className={primary} onClick={() => document.getElementById('pick')?.scrollIntoView({ behavior: 'smooth' })}><Plus className="size-4" /> เพิ่มเว็บ</button>
        </header>

        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-5">
            {sites === null ? (
              <p className="flex items-center gap-2 py-10 text-sm text-slate-500" role="status"><Loader2 className="size-5 animate-spin" /> กำลังโหลด…</p>
            ) : (
              <Card title={`เว็บที่เชื่อมไว้ (${cards.length})`} aside={<span className="text-xs text-slate-500">กดเว็บเพื่อเข้าแดชบอร์ดของเว็บนั้น</span>}>
                {loadError && <div className="m-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="alert">{loadError} <button type="button" onClick={load} className="font-semibold underline">ลองใหม่</button></div>}
                {others.length > 0 && !wp && (
                  <div className="m-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">
                    <p className="font-semibold">มีเว็บที่เชื่อมไว้ในบัญชีแล้ว ใช้กับโปรเจ็กต์นี้ได้เลย</p>
                    <div className="mt-2 flex flex-wrap gap-2">{others.map(o => <button key={o.id} type="button" className={quiet} onClick={() => link(o.id)}>ใช้ {clean(o.url)}</button>)}</div>
                    {formError && <p className="mt-2 text-red-700" role="alert">{formError}</p>}
                  </div>
                )}
                {cards.length === 0 ? <Empty title="ยังไม่มีเว็บที่เชื่อม" text="เลือกแพลตฟอร์มด้านล่างเพื่อเริ่ม ใช้เวลาไม่กี่นาที" /> : (
                  <ul className="grid gap-3 p-4 md:grid-cols-2 2xl:grid-cols-3">
                    {cards.map(s => (
                      <li key={s.id}>
                        <button type="button" onClick={() => setView(s.go)} className={`flex h-full w-full flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-emerald-400 hover:bg-emerald-50/30 ${ring}`}>
                          <span className="flex items-start gap-3"><PlatformLogo id={s.pf} size={44} /><span className="min-w-0 flex-1"><b className="block truncate text-slate-900">{s.name}</b><span className="block truncate text-xs text-slate-500">{s.host}</span></span></span>
                          <span className="flex flex-wrap items-center gap-2"><Chip tone={s.tone}>{s.status}</Chip><span className="text-xs text-slate-500">{pfName(s.pf)}</span></span>
                          <span className="text-xs text-slate-500">{s.line}</span>
                          <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-emerald-700">เปิดแดชบอร์ด <ArrowRight className="size-4" /></span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )}

            <section id="pick" aria-label="เลือกแพลตฟอร์ม" className="scroll-mt-4 space-y-3">
              <h2 className="font-semibold text-slate-900">เพิ่มเว็บใหม่ เลือกแพลตฟอร์ม</h2>
              <div className="grid gap-3 sm:grid-cols-3 2xl:grid-cols-6">
                {PLATFORMS.map(p => {
                  const taken = p.id === 'wp' && !!wp;
                  return (
                    <button key={p.id} type="button" disabled={taken} onClick={() => { setFormError(''); setView(`connect:${p.id}`); }} className={`relative rounded-2xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-emerald-500 hover:bg-emerald-50/40 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-slate-200 disabled:hover:bg-white ${ring}`}>
                      <PlatformLogo id={p.id} size={40} />
                      <b className="mt-2 block text-sm text-slate-900">{p.name}</b><span className="block text-xs text-slate-500">{p.d}</span>
                      {p.tag && <span className="absolute right-3 top-3 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">{p.tag}</span>}
                      {count(p.id) > 0 && <span className="mt-2 block text-xs font-semibold text-emerald-700">เชื่อมแล้ว</span>}
                    </button>
                  );
                })}
              </div>
              <p className="text-sm leading-relaxed text-slate-500">1 โปรเจ็กต์เชื่อมได้ 1 เว็บ WordPress ถ้ามีหลายเว็บ ให้สร้างโปรเจ็กต์แยก บทความจะได้ไม่ปนกัน ส่วน Webhook ตั้งได้ 1 ลิงก์ต่อโปรเจ็กต์</p>
            </section>
          </div>
          <aside className="space-y-5 xl:sticky xl:top-4"><Neighbours host={wp ? clean(wp.url) : undefined} siteId={wp?.id} /></aside>
        </div>
      </div>
    );
  }

  return (
    <AppLayout user={user}>
      <div className="space-y-5">
        <NextStep page="sites" done={!!project.site_id} />
        {body}
      </div>
    </AppLayout>
  );
}
