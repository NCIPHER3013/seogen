import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Plus, Search } from 'lucide-react';
import { supabase } from '../lib/supabase';
import Mascot, { type MascotPose } from '../components/Mascot';
import ShapeGrid from '../components/reactbits/ShapeGrid';
import BorderGlow from '../components/reactbits/BorderGlow';

/**
 * หน้าแรก: ขาวตัดเขียวตามธีมเว็บ เส้นหนาและเงาแข็งแบบสติกเกอร์ให้เข้ากับลายเส้นมาสคอต
 * พื้นตารางและการ์ดขอบเรืองมาจาก React Bits (ShapeGrid, BorderGlow)
 * จุดจำหนึ่งเดียว = ช่องค้นหาที่น้องเกาะอยู่ พิมพ์คีย์เวิร์ดแล้วเห็นหน้าตาบทความทันที
 */
const display = "font-['Mitr','Noto_Sans_Thai',sans-serif]";
const sticker = 'rounded-3xl border-2 border-[#10231B] bg-white shadow-[6px_6px_0_0_#BFEBD7]';
const button = 'inline-flex h-12 items-center justify-center rounded-full border-2 border-[#10231B] px-6 font-semibold transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B8A62]';
const green = `${button} bg-[#0B8A62] text-white shadow-[3px_3px_0_0_#10231B]`;
const wrap = 'mx-auto max-w-6xl px-5';
const heading = `${display} text-3xl font-semibold leading-snug sm:text-4xl`;

const EXAMPLES = ['รองเท้าวิ่งมือใหม่', 'คาเฟ่ใกล้ฉัน', 'ยิงเลเซอร์โลโก้'];

const STEPS: { pose: MascotPose; title: string; text: string; lift: string; tone: string }[] = [
  { pose: 'think', title: 'บอกคำที่อยากให้คนค้นเจอ', text: 'ใส่คำเดียวหรือวางหลายคำพร้อมกัน เลือกภาษาและน้ำเสียงของแบรนด์', lift: 'lg:min-h-[13rem]', tone: 'bg-white' },
  { pose: 'checklist', title: 'ดูโครงหัวข้อก่อนเขียน', text: 'ระบบเสนอหัวข้อให้ คุณเพิ่ม ลบ หรือสลับลำดับได้ตามใจ', lift: 'lg:min-h-[17rem]', tone: 'bg-[#F4FBF7]' },
  { pose: 'rocket', title: 'ตรวจแล้วส่งขึ้นเว็บ', text: 'กดเผยแพร่ไป WordPress ตั้งเวลาล่วงหน้า หรือดาวน์โหลดเป็นไฟล์ Word', lift: 'lg:min-h-[21rem]', tone: 'bg-[#E6F4EE]' },
];

const bar = 'h-2.5 rounded-full bg-[#DCEFE6]';
const chip = 'rounded-full bg-[#E6F4EE] px-3 py-1 text-xs font-medium text-[#0B6B4C]';

const FEATURES: { pose: MascotPose; title: string; text: string; span: string; art: React.ReactNode }[] = [
  {
    pose: 'laptop', title: 'เขียนบทความพร้อมภาพ', text: 'ได้หัวข้อ เนื้อหา ภาพประกอบ และ meta description ในรอบเดียว', span: 'lg:col-span-4',
    art: (
      <div className="space-y-2.5">
        <div className="h-4 w-3/4 rounded-full bg-[#10231B]" />
        <div className={`${bar} w-full`} /><div className={`${bar} w-11/12`} />
        <div className="h-16 rounded-2xl bg-gradient-to-br from-[#E6F4EE] to-[#BFEBD7]" />
        <div className={`${bar} w-5/6`} />
      </div>
    ),
  },
  {
    pose: 'search', title: 'หาคีย์เวิร์ดและวางแผนหัวข้อ', text: 'แตกคำหลักเป็นแผนเนื้อหา รู้ว่าควรเขียนเรื่องไหนก่อน', span: 'lg:col-span-2',
    art: (
      <div className="flex flex-col items-center gap-2">
        <span className="rounded-full bg-[#0B8A62] px-4 py-1.5 text-sm font-semibold text-white">กาแฟ</span>
        <span className="h-4 w-px bg-[#0B8A62]" />
        <div className="flex flex-wrap justify-center gap-2">{['คั่วเข้ม', 'ดริปเอง', 'เลือกเมล็ด', 'เก็บยังไง'].map(k => <span key={k} className={chip}>{k}</span>)}</div>
      </div>
    ),
  },
  {
    pose: 'gear', title: 'ลงบทความตามตาราง', text: 'ตั้ง Autoblog ไว้ บทความจะทยอยเขียนและขึ้นเว็บตามวันที่กำหนด', span: 'lg:col-span-2',
    art: (
      <ul className="space-y-2 text-sm">
        {[['จันทร์', true], ['พุธ', true], ['ศุกร์', false]].map(([day, done]) => (
          <li key={String(day)} className="flex items-center gap-2 rounded-xl border border-[#DCEFE6] bg-white px-3 py-2">
            <span className={`flex size-5 items-center justify-center rounded-full ${done ? 'bg-[#0B8A62] text-white' : 'border-2 border-dashed border-[#0B8A62]'}`}>{done && <Check className="size-3" />}</span>
            <span className="font-medium">{day}</span><span className="ml-auto text-xs text-slate-500">{done ? 'ขึ้นเว็บแล้ว' : 'รอเวลา'}</span>
          </li>
        ))}
      </ul>
    ),
  },
  {
    pose: 'dash', title: 'ตรวจเว็บพร้อมคะแนน', text: 'บอกว่าหน้าไหนมีปัญหา และควรแก้เรื่องอะไรก่อน', span: 'lg:col-span-2',
    art: (
      <svg viewBox="0 0 120 70" className="mx-auto w-44" aria-hidden>
        <path d="M10 62a50 50 0 0 1 100 0" fill="none" stroke="#DCEFE6" strokeWidth="11" strokeLinecap="round" />
        <path d="M10 62a50 50 0 0 1 84-37" fill="none" stroke="#0B8A62" strokeWidth="11" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    pose: 'tools', title: 'เชื่อมลิงก์ภายในเว็บ', text: 'บทความใหม่พาคนอ่านไปหาบทความเก่าที่เกี่ยวข้อง', span: 'lg:col-span-2',
    art: (
      <div className="space-y-2.5">
        <div className={`${bar} w-full`} />
        <div className="flex items-center gap-2"><div className={`${bar} w-1/4`} /><span className="text-sm font-semibold text-[#0B8A62] underline">อ่านต่อเรื่องนี้</span></div>
        <div className={`${bar} w-4/5`} />
      </div>
    ),
  },
  {
    pose: 'report', title: 'สรุปผลเป็นรายงาน', text: 'รวมผลงานของเดือนไว้ในหน้าเดียว พร้อมส่งให้ทีมหรือลูกค้า', span: 'sm:col-span-2 lg:col-span-6',
    art: (
      <div className="flex h-24 items-end gap-2" aria-hidden>
        {[28, 40, 36, 52, 48, 66, 60, 78, 74, 90, 86, 100].map((h, i) => <span key={i} style={{ height: `${h}%` }} className="flex-1 rounded-t-lg bg-[#0B8A62]/80" />)}
      </div>
    ),
  },
];

const FAQ = [
  ['ต้องแก้โค้ดในเว็บ WordPress ไหม', 'ไม่ต้อง ติดตั้งปลั๊กอินเชื่อมต่อแล้วกดอนุญาตครั้งเดียว'],
  ['รับประกันว่าติดหน้าแรก Google ไหม', 'ไม่รับประกัน อันดับขึ้นกับคู่แข่ง ตัวเว็บ และเวลา ระบบช่วยให้คุณเขียนได้สม่ำเสมอและครบตามหลัก SEO'],
  ['เขียนภาษาอะไรได้บ้าง', 'ภาษาไทยและภาษาอังกฤษ เลือกแยกตามโปรเจ็กต์ได้'],
  ['ไม่ได้ใช้ WordPress ใช้ได้ไหม', 'ได้ ดาวน์โหลดเป็นไฟล์ Word หรือส่งต่อไประบบอื่นผ่าน Webhook'],
];

export default function LandingPage() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [keyword, setKeyword] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }: any) => setIsLoggedIn(!!session));
  }, []);

  const ctaTo = isLoggedIn ? '/dashboard' : '/login';
  const ctaText = isLoggedIn ? 'ไปที่แดชบอร์ด' : 'เริ่มใช้งานฟรี';
  const kw = keyword.trim() || EXAMPLES[0];

  return (
    <div className="min-h-screen overflow-x-clip bg-white font-sans text-[#10231B] selection:bg-[#BFEBD7]">
      <header className="sticky top-0 z-40 border-b-2 border-[#10231B] bg-white">
        <div className={`${wrap} flex h-16 items-center justify-between gap-3`}>
          <Link to="/" className="flex items-center gap-2">
            <Mascot pose="face" className="size-10" />
            <span className={`${display} text-lg font-semibold`}>CipherTheSeo</span>
          </Link>
          <nav className="flex items-center gap-2 text-sm">
            {!isLoggedIn && <Link to="/login" className="hidden px-3 py-2 font-medium sm:block">เข้าสู่ระบบ</Link>}
            <Link to={ctaTo} className={`${green} !h-10 !px-4`}>{ctaText}</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative border-b border-[#DCEFE6] bg-white">
          <div className="absolute inset-0" aria-hidden>
            <ShapeGrid direction="diagonal" speed={0.25} cellSize={44} lineColor="#DDEEE6" hoverColor="#0B8A62" fillOpacity={0.12} radius={1.6} glow={0.2} fade={0.6} />
          </div>

          <div className={`${wrap} relative pb-16 pt-12 text-center lg:pt-16`}>
            <h1 className={`${display} text-[1.85rem] font-semibold leading-[1.3] sm:text-6xl sm:leading-[1.25]`}>
              ใส่คำค้นหนึ่งคำ<br />ได้บทความพร้อมขึ้นเว็บ
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-[#4B6357]">
              ให้น้องช่วยหาหัวข้อ เขียน ใส่ภาพ และลงเว็บให้ คุณมีหน้าที่อ่านแล้วกดเผยแพร่
            </p>

            <div className="mx-auto mt-6 max-w-2xl">
              <Mascot pose="peekhead" className="relative z-10 mx-auto -mb-3 w-40 sm:w-48" />
              <form
                onSubmit={e => { e.preventDefault(); navigate(ctaTo); }}
                className="flex items-center gap-2 rounded-full border-2 border-[#10231B] bg-white p-2 pl-5 shadow-[6px_6px_0_0_#0B8A62]"
              >
                <Search className="size-5 shrink-0 text-[#5F766B]" aria-hidden />
                <input
                  value={keyword}
                  onChange={e => setKeyword(e.target.value)}
                  maxLength={60}
                  aria-label="ลองพิมพ์คีย์เวิร์ดของคุณ"
                  placeholder="ลองพิมพ์คีย์เวิร์ดของคุณ"
                  className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-slate-400 sm:text-lg"
                />
                <button type="submit" className={`${green} !h-11 shrink-0 !px-4 !shadow-none sm:!px-6`}>เริ่มเขียน</button>
              </form>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {EXAMPLES.map(k => (
                  <button key={k} type="button" onClick={() => setKeyword(k)} aria-pressed={kw === k}
                    className="rounded-full border-2 border-[#10231B] bg-white px-4 py-1.5 text-sm font-medium aria-pressed:bg-[#0B8A62] aria-pressed:text-white">
                    {k}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative mx-auto mt-10 max-w-2xl">
              <Mascot pose="hero" className="absolute -left-52 bottom-[-4rem] hidden w-48 lg:block" />
              <Mascot pose="cheer" className="absolute -right-56 bottom-[-4rem] hidden w-56 lg:block" />
              <div className={`${sticker} p-5 text-left sm:p-7`} aria-live="polite">
                <p className="text-xs text-[#5F766B]">ตัวอย่างหน้าตาผลค้นหาของบทความที่จะได้</p>
                <p className="mt-2 text-sm text-[#0B6B4C]">yourshop.com › บทความ</p>
                <p className="mt-1 break-words text-xl font-semibold leading-snug text-[#0B6B4C] sm:text-2xl">{kw}: เลือกอย่างไรให้คุ้ม ฉบับเข้าใจง่าย</p>
                <p className="mt-2 break-words leading-relaxed text-[#4B6357]">รวมสิ่งที่ควรรู้เกี่ยวกับ{kw} ก่อนตัดสินใจ พร้อมวิธีเปรียบเทียบและคำถามที่พบบ่อย</p>
                <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t-2 border-dashed border-[#BFEBD7] pt-4 text-sm font-medium">
                  {['คีย์เวิร์ดอยู่ในหัวข้อ', 'มี meta description', 'มีภาพประกอบ'].map(t => (
                    <li key={t} className="flex items-center gap-1.5"><Check className="size-4 text-[#0B8A62]" />{t}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className={`${wrap} py-20`}>
          <h2 className={heading}>สามขั้น จากคำค้นถึงหน้าเว็บ</h2>
          <ol className="mt-6 grid gap-x-6 gap-y-4 lg:grid-cols-3 lg:items-end">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex flex-col items-center">
                <Mascot pose={s.pose} className="relative z-10 -mb-4 h-40" />
                <div className={`${sticker} ${s.tone} ${s.lift} w-full p-6 pt-8`}>
                  <span className={`${display} flex size-9 items-center justify-center rounded-full border-2 border-[#10231B] bg-[#0B8A62] font-semibold text-white`}>{i + 1}</span>
                  <h3 className={`${display} mt-3 text-xl font-semibold`}>{s.title}</h3>
                  <p className="mt-2 leading-relaxed text-[#4B6357]">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-y border-[#DCEFE6] bg-[#F4FBF7]">
          <div className={`${wrap} py-20`}>
            <h2 className={heading}>งาน SEO ที่น้องรับไปทำ</h2>
            <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-6">
              {FEATURES.map(f => (
                <li key={f.title} className={`${f.span} grid`}>
                  <BorderGlow backgroundColor="#ffffff" glowColor="158 85 38" colors={['#0B8A62', '#34d399', '#a7f3d0']} borderRadius={28} glowRadius={28} fillOpacity={0.25} className="h-full">
                    <div className="flex h-full flex-col gap-5 p-6">
                      <div className="flex-1 content-center">{f.art}</div>
                      <div className="flex items-end gap-3">
                        <div className="min-w-0 flex-1">
                          <h3 className={`${display} text-lg font-semibold`}>{f.title}</h3>
                          <p className="mt-1.5 leading-relaxed text-[#4B6357]">{f.text}</p>
                        </div>
                        <Mascot pose={f.pose} className="size-24 shrink-0" />
                      </div>
                    </div>
                  </BorderGlow>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className={`${wrap} py-20`}>
          <h2 className={`${heading} text-center`}>เช้าวันจันทร์ของคุณจะเป็นแบบไหน</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {([
              { pose: 'stuck', title: 'ทำเองทุกอย่าง', tone: 'bg-white', items: ['นั่งคิดว่าสัปดาห์นี้จะเขียนเรื่องอะไร', 'เขียนเอง หารูปเอง จัดหัวข้อเอง', 'คัดลอกไปวางในเว็บทีละบทความ'] },
              { pose: 'calm', title: 'ให้น้องช่วย', tone: 'bg-[#E6F4EE]', items: ['มีแผนหัวข้อรออยู่แล้ว', 'อ่านร่างพร้อมภาพ แก้เฉพาะจุดที่อยากแก้', 'บทความขึ้นเว็บตามเวลาที่ตั้งไว้'] },
            ] as const).map(c => (
              <div key={c.title} className={`${sticker} ${c.tone} p-7`}>
                <Mascot pose={c.pose} className="mx-auto h-40" />
                <h3 className={`${display} mt-4 text-xl font-semibold`}>{c.title}</h3>
                <ul className="mt-3 space-y-2 leading-relaxed">
                  {c.items.map(t => <li key={t} className="border-t border-[#10231B]/15 pt-2">{t}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section className={`${wrap} grid gap-10 pb-20 lg:grid-cols-[1fr_1.6fr]`}>
          <div>
            <h2 className={heading}>ถามก่อนเริ่ม</h2>
            <Mascot pose="signboard" className="mt-6 hidden w-52 lg:block" />
          </div>
          <div className="space-y-3">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group rounded-2xl border-2 border-[#10231B] bg-white open:bg-[#E6F4EE]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-semibold [&::-webkit-details-marker]:hidden">
                  {q}<Plus className="size-5 shrink-0 transition-transform group-open:rotate-45" />
                </summary>
                <p className="px-5 pb-5 leading-relaxed text-[#4B6357]">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="border-t-2 border-[#10231B] bg-[#0B8A62] text-white">
          <div className={`${wrap} flex flex-col items-center gap-6 py-14 text-center md:flex-row md:text-left`}>
            <Mascot pose="trophy" className="h-44" />
            <div className="flex-1">
              <h2 className={heading}>เริ่มจากบทความแรกของคุณ</h2>
              <p className="mt-2 text-lg">มีคีย์เวิร์ดอยู่ในใจคำเดียวก็เริ่มได้</p>
            </div>
            <Link to={ctaTo} className={`${button} bg-white text-[#0B6B4C] shadow-[3px_3px_0_0_#0C2A1E]`}>{ctaText}</Link>
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-[#10231B]">
        <div className={`${wrap} flex items-center justify-between gap-4 py-6 text-sm text-[#5F766B]`}>
          <span>CipherTheSeo</span>
          <Mascot pose="run" className="h-16" />
        </div>
      </footer>
    </div>
  );
}
