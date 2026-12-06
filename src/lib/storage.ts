import { supabase } from './supabase';

// อัปโหลดรูป (data URI) ขึ้น Supabase Storage bucket "images" แล้วคืน public URL
// คืน null ถ้าอัปโหลดไม่สำเร็จ (ผู้เรียกควร fallback ไปเก็บในเครื่อง)
export async function uploadDataUriToStorage(dataUri: string): Promise<string | null> {
  try {
    if (!dataUri.startsWith('data:image/')) return null;
    if (!supabase || !(supabase as any).storage) return null;

    const blob = await (await fetch(dataUri)).blob();
    const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
    const fileName = `articles/${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${ext}`;

    const { error } = await supabase.storage
      .from('images')
      .upload(fileName, blob, { cacheControl: '31536000', upsert: false, contentType: blob.type || 'image/jpeg' });
    if (error) {
      console.warn('[Storage] upload failed:', error.message);
      return null;
    }
    const { data } = supabase.storage.from('images').getPublicUrl(fileName);
    return data?.publicUrl || null;
  } catch (e) {
    console.warn('[Storage] upload error:', e);
    return null;
  }
}
