import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { supabase } from '@/lib/supabase';
import { DESIGNS } from './registry';
import { JOURNEY } from './kit';

/** เปลือกของหน้าตัวอย่างดีไซน์: แถบเลือกดีไซน์ 1-3 ด้านบน เนื้อหาเป็นข้อมูลจำลอง กดอะไรไม่ได้บันทึกจริง */
export default function DesignPage() {
  const { page = '', n = '1' } = useParams();
  const [user, setUser] = useState<any>(null);
  useEffect(() => { supabase.auth.getUser().then(({ data }) => setUser(data.user)); }, []);
  const set = DESIGNS.find(d => d.id === page);
  if (!set) return <Navigate to={JOURNEY.find(s => s.id === page)?.to || '/dashboard'} replace />; // เลือกดีไซน์แล้ว = ไปหน้าจริง
  const index = Math.min(Math.max(parseInt(n, 10) || 1, 1), set.variants.length) - 1;
  const View = set.variants[index];
  if (!user) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="size-6 animate-spin" /></div>;
  return (
    <AppLayout user={user}>
      <div className="-mt-2 mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm">
        <b className="text-amber-900">ตัวอย่างดีไซน์ · หน้า{set.label}</b>
        <span className="inline-flex gap-1 rounded-xl bg-white p-1 shadow-sm" role="tablist" aria-label="เลือกดีไซน์">
          {set.variants.map((_, i) => (
            <Link key={i} to={`/design/${set.id}/${i + 1}`} role="tab" aria-selected={i === index}
              className={`rounded-lg px-3 py-1 font-semibold ${i === index ? 'bg-[#0B8A62] text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
              ดีไซน์ {i + 1}{set.styles[i] ? ` · ${set.styles[i]}` : ''}
            </Link>
          ))}
        </span>
        <span className="text-amber-800">ข้อมูลจำลอง ปุ่มต่างๆ ยังไม่ทำงานจริง</span>
        <Link to={set.real} className="ml-auto font-semibold text-emerald-800 underline underline-offset-4">ดูหน้าจริงปัจจุบัน</Link>
      </div>
      <View />
    </AppLayout>
  );
}
