import React from 'react';

export type MascotPose =
  | 'calm' | 'checklist' | 'cheer' | 'dash' | 'face' | 'gear' | 'hero' | 'laptop' | 'peek' | 'peekhead'
  | 'report' | 'rocket' | 'run' | 'search' | 'sign' | 'signboard' | 'sit' | 'stuck' | 'think'
  | 'thumbs' | 'tools' | 'trophy';

/** มาสคอตของแบรนด์ (ไฟล์อยู่ใน public/mascot) เป็นภาพตกแต่ง จึงไม่ให้โปรแกรมอ่านจออ่าน */
export default function Mascot({ pose, className = '' }: { pose: MascotPose; className?: string }) {
  return <img src={`/mascot/${pose}.webp`} alt="" aria-hidden draggable={false} className={`select-none pointer-events-none object-contain ${className}`} />;
}
