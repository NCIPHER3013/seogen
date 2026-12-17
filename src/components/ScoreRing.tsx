// วงคะแนน 0–100 สีตามช่วงคะแนน
import React from 'react';

export const scoreColor = (n: number) => (n >= 80 ? '#0B8A62' : n >= 50 ? '#D97706' : '#DC2626');

export default function ScoreRing({ value, size = 96, label }: { value: number; size?: number; label: string }) {
  const r = 42;
  const round = 2 * Math.PI * r;
  return (
    <figure className="flex flex-col items-center gap-2">
      <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`${label} ${value} จาก 100`}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="#E2E8F0" strokeWidth="9" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={scoreColor(value)} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={round} strokeDashoffset={round * (1 - value / 100)} transform="rotate(-90 50 50)" style={{ transition: 'stroke-dashoffset .6s' }} />
        <text x="50" y="52" textAnchor="middle" dominantBaseline="middle" fontSize="28" fontWeight="700" fill="#0F172A">{value}</text>
      </svg>
      {label && <figcaption className="text-center text-sm font-semibold text-slate-700">{label}</figcaption>}
    </figure>
  );
}
