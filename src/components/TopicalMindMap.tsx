// ผังหัวข้อแบบ mind map สไตล์แบบสถาปัตย์ (axonometric): แกนอยู่กลาง กลุ่มกระจายบน-ล่าง
// ลากเพื่อเลื่อน หมุนล้อเมาส์เพื่อซูม กด + ที่คำเพื่อส่งเข้าแคมเปญ กดป้าย "ชื่อ" เพื่อดูชื่อบทความแนะนำของคำนั้น
import React, { useEffect, useRef, useState } from 'react';
import { Check, List, Loader2, Maximize2, Minimize2, Minus, Network, Plus, Scan, X } from 'lucide-react';
import { assignTitles, type MindBranch, type MindMapData } from '@/lib/mindmap';
import { itemKey, type PlanItem } from '@/lib/topicalCampaign';

interface Props {
  onSchedule?: (label: string, items: PlanItem[]) => void; // ตั้งเวลาเขียนทั้งกิ่ง
  map: MindMapData;
  titles: PlanItem[]; // ชื่อบทความจากแผน
  queued: Set<string>;
  onAdd?: (items: PlanItem[]) => Promise<number>; // ไม่มี = ยังส่งเข้าแคมเปญไม่ได้
}

// สีวัสดุ: line = เส้นแบบ, face = หน้าบล็อก, side = ด้านข้างที่ทำให้ดูนูน, soft = พื้นการ์ด
const COLORS = [
  { line: '#3F7D63', face: '#3F7D63', side: '#27503F', soft: '#EFF5F1', ink: '#24503D' },
  { line: '#4A6E8F', face: '#4A6E8F', side: '#2F475E', soft: '#EFF3F7', ink: '#2F4C68' },
  { line: '#B4694A', face: '#B4694A', side: '#7C4530', soft: '#F9F0EC', ink: '#80432A' },
  { line: '#96782F', face: '#96782F', side: '#655019', soft: '#F7F3E7', ink: '#6A5316' },
  { line: '#7C5C7E', face: '#7C5C7E', side: '#533C55', soft: '#F4EFF4', ink: '#5A3F5C' },
  { line: '#2F7C80', face: '#2F7C80', side: '#1D5154', soft: '#ECF5F5', ink: '#1D5A5D' },
];

const THAI_LABELS: Record<string, string> = {
  informational: 'หาข้อมูล',
  commercial: 'เปรียบเทียบ',
  navigational: 'หาแบรนด์',
  transactional: 'พร้อมซื้อ',
  local_seo: 'ค้นในพื้นที่',
  faq_support: 'คำถามที่พบบ่อย',
};
const branchName = (label: string) => THAI_LABELS[label.toLowerCase().replace(/[\s-]+/g, '_')] || label;

// ขนาดบนผืนผ้าใบ (px)
const LEAF_W = 260, LEAF_H = 50, ROW_GAP = 12;
const NODE_W = 176, NODE_H = 60, ROOT_W = 196, ROOT_H = 80;
const TRUNK = 44; // ช่องกลางของกลุ่ม ให้เส้นแกนวิ่งผ่าน
const CLUSTER_W = LEAF_W * 2 + TRUNK, CLUSTER_GAP = 56;
const STEM = 22, ROOT_BAND = 230, PAD = 16;

const clusterHeight = (b: MindBranch) => NODE_H + STEM + Math.ceil(b.leaves.length / 2) * (LEAF_H + ROW_GAP) - ROW_GAP;

/**
 * ครึ่งแรกแตกขึ้นด้านบน ครึ่งหลังแตกลงด้านล่าง แต่ละกลุ่มมีคำสองฝั่งของเส้นแกน
 * ผังจึงกว้างกว่าสูง เข้ากับจอแนวนอน
 */
function layout(branches: MindBranch[]) {
  const split = Math.ceil(branches.length / 2);
  const rows = [branches.slice(0, split), branches.slice(split)];
  const rowWidth = (n: number) => Math.max(0, n * (CLUSTER_W + CLUSTER_GAP) - CLUSTER_GAP);
  const rowHeight = (list: MindBranch[]) => Math.max(0, ...list.map(clusterHeight));
  const width = Math.max(rowWidth(rows[0].length), rowWidth(rows[1].length), ROOT_W) + PAD * 2;
  const rootY = PAD + rowHeight(rows[0]) + ROOT_BAND / 2;
  const height = rootY + ROOT_BAND / 2 + rowHeight(rows[1]) + PAD;

  const nodes = rows.flatMap((list, row) => {
    const dir = row === 0 ? -1 : 1; // -1 = แตกขึ้น
    const left = (width - rowWidth(list.length)) / 2;
    return list.map((branch, i) => {
      const x = left + i * (CLUSTER_W + CLUSTER_GAP) + CLUSTER_W / 2;
      const edge = rootY + (dir * ROOT_BAND) / 2; // ขอบของกล่องกลุ่มฝั่งที่หันเข้าหาแกน
      const y = edge + (dir * NODE_H) / 2;
      const leafStart = edge + dir * (NODE_H + STEM);
      return {
        branch,
        dir,
        color: COLORS[(row === 0 ? i : split + i) % COLORS.length],
        x,
        y,
        leaves: branch.leaves.map((text, n) => ({
          text,
          side: n % 2 === 0 ? -1 : 1,
          y: leafStart + dir * (Math.floor(n / 2) * (LEAF_H + ROW_GAP) + LEAF_H / 2),
        })),
      };
    });
  });
  return { nodes, width, height, rootY };
}

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2;
const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

export default function TopicalMindMap({ map, titles, queued, onAdd, onSchedule }: Props) {
  const [open, setOpen] = useState<string | null>(null); // คำที่เปิดดูชื่อบทความ ('' = หัวข้ออื่น)
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<'map' | 'list' | null>(null);
  const [camera, setCamera] = useState({ x: 0, y: 0, z: 1 });
  const [dragging, setDragging] = useState(false);
  const [full, setFull] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const moved = useRef(false); // ผู้ใช้เลื่อน/ซูมเองแล้ว ไม่ต้องจัดกลางให้ใหม่
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  const { byLeaf, others } = assignTitles(map, titles);
  const shown = view ?? (size.w > 0 && size.w < 640 ? 'list' : 'map');
  const { nodes, width, height, rootY } = layout(map.branches);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      setSize({ w: el.clientWidth, h: stage.current?.clientHeight || 0 });
    });
    observer.observe(el);
    if (stage.current) observer.observe(stage.current);
    return () => observer.disconnect();
  }, [shown]);

  const centered = (z: number) => ({ z, x: (size.w - width * z) / 2, y: size.h / 2 - rootY * z });
  const fitAll = () => clampZoom(Math.min(1, (size.w - 24) / width, (size.h - 24) / height));
  const overview = () => ({ z: fitAll(), x: (size.w - width * fitAll()) / 2, y: (size.h - height * fitAll()) / 2 });

  // เปิดครั้งแรก: แกนอยู่กลาง และไม่ย่อจนอ่านไม่ออก
  useEffect(() => {
    if (size.w && size.h && !moved.current) setCamera(fitAll() >= 0.5 ? overview() : centered(0.5));
  }, [size.w, size.h, width, height]);

  /** ซูมโดยยึดจุด (px, py) บนกรอบไว้กับที่ */
  const zoomAt = (factor: number, px = size.w / 2, py = size.h / 2) => {
    moved.current = true;
    setCamera(c => {
      const z = clampZoom(c.z * factor);
      return { z, x: px - ((px - c.x) / c.z) * z, y: py - ((py - c.y) / c.z) * z };
    });
  };

  // ต้องผูก wheel เองแบบ passive: false ไม่งั้นหน้าเว็บจะเลื่อนตามตอนซูม
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      zoomAt(Math.exp(-delta * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [shown]);

  useEffect(() => {
    const onChange = () => {
      setFull(document.fullscreenElement === root.current);
      moved.current = false;
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFull = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else root.current?.requestFullscreen?.().catch(() => {});
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button') || e.button > 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setDragging(true);
  };

  // นิ้วเดียว/เมาส์ = เลื่อน, สองนิ้ว = ซูม
  const onPointerMove = (e: React.PointerEvent) => {
    const last = pointers.current.get(e.pointerId);
    if (!last) return;
    const next = { x: e.clientX, y: e.clientY };
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    pointers.current.set(e.pointerId, next);
    moved.current = true;
    if (other) {
      const before = Math.hypot(last.x - other.x, last.y - other.y);
      const after = Math.hypot(next.x - other.x, next.y - other.y);
      const rect = e.currentTarget.getBoundingClientRect();
      if (before) zoomAt(after / before, (next.x + other.x) / 2 - rect.left, (next.y + other.y) / 2 - rect.top);
    } else {
      setCamera(c => ({ ...c, x: c.x + next.x - last.x, y: c.y + next.y - last.y }));
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) setDragging(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    const pan: Record<string, [number, number]> = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] };
    if (pan[e.key]) {
      moved.current = true;
      setCamera(c => ({ ...c, x: c.x + pan[e.key][0], y: c.y + pan[e.key][1] }));
    } else if (e.key === '+' || e.key === '=') zoomAt(1.2);
    else if (e.key === '-') zoomAt(1 / 1.2);
    else return;
    e.preventDefault();
  };

  const isQueued = (keyword: string) => queued.has(itemKey({ keyword, title: '' }));

  const add = async (id: string, items: PlanItem[]) => {
    if (!onAdd) return;
    setBusy(id);
    setError('');
    try {
      await onAdd(items.map(({ keyword, title }) => ({ keyword, title })));
    } catch (e) {
      console.error('[MindMap] add failed', e);
      setError('เพิ่มเข้าแคมเปญไม่สำเร็จ ลองใหม่อีกครั้ง');
    } finally {
      setBusy('');
    }
  };

  const leafButton = (keyword: string, color: (typeof COLORS)[number]) => {
    if (isQueued(keyword)) {
      return <span className="grid size-8 shrink-0 place-items-center" title="อยู่ในคิวแล้ว"><Check className="size-4 text-emerald-600" aria-label="อยู่ในคิวแล้ว" /></span>;
    }
    if (!onAdd) return null;
    return (
      <button type="button" onClick={() => add(keyword, [{ keyword, title: '' }])} disabled={busy !== ''}
        aria-label={`เพิ่ม ${keyword} เข้าแคมเปญ`} title="เพิ่มเข้าแคมเปญ"
        className="grid size-8 shrink-0 place-items-center rounded-lg hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40"
        style={{ color: color.ink }}>
        {busy === keyword ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
      </button>
    );
  };

  const groupButton = (label: string, leaves: string[]) => {
    const left = leaves.filter(k => !isQueued(k));
    if (!onAdd) return null;
    const id = `group:${label}`;
    // มีชื่อบทความในแผนก็ใช้ชื่อนั้น ไม่มีก็ใช้คีย์เวิร์ด
    const plan = leaves.flatMap(k => byLeaf.get(k) || [{ keyword: k, title: '' }]);
    return (
      <span className="inline-flex flex-wrap gap-x-3">
      {onSchedule && plan.length > 0 && (
        <button type="button" onClick={() => onSchedule(label, plan)}
          className="text-xs font-medium underline underline-offset-2 opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-current">
          ตั้งเวลา
        </button>
      )}
      {left.length > 0 && <button type="button" onClick={() => add(id, left.map(keyword => ({ keyword, title: '' })))} disabled={busy !== ''}
        className="text-xs font-medium underline underline-offset-2 opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-current disabled:opacity-40">
        {busy === id ? 'กำลังเพิ่ม…' : `เพิ่มทั้งกลุ่ม (${left.length})`}
      </button>}
      </span>
    );
  };

  const titlesButton = (leaf: string) => {
    const count = byLeaf.get(leaf)?.length;
    if (!count) return null;
    return (
      <button type="button" onClick={() => setOpen(open === leaf ? null : leaf)} aria-expanded={open === leaf}
        aria-label={`ชื่อบทความของ ${leaf} ${count} ชื่อ`}
        className={`shrink-0 rounded-md px-1.5 py-1 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-emerald-600 ${open === leaf ? 'bg-[#10231B] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
        {count} ชื่อ
      </button>
    );
  };

  const titleList = (items: PlanItem[]) => {
    const left = items.filter(i => !queued.has(itemKey(i)));
    return (
      <>
        <ul className="divide-y divide-slate-100">
          {items.map(item => {
            const key = itemKey(item);
            return (
              <li key={key} className="flex items-start gap-2 py-2.5 pl-4 pr-2">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm leading-snug text-slate-900">{item.title}</span>
                  <span className="block text-xs text-slate-500">คีย์เวิร์ด: {item.keyword}</span>
                </span>
                {queued.has(key) ? (
                  <span className="grid size-8 shrink-0 place-items-center" title="อยู่ในคิวแล้ว"><Check className="size-4 text-emerald-600" aria-label="อยู่ในคิวแล้ว" /></span>
                ) : onAdd && (
                  <button type="button" onClick={() => add(key, [item])} disabled={busy !== ''} aria-label={`เพิ่มบทความ ${item.title} เข้าแคมเปญ`} title="เพิ่มเข้าแคมเปญ"
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-emerald-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-40">
                    {busy === key ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {onAdd && left.length > 1 && (
          <div className="border-t border-slate-200 p-3">
            <button type="button" onClick={() => add('titles:all', left)} disabled={busy !== ''}
              className="h-10 w-full rounded-lg bg-[#0B8A62] text-sm font-semibold text-white hover:bg-[#097552] disabled:opacity-50">
              {busy === 'titles:all' ? 'กำลังเพิ่ม…' : `เพิ่มทั้งหมด (${left.length})`}
            </button>
          </div>
        )}
      </>
    );
  };

  const openItems = open === null ? [] : open === '' ? others : byLeaf.get(open) || [];

  const tool = 'inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald-600';
  const active = '!border-[#10231B] !bg-[#10231B] !text-white font-semibold';

  return (
    <div ref={root} className={`space-y-3 ${full ? 'flex flex-col bg-white p-4' : ''}`}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={`${tool} ${shown === 'map' ? active : ''}`} aria-pressed={shown === 'map'} onClick={() => setView('map')}>
          <Network className="size-4" /> ผังความคิด
        </button>
        <button type="button" className={`${tool} ${shown === 'list' ? active : ''}`} aria-pressed={shown === 'list'} onClick={() => setView('list')}>
          <List className="size-4" /> รายการ
        </button>
        {others.length > 0 && (
          <button type="button" className={`${tool} ${open === '' ? active : ''}`} aria-expanded={open === ''} onClick={() => setOpen(open === '' ? null : '')}>
            ชื่อบทความอื่นๆ ({others.length})
          </button>
        )}
        {shown === 'map' && (
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <button type="button" className={tool} aria-label="ย่อผัง" onClick={() => zoomAt(1 / 1.2)}><Minus className="size-4" /></button>
            <span className="w-12 text-center text-sm tabular-nums text-slate-600">{Math.round(camera.z * 100)}%</span>
            <button type="button" className={tool} aria-label="ขยายผัง" onClick={() => zoomAt(1.2)}><Plus className="size-4" /></button>
            <button type="button" className={tool} onClick={() => { moved.current = true; setCamera(overview()); }}>
              <Scan className="size-4" /> ดูทั้งผัง
            </button>
            <button type="button" className={tool} onClick={toggleFull}>
              {full ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />} {full ? 'ออกจากเต็มจอ' : 'เต็มจอ'}
            </button>
          </div>
        )}
      </div>
      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

      {shown === 'list' && open === '' && openItems.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white">{titleList(openItems)}</div>
      )}

      {shown === 'map' ? (
        <div className={`relative ${full ? 'flex min-h-0 flex-1 flex-col' : ''}`}>
          <div
            ref={stage}
            tabIndex={0}
            role="group"
            aria-label="ผังความคิด ลากเพื่อเลื่อน หมุนล้อเมาส์เพื่อซูม หรือใช้ปุ่มลูกศรกับ + -"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
            className={`relative touch-none select-none overflow-hidden rounded-2xl border border-slate-300 focus-visible:outline-2 focus-visible:outline-emerald-600 ${full ? 'min-h-0 flex-1' : 'h-[72vh] min-h-[420px]'} ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            style={{
              backgroundColor: '#FBFBF8',
              backgroundImage: 'radial-gradient(#C9CEC6 1px, transparent 1px)',
              backgroundSize: `${24 * camera.z}px ${24 * camera.z}px`,
              backgroundPosition: `${camera.x}px ${camera.y}px`,
            }}
          >
            <div className="absolute left-0 top-0 origin-top-left" style={{ width, height, transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.z})` }}>
              <svg className="absolute inset-0 overflow-visible" width={width} height={height} fill="none" aria-hidden="true">
                {nodes.map(({ branch, dir, color, x, leaves }) => {
                  const cx = width / 2;
                  const from = rootY + (dir * ROOT_H) / 2;
                  const to = rootY + (dir * ROOT_BAND) / 2;
                  const trunkStart = rootY + dir * (ROOT_BAND / 2 + NODE_H);
                  return (
                    <g key={branch.label} stroke={color.line} strokeLinecap="round">
                      <path d={`M${cx},${from} C${cx},${to} ${x},${from} ${x},${to}`} strokeWidth={4} />
                      <path d={`M${x},${trunkStart} V${leaves[leaves.length - 1].y - dir * 10}`} strokeWidth={2} />
                      {leaves.map(leaf => {
                        const end = x + (leaf.side * TRUNK) / 2;
                        return (
                          <g key={leaf.text}>
                            <path d={`M${x},${leaf.y - dir * 10} Q${x},${leaf.y} ${end},${leaf.y}`} strokeWidth={1.5} />
                            <circle cx={end} cy={leaf.y} r={3} fill={color.line} stroke="none" />
                          </g>
                        );
                      })}
                    </g>
                  );
                })}
              </svg>

              <div className="absolute grid place-items-center rounded-full border border-[#10231B] bg-[#22382E] px-5 text-center text-xl font-bold leading-snug text-white"
                style={{ left: width / 2 - ROOT_W / 2, top: rootY - ROOT_H / 2, width: ROOT_W, height: ROOT_H, boxShadow: '1px 1px 0 #0B1712, 2px 2px 0 #0B1712, 3px 3px 0 #0B1712, 4px 4px 0 #0B1712, 5px 5px 0 #0B1712, 6px 6px 0 #0B1712, 14px 16px 18px rgba(16,35,27,.18)' }}>
                <span className="line-clamp-2">{map.root}</span>
              </div>

              {nodes.map(({ branch, color, x, y, leaves }) => (
                <React.Fragment key={branch.label}>
                  <div className="absolute flex flex-col items-center justify-center rounded-xl px-2 text-center text-white"
                    style={{ left: x - NODE_W / 2, top: y - NODE_H / 2, width: NODE_W, height: NODE_H, background: color.face,
                      boxShadow: `1px 1px 0 ${color.side}, 2px 2px 0 ${color.side}, 3px 3px 0 ${color.side}, 4px 4px 0 ${color.side}, 5px 5px 0 ${color.side}, 10px 12px 14px rgba(16,35,27,.16)` }}>
                    <span className="text-base font-bold leading-tight">{branchName(branch.label)}</span>
                    {groupButton(branch.label, branch.leaves)}
                  </div>
                  {leaves.map(leaf => (
                    <div key={leaf.text} className="absolute flex items-center gap-1 rounded-lg border bg-white pl-3 pr-1"
                      style={{ left: leaf.side < 0 ? x - TRUNK / 2 - LEAF_W : x + TRUNK / 2, top: leaf.y - LEAF_H / 2, width: LEAF_W, height: LEAF_H, borderColor: color.line,
                        boxShadow: `1px 1px 0 ${color.soft}, 2px 2px 0 ${color.soft}, 3px 3px 0 ${color.line}55, 7px 8px 10px rgba(16,35,27,.07)` }}>
                      <span className="line-clamp-2 min-w-0 flex-1 text-sm leading-snug text-slate-900" title={leaf.text}>{leaf.text}</span>
                      {titlesButton(leaf.text)}
                      {leafButton(leaf.text, color)}
                    </div>
                  ))}
                </React.Fragment>
              ))}
            </div>
            <p className="pointer-events-none absolute bottom-2 left-3 rounded bg-white/90 px-2 py-1 text-xs text-slate-600">ลากเพื่อเลื่อน · หมุนล้อเมาส์เพื่อซูม</p>
          </div>
          {openItems.length > 0 && (
            <aside className="absolute bottom-3 right-3 top-3 flex w-[340px] max-w-[calc(100%-24px)] flex-col rounded-xl border border-slate-300 bg-white shadow-lg" aria-label="ชื่อบทความแนะนำ">
              <header className="flex items-start gap-2 border-b border-slate-200 py-3 pl-4 pr-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-slate-500">ชื่อบทความแนะนำ ({openItems.length})</p>
                  <h3 className="text-sm font-bold text-slate-900">{open || 'หัวข้ออื่นๆ จากแผน'}</h3>
                </div>
                <button type="button" onClick={() => setOpen(null)} aria-label="ปิด" className="grid size-8 place-items-center rounded-lg text-slate-600 hover:bg-slate-100"><X className="size-4" /></button>
              </header>
              <div className="min-h-0 flex-1 overflow-y-auto">{titleList(openItems)}</div>
            </aside>
          )}
        </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {map.branches.map((branch, i) => {
              const color = COLORS[i % COLORS.length];
              return (
                <section key={branch.label} className="rounded-xl border border-slate-200 bg-white">
                  <header className="flex items-center justify-between gap-2 rounded-t-xl px-4 py-2.5" style={{ background: color.soft, color: color.ink }}>
                    <h3 className="text-sm font-bold">{branchName(branch.label)}</h3>
                    {groupButton(branch.label, branch.leaves)}
                  </header>
                  <ul className="divide-y divide-slate-100">
                    {branch.leaves.map(leaf => (
                      <li key={leaf}>
                        <div className="flex items-center gap-2 py-1.5 pl-4 pr-2">
                          <span className="min-w-0 flex-1 text-sm text-slate-800">{leaf}</span>
                          {titlesButton(leaf)}
                          {leafButton(leaf, color)}
                        </div>
                        {open === leaf && openItems.length > 0 && <div className="border-t border-slate-200 bg-slate-50">{titleList(openItems)}</div>}
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
    </div>
  );
}
