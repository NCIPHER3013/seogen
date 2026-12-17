// คลาสร่วมของหน้าในแอป ให้ปุ่ม ช่องกรอก และกรอบหน้าตาเดียวกันทุกหน้า
export const field = 'h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm transition-colors hover:border-slate-300 focus-visible:border-emerald-600 focus-visible:outline-3 focus-visible:outline-emerald-600/20';
export const label = 'mb-1.5 block text-sm font-semibold text-slate-800';
export const quiet = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald-600 disabled:opacity-50';
export const primary = 'inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#0B8A62] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#097552] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:opacity-60';
export const panel = 'rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgb(16_35_27/0.04),0_12px_32px_-24px_rgb(16_35_27/0.25)]';
export const segment = 'inline-flex max-w-full flex-wrap gap-1 rounded-xl bg-slate-200/60 p-1';
export const segmentItem = (active: boolean) => `h-9 rounded-lg px-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-emerald-600 ${active ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`;
