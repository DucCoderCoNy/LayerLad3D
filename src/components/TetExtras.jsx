import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { X } from 'lucide-react'
import { useSeason } from '../lib/season.js'
import { useStore } from '../lib/store.js'
import { copyCode, normCode } from '../lib/promo.js'

/* Hiệu ứng riêng dịp Tết trên trang khách (bật / tắt từng món ở Admin → Cài đặt → Thông báo & mở bán → Hiệu ứng dịp lễ):
   bao lì xì may mắn (lời chúc + mã giảm giá thật do shop chọn), câu đối 2 bên màn hình rộng, hoạt cảnh giao thừa góc trang chủ (máy tính),
   pháo hoa khi bấm vào chỗ trống ở trang chủ. Không chạy khi máy bật "giảm chuyển động". */

const WISHES = [
  'Năm mới an khang thịnh vượng, vạn sự như ý!', 'Chúc bạn một năm sức khỏe dồi dào, tiền vào như nước!', 'Xuân sang phát tài, sung túc cả năm!',
  'Chúc năm mới bình an, gia đình hạnh phúc!', 'Tấn tài tấn lộc, tấn bình an!', 'Năm mới mọi điều suôn sẻ, công việc hanh thông!',
  'Chúc bạn tuổi mới thêm vui, thêm nhiều niềm vui nhỏ mỗi ngày!', 'Một năm rực rỡ, may mắn ngập tràn!',
]
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/* ---------- Pháo hoa (canvas): chỉ vẽ khi còn tia lửa, hết thì dừng hẳn để máy nhẹ ---------- */
const parts = []
let cv = null, raf = 0
const COLS = ['#fde047', '#facc15', '#fb7185', '#ef4444', '#fef08a', '#f9a8d4', '#fbbf24']
function tick() {
  const ctx = cv?.getContext('2d')
  if (!ctx) { raf = 0; return }
  ctx.clearRect(0, 0, cv.width, cv.height)
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.a -= p.d
    if (p.a <= 0) { parts.splice(i, 1); continue }
    ctx.globalAlpha = p.a; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, 6.283); ctx.fill()
  }
  raf = parts.length ? requestAnimationFrame(tick) : 0
}
/** Nổ một chùm pháo hoa tại (x, y) trên màn hình */
export function burst(x, y, n = 36) {
  if (!cv || reduced()) return
  for (let i = 0; i < n; i++) {
    const a = (6.283 * i) / n + Math.random() * 0.28, v = 1.9 + Math.random() * 5
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.7, a: 1, s: 2 + Math.random() * 3, c: COLS[(Math.random() * COLS.length) | 0], d: 0.012 + Math.random() * 0.013 })
  }
  if (!raf) raf = requestAnimationFrame(tick)
}
function Fireworks({ home }) {
  const ref = useRef(null)
  useEffect(() => {
    cv = ref.current
    const fit = () => { if (cv) { cv.width = innerWidth; cv.height = innerHeight } }
    fit(); addEventListener('resize', fit)
    return () => { removeEventListener('resize', fit); cv = null }
  }, [])
  useEffect(() => { // trang chủ: bấm vào chỗ trống là nổ pháo; máy tính thì thỉnh thoảng tự nổ khi đang xem đầu trang
    if (!home) return
    const click = (e) => { if (!e.target.closest('a,button,input,select,textarea,label,[role=dialog]')) burst(e.clientX, e.clientY, 26) }
    document.addEventListener('click', click)
    const t = setInterval(() => { if (!document.hidden && innerWidth >= 1024 && scrollY < 500) burst(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.12 + Math.random() * 0.3), 30) }, 4500)
    return () => { document.removeEventListener('click', click); clearInterval(t) }
  }, [home])
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-[35]" aria-hidden="true" />
}

/* ---------- Câu đối (chỉ màn hình ≥ 1600px: nằm ở khoảng trống 2 bên, không đè nội dung) ---------- */
const Couplet = ({ words, cls, delay }) => (
  <div className={`tet-couplet pointer-events-none fixed top-1/2 z-20 hidden w-16 select-none flex-col items-center rounded-[10px] border-2 border-[#fbbf24] bg-gradient-to-b from-[#991b1b] via-[#dc2626] to-[#991b1b] px-1 py-5 text-center text-[12px] font-extrabold leading-[1.8] tracking-wider text-[#fde047] min-[1600px]:flex ${cls}`} style={{ animationDelay: delay }} aria-hidden="true">
    {words.map((w) => <span key={w}>{w}</span>)}
    <i className="absolute -bottom-7 left-1/2 h-5 w-0.5 -translate-x-1/2 bg-[#fbbf24] after:absolute after:-bottom-1.5 after:-left-1 after:h-2.5 after:w-2.5 after:rounded-full after:bg-[#fde047]" />
  </div>
)

/* ---------- Bao lì xì ---------- */
function Lixi({ code }) {
  const [open, setOpen] = useState(false), [wish, setWish] = useState(''), [copied, setCopied] = useState(false)
  useEffect(() => { if (!open) return; const h = (e) => e.key === 'Escape' && setOpen(false); addEventListener('keydown', h); return () => removeEventListener('keydown', h) }, [open])
  const show = () => {
    setWish((w) => { let n; do n = WISHES[(Math.random() * WISHES.length) | 0]; while (n === w && WISHES.length > 1); return n })
    setCopied(false); setOpen(true)
    setTimeout(() => { burst(innerWidth / 2, innerHeight * 0.3, 50); burst(innerWidth * 0.3, innerHeight * 0.45, 30); burst(innerWidth * 0.7, innerHeight * 0.45, 30) }, 120)
  }
  return (
    <>
      <button type="button" onClick={show} aria-label="Mở lì xì đầu năm" title="Mở lì xì đầu năm"
        className="tet-lixi fixed left-3 z-30 flex h-16 w-12 flex-col items-center justify-center rounded-xl border-2 border-[#fde047] bg-gradient-to-b from-[#ef4444] via-[#dc2626] to-[#991b1b] text-[#fef08a] shadow-[0_10px_26px_rgba(220,38,38,.55),0_0_16px_rgba(250,204,21,.35)] hover:scale-110 bottom-[calc(8rem+env(safe-area-inset-bottom))] md:left-5 md:bottom-[5.5rem] md:h-20 md:w-16 max-md:[.has-buybar_&]:hidden max-md:[.checkout-bar_&]:hidden">
        <span className="text-2xl leading-none md:text-3xl">🧧</span><span className="mt-0.5 text-[10px] font-extrabold tracking-wide md:text-[11px]">LÌ XÌ</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Lì xì đầu năm" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="tet-pop relative w-full max-w-sm rounded-3xl border-2 border-[#fbbf24] bg-gradient-to-b from-[#991b1b] via-[#7f1d1d] to-[#450a0a] p-6 text-center text-[#fef3c7] shadow-2xl">
            <button type="button" onClick={() => setOpen(false)} aria-label="Đóng" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white/10 hover:bg-white/20"><X size={16} /></button>
            <div className="text-6xl">🧧</div>
            <p className="mt-2 text-xs font-bold uppercase tracking-widest text-[#fcd34d]">Lì xì đầu xuân</p>
            <p className="mt-2 font-display text-xl font-extrabold leading-snug text-[#fde047]">{wish}</p>
            {code ? <>
              <p className="mt-4 text-sm text-[#fef3c7]/85">Shop gửi bạn mã giảm giá, nhập ở bước thanh toán:</p>
              <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#fcd34d]/70 bg-black/30 px-4 py-3">
                <code className="select-all text-2xl font-extrabold tracking-widest text-[#fcd34d]">{normCode(code)}</code>
                <button type="button" onClick={async () => setCopied(await copyCode(code))} className="rounded-lg bg-[#fbbf24] px-4 py-2 text-xs font-bold text-[#450a0a] hover:bg-[#fcd34d]">{copied ? 'Đã chép ✓' : 'Sao chép'}</button>
              </div>
              {copied && <p className="mt-2 text-xs text-[#fef3c7]/80">Mã sẽ tự điền khi bạn thanh toán.</p>}
            </> : <p className="mt-4 text-sm text-[#fef3c7]/85">Cảm ơn bạn đã ghé thăm shop dịp Tết!</p>}
            <button type="button" onClick={show} className="mt-5 text-sm font-semibold text-[#fcd34d] underline-offset-4 hover:underline">Mở bao khác 🧧</button>
          </div>
        </div>)}
    </>
  )
}

/* ---------- Hoạt cảnh đêm giao thừa: canh nồi bánh chưng + máy in 3D đang chạy (góc dưới trái, trang chủ, máy tính) ---------- */
const SCENE_KEY = 'll3d:tet-scene-off'
function Scene() {
  const [hide, setHide] = useState(() => { try { return sessionStorage.getItem(SCENE_KEY) === '1' } catch { return false } })
  const [nearEnd, setNearEnd] = useState(false)
  useEffect(() => { // gần cuối trang thì ẩn để không che chân trang
    const f = () => setNearEnd(innerHeight + scrollY > document.documentElement.scrollHeight - 420)
    f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f)
  }, [])
  if (hide) return null
  const close = () => { setHide(true); try { sessionStorage.setItem(SCENE_KEY, '1') } catch { /* bỏ qua */ } }
  const L = { stroke: '#dcfce7', strokeWidth: 1, strokeOpacity: 0.78 }
  return (
    <div className={`group fixed bottom-[9.5rem] right-2 z-30 hidden w-[250px] drop-shadow-[0_16px_32px_rgba(0,0,0,.5)] transition-opacity duration-300 min-[1760px]:block ${nearEnd ? 'pointer-events-none opacity-0' : ''}`} role="img" aria-label="Hoạt cảnh đêm giao thừa: canh nồi bánh chưng bên máy in 3D đang chạy">
      <button type="button" onClick={close} aria-label="Ẩn hoạt cảnh" className="absolute -top-2 right-6 z-10 grid h-6 w-6 place-items-center rounded-full bg-ink-900/90 text-zinc-300 opacity-0 transition group-hover:opacity-100"><X size={13} /></button>
      <span className="pointer-events-none absolute bottom-full left-3 mb-1 whitespace-nowrap rounded-lg border border-[#facc15]/70 bg-[#1a0a0d]/95 px-3 py-1.5 text-xs font-semibold text-[#fef3c7] opacity-0 transition group-hover:opacity-100">Đêm giao thừa: vừa canh nồi bánh chưng vừa in đơn Tết 🔥</span>
      <svg viewBox="0 0 290 180" fill="none" className="h-auto w-full">
        <defs>
          <radialGradient id="tsFire"><stop offset="0%" stopColor="#f97316" stopOpacity=".92" /><stop offset="55%" stopColor="#ea580c" stopOpacity=".36" /><stop offset="100%" stopColor="#ea580c" stopOpacity="0" /></radialGradient>
          <linearGradient id="tsPot" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#64748b" /><stop offset="32%" stopColor="#e2e8f0" /><stop offset="72%" stopColor="#94a3b8" /><stop offset="100%" stopColor="#475569" /></linearGradient>
          <linearGradient id="tsSpool" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#f43f5e" /><stop offset="35%" stopColor="#facc15" /><stop offset="70%" stopColor="#22c55e" /><stop offset="100%" stopColor="#38bdf8" /></linearGradient>
        </defs>
        <ellipse cx="145" cy="162" rx="134" ry="11" fill="#000" fillOpacity=".32" />
        <circle cx="64" cy="140" r="52" fill="url(#tsFire)" className="ts-glow" />
        {/* bao lì xì bay */}
        <g transform="translate(20 58)"><g className="ts-float"><rect width="17" height="23" rx="2.5" fill="#dc2626" stroke="#fbbf24" strokeWidth="1.3" /><path d="M0 4Q8.5 11 17 4" stroke="#fbbf24" /><circle cx="8.5" cy="10.5" r="2.3" fill="#fde047" /></g></g>
        <g transform="translate(254 30)"><g className="ts-float" style={{ animationDelay: '-1.2s', animationDuration: '3.2s' }}><rect width="16" height="22" rx="2.5" fill="#dc2626" stroke="#fbbf24" strokeWidth="1.3" /><path d="M0 4Q8 10.5 16 4" stroke="#fbbf24" /><circle cx="8" cy="10" r="2.2" fill="#fde047" /></g></g>
        {/* bánh chưng, bánh tét */}
        <g transform="translate(8 128)">
          <rect y="14" width="26" height="16" rx="2.5" fill="#15803d" stroke="#14532d" /><path d="M9 14v16M17 14v16M0 22h26" {...L} />
          <rect x="4" y="1" width="24" height="14" rx="2.5" fill="#16a34a" stroke="#14532d" /><path d="M12 1v14M20 1v14" {...L} />
          <rect x="18" y="20" width="22" height="10" rx="5" fill="#15803d" stroke="#14532d" /><path d="M24 20v10M33 20v10" {...L} />
        </g>
        {/* bếp, củi, lửa */}
        <rect x="42" y="135" width="46" height="22" rx="3" fill="#7c2d12" stroke="#431407" /><rect x="50" y="141" width="30" height="16" rx="3" fill="#1c0a00" />
        <path d="M46 157L74 148" stroke="#78350f" strokeWidth="4" strokeLinecap="round" /><path d="M82 157L56 148" stroke="#92400e" strokeWidth="4" strokeLinecap="round" />
        <path d="M57 151Q65 126 73 151Z" fill="#f97316" className="ts-flame" /><path d="M60 152Q65 134 70 152Z" fill="#fde047" className="ts-flame2" />
        <circle cx="60" cy="130" r="1.8" fill="#fde047" className="ts-spark" style={{ '--sx': '-7px' }} /><circle cx="71" cy="132" r="1.5" fill="#fb923c" className="ts-spark" style={{ '--sx': '11px', animationDelay: '-.8s', animationDuration: '1.6s' }} />
        {/* nồi bánh chưng */}
        <rect x="39" y="99" width="52" height="38" rx="6" fill="url(#tsPot)" stroke="#334155" strokeWidth="1.2" />
        <path d="M34 109h5M91 109h5" stroke="#475569" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="65" cy="99" rx="26" ry="6" fill="#cbd5e1" stroke="#475569" />
        <rect x="46" y="94" width="17" height="7" rx="2" fill="#16a34a" stroke="#14532d" /><rect x="66" y="94" width="17" height="7" rx="2" fill="#15803d" stroke="#14532d" />
        <g className="ts-lid"><path d="M-48 0Q-24-13 0 0Z" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" /><rect x="-29" y="-12" width="10" height="3.5" rx="1.5" fill="#475569" /></g>
        {[['M51 86C47 77 55 71 51 60', 0, 2.6], ['M65 82C69 72 61 66 65 54', -1, 2.9], ['M77 86C73 77 81 71 77 60', -1.8, 2.4]].map(([d, dl, du]) => <path key={d} d={d} stroke="#f8fafc" strokeWidth="2.2" strokeLinecap="round" className="ts-steam" style={{ animationDelay: `${dl}s`, animationDuration: `${du}s` }} />)}
        {/* người canh nồi */}
        <g transform="translate(110 62)">
          <rect x="12" y="72" width="32" height="6" rx="2" fill="#92400e" stroke="#451a03" />
          <path d="M16 78l-2 18M40 78l2 18" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
          <path d="M16 58L10 84h10l4-16" fill="#44403c" /><path d="M30 58l6 26H26l-4-16" fill="#292524" />
          <ellipse cx="12" cy="86" rx="6" ry="3" fill="#78350f" /><ellipse cx="32" cy="86" rx="6" ry="3" fill="#78350f" />
          <rect x="12" y="36" width="30" height="28" rx="10" fill="#dc2626" stroke="#7f1d1d" /><path d="M14 48Q20 44 27 48T40 48" stroke="#fde047" strokeWidth="1.8" />
          <path d="M14 44L-2 54" stroke="#dc2626" strokeWidth="6" strokeLinecap="round" /><path d="M-2 54L-32 78" stroke="#92400e" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="27" cy="18" r="18" fill="#fde6d2" stroke="#c2957a" strokeWidth=".9" />
          <path d="M9 17C9 1 45 1 45 17 40 9 33 11 27 7 21 11 14 9 9 17Z" fill="#291d18" />
          <circle cx="20" cy="20" r="2.7" fill="#1e1b18" /><circle cx="19.2" cy="19.1" r=".9" fill="#fff" /><circle cx="33" cy="20" r="2.7" fill="#1e1b18" /><circle cx="32.2" cy="19.1" r=".9" fill="#fff" />
          <circle cx="15" cy="24" r="2.6" fill="#fda4af" fillOpacity=".72" /><circle cx="38" cy="24" r="2.6" fill="#fda4af" fillOpacity=".72" />
          <path d="M23 25Q26.5 30 30 25" stroke="#7c2d12" strokeWidth="1.6" strokeLinecap="round" />
        </g>
        {/* mèo ngủ */}
        <g transform="translate(160 145)"><g className="ts-cat"><ellipse cx="14" cy="9" rx="14" ry="8" fill="#d6c5b3" stroke="#857564" strokeWidth=".8" /><path d="M7 2l2 5H5zM17 2l2 5h-4z" fill="#d6c5b3" stroke="#857564" strokeWidth=".7" /><path d="M8 10q2 1.5 4 0M15 10q2 1.5 4 0" stroke="#44403c" strokeLinecap="round" /></g></g>
        {/* máy in 3D đang chạy */}
        <g transform="translate(202 56)">
          <rect y="72" width="76" height="34" rx="4" fill="#92400e" stroke="#451a03" strokeWidth="1.2" /><path d="M0 84h76" stroke="#451a03" strokeOpacity=".4" />
          <rect x="8" y="64" width="60" height="8" rx="2" fill="#334155" /><rect x="12" y="16" width="6" height="48" rx="1" fill="#64748b" /><rect x="58" y="16" width="6" height="48" rx="1" fill="#64748b" /><rect x="12" y="14" width="52" height="6" rx="1.5" fill="#475569" />
          <g className="ts-spool"><circle cx="54" cy="4" r="12" fill="#1e293b" stroke="#475569" strokeWidth="1.2" /><circle cx="54" cy="4" r="8" stroke="url(#tsSpool)" strokeWidth="4" strokeDasharray="14 6" /><circle cx="54" cy="4" r="3" fill="#cbd5e1" /></g>
          <rect x="14" y="40" width="48" height="4" rx="1" fill="#94a3b8" />
          <g className="ts-head"><rect x="19" y="34" width="12" height="14" rx="2" fill="#1e293b" stroke="#64748b" strokeWidth=".9" /><path d="M23 48h4l-2 6z" fill="#f59e0b" /><circle cx="25" cy="54" r="2.4" fill="#fde047" className="ts-led" /></g>
          <rect x="18" y="59" width="40" height="4" rx="1" fill="#0f172a" /><rect x="28" y="55" width="16" height="4" rx="1" fill="#f97316" />
          <path d="M52 14C48 24 38 22 34 34" stroke="#facc15" strokeWidth="1.5" />
        </g>
      </svg>
    </div>
  )
}

/** Gắn trong Layout (ngoài <main>): chỉ chạy khi đang là dịp Tết */
export default function TetExtras() {
  const ss = useSeason(), { pathname } = useLocation(), [st] = useStore('settings')
  if (ss?.s.id !== 'tet') return null
  const home = pathname === '/', fx = ss.fx
  return (
    <>
      <Fireworks home={home} />
      {fx.couplet && <><Couplet words={['AN', 'KHANG', 'THỊNH', 'VƯỢNG']} cls="left-3" /><Couplet words={['VẠN', 'SỰ', 'NHƯ', 'Ý']} cls="right-3" delay="-2.4s" /></>}
      {fx.scene && home && <Scene />}
      {fx.lixi && <Lixi code={st.season?.lixi || ''} />}
    </>
  )
}
