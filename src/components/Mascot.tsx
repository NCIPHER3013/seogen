import React from 'react';

export type MascotPose =
  | 'calm' | 'checklist' | 'cheer' | 'dash' | 'face' | 'gear' | 'hero' | 'laptop' | 'peek' | 'peekhead'
  | 'report' | 'rocket' | 'run' | 'search' | 'sign' | 'signboard' | 'sit' | 'stuck' | 'think'
  | 'thumbs' | 'tools' | 'trophy' | 'book' | 'hug' | 'music' | 'shades'
  | 'arrow' | 'chart' | 'desk' | 'globe' | 'heart' | 'pompom' | 'reading' | 'sleep' | 'star'
  | 'welcome' | 'lounge' | 'phone' | 'jetpack' | 'beanbag' | 'meditate' | 'chat' | 'surprise';

// ท่าทางการขยับของแต่ละท่า (คลาสอยู่ใน index.css) '' = นิ่ง สำหรับไอคอนแบรนด์
const MOTION: Partial<Record<MascotPose, string>> = {
  face: '',
  cheer: 'mascot-hop', trophy: 'mascot-hop', thumbs: 'mascot-hop', sign: 'mascot-hop', signboard: 'mascot-hop',
  think: 'mascot-sway', search: 'mascot-sway', dash: 'mascot-sway', stuck: 'mascot-sway',
  run: 'mascot-run', rocket: 'mascot-fly',
  peek: 'mascot-peek', peekhead: 'mascot-peek',
  hug: 'mascot-sway', music: 'mascot-sway',
  heart: 'mascot-nod', reading: 'mascot-nod', globe: 'mascot-nod', star: 'mascot-nod',
  welcome: 'mascot-hop', surprise: 'mascot-hop', jetpack: 'mascot-fly', phone: 'mascot-nod', chat: 'mascot-nod',
  desk: 'mascot-work', arrow: 'mascot-run', chart: 'mascot-hop', pompom: 'mascot-hop',
};

/** มาสคอตของแบรนด์ (ไฟล์อยู่ใน public/mascot) เป็นภาพตกแต่ง จึงไม่ให้โปรแกรมอ่านจออ่าน */
export type MascotMotion = 'nod' | 'work' | 'float' | 'none';

export default function Mascot({ pose, motion, className = '' }: { pose: MascotPose; motion?: MascotMotion; className?: string }) {
  const move = motion ? (motion === 'none' ? '' : `mascot-${motion}`) : MOTION[pose] ?? 'mascot-float';
  return <img src={`/mascot/${pose}.webp`} alt="" aria-hidden draggable={false} className={`select-none pointer-events-none object-contain ${pose === 'face' ? '' : 'mascot-sticker'} ${move} ${className}`} />;
}
