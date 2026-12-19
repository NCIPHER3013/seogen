import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Auto-detect offline mode: fallback to Mock mode if keys are empty/default or if explicitly asked.
const FORCE_OFFLINE = import.meta.env.VITE_OFFLINE_MODE === 'true';

const isDummy = FORCE_OFFLINE || 
                !supabaseUrl || 
                !supabaseAnonKey || 
                supabaseUrl === 'YOUR_SUPABASE_URL_HERE' || 
                supabaseAnonKey === 'YOUR_SUPABASE_ANON_KEY_HERE' ||
                !supabaseUrl.startsWith('http');

let client;

if (isDummy) {
  console.warn('Using offline mock Supabase client to prevent Failed to fetch errors.');
  
  client = {
    auth: {
      getUser: async () => ({ data: { user: { id: 'mock-id', email: 'user@example.com' } }, error: null }),
      onAuthStateChange: (cb: any) => { 
        cb('SIGNED_IN', { user: { id: 'mock-id', email: 'user@example.com' } }); 
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
      signInWithPassword: async () => ({ data: { user: { id: 'mock-id' } }, error: null }),
      signUp: async () => ({ data: { user: { id: 'mock-id' } }, error: null }),
      signInWithOtp: async () => ({ data: {}, error: null }),
      signInWithOAuth: async () => ({ data: {}, error: null }),
      signOut: async () => ({ error: null }),
      getSession: async () => ({ data: { session: { user: { id: 'mock-id', email: 'user@example.com' } } }, error: null }),
      refreshSession: async () => ({ data: { session: null }, error: null }),
    },
    from: () => {
      const result = { data: [], error: null };
      const chain: any = new Proxy(function () {}, {
        get: (_t, prop) => (prop === 'then' ? (res: any) => Promise.resolve(result).then(res) : chain),
        apply: () => chain,
      });
      return chain;
    },
  } as any;
} else {
  client = createClient(supabaseUrl, supabaseAnonKey);
}

export const supabase = client;

/** ผู้ใช้ที่ล็อกอินอยู่ อ่านจากเซสชันในเครื่อง (getUser ยิงเซิร์ฟเวอร์ทุกครั้ง ทำให้หน้าช้า)
 *  ใช้แสดงผลเท่านั้น สิทธิ์เข้าถึงข้อมูลตรวจที่ฐานข้อมูลและเซิร์ฟเวอร์เสมอ */
export async function currentUser() {
  const { data } = await supabase.auth.getSession();
  return { data: { user: data.session?.user ?? null }, error: null };
}

const workspaceKey = (userId?: string) => `workspace_id_${userId}`;
export const forgetWorkspaceId = async () => localStorage.removeItem(workspaceKey((await currentUser()).data.user?.id));

/** workspace ส่วนตัวไม่เปลี่ยน ถามครั้งเดียวแล้วจำไว้ */
export async function personalWorkspaceId(): Promise<string> {
  const key = workspaceKey((await currentUser()).data.user?.id);
  const saved = localStorage.getItem(key);
  if (saved) return saved;
  const { data, error } = await supabase.rpc('ensure_personal_workspace');
  if (error || !data) throw new Error('เชื่อมฐานข้อมูลไม่ได้');
  localStorage.setItem(key, data);
  return data;
}
