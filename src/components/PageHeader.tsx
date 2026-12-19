import React from 'react';
import Mascot from '@/components/Mascot';
import type { MascotPose } from '@/components/Mascot';

export default function PageHeader({ title, hint, mascot, children }: { title: string; hint: string; mascot?: MascotPose; children?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 items-center gap-4">
        {mascot && <Mascot pose={mascot} className="size-20 shrink-0 sm:size-28" />}
        <div className="min-w-0">
        <h1 className="font-heading text-[28px] font-bold tracking-tight text-[#10231B]">{title}</h1>
        <p className="mt-0.5 text-sm text-slate-500">{hint}</p>
        </div>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}
