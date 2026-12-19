// โลโก้แพลตฟอร์มที่วาดเป็น SVG เอง (ไม่ใช้รูปภายนอก) ใช้ในหน้าเว็บไซต์
import type { ComponentType } from 'react';

type LogoProps = { size?: number; className?: string };
const svgBase = (size: number, name: string) => ({ width: size, height: size, viewBox: '0 0 48 48', role: 'img' as const, 'aria-label': name });

export function WordPressLogo({ size = 40, className }: LogoProps) {
  return (
    <svg {...svgBase(size, 'โลโก้ WordPress')} className={className}>
      <circle cx="24" cy="24" r="22" fill="#21759B" />
      <circle cx="24" cy="24" r="18.5" fill="none" stroke="#fff" strokeWidth="2" />
      <path d="M11 17h6.5M30.5 17H37M14.5 17l5.5 16 4-11.5L28 33l5.5-16" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
export function ShopifyLogo({ size = 40, className }: LogoProps) {
  return (
    <svg {...svgBase(size, 'โลโก้ Shopify')} className={className}>
      <rect width="48" height="48" rx="11" fill="#EAF4D6" />
      <path d="M12 16.5 14 40h20l2-23.5Z" fill="#95BF47" />
      <path d="M12 16.5h24l-.6 5.5H12.6Z" fill="#7BA032" />
      <path d="M18 18v-3a6 6 0 0 1 12 0v3" fill="none" stroke="#5E8E3E" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M27.5 25.5c-1-1-3.2-1.2-3.7.2-.6 1.7 4.3 1.5 3.7 4.2-.4 1.8-3 2.2-4.8.6" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
export function WixLogo({ size = 40, className }: LogoProps) {
  return (
    <svg {...svgBase(size, 'โลโก้ Wix')} className={className}>
      <rect width="48" height="48" rx="11" fill="#0C0C0C" />
      <path d="M6.5 17.5 10.5 31l4-9 4 9 4-13.5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" opacity=".9" />
      <path d="M26.5 18v13" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M31 18l8.5 13M39.5 18 31 31" stroke="#FBBD71" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
export function GhostLogo({ size = 40, className }: LogoProps) {
  return (
    <svg {...svgBase(size, 'โลโก้ Ghost')} className={className}>
      <rect width="48" height="48" rx="11" fill="#E8EBEE" />
      <path d="M24 8.5c-7.5 0-11.5 5.5-11.5 12.5v18l4.7-3.6 3.3 3.6 3.5-3.6 3.5 3.6 3.3-3.6 4.7 3.6V21c0-7-4-12.5-11.5-12.5Z" fill="#15171A" />
      <circle cx="19.5" cy="22" r="2.4" fill="#fff" />
      <circle cx="28.5" cy="22" r="2.4" fill="#fff" />
    </svg>
  );
}
export function WebflowLogo({ size = 40, className }: LogoProps) {
  return (
    <svg {...svgBase(size, 'โลโก้ Webflow')} className={className}>
      <rect width="48" height="48" rx="11" fill="#146EF5" />
      <path d="M7.5 17.5c2.5 0 3.6.6 4.4 2.7l3.5 9.6 5-12.3c.9-2.2 2.2-3.4 4.6-3.4h8.5L26.4 31.3c-.9 2.2-2.3 3.3-4.6 3.3-2.6 0-3.8-.9-4.7-3.4L13 21.5c-.5-1.4-1-1.6-2-1.6Z" fill="#fff" />
    </svg>
  );
}
export function HookLogo({ size = 40, className }: LogoProps) {
  return (
    <svg {...svgBase(size, 'ไอคอน Webhook')} className={className}>
      <rect width="48" height="48" rx="11" fill="#0C2A1E" />
      <path d="M16 31a6 6 0 1 1 5.5-8.5M32 31a6 6 0 1 0-1.2-11.8M24 22.5 18.5 32" fill="none" stroke="#7FD6B3" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="24" cy="19" r="3.2" fill="#fff" /><circle cx="17" cy="33" r="3.2" fill="#fff" /><circle cx="32" cy="32" r="3.2" fill="#fff" />
    </svg>
  );
}

const LOGOS: Record<string, ComponentType<LogoProps>> = { wp: WordPressLogo, shopify: ShopifyLogo, wix: WixLogo, ghost: GhostLogo, webflow: WebflowLogo, other: HookLogo };

export function PlatformLogo({ id, size = 40, className }: { id: string } & LogoProps) {
  const L = LOGOS[id] || HookLogo;
  return <L size={size} className={`shrink-0 rounded-[22%] ${className || ''}`} />;
}
