// รายงานตรวจเว็บฉบับส่งลูกค้า: ซ่อนบนจอ แสดงเฉพาะตอนสั่งพิมพ์ / บันทึกเป็น PDF
import React from 'react';
import { scoreColor } from '@/components/ScoreRing';
import type { AuditResult } from '@/lib/tools';

const readable = (url: string) => { try { return decodeURI(url); } catch { return url; } };
const LEVEL = { error: 'ต้องแก้ด่วน', warn: 'ควรแก้', info: 'ปรับให้ดีขึ้น' } as const;

export default function AuditReport({ result, site, agency, client }: { result: AuditResult; site: string; agency: string; client: string }) {
  const date = new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
  const verdict = result.score >= 80 ? 'เว็บแข็งแรง' : result.score >= 50 ? 'พอใช้ ยังดีขึ้นได้อีก' : 'ควรรีบแก้ไข';
  const h2 = 'mt-7 mb-3 border-b-2 border-[#0B8A62] pb-1 text-lg font-bold';

  return (
    <article className="hidden text-[#10231B] print:block [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
      <header className="border-b border-slate-300 pb-4">
        {agency && <p className="text-sm font-semibold text-[#0B6B4C]">{agency}</p>}
        <h1 className="mt-1 text-2xl font-bold">รายงานตรวจสุขภาพเว็บไซต์</h1>
        <p className="mt-1 break-all text-sm">{site}</p>
        <p className="text-sm text-slate-600">{client && `จัดทำสำหรับ ${client} · `}{date}</p>
      </header>

      <div className="mt-5 flex break-inside-avoid gap-6">
        {([['คะแนนรวม', result.score], ['เนื้อหารายหน้า', result.onPage], ['สุขภาพเว็บ', result.technical]] as const).map(([name, value]) => (
          <div key={name} className="flex-1 rounded-xl border border-slate-300 p-4 text-center">
            <p className="text-4xl font-bold" style={{ color: scoreColor(value) }}>{value}</p>
            <p className="text-sm">{name}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm">สรุป: {verdict} ตรวจ {result.pages.length} หน้า และ {result.checkedLinks} ลิงก์ พบเรื่องที่ควรแก้ {result.summary.length} เรื่อง</p>

      {result.summary.length > 0 && (
        <>
          <h2 className={h2}>สิ่งที่ควรแก้ก่อน</h2>
          <ol className="space-y-3">
            {result.summary.map((issue, i) => (
              <li key={issue.title} className="break-inside-avoid text-sm">
                <p className="font-bold">{i + 1}. {issue.title} <span className="font-normal text-slate-600">({LEVEL[issue.level]}, {issue.pages.length} หน้า)</span></p>
                <p>วิธีแก้: {issue.fix}</p>
                <ul className="mt-1 list-disc pl-5 text-xs text-slate-600">
                  {issue.pages.slice(0, 5).map(url => <li key={url} className="break-all">{readable(url)}</li>)}
                  {issue.pages.length > 5 && <li>และอีก {issue.pages.length - 5} หน้า</li>}
                </ul>
              </li>
            ))}
          </ol>
        </>
      )}

      <h2 className={h2}>สุขภาพเว็บ</h2>
      <table className="w-full text-sm">
        <tbody>
          {result.checks.map(c => (
            <tr key={c.label} className="break-inside-avoid border-b border-slate-200 align-top">
              <td className={`w-16 py-1.5 font-bold ${c.ok ? 'text-emerald-700' : 'text-red-700'}`}>{c.ok ? 'ผ่าน' : 'ไม่ผ่าน'}</td>
              <td className="py-1.5 pr-3 font-medium">{c.label}</td>
              <td className="py-1.5 text-slate-600">{c.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className={h2}>คะแนนรายหน้า</h2>
      <table className="w-full text-sm">
        <tbody>
          {[...result.pages].sort((a, b) => a.score - b.score).map(page => (
            <tr key={page.url} className="break-inside-avoid border-b border-slate-200 align-top">
              <td className="w-12 py-1.5 font-bold" style={{ color: scoreColor(page.score) }}>{page.score}</td>
              <td className="py-1.5">
                <p className="font-medium">{page.title || 'ไม่มี title'}</p>
                <p className="break-all text-xs text-slate-500">{readable(page.url)}</p>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  );
}
