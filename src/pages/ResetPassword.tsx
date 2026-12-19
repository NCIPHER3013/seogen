// ตั้งรหัสผ่านใหม่ หลังกดลิงก์ในอีเมล
import Mascot from '@/components/Mascot';
import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { field, label, panel, primary } from '@/lib/ui';

export default function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setReady(!!data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => { if (session) setReady(true); });
    return () => subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== again) return setError('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
    setBusy(true); setError('');
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setError('บันทึกไม่สำเร็จ รหัสผ่านต้องยาวอย่างน้อย 6 ตัวและไม่ซ้ำของเดิม');
    navigate('/dashboard', { replace: true });
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F5F8F6] p-4">
      <form onSubmit={submit} className={`${panel} w-full max-w-sm space-y-4 p-6`}>
        <Mascot pose="calm" className="mx-auto size-32" />
        <h1 className="font-heading text-2xl font-bold text-slate-900">ตั้งรหัสผ่านใหม่</h1>
        {ready === false ? (
          <p className="text-sm text-slate-600">ลิงก์หมดอายุหรือถูกใช้ไปแล้ว <Link to="/login" className="font-semibold text-emerald-700 underline">ขอลิงก์ใหม่</Link></p>
        ) : (
          <>
            <label className={label}>รหัสผ่านใหม่
              <input type="password" autoComplete="new-password" required minLength={6} className={`${field} mt-1.5`} value={password} onChange={e => setPassword(e.target.value)} />
            </label>
            <label className={label}>พิมพ์อีกครั้ง
              <input type="password" autoComplete="new-password" required minLength={6} className={`${field} mt-1.5`} value={again} onChange={e => setAgain(e.target.value)} />
            </label>
            {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
            <button type="submit" className={`${primary} w-full`} disabled={busy || !ready}>{busy && <Loader2 className="size-4 animate-spin" />} บันทึกรหัสผ่าน</button>
          </>
        )}
      </form>
    </main>
  );
}
