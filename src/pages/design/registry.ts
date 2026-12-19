import type { ComponentType } from 'react';
import * as create from './create';

export interface DesignSet { id: string; label: string; real: string; styles: string[]; variants: ComponentType[] }

/** ตัวอย่างดีไซน์ที่รออนุมัติ (ว่างอยู่ = ไม่มีอะไรรอ) */
export const DESIGNS: DesignSet[] = [
  { id: 'create', label: 'สร้างบทความ', real: '/campaign/new', styles: create.styles, variants: create.variants },
];
