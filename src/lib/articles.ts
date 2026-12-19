import { writeMeta } from './tools';
import { supabase } from './supabase';

export type ArticleStatus = 'Draft' | 'Generating' | 'Completed' | 'Published';

export interface Article {
  id: string;
  user_id: string;
  title: string;
  content: string;
  status: ArticleStatus;
  seo_score: number;
  keyword?: string;
  language?: string;
  config_snapshot?: Record<string, any> | null;
  campaign_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ArticleMeta {
  workspaceId: string;
  campaignId: string;
  configSnapshot?: Record<string, any>;
}

export async function fetchUserArticles(): Promise<Article[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('articles')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching articles from Supabase:', error);
    return [];
  }
  return data || [];
}

/** รายการสำหรับหน้า "บทความ": ไม่ดึงเนื้อหา (ก้อนใหญ่สุด ทำให้โหลดช้า) */
export async function fetchArticleList(userId: string): Promise<Article[]> {
  const { data, error } = await supabase
    .from('articles')
    .select('id, user_id, campaign_id, title, status, seo_score, keyword, language, created_at, updated_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw new Error('โหลดบทความไม่สำเร็จ');
  return (data || []) as Article[];
}

/** เนื้อหาเฉพาะบทความที่กำลังแสดง ใช้ทำข้อความตัวอย่าง */
export async function fetchArticleContents(ids: string[]): Promise<Record<string, string>> {
  const { data } = await supabase.from('articles').select('id, content').in('id', ids);
  return Object.fromEntries((data || []).map(a => [a.id, a.content || '']));
}

export async function fetchArticleById(id: string): Promise<Article | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('articles')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();

  if (error) {
    console.error('Error fetching article from Supabase:', error);
    return null;
  }
  return data;
}

export async function saveArticle(title: string, content: string, status: ArticleStatus = 'Completed', existingId?: string, keyword?: string, language?: string, meta?: ArticleMeta): Promise<Article | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    console.warn('User not logged in, cannot save article to Supabase');
    return null;
  }

  const payload: any = {
    user_id: user.id,
    title,
    content,
    status,
    updated_at: new Date().toISOString()
  };
  
  if (keyword) payload.keyword = keyword;
  if (language) payload.language = language;
  // ส่ง meta เฉพาะเมื่อโหลด workspace จาก DB สำเร็จ (แปลว่ามีคอลัมน์เหล่านี้แล้ว)
  if (meta) {
    payload.workspace_id = meta.workspaceId;
    payload.campaign_id = meta.campaignId;
    if (meta.configSnapshot) {
      const { customApiKey, customOpenAiApiKey, ...safeConfig } = meta.configSnapshot;
      payload.config_snapshot = safeConfig;
    }
  }

  if (existingId) {
    const { data, error } = await supabase
      .from('articles')
      .update(payload)
      .eq('id', existingId)
      .eq('user_id', user.id)
      .select()
      .single();
    
    if (error) {
      console.error('Error updating article:', error);
      return null;
    }
    return data;
  } else {
    const { data, error } = await supabase
      .from('articles')
      .insert([payload])
      .select()
      .single();

    if (data?.id && content?.trim()) {
      writeMeta({ title, content, keyword })
        .then(({ description }) => supabase.from('articles').update({ meta_description: description }).eq('id', data.id))
        .catch(e => console.warn('[Meta]', e?.message));
    }
      
    if (error) {
      console.error('Error inserting article:', error);
      return null;
    }
    return data;
  }
}

export async function deleteArticle(id: string): Promise<boolean> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;

  const { error } = await supabase
    .from('articles')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    console.error('Error deleting article:', error);
    return false;
  }
  return true;
}

export async function saveMetaDescription(id: string, description: string) {
  const { error } = await supabase.from('articles').update({ meta_description: description }).eq('id', id);
  if (error) throw new Error(error.message);
}
