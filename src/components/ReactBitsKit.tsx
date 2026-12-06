import React, { useEffect, useRef, useState } from 'react';

/** CountUp — ตัวเลขนับขึ้น (สไตล์ ReactBits) */
export function CountUp({ to, duration = 900 }: { to: number; duration?: number }) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { setV(to); return; }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const e = 1 - Math.pow(1 - p, 3);
      setV(Math.round(a + (to - a) * e));
      if (p < 1) raf = requestAnimationFrame(tick); else from.current = to;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, duration]);
  return <span className="tabular-nums">{v}</span>;
}

/** GradientText — ข้อความไล่สีเคลื่อนไหว */
export function GradientText({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <span className={`rb-gradient-text ${className}`}>{children}</span>;
}

/** SpotlightCard — แสงสปอตไลต์ตามเมาส์ภายในการ์ด */
export function SpotlightCard({
  as: Tag = 'div', className = '', glow = 'rgb(16 185 129 / 0.18)', children, ...rest
}: { as?: any; className?: string; glow?: string; children: React.ReactNode; [k: string]: any }) {
  const ref = useRef<HTMLElement>(null);
  const onMove = (e: React.PointerEvent) => {
    const el = ref.current; if (!el || e.pointerType === 'touch') return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--sx', `${e.clientX - r.left}px`);
    el.style.setProperty('--sy', `${e.clientY - r.top}px`);
  };
  return (
    <Tag ref={ref} onPointerMove={onMove} className={`rb-spot ${className}`} style={{ ['--glow' as any]: glow }} {...rest}>
      {children}
    </Tag>
  );
}

/** Reveal — โผล่เข้ามาพร้อมเบลอ/เลื่อนขึ้นเมื่อเลื่อนมาถึง (สไตล์ BlurText / FadeContent) */
import { motion, useReducedMotion } from 'framer-motion';
export function Reveal({ children, delay = 0, y = 18, blur = true, className = '', as = 'div' }:
  { children: React.ReactNode; delay?: number; y?: number; blur?: boolean; className?: string; as?: 'div' | 'span' | 'li' }) {
  const reduce = useReducedMotion();
  const M: any = (motion as any)[as];
  if (reduce) return React.createElement(as, { className }, children);
  return (
    <M className={className}
      initial={{ opacity: 0, y, filter: blur ? 'blur(10px)' : 'blur(0px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </M>
  );
}

/** Magnet — องค์ประกอบถูกดึงเข้าหาเมาส์ */
export function Magnet({ children, strength = 0.3, className = '' }: { children: React.ReactNode; strength?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: React.PointerEvent) => {
    const el = ref.current; if (!el || e.pointerType === 'touch') return;
    const r = el.getBoundingClientRect();
    el.style.transform = `translate(${(e.clientX - (r.left + r.width / 2)) * strength}px, ${(e.clientY - (r.top + r.height / 2)) * strength}px)`;
  };
  const leave = () => { if (ref.current) ref.current.style.transform = ''; };
  return (
    <div onPointerMove={move} onPointerLeave={leave} className={`inline-block p-3 -m-3 ${className}`}>
      <div ref={ref} style={{ transition: 'transform 250ms cubic-bezier(.22,1,.36,1)' }}>{children}</div>
    </div>
  );
}

/** StarBorder — ขอบปุ่มที่มีแสงดาววิ่งวน (ห่อ element ปุ่ม/ลิงก์) */
export function StarBorder({ children, color = '#34d399', className = '' }: { children: React.ReactNode; color?: string; className?: string }) {
  return (
    <span className={`rb-star ${className}`} style={{ ['--star' as any]: color }}>
      <span className="rb-star-g rb-star-b" /><span className="rb-star-g rb-star-t" />
      <span className="rb-star-in">{children}</span>
    </span>
  );
}

/** ShinyText — แสงเงาวิ่งผ่านตัวหนังสือ */
export function ShinyText({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <span className={`rb-shiny ${className}`}>{children}</span>;
}

/** BorderBeam — ลำแสงวิ่งรอบขอบการ์ด (วางเป็นลูกใน element ที่ relative) */
export function BorderBeam({ color = '#0B8A62' }: { color?: string }) {
  return <span className="rb-beam" style={{ ['--beam' as any]: color }} aria-hidden />;
}
