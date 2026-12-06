import React, { useEffect, useRef } from 'react';

/** กองกระดาษบทความ 3 แผ่นแบบ isometric (CSS 3D) — ขยับเข้าที่ตอนโหลด และเอียงตามเมาส์ทั้งหน้า */
export default function IsoStack({ className = '' }: { className?: string }) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const sheets = [
    { z: 0, tone: 'bg-white', delay: '0ms' },
    { z: 34, tone: 'bg-emerald-50', delay: '120ms' },
    { z: 68, tone: 'bg-white', delay: '240ms' },
  ];

  useEffect(() => {
    const el = sceneRef.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
        const dy = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
        el.style.setProperty('--ix', `${(dy * -22).toFixed(2)}deg`);
        el.style.setProperty('--iz', `${(dx * 30).toFixed(2)}deg`);
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => { window.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf); };
  }, []);

  return (
    <div ref={sceneRef} className={`iso-scene ${className}`} aria-hidden="true">
      <div className="iso-stack">
        {sheets.map((s, i) => (
          <div key={i} className={`iso-sheet ${s.tone}`} style={{ ['--z' as any]: `${s.z}px`, animationDelay: s.delay }}>
            <span className="block h-3 w-2/5 rounded-full bg-slate-900" />
            <span className="block h-2 w-full rounded-full bg-slate-200 mt-4" />
            <span className="block h-2 w-5/6 rounded-full bg-slate-200 mt-2" />
            <span className="block h-2 w-3/4 rounded-full bg-slate-200 mt-2" />
            {i === 2 && <span className="block h-10 w-full rounded-lg bg-primary mt-4 shadow-[0_3px_0_rgb(0_0_0/0.25)]" />}
          </div>
        ))}
      </div>
    </div>
  );
}
