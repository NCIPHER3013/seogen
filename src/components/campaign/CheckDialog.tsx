// ตรวจการตั้งค่าก่อนสร้าง: ค่าที่เหมือนกันโชว์ครั้งเดียว ที่ต่างกันโชว์รายบทความ และเตือนคำที่เคยสร้างแล้ว
import { AlertTriangle, Pencil } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { COUNTRIES, LANGS, TONES, label, ring, type ArticleItem, type Values } from './seo';

const SUMMARY: [string, (v: Values) => string][] = [
  ['น้ำเสียง', v => label(TONES, v.tone)],
  ['ความยาว', v => `ประมาณ ${v.lengthWords} คำ`],
  ['ภาษา', v => label(LANGS, v.language)],
  ['ประเทศ', v => label(COUNTRIES, v.targetCountry)],
  ['รูปภาพ', v => `${v.coverToggle ? 'ปก + ' : ''}${v.inlineCount} รูป`],
  ['ลิงก์ในเว็บ', v => v.includeLinks?.join(', ') || 'ไม่ใส่'],
  ['อ้างอิงข้างนอก', v => v.autoExternalLinks ? 'เปิด' : 'ปิด'],
];

export interface Made { id: string; title: string; date: string }

export default function CheckDialog({ items, open, values, made, onEdit, onOpenOld, onDrop, onClose, onConfirm }: {
  items: ArticleItem[];
  open: boolean;
  values: (item: ArticleItem) => Values;
  made: (keyword: string) => Made | undefined;
  onEdit: (item: ArticleItem) => void;
  onOpenOld: (old: Made) => void;
  onDrop: (id: string) => void;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const list = items.map(values);
  const shared = SUMMARY.filter(([, f]) => list.every(v => f(v) === f(list[0])));
  const differs = SUMMARY.filter(s => !shared.includes(s));
  const dupes = items.filter(i => made(i.keyword)).length;
  const text = `cursor-pointer rounded-lg px-1.5 text-sm font-semibold underline underline-offset-4 ${ring}`;
  const dl = (rows: typeof SUMMARY, v: Values) => (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
      {rows.map(([name, f]) => <div key={name} className="min-w-0"><dt className="text-slate-400">{name}</dt><dd className="truncate font-semibold text-[#10231B]" title={f(v)}>{f(v)}</dd></div>)}
    </dl>
  );

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="flex max-h-[88vh] w-[95vw] !max-w-3xl flex-col gap-0 overflow-hidden !rounded-3xl bg-white p-0 sm:p-0">
        <div className="border-b border-slate-200 px-8 py-6 pr-14">
          <DialogTitle className="font-heading text-2xl font-bold text-[#10231B]">ตรวจการตั้งค่าก่อนสร้าง</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-slate-500">ระบบเลือกค่าให้แล้ว ถ้าถูกต้องกดยืนยันได้เลย</DialogDescription>
        </div>
        <div className="flex-1 overflow-y-auto px-8 py-5">
          {dupes > 0 && <p className="mb-4 flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"><AlertTriangle className="size-4 shrink-0" /> มี {dupes} คำที่เคยสร้างแล้ว สร้างซ้ำจะเสียโทเคนและบทความแย่งอันดับกันเอง</p>}
          {items.length > 1 && shared.length > 0 && <div className="mb-4 rounded-2xl bg-slate-50 p-4"><p className="mb-2 text-sm font-bold">ใช้เหมือนกันทั้ง {items.length} บทความ</p>{dl(shared, list[0])}</div>}
          <ul className="divide-y divide-slate-100">
            {items.map((item, i) => {
              const old = made(item.keyword);
              const rows = items.length > 1 ? differs : SUMMARY;
              return (
                <li key={item.id} className="py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-[#10231B]">{item.keyword}</p>
                      <p className="text-sm text-slate-500">{item.title || 'ชื่อบทความ: AI คิดให้'}</p>
                    </div>
                    <button type="button" className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50 ${ring}`} onClick={() => onEdit(item)}><Pencil className="size-4" /> แก้ไข</button>
                  </div>
                  {old && (
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-rose-700">เคยสร้างเมื่อ {old.date}
                      <button type="button" className={text} onClick={() => onOpenOld(old)}>เปิดบทความเก่า</button>
                      <button type="button" className={text} onClick={() => onDrop(item.id)}>ไม่สร้างซ้ำ</button>
                    </p>
                  )}
                  {rows.length > 0 && <div className="mt-2">{dl(rows, list[i])}</div>}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-8 py-4">
          <button type="button" className={`cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200/60 ${ring}`} onClick={onClose}>ยกเลิก</button>
          <button type="button" className={`cursor-pointer rounded-xl bg-[#0B8A62] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#0A7A57] ${ring}`} onClick={onConfirm}>ยืนยันสร้าง {items.length} บทความ</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
