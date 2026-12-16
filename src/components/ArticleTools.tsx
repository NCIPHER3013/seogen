// เครื่องมือในตัวแก้ไขบทความ: คะแนน SEO, เขียนใหม่ด้วย AI, ลิงก์ภายใน, แคปชันโซเชียล, เวอร์ชันเก่า
import React, { useEffect, useState } from 'react';
import { Check, Copy, Loader2, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { seoChecks, seoScore, splitSections } from '@/lib/seoScore';
import { addInternalLinks, listRevisions, reindexSite, rewriteText, saveRevision, socialCaptions, type Revision } from '@/lib/tools';
import { getWorkspaceId, listPublications, listSites, type Site } from '@/lib/wordpress';

const field = 'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-600';
const quiet = 'inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50';
const primary = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0B8A62] px-5 text-sm font-semibold text-white hover:bg-[#097552] disabled:opacity-60';
const TABS = [['score', 'คะแนน SEO'], ['rewrite', 'เขียนใหม่'], ['links', 'ลิงก์ภายใน'], ['social', 'โซเชียล'], ['history', 'เวอร์ชันเก่า']] as const;
const ACTIONS = [['rewrite', 'เขียนใหม่'], ['longer', 'ยาวขึ้น'], ['shorter', 'สั้นลง'], ['list', 'ทำเป็นรายการ'], ['table', 'ทำเป็นตาราง'], ['keyword', 'ใส่คีย์เวิร์ด'], ['custom', 'สั่งเอง']];

interface Props {
  open: boolean;
  onClose: () => void;
  article: { id: string; title: string; content: string; keyword?: string; cover_image?: string };
  onApply: (content: string) => void;
}

type Proposal = { index: number; before: string; after: string; heading: string };

export default function ArticleTools({ open, onClose, article, onApply }: Props) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('score');
  const [keyword, setKeyword] = useState('');
  const [sites, setSites] = useState<Site[]>([]);
  const [siteId, setSiteId] = useState('');
  const [postUrl, setPostUrl] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [picked, setPicked] = useState<number[]>([]);
  const [action, setAction] = useState('rewrite');
  const [instruction, setInstruction] = useState('');
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [linked, setLinked] = useState<{ markdown: string; added: { anchor: string; url: string }[] } | null>(null);
  const [captions, setCaptions] = useState<Record<string, string> | null>(null);
  const [copied, setCopied] = useState('');
  const [revisions, setRevisions] = useState<Revision[] | null>(null);

  const content = article.content || '';
  const sections = splitSections(content);
  const checks = seoChecks(article.title || '', content, keyword, sites.map(s => new URL(s.url).host), !!article.cover_image);

  useEffect(() => {
    if (!open) return;
    setKeyword(article.keyword || '');
    setError(''); setMessage(''); setPicked([]); setProposals([]); setLinked(null); setCaptions(null); setRevisions(null); setPostUrl('');
    (async () => {
      try {
        const workspaceId = await getWorkspaceId();
        const [list, history] = await Promise.all([listSites(workspaceId), listPublications(workspaceId, [article.id]).catch(() => [])]);
        setSites(list);
        setSiteId(list[0]?.id || '');
        setPostUrl(history.find(p => p.status === 'publish')?.wp_url || '');
      } catch {
        setSites([]);
      }
    })();
  }, [open, article.id]);

  useEffect(() => {
    if (open && tab === 'history') listRevisions(article.id).then(setRevisions).catch(e => setError(e.message));
  }, [open, tab, article.id, content]);

  const work = async (label: string, job: () => Promise<void>) => {
    setBusy(label); setError(''); setMessage('');
    try { await job(); } catch (e: any) { setError(e.message); } finally { setBusy(''); }
  };

  const apply = async (next: string, note: string) => {
    await saveRevision(article.id, content, note);
    onApply(next);
    setMessage('ใส่ในบทความแล้ว อย่าลืมกดบันทึก');
  };

  const propose = () => work('rewrite', async () => {
    setProposals([]);
    for (const index of [...picked].sort((a, b) => a - b)) {
      const section = sections[index];
      const { text } = await rewriteText({ text: section.text.trim(), action, instruction, keyword });
      const tail = section.text.match(/\s*$/)![0];
      setProposals(list => [...list, { index, before: section.text, after: text + tail, heading: section.heading }]);
    }
  });

  const accept = async (chosen: Proposal[]) => {
    // แทนที่ตามข้อความเดิม หัวข้อเลื่อนตำแหน่งก็ไม่แทนผิดที่
    let next = content;
    for (const p of chosen) next = next.replace(p.before, () => p.after);
    await apply(next, 'ก่อนเขียนใหม่ด้วย AI');
    setProposals(list => list.filter(p => !chosen.includes(p)));
    setPicked([]);
  };

  const copy = async (name: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopied(name);
    setTimeout(() => setCopied(''), 1500);
  };

  const spinner = <Loader2 className="size-4 animate-spin" />;

  return (
    <Dialog open={open} onOpenChange={o => { if (!o && !busy) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto bg-white sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>เครื่องมือบทความ</DialogTitle>
          <DialogDescription>ทุกการแก้เก็บของเดิมไว้ในแท็บ "เวอร์ชันเก่า"</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-1 border-b border-slate-200" role="tablist">
          {TABS.map(([value, text]) => (
            <button key={value} role="tab" aria-selected={tab === value} onClick={() => { setTab(value); setError(''); setMessage(''); }}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${tab === value ? 'border-emerald-600 text-emerald-800' : 'border-transparent text-slate-500'}`}>
              {text}
            </button>
          ))}
        </div>

        {(tab === 'score' || tab === 'rewrite' || tab === 'links') && (
          <label className="text-sm font-semibold text-slate-800">คีย์เวิร์ดหลัก
            <input className={`${field} mt-1.5 font-normal`} value={keyword} onChange={e => setKeyword(e.target.value)} />
          </label>
        )}
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
        {message && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800" role="status">{message}</p>}

        {tab === 'score' && (
          <div className="space-y-2">
            <p className="text-2xl font-bold text-slate-900">{seoScore(checks)}<span className="text-base text-slate-500"> / 100</span></p>
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {checks.map(c => (
                <li key={c.label} className="flex items-start gap-2 p-3 text-sm">
                  {c.ok ? <Check className="size-4 shrink-0 text-emerald-600" aria-label="ผ่าน" /> : <X className="size-4 shrink-0 text-red-600" aria-label="ควรแก้" />}
                  <span className="text-slate-800">{c.label}{!c.ok && <span className="block text-xs text-slate-500">{c.hint}</span>}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {tab === 'rewrite' && (
          <div className="space-y-3">
            <fieldset className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 p-2">
              <legend className="px-1 text-xs text-slate-500">เลือกส่วนที่จะแก้</legend>
              {sections.map((s, i) => (
                <label key={i} className="flex items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-slate-50">
                  <input type="checkbox" className="accent-emerald-600" checked={picked.includes(i)}
                    onChange={e => setPicked(p => e.target.checked ? [...p, i] : p.filter(n => n !== i))} />
                  {s.heading}
                </label>
              ))}
            </fieldset>
            <div className="flex flex-wrap gap-2">
              <select className={`${field} !w-48`} value={action} onChange={e => setAction(e.target.value)} aria-label="ให้ AI ทำอะไร">
                {ACTIONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
              <button className={primary} disabled={!!busy || !picked.length || (action === 'custom' && !instruction.trim())} onClick={propose}>
                {busy === 'rewrite' && spinner} ให้ AI เสนอ
              </button>
            </div>
            {action === 'custom' && <input className={field} placeholder="บอก AI ว่าต้องการอะไร" value={instruction} onChange={e => setInstruction(e.target.value)} />}
            {proposals.length > 1 && (
              <div className="flex gap-2">
                <button className={primary} disabled={!!busy} onClick={() => accept(proposals)}>รับทั้งหมด</button>
                <button className={quiet} disabled={!!busy} onClick={() => setProposals([])}>ปฏิเสธทั้งหมด</button>
              </div>
            )}
            {proposals.map(p => (
              <div key={p.index} className="space-y-2 rounded-lg border border-slate-200 p-3">
                <p className="text-sm font-semibold text-slate-900">{p.heading}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {([['เดิม', p.before, 'bg-slate-50'], ['ใหม่', p.after, 'bg-emerald-50']] as const).map(([name, text, bg]) => (
                    <div key={name}>
                      <p className="mb-1 text-xs text-slate-500">{name}</p>
                      <pre className={`max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-md p-2 font-sans text-xs text-slate-700 ${bg}`}>{text.trim()}</pre>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button className={quiet} disabled={!!busy} onClick={() => accept([p])}><Check className="size-4" /> รับ</button>
                  <button className={quiet} disabled={!!busy} onClick={() => setProposals(list => list.filter(x => x !== p))}><X className="size-4" /> ปฏิเสธ</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'links' && (sites.length === 0 ? (
          <p className="text-sm text-slate-500">ต้องเชื่อมเว็บ WordPress ก่อน ที่เมนู "เว็บไซต์"</p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">ระบบเลือกหน้าที่เกี่ยวข้องจากเว็บของคุณ แล้วใส่ลิงก์บนข้อความเดิม ไม่เขียนเนื้อหาใหม่</p>
            <div className="flex flex-wrap gap-2">
              <select className={`${field} !w-56`} value={siteId} onChange={e => { setSiteId(e.target.value); setLinked(null); }} aria-label="เว็บไซต์">
                {sites.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <button className={primary} disabled={!!busy} onClick={() => work('links', async () => {
                const result = await addInternalLinks(siteId, content, keyword);
                setLinked(result);
                if (!result.added.length) setMessage(result.indexed ? `ไม่พบจุดที่เหมาะจะใส่ลิงก์ (เว็บมี ${result.indexed} หน้า)` : 'เว็บนี้ยังไม่มีโพสต์ที่เผยแพร่ จึงยังไม่มีหน้าให้ลิงก์ไปหา');
              })}>{busy === 'links' && spinner} หาลิงก์</button>
              <button className={quiet} disabled={!!busy} onClick={() => work('index', async () => {
                const { pages } = await reindexSite(siteId);
                setMessage(`อัปเดตรายการหน้าเว็บแล้ว ${pages} หน้า`);
              })}>{busy === 'index' && spinner} อัปเดตรายการหน้า</button>
            </div>
            {linked && linked.added.length > 0 && (
              <>
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {linked.added.map(l => (
                    <li key={l.url} className="p-3 text-sm"><span className="font-medium text-slate-900">{l.anchor}</span>
                      <a href={l.url} target="_blank" rel="noopener noreferrer" className="block break-all text-xs text-emerald-700 underline">{decodeURI(l.url)}</a>
                    </li>
                  ))}
                </ul>
                <button className={primary} disabled={!!busy} onClick={async () => { await apply(linked.markdown, 'ก่อนใส่ลิงก์ภายใน'); setLinked(null); }}>
                  ใส่ {linked.added.length} ลิงก์นี้
                </button>
              </>
            )}
          </div>
        ))}

        {tab === 'social' && (
          <div className="space-y-3">
            <button className={primary} disabled={!!busy} onClick={() => work('social', async () => {
              setCaptions(await socialCaptions({ title: article.title, content, url: postUrl || undefined }));
            })}>{busy === 'social' && spinner} {captions ? 'เขียนใหม่' : 'เขียนแคปชัน'}</button>
            {!postUrl && <p className="text-xs text-slate-500">บทความยังไม่ได้เผยแพร่ แคปชันจึงยังไม่มีลิงก์</p>}
            {captions && ([['facebook', 'Facebook'], ['line', 'LINE OA'], ['instagram', 'Instagram']] as const).map(([key, name]) => (
              <div key={key}>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-800">{name}</span>
                  <button className={quiet} onClick={() => copy(key, captions[key] || '')}>
                    {copied === key ? <Check className="size-4" /> : <Copy className="size-4" />} {copied === key ? 'คัดลอกแล้ว' : 'คัดลอก'}
                  </button>
                </div>
                <textarea className={`${field} h-28 py-2`} aria-label={`แคปชัน ${name}`} value={captions[key] || ''}
                  onChange={e => setCaptions({ ...captions, [key]: e.target.value })} />
              </div>
            ))}
          </div>
        )}

        {tab === 'history' && (revisions === null ? <p className="text-sm text-slate-500">กำลังโหลด…</p> : revisions.length === 0 ? (
          <p className="text-sm text-slate-500">ยังไม่มีเวอร์ชันเก่า จะมีเมื่อแก้ด้วยเครื่องมือนี้</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {revisions.map(r => (
              <li key={r.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <span className="text-slate-800">{r.note}
                  <span className="block text-xs text-slate-500">{new Date(r.created_at).toLocaleString('th-TH')} · {r.content.length.toLocaleString()} ตัวอักษร</span>
                </span>
                <button className={quiet} disabled={!!busy} onClick={() => apply(r.content, 'ก่อนย้อนเวอร์ชัน')}>ย้อนกลับไปเวอร์ชันนี้</button>
              </li>
            ))}
          </ul>
        ))}
      </DialogContent>
    </Dialog>
  );
}
