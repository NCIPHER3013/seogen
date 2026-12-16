import { supabase } from '@/lib/supabase';

/**
 * fetch ไปที่ /api/* พร้อมแนบ token ของผู้ใช้ที่ล็อกอินอยู่
 * เซิร์ฟเวอร์ปฏิเสธทุกคำขอที่ไม่มี token (401) — ห้ามเรียก /api ด้วย fetch ตรงๆ
 */
export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers || {});
  try {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (token) headers.set('Authorization', `Bearer ${token}`);
  } catch {
    // ไม่มีเซสชัน → ส่งไปแบบไม่มี token แล้วให้เซิร์ฟเวอร์ตอบ 401
  }
  return fetch(input, { ...init, headers });
}
