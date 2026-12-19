import { useState, useEffect } from 'react';
import Mascot from '@/components/Mascot';
import { apiFetch } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { Mail, Lock, Loader2, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { motion, AnimatePresence } from 'framer-motion';
import Waves from '@/components/Waves';

export default function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'login' | 'signup' | 'magic'>('login');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let created = false;

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session && window.location.pathname === '/login') {
        navigate('/dashboard');
        if (created) return;
        created = true;
        apiFetch('/api/ensure-user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: session.user.id, email: session.user.email }),
        }).catch(() => {});
      }
    });
    
    return () => subscription.unsubscribe();
  }, [navigate]);

  const forgotPassword = async () => {
    setError(null);
    setMessage(null);
    if (!email.trim()) return setError('ใส่อีเมลก่อน แล้วกด "ลืมรหัสผ่าน" อีกครั้ง');
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    setLoading(false);
    if (error) setError('ส่งอีเมลไม่สำเร็จ รอสักครู่แล้วลองใหม่');
    else setMessage(`ส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่ ${email.trim()} แล้ว`);
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (mode === 'signup') {
        if (password !== confirmPassword) {
          setError('รหัสผ่านทั้งสองช่องไม่ตรงกัน กรุณาตรวจสอบอีกครั้ง');
          setLoading(false);
          return;
        }
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        setMessage(`ส่งอีเมลยืนยันไปที่ ${email} แล้ว กดลิงก์ในอีเมลเพื่อเริ่มใช้งาน (ไม่เจอให้ดูในกล่องสแปม)`);
      } else if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === 'magic') {
        const { error } = await supabase.auth.signInWithOtp({ email });
        if (error) throw error;
        setMessage(`ส่งลิงก์เข้าสู่ระบบไปที่ ${email} แล้ว`);
      }
    } catch (err: any) {
      if (err.message === 'Failed to fetch') {
        setError('ไม่สามารถเชื่อมต่อฐานข้อมูลได้ (Supabase ปลายทางไม่ถูกต้อง หรืออินเทอร์เน็ตมีปัญหา)');
      } else {
        const known: Record<string, string> = {
          'Invalid login credentials': 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
          'Email not confirmed': 'ยังไม่ได้ยืนยันอีเมล กดลิงก์ในอีเมลที่เราส่งให้ก่อน',
          'User already registered': 'อีเมลนี้สมัครไว้แล้ว ลองเข้าสู่ระบบ',
        };
        setError(known[err.message] || err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/dashboard`
        }
      });
      if (error) throw error;
    } catch (err: any) {
      if (err.message === 'Failed to fetch') {
        setError('ไม่สามารถเชื่อมต่อฐานข้อมูลได้');
      } else {
        setError(err.message);
      }
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 paper-grid font-sans selection:bg-emerald-500/30">
      
      {/* Left panel */}
      <div className="hidden lg:flex flex-col justify-between p-12 relative overflow-hidden bg-[#0B8A62] text-white">
        <div className="absolute inset-0 pointer-events-none" aria-hidden>
          <Waves rotation={90} lineColor="#3aa583" accentColor="#ffffff" backgroundColor="#0B8A62" spacing={20} amplitude={36} speed={0.4} mouseInteraction mouseRadius={180} clickRipple={false} dpr={1} />
        </div>
        <div className="relative flex items-center gap-3">
          <Mascot pose="face" className="size-12 rounded-xl bg-white p-1" />
          <span className="font-heading text-2xl font-bold tracking-tight">CipherTheSeo</span>
        </div>
        <div className="relative max-w-md">
          <h1 className="font-heading text-4xl xl:text-5xl font-bold leading-[1.2] mb-5">บทความ SEO ทั้งชุด พร้อมภาพ ในไม่กี่นาที</h1>
          <ul className="space-y-3 text-lg text-white/90">
            {['ใส่คีย์เวิร์ดแล้วให้ระบบร่างให้', 'ปรับโครงหัวข้อก่อนเขียนได้', 'ส่งออกเป็น Word พร้อมใช้'].map(t => (
              <li key={t} className="flex items-center gap-3"><span className="size-5 rounded-full bg-white/20 flex items-center justify-center text-xs">✓</span>{t}</li>
            ))}
          </ul>
        </div>
        <Mascot pose="hero" className="absolute bottom-6 right-6 h-56 xl:h-72" />
        <p className="relative text-sm text-white/70">ข้อมูลบัญชีของคุณถูกเก็บอย่างปลอดภัย</p>
      </div>

      {/* Right Login Panel */}
      <div className="flex items-center justify-center p-4 sm:p-12 relative">
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="w-full max-w-md relative z-10"
        >
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10">
            
            <div className="flex lg:hidden items-center justify-center gap-3 font-heading font-bold text-2xl mb-8">
              <Mascot pose="face" className="size-12 rounded-xl bg-white p-1" />
              <span className="text-slate-800">CipherThe<span className="text-emerald-500 font-light">Seo</span></span>
            </div>
            
            <h2 className="font-heading text-3xl font-bold text-slate-900 mb-2 tracking-tight">
              {mode === 'login' && 'ยินดีต้อนรับกลับมา!'}
              {mode === 'signup' && 'เริ่มต้นใช้งานฟรี'}
              {mode === 'magic' && 'เข้าสู่ระบบรวดเร็ว'}
            </h2>
            <p className="text-slate-500 text-base mb-8">
              {mode === 'login' && 'เข้าสู่ระบบเพื่อสร้างบทความของคุณต่อ'}
              {mode === 'signup' && 'สมัครสมาชิกและสัมผัสความสามารถของ AI'}
              {mode === 'magic' && 'รับลิงก์วิเศษเพื่อเข้าสู่ระบบโดยไม่ต้องใช้รหัสผ่าน'}
            </p>

            <form onSubmit={handleEmailAuth} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email" className="font-semibold text-slate-700">อีเมล (Email)</Label>
                <div className="relative">
                  <Mail className="w-5 h-5 absolute left-4 top-3 text-slate-400" />
                  <Input 
                    id="email" 
                    type="email" 
                    placeholder="name@example.com" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-12"
                    required
                  />
                </div>
              </div>

              {mode !== 'magic' && (
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="password" className="font-semibold text-slate-700">รหัสผ่าน (Password)</Label>
                    {mode === 'login' && <button type="button" onClick={forgotPassword} disabled={loading} className="text-sm font-semibold text-emerald-700 hover:underline">ลืมรหัสผ่าน</button>}
                  </div>
                  <div className="relative">
                    <Lock className="w-5 h-5 absolute left-4 top-3 text-slate-400" />
                    <Input 
                      id="password" 
                      type="password" 
                      placeholder="••••••••" 
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-12"
                      required
                    />
                  </div>
                </div>
              )}

              {mode === 'signup' && (
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword" className="font-semibold text-slate-700">ยืนยันรหัสผ่าน (Confirm Password)</Label>
                  <div className="relative">
                    <Lock className="w-5 h-5 absolute left-4 top-3 text-slate-400" />
                    <Input 
                      id="confirmPassword" 
                      type="password" 
                      placeholder="••••••••" 
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="pl-12"
                      required
                    />
                  </div>
                </div>
              )}

              <AnimatePresence>
                {error && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                    <div className="p-4 text-sm text-red-600 bg-red-50 rounded-xl border border-red-200 font-medium">{error}</div>
                  </motion.div>
                )}
                {message && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                    <div className="p-4 text-sm text-emerald-700 bg-emerald-50 rounded-xl border border-emerald-200 font-medium">{message}</div>
                  </motion.div>
                )}
              </AnimatePresence>

              <Button type="submit" size="lg" className="w-full mt-2" disabled={loading}>
                {loading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : null}
                {mode === 'login' ? 'เข้าสู่ระบบ' : mode === 'signup' ? 'สมัครสมาชิก' : 'ส่งลิงก์เข้าสู่ระบบ'}
                {!loading && <ArrowRight className="w-4 h-4 ml-2" />}
              </Button>
            </form>

            <div className="relative my-8">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-slate-200"></span>
              </div>
              <div className="relative flex justify-center text-xs font-semibold">
                <span className="bg-white px-4 text-slate-400">หรือ</span>
              </div>
            </div>

            <Button type="button" variant="outline" size="lg" className="w-full" onClick={handleGoogleLogin} disabled={loading}>
              <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              เข้าสู่ระบบด้วย Google
            </Button>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-8 text-sm">
              {mode === 'login' ? (
                <>
                  <button type="button" onClick={() => setMode('signup')} className="text-slate-600 hover:text-emerald-700 font-semibold underline-offset-4 hover:underline transition-colors">สร้างบัญชีใหม่</button>
                  <span className="hidden sm:inline text-slate-300">•</span>
                  <button type="button" onClick={() => setMode('magic')} className="text-slate-600 hover:text-emerald-700 font-semibold underline-offset-4 hover:underline transition-colors">ใช้ Magic Link</button>
                </>
              ) : mode === 'signup' ? (
                <button type="button" onClick={() => setMode('login')} className="text-slate-600 hover:text-emerald-700 font-semibold underline-offset-4 hover:underline transition-colors">มีบัญชีอยู่แล้ว? เข้าสู่ระบบ</button>
              ) : (
                <button type="button" onClick={() => setMode('login')} className="text-slate-600 hover:text-emerald-700 font-semibold underline-offset-4 hover:underline transition-colors">กลับไปยังหน้าเข้าสู่ระบบ</button>
              )}
            </div>

          </div>
        </motion.div>
      </div>
    </div>
  );
}
