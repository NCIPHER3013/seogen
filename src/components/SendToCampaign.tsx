// รายการคำค้นและหัวข้อจากแผน ติ๊กเลือกแล้วส่งเข้าคิวของโปรเจ็กต์
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { itemKey, type PlanItem } from '@/lib/topicalCampaign';
import type { Suggestion } from '../../server/keywordSuggest';

interface Props {
  titles: PlanItem[];
  suggestions: Suggestion[];
  loadingSuggestions: boolean;
  suggestError: string;
  onReloadSuggestions: () => void;
  queued: Set<string>;
  projectName?: string; // ไม่มี = ยังเชื่อมฐานข้อมูลไม่ได้
  onSend: (items: PlanItem[]) => Promise<number>;
}

const STRENGTH = { 3: 'ค้นบ่อย', 2: 'ปานกลาง', 1: 'เฉพาะทาง' } as const;

export default function SendToCampaign({
  titles, suggestions, loadingSuggestions, suggestError, onReloadSuggestions, queued, projectName, onSend,
}: Props) {
  const [tab, setTab] = useState<'titles' | 'real'>('titles');
  const [picked, setPicked] = useState<Map<string, PlanItem>>(new Map());
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const active = titles.length === 0 ? 'real' : tab;
  const rows = useMemo(
    () => active === 'titles'
      ? titles.map(item => ({ item, main: item.title, sub: item.keyword, tag: '' }))
      : suggestions.map(s => ({ item: { keyword: s.keyword, title: '' }, main: s.keyword, sub: '', tag: STRENGTH[s.strength] })),
    [active, titles, suggestions],
  );
  const available = rows.filter(r => !queued.has(itemKey(r.item)));
  const allPicked = available.length > 0 && available.every(r => picked.has(itemKey(r.item)));

  const toggle = (items: PlanItem[], on: boolean) => {
    setMessage('');
    setError('');
    setPicked(prev => {
      const next = new Map(prev);
      for (const item of items) {
        if (on) next.set(itemKey(item), item);
        else next.delete(itemKey(item));
      }
      return next;
    });
  };

  const send = async () => {
    setSending(true);
    setError('');
    try {
      const count = await onSend([...picked.values()]);
      setPicked(new Map());
      setMessage(count > 0 ? `เพิ่ม ${count} รายการเข้า “${projectName}” แล้ว` : 'รายการที่เลือกมีอยู่ในโปรเจ็กต์แล้ว');
    } catch (e) {
      console.error('[TopicalMap] send failed', e);
      setError('เพิ่มเข้าแคมเปญไม่สำเร็จ ลองใหม่อีกครั้ง');
    } finally {
      setSending(false);
    }
  };

  const tabButton = (id: 'titles' | 'real', label: string) => (
    <button
      type="button"
      onClick={() => setTab(id)}
      aria-pressed={active === id}
      className={`h-10 rounded-lg px-4 text-sm font-semibold ${active === id ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' : 'text-slate-600 hover:bg-slate-50'}`}
    >
      {label}
    </button>
  );

  return (
    <section className="plate rounded-3xl overflow-hidden" aria-label="ส่งหัวข้อเข้าแคมเปญ">
      <div className="p-6 pb-3 space-y-3">
        <div>
          <h2 className="font-heading text-xl font-bold text-slate-900">{titles.length > 0 ? 'เลือกหัวข้อไปเขียนบทความ' : 'คำที่คนค้นจริงบน Google'}</h2>
          <p className="text-sm text-slate-500 mt-1">ติ๊กรายการที่ต้องการ แล้วกดเพิ่มเข้าแคมเปญ ไม่ต้องคัดลอกเอง</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {titles.length > 0 && tabButton('titles', `หัวข้อบทความจากแผน (${titles.length})`)}
          {titles.length > 0 && tabButton('real', `คำที่คนค้นจริงบน Google (${suggestions.length})`)}
        </div>
        {active === 'real' && (
          <p className="text-xs text-slate-500">
            มาจากคำแนะนำในช่องค้นหาของ Google ป้าย “ค้นบ่อย” ประมาณจากอันดับคำแนะนำ ไม่ใช่ตัวเลขยอดค้นหา
          </p>
        )}
      </div>

      {active === 'real' && loadingSuggestions ? (
        <p className="flex items-center gap-2 px-6 py-8 text-sm text-slate-500" role="status"><Loader2 className="size-4 animate-spin" /> กำลังดึงคำค้นจาก Google…</p>
      ) : active === 'real' && suggestError ? (
        <p className="px-6 py-6 text-sm text-red-600">{suggestError} <button type="button" onClick={onReloadSuggestions} className="font-semibold underline">ลองใหม่</button></p>
      ) : rows.length === 0 ? (
        <p className="px-6 py-8 text-sm text-slate-500">ยังไม่มีรายการ {active === 'real' && <button type="button" onClick={onReloadSuggestions} className="font-semibold text-emerald-700 underline">ดึงคำค้นจาก Google</button>}</p>
      ) : (
        <>
          <label className="flex items-center gap-3 border-y border-slate-200 bg-slate-50 px-6 py-2.5 text-sm font-semibold text-slate-700">
            <input type="checkbox" className="size-4 accent-[#0B8A62]" checked={allPicked} disabled={available.length === 0}
              onChange={e => toggle(available.map(r => r.item), e.target.checked)} />
            เลือกทั้งหมดในรายการนี้
          </label>
          <ul className="max-h-[420px] overflow-y-auto divide-y divide-slate-100">
            {rows.map(row => {
              const key = itemKey(row.item);
              const done = queued.has(key);
              return (
                <li key={key}>
                  <label className={`flex items-center gap-3 px-6 py-3 ${done ? '' : 'cursor-pointer hover:bg-emerald-50/50'}`}>
                    <input type="checkbox" className="size-4 shrink-0 accent-[#0B8A62]" disabled={done}
                      checked={done || picked.has(key)} onChange={e => toggle([row.item], e.target.checked)} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-slate-800">{row.main}</span>
                      {row.sub && <span className="block text-xs text-slate-500">คีย์เวิร์ด: {row.sub}</span>}
                    </span>
                    {done
                      ? <span className="flex shrink-0 items-center gap-1 text-xs text-emerald-700"><Check className="size-3.5" /> อยู่ในคิวแล้ว</span>
                      : row.tag && <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{row.tag}</span>}
                  </label>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-200 px-6 py-4">
        <p className={`text-sm ${error ? 'text-red-600' : 'text-slate-500'}`} role="status">
          {error || message || (projectName ? `เลือกแล้ว ${picked.size} รายการ` : 'ยังเชื่อมฐานข้อมูลไม่ได้ จึงยังส่งเข้าแคมเปญไม่ได้')}
        </p>
        <div className="flex flex-wrap gap-2">
          <Link to="/campaign/new" className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            ไปหน้าแคมเปญ <ArrowRight className="size-4" />
          </Link>
          <Button onClick={send} disabled={!projectName || picked.size === 0 || sending} className="h-11 px-5">
            {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} ส่งไปสร้างบทความ{picked.size > 0 && ` (${picked.size})`}
          </Button>
        </div>
      </div>
    </section>
  );
}
