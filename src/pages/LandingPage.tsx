import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, ArrowRight, Check } from 'lucide-react';
import { supabase } from '../lib/supabase';
import Waves from '../components/Waves';
import TiltCard from '../components/TiltCard';
import { SpotlightCard, Reveal, Magnet, StarBorder, ShinyText, BorderBeam } from '../components/ReactBitsKit';

/**
 * หน้าแรก: ขาวตัดเขียว แบนราบ ไม่มีแสงเรือง/กระจก/ไล่สี
 * แนวคิดเดียวที่ใช้ซ้ำทั้งหน้า = "ลายมือบรรณาธิการ" — ไฮไลต์เขียวและโน้ตข้างกระดาษ
 */
const INK = 'text-[#10231B]';
const btnPrimary = 'inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#0B8A62] px-6 text-base font-semibold text-white hover:bg-[#097552] transition-colors';
const btnGhost = 'inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-[#10231B]/20 px-6 text-base font-semibold text-[#10231B] hover:bg-[#10231B]/5 transition-colors';

const Mark = ({ children }: { children: React.ReactNode }) => (
  <mark className="rb-mark text-inherit rounded-[3px] px-1 -mx-1 [box-decoration-break:clone]">{children}</mark>
);

const steps = [
  {
    t: 'ใส่คีย์เวิร์ด',
    d: 'พิมพ์ทีละคำหรือวางทีเดียวหลายคำ แล้วเลือกภาษากับน้ำเสียงของแบรนด์',
    ui: (
      <div className="space-y-2">
        {['รองเท้าวิ่งมือใหม่', 'วิธีเลือกขนาดรองเท้า', 'รองเท้าวิ่งกับรองเท้าเดินต่างกันอย่างไร'].map(k => (
          <div key={k} className="flex items-center justify-between rounded-md border border-slate-200 bg-white px-3 py-2 text-sm">
            <span>{k}</span><span className="text-xs text-slate-400">ไทย</span>
          </div>
        ))}
      </div>
    ),
  },
  {
    t: 'ปรับโครงหัวข้อ',
    d: 'ระบบเสนอโครงหัวข้อ H2 และ H3 ให้ คุณเพิ่ม ลบ หรือสลับลำดับได้ก่อนเริ่มเขียน',
    ui: (
      <ul className="text-sm space-y-1.5">
        <li className="font-semibold">รองเท้าวิ่งมือใหม่ควรดูอะไรบ้าง</li>
        <li className="pl-5 text-slate-600">ขนาดและความพอดีของเท้า</li>
        <li className="pl-5 text-slate-600">น้ำหนักและการรองรับแรงกระแทก</li>
        <li className="font-semibold">งบประมาณที่เหมาะสม</li>
      </ul>
    ),
  },
  {
    t: 'ตรวจ แก้ไข ส่งออก',
    d: 'อ่านบทความพร้อมภาพ แก้ในตัวแก้ไข แล้วส่งออกเป็นไฟล์ Word ได้ทันที',
    ui: (
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="rounded-md bg-[#E6F4EE] px-3 py-2 font-medium text-[#0B6B4C]">บทความ-รองเท้าวิ่ง.docx</span>
        <span className="text-slate-400">พร้อมดาวน์โหลด</span>
      </div>
    ),
  },
];

export default function LandingPage() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }: any) => setIsLoggedIn(!!session));
  }, []);

  const ctaTo = isLoggedIn ? '/dashboard' : '/login';

  return (
    <div className={`min-h-screen bg-white ${INK} font-sans selection:bg-[#BFEBD7]`}>
      <header className="border-b border-slate-200 bg-white/95 backdrop-blur sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="size-8 rounded-lg bg-[#0B8A62] text-white flex items-center justify-center"><Sparkles className="size-4" /></span>
            <span className="font-heading font-bold text-lg tracking-tight">CipherTheSeo</span>
          </Link>
          <nav className="flex items-center gap-1">
            {isLoggedIn ? (
              <Link to="/dashboard" className="inline-flex h-10 items-center rounded-lg bg-[#0B8A62] px-4 text-sm font-semibold text-white hover:bg-[#097552]">ไปที่แดชบอร์ด</Link>
            ) : (
              <>
                <Link to="/login" className="inline-flex h-10 items-center px-4 text-sm font-medium text-slate-600 hover:text-[#10231B]">เข้าสู่ระบบ</Link>
                <Link to="/login" className="inline-flex h-10 items-center rounded-lg bg-[#0B8A62] px-4 text-sm font-semibold text-white hover:bg-[#097552]">เริ่มใช้งานฟรี</Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main>
        {/* Hero: ชิดซ้าย + กระดาษบทความที่มีโน้ตบรรณาธิการ */}
        <div className="relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none [mask-image:linear-gradient(to_bottom,black_55%,transparent)]" aria-hidden>
          <Waves rotation={90} lineColor="#cfe6da" accentColor="#0B8A62" backgroundColor="#ffffff" spacing={20} amplitude={40} speed={0.4} mouseInteraction mouseRadius={160} clickRipple={false} dpr={1} />
        </div>
        <section className="relative max-w-6xl mx-auto px-5 pt-16 pb-20 lg:pt-24 lg:pb-28 grid lg:grid-cols-[1fr_1.05fr] gap-14 items-center pointer-events-none [&_a]:pointer-events-auto">
          <div>
            <h1 className="font-heading text-[2.5rem] sm:text-5xl lg:text-[3rem] font-bold leading-[1.18] tracking-tight">
              <Reveal as="span" className="block">เขียนบทความ SEO</Reveal>
              <Reveal as="span" delay={0.12} className="block">ให้<Mark>ติดหน้าแรก Google</Mark></Reveal>
              <Reveal as="span" delay={0.24} className="block whitespace-nowrap">โดยไม่ต้องเริ่มจากหน้าว่าง</Reveal>
            </h1>
            <p className="mt-6 text-lg text-slate-600 max-w-[34rem] leading-relaxed">
              ใส่คีย์เวิร์ดแล้วระบบร่างบทความพร้อมภาพประกอบให้ทั้งชุด คุณแค่อ่าน แก้ และส่งออกเป็น Word
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Magnet><StarBorder color="#34d399"><Link to={ctaTo} className={btnPrimary}><ShinyText>{isLoggedIn ? 'ไปที่แดชบอร์ด' : 'ลองสร้างบทความแรก'}</ShinyText> <ArrowRight className="size-5" /></Link></StarBorder></Magnet>
              {!isLoggedIn && <Link to="/login" className={btnGhost}>เข้าสู่ระบบ</Link>}
            </div>
          </div>

          <div className="relative">
            <TiltCard as="article" max={4} className="relative rounded-xl border border-slate-300 bg-white p-7 sm:p-9 shadow-[10px_10px_0_0_#BFEBD7] max-w-[34rem] lg:ml-auto"><BorderBeam />
              <p className="text-xs font-medium text-[#0B6B4C]">คีย์เวิร์ด: รองเท้าวิ่งมือใหม่</p>
              <h2 className="mt-2 font-heading text-2xl sm:text-[1.7rem] font-bold leading-snug">วิธีเลือกซื้อ<Mark>รองเท้าวิ่งมือใหม่</Mark> ให้เหมาะกับเท้าและงบของคุณ</h2>
              <p className="mt-4 text-[15px] leading-7 text-slate-600">
                การเริ่มวิ่งครั้งแรกไม่จำเป็นต้องใช้รองเท้าราคาแพง แต่ต้องพอดีกับเท้า ก่อนซื้อควรดูสามอย่าง คือขนาด น้ำหนัก และพื้นรองเท้า
              </p>
              <div className="mt-5 h-24 rounded-lg bg-[#E6F4EE] border border-[#BFEBD7] flex items-center justify-center text-xs text-[#0B6B4C]">ภาพประกอบที่ระบบสร้างให้</div>
              <p className="mt-5 text-[15px] leading-7 text-slate-600">เริ่มจากวัดเท้าตอนบ่าย เพราะเท้าจะขยายหลังเดินมาทั้งวัน</p>
            </TiltCard>
            {/* โน้ตข้างกระดาษ */}
            <div className="hidden sm:block absolute -left-6 -bottom-7 w-44 rb-float rounded-lg border border-[#0B8A62] bg-white p-3 text-xs leading-5 shadow-sm">
              <p className="font-semibold text-[#0B6B4C] flex items-center gap-1.5"><Check className="size-3.5" /> คีย์เวิร์ดอยู่ในหัวข้อ</p>
              <p className="text-slate-500 mt-0.5">ปรากฏใน H1 และย่อหน้าแรก</p>
            </div>
            <div className="hidden sm:block absolute -right-3 -top-6 w-44 rb-float [animation-delay:-2.5s] rounded-lg border border-[#0B8A62] bg-white p-3 text-xs leading-5 shadow-sm">
              <p className="font-semibold text-[#0B6B4C] flex items-center gap-1.5"><Check className="size-3.5" /> มีภาพประกอบ</p>
              <p className="text-slate-500 mt-0.5">สร้างให้อัตโนมัติ ตามหัวข้อ</p>
            </div>
          </div>
        </section>
        </div>

        {/* ขั้นตอน: เป็นลำดับจริง */}
        <section className="bg-[#F4F9F6] border-y border-slate-200">
          <div className="max-w-6xl mx-auto px-5 py-20 lg:py-24">
            <Reveal><h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight max-w-xl leading-tight">จากคีย์เวิร์ดเป็นบทความ ใน <Mark>สามขั้นตอน</Mark></h2></Reveal>
            <ol className="mt-12 divide-y divide-slate-200 border-t border-slate-200">
              {steps.map((s, n) => (
                <Reveal as="li" key={s.t} delay={n * 0.08} className="grid md:grid-cols-[3rem_1fr_1fr] gap-x-8 gap-y-4 py-8 items-start">
                  <span className="font-heading text-3xl font-bold text-[#0B8A62] leading-none">{n + 1}</span>
                  <div>
                    <h3 className="font-heading text-xl font-semibold">{s.t}</h3>
                    <p className="mt-2 text-slate-600 leading-relaxed max-w-md">{s.d}</p>
                  </div>
                  <SpotlightCard glow="rgb(11 138 98 / 0.10)" className="rounded-lg border border-slate-200 bg-white p-4">{s.ui}</SpotlightCard>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        {/* สิ่งที่ได้ */}
        <section className="max-w-6xl mx-auto px-5 py-20 lg:py-24 grid lg:grid-cols-[1fr_1.2fr] gap-12">
          <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight leading-tight">สิ่งที่คุณได้ทุกครั้งที่สร้างแคมเปญ</h2>
          <ul className="grid sm:grid-cols-2 gap-x-10 gap-y-6">
            {[
              ['บทความครบชุด', 'หลายคีย์เวิร์ดในแคมเปญเดียว ระบบทยอยเขียนให้'],
              ['ภาพประกอบ', 'สร้างตามหัวข้อ เก็บไว้ ไม่หายเมื่อเปิดใหม่'],
              ['ตัวแก้ไขพร้อมเช็ก SEO', 'ดูว่าคีย์เวิร์ดอยู่ในหัวข้อและเนื้อหาหรือยัง'],
              ['ส่งออก Word', 'หัวข้อและภาพจัดมาให้ พร้อมส่งต่อให้ลูกค้า'],
            ].map(([t, d]) => (
              <Reveal as="li" key={t} className="flex gap-3">
                <Check className="size-5 mt-1 shrink-0 text-[#0B8A62]" />
                <div><p className="font-semibold">{t}</p><p className="text-slate-600 mt-1 leading-relaxed">{d}</p></div>
              </Reveal>
            ))}
          </ul>
        </section>

        {/* CTA */}
        <section className="bg-[#0B8A62] text-white">
          <div className="max-w-6xl mx-auto px-5 py-16 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div>
              <h2 className="font-heading text-3xl font-bold tracking-tight">{isLoggedIn ? 'กลับไปสร้างบทความต่อ' : 'เริ่มจากบทความแรกของคุณ'}</h2>
              <p className="mt-2 text-white/80 text-lg">{isLoggedIn ? 'ระบบพร้อมใช้งานแล้ว' : 'สมัครฟรี ใช้เวลาไม่ถึงหนึ่งนาที'}</p>
            </div>
            <Magnet className="self-start md:self-auto"><StarBorder color="#ffffff"><Link to={ctaTo} className="inline-flex h-12 items-center justify-center gap-2 rounded-[0.6rem] bg-white px-7 text-base font-semibold text-[#0B6B4C] hover:bg-[#E6F4EE] transition-colors">
              <span className="rb-shiny [--shine-base:#0B6B4C] [--shine-hi:#34d399]">{isLoggedIn ? 'ไปที่แดชบอร์ด' : 'สมัครสมาชิกฟรี'}</span> <ArrowRight className="size-5" />
            </Link></StarBorder></Magnet>
          </div>
        </section>
      </main>
    </div>
  );
}
