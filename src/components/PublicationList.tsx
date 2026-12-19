// แท็บ "เผยแพร่" ในหน้าแคมเปญ: ประวัติการส่งขึ้น WordPress ของ workspace
import { Paged } from '@/components/Pager';
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Loader2 } from 'lucide-react';
import { getWorkspaceId, listPublications, listSites, STATUS_LABEL, type Publication, type Site } from '@/lib/wordpress';
import { inProject, useProject } from '@/lib/project';

export default function PublicationList() {
  const { project } = useProject();
  const [data, setData] = useState<{ rows: Publication[]; sites: Site[] } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const workspaceId = await getWorkspaceId();
        const [rows, sites] = await Promise.all([listPublications(workspaceId), listSites(workspaceId)]);
        setData({ rows: rows.filter(r => inProject(r.articles?.campaign_id, project)), sites });
      } catch (e: any) {
        setError(e.message);
      }
    })();
  }, []);

  if (error) return <p className="p-10 text-center text-sm text-slate-500">{error}</p>;
  if (!data) return <p className="flex justify-center gap-2 p-10 text-sm text-slate-500" role="status"><Loader2 className="size-4 animate-spin" /> กำลังโหลด…</p>;
  if (data.rows.length === 0) {
    return (
      <div className="p-12 text-center text-sm text-slate-500">
        <p className="font-semibold text-slate-800">ยังไม่มีบทความที่ส่งขึ้นเว็บ</p>
        <p className="mt-1">กดปุ่ม "เผยแพร่" ในหน้าบทความ หลังจาก<Link to="/sites" className="font-semibold text-emerald-700 underline">เชื่อมเว็บ WordPress</Link></p>
      </div>
    );
  }

  return (
    <Paged items={data.rows} pagerClass="border-t border-slate-100">{rows => (
    <ul className="divide-y divide-slate-100">
      {rows.map(row => (
        <li key={`${row.article_id}-${row.site_id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4">
          <div className="min-w-0 flex-1">
            <Link to={`/article/${row.article_id}`} className="font-medium text-slate-900 hover:underline">{row.articles?.title || 'บทความ'}</Link>
            <p className="text-xs text-slate-500">
              {data.sites.find(s => s.id === row.site_id)?.name}
              {row.status === 'future' && row.scheduled_for && `, โพสต์ ${new Date(row.scheduled_for).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}`}
            </p>
            {row.error && <p className="text-xs text-red-600">{row.error}</p>}
          </div>
          <span className={`rounded-md px-2 py-1 text-xs font-semibold ${row.error ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>
            {row.error ? 'ส่งไม่สำเร็จ' : STATUS_LABEL[row.status || ''] || 'กำลังส่ง'}
          </span>
          {row.wp_url && (
            <a href={row.wp_url} target="_blank" rel="noopener noreferrer" aria-label="เปิดโพสต์บนเว็บ" className="text-slate-500 hover:text-emerald-700">
              <ExternalLink className="size-4" />
            </a>
          )}
        </li>
      ))}
    </ul>
    )}</Paged>
  );
}
