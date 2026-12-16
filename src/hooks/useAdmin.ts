import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { apiFetch } from '@/lib/api';

/**
 * ถามเซิร์ฟเวอร์ว่าผู้ใช้ปัจจุบันเป็นแอดมินไหม (/api/me)
 * เซิร์ฟเวอร์ตัดสินจาก app_metadata.role หรือ ADMIN_EMAILS — ไม่ใช้ user_metadata ที่ผู้ใช้แก้เองได้
 * ค่านี้ใช้แค่ซ่อน/แสดงเมนู สิทธิ์จริงถูกตรวจที่ /api/admin/* ทุกครั้ง
 */
export function useAdmin() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!data?.session) {
          if (!cancelled) setIsAdmin(false);
          return;
        }
        const res = await apiFetch('/api/me');
        const me = res.ok ? await res.json() : null;
        if (!cancelled) setIsAdmin(!!me?.isAdmin);
      } catch (e) {
        console.error(e);
        if (!cancelled) setIsAdmin(false);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    check();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') check();
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  return { isAdmin, loading };
}
