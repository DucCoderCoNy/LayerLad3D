import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { X } from 'lucide-react'
import { GIFT_KEYS, useSeason } from '../lib/season.js'
import { useStore } from '../lib/store.js'
import { copyCode, normCode } from '../lib/promo.js'
import { StarLantern, WaveFlag, starPath } from './FestivalDecoration.jsx'

/* Hiệu ứng riêng các dịp lớn (Tết, Noel, Trung thu, 30/4, 2/9) trên trang khách (bật / tắt từng món ở Admin → Cài đặt → Giao diện):
   nút quà may mắn (Tết: bao lì xì, Noel: hộp quà, Trung thu: phá cỗ, 30/4 – 2/9: quà mừng – lời chúc + mã giảm giá thật do shop chọn), treo 2 bên màn hình rộng (câu đối / tất Noel / đèn ông sao / băng rôn),
   hoạt cảnh góc trang chủ (máy tính), bấm vào chỗ trống ở trang chủ thì nổ pháo hoa / tuyết. Không chạy khi máy bật "giảm chuyển động". */

const WISHES = [
  'Năm mới an khang thịnh vượng, vạn sự như ý!', 'Chúc bạn một năm sức khỏe dồi dào, tiền vào như nước!', 'Xuân sang phát tài, sung túc cả năm!',
  'Chúc năm mới bình an, gia đình hạnh phúc!', 'Tấn tài tấn lộc, tấn bình an!', 'Năm mới mọi điều suôn sẻ, công việc hanh thông!',
  'Chúc bạn tuổi mới thêm vui, thêm nhiều niềm vui nhỏ mỗi ngày!', 'Một năm rực rỡ, may mắn ngập tràn!',
]
const NOEL_WISHES = [
  'Merry Christmas! Chúc bạn một mùa Giáng sinh an lành, ấm áp!', 'Chúc bạn Noel vui vẻ bên những người thương yêu!', 'Ông già Noel gửi bạn thật nhiều niềm vui và may mắn!',
  'Giáng sinh an lành, năm mới bình an!', 'Chúc bạn một mùa lễ hội lung linh như cây thông Noel!', 'Happy New Year! Chúc năm mới mọi điều như ý!',
]
const TT_WISHES = [
  'Trung thu sum vầy, gia đình hạnh phúc!', 'Chúc bạn một mùa trăng tròn đầy, an vui!', 'Rước đèn phá cỗ thật vui, các bé chăm ngoan học giỏi!',
  'Trăng rằm sáng tỏ, vạn sự hanh thông!', 'Chúc bạn Trung thu ngọt ngào như bánh nướng, bánh dẻo!',
]
const QK_WISHES = [
  'Mừng Quốc khánh 2/9 – chúc bạn kỳ nghỉ lễ thật vui!', 'Độc lập – Tự do – Hạnh phúc! Chúc bạn và gia đình bình an!', 'Chúc bạn một kỳ nghỉ lễ trọn vẹn bên người thân!',
  'Tự hào Việt Nam – chúc bạn mọi điều tốt đẹp!',
]
const GP_WISHES = [
  'Mừng ngày thống nhất đất nước 30/4!', 'Chúc bạn kỳ nghỉ 30/4 – 1/5 thật vui và bình an!', 'Non sông liền một dải – chúc bạn mọi điều tốt đẹp!',
  'Tự hào Việt Nam – chúc bạn một kỳ nghỉ lễ trọn vẹn!',
]
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/* ---------- Pháo hoa (canvas): chỉ vẽ khi còn tia lửa, hết thì dừng hẳn để máy nhẹ ---------- */
const parts = []
let cv = null, raf = 0, COLS = []
const TET_COLS = ['#fde047', '#facc15', '#fb7185', '#ef4444', '#fef08a', '#f9a8d4', '#fbbf24']
const NOEL_COLS = ['#ffffff', '#e0f2fe', '#bae6fd', '#ef4444', '#22c55e', '#facc15']
const TT_COLS = ['#fde047', '#fbbf24', '#f59e0b', '#fb923c', '#fef3c7', '#ef4444']
const FLAG_COLS = ['#ffcd00', '#facc15', '#da251d', '#ef4444', '#fef08a']
const GP_COLS = ['#ffcd00', '#da251d', '#ef4444', '#3b82f6', '#60a5fa', '#fef08a']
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
function Fireworks({ home, auto, cols }) {
  const ref = useRef(null)
  COLS = cols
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
    const t = auto && setInterval(() => { if (!document.hidden && innerWidth >= 1024 && scrollY < 500) burst(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.12 + Math.random() * 0.3), 30) }, 4500)
    return () => { document.removeEventListener('click', click); clearInterval(t) }
  }, [home, auto])
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-[35]" aria-hidden="true" />
}

/* ---------- Câu đối (chỉ màn hình ≥ 1600px: nằm ở khoảng trống 2 bên, không đè nội dung) ---------- */
const RED_BG = 'from-[#991b1b] via-[#dc2626] to-[#991b1b]', BLUE_BG = 'from-[#1e3a8a] via-[#1d6fd1] to-[#1e3a8a]'
const Couplet = ({ words, cls, delay, bg = RED_BG }) => (
  <div className={`tet-couplet pointer-events-none fixed top-1/2 z-20 hidden w-16 select-none flex-col items-center rounded-[10px] border-2 border-[#fbbf24] bg-gradient-to-b ${bg} px-1 py-5 text-center text-[12px] font-extrabold leading-[1.8] tracking-wider text-[#fde047] min-[1600px]:flex ${cls}`} style={{ animationDelay: delay }} aria-hidden="true">
    {words.map((w) => <span key={w}>{w}</span>)}
    <i className="absolute -bottom-7 left-1/2 h-5 w-0.5 -translate-x-1/2 bg-[#fbbf24] after:absolute after:-bottom-1.5 after:-left-1 after:h-2.5 after:w-2.5 after:rounded-full after:bg-[#fde047]" />
  </div>
)

/* ---------- Tất Noel treo 2 bên (màn hình ≥ 1600px) ---------- */
const Stocking = ({ lines, cls, delay, flip }) => (
  <div className={`noel-sock pointer-events-none fixed top-1/2 z-20 hidden w-20 select-none flex-col items-center min-[1600px]:flex ${cls}`} style={{ animationDelay: delay }} aria-hidden="true">
    <svg viewBox="0 0 80 120" className={`w-20 drop-shadow-[0_12px_20px_rgba(0,0,0,.4)] ${flip ? '-scale-x-100' : ''}`}>
      <path d="M40 0v10" stroke="#facc15" strokeWidth="2" /><circle cx="40" cy="10" r="3" fill="#facc15" />
      <path d="M18 26h40v50q0 8 8 14 8 8 0 18-8 10-22 4L22 98Q12 92 16 80z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.5" />
      <path d="M22 50h36M20 64h38M18 78h40" stroke="#fff" strokeOpacity=".35" strokeWidth="3" strokeDasharray="4 4" />
      <path d="M52 96q10 2 14 10" stroke="#fff" strokeOpacity=".5" strokeWidth="2" fill="none" />
      <rect x="14" y="14" width="48" height="16" rx="7" fill="#f8fafc" stroke="#cbd5e1" />
      <path d="M26 14l-6-12h14zM44 14l4-12 8 4z" fill="#16a34a" /><circle cx="34" cy="8" r="3" fill="#ef4444" />
    </svg>
    <span className="-mt-1 rounded-md border border-[#facc15] bg-[#14532d] px-1.5 py-1 text-center text-[11px] font-extrabold leading-tight text-[#fef9c3] shadow-lg">{lines.map((l) => <span key={l} className="block">{l}</span>)}</span>
  </div>
)

/* ---------- Đèn ông sao treo 2 bên (Trung thu, màn hình ≥ 1600px) ---------- */
const StarSide = ({ lines, cls, delay }) => (
  <div className={`tt-star pointer-events-none fixed top-1/2 z-20 hidden w-20 select-none flex-col items-center min-[1600px]:flex ${cls}`} style={{ animationDelay: delay }} aria-hidden="true">
    <svg viewBox="0 0 80 110" className="w-20 drop-shadow-[0_12px_20px_rgba(0,0,0,.4)]"><StarLantern x={40} y={0} len={14} s={1.25} /></svg>
    <span className="-mt-2 rounded-md border border-[#fbbf24] bg-[#7c2d12] px-1.5 py-1 text-center text-[11px] font-extrabold leading-tight text-[#fef3c7] shadow-lg">{lines.map((l) => <span key={l} className="block">{l}</span>)}</span>
  </div>
)

/* ---------- Nút quà may mắn: bao lì xì (Tết) / hộp quà (Noel) ---------- */
const GIFT = {
  tet: { wishes: WISHES, icon: '🧧', label: 'LÌ XÌ', aria: 'Mở lì xì đầu năm', title: 'Lì xì đầu xuân', again: 'Mở bao khác 🧧', thanks: 'Cảm ơn bạn đã ghé thăm shop dịp Tết!',
    btn: 'border-[#fde047] from-[#ef4444] via-[#dc2626] to-[#991b1b] text-[#fef08a] shadow-[0_10px_26px_rgba(220,38,38,.55),0_0_16px_rgba(250,204,21,.35)]', box: 'from-[#991b1b] via-[#7f1d1d] to-[#450a0a]' },
  noel: { wishes: NOEL_WISHES, icon: '🎁', label: 'MỞ QUÀ', aria: 'Mở hộp quà Giáng sinh', title: 'Quà Giáng sinh', again: 'Mở hộp khác 🎁', thanks: 'Cảm ơn bạn đã ghé thăm shop mùa Giáng sinh!',
    btn: 'border-[#fde047] from-[#22c55e] via-[#15803d] to-[#14532d] text-[#fef9c3] shadow-[0_10px_26px_rgba(21,128,61,.55),0_0_16px_rgba(250,204,21,.35)]', box: 'from-[#14532d] via-[#991b1b] to-[#450a0a]' },
  trungthu: { wishes: TT_WISHES, icon: '🥮', label: 'PHÁ CỖ', aria: 'Phá cỗ Trung thu', title: 'Quà phá cỗ Trung thu', again: 'Phá cỗ lần nữa 🥮', thanks: 'Cảm ơn bạn đã ghé thăm shop mùa Trung thu!',
    btn: 'border-[#fde68a] from-[#fbbf24] via-[#f59e0b] to-[#b45309] text-[#1e1b4b] shadow-[0_10px_26px_rgba(245,158,11,.5),0_0_16px_rgba(253,230,138,.4)]', box: 'from-[#1e1b4b] via-[#312e81] to-[#0b1026]' },
  qk29: { wishes: QK_WISHES, icon: '🎉', label: 'MỞ QUÀ', aria: 'Mở quà mừng Quốc khánh', title: 'Quà mừng Quốc khánh 2/9', again: 'Mở quà khác 🎉', thanks: 'Cảm ơn bạn đã ghé thăm shop dịp Quốc khánh!',
    btn: 'border-[#ffcd00] from-[#ef4444] via-[#da251d] to-[#991b1b] text-[#ffcd00] shadow-[0_10px_26px_rgba(218,37,29,.55),0_0_16px_rgba(255,205,0,.35)]', box: 'from-[#da251d] via-[#991b1b] to-[#450a0a]' },
}
GIFT.gp304 = { ...GIFT.qk29, wishes: GP_WISHES, icon: '🕊️', aria: 'Mở quà mừng 30/4', title: 'Quà mừng 30/4 – 1/5', again: 'Mở quà khác 🕊️', thanks: 'Cảm ơn bạn đã ghé thăm shop dịp 30/4!',
  btn: 'border-[#ffcd00] from-[#da251d] via-[#b91c1c] to-[#1d6fd1] text-[#ffcd00] shadow-[0_10px_26px_rgba(29,111,209,.5),0_0_16px_rgba(255,205,0,.35)]', box: 'from-[#da251d] via-[#7f1d1d] to-[#1e3a8a]' }

function Lixi({ code, kind, cls = '' }) {
  const g = GIFT[kind], WISHES = g.wishes
  const [open, setOpen] = useState(false), [wish, setWish] = useState(''), [copied, setCopied] = useState(false)
  useEffect(() => { if (!open) return; const h = (e) => e.key === 'Escape' && setOpen(false); addEventListener('keydown', h); return () => removeEventListener('keydown', h) }, [open])
  const show = () => {
    setWish((w) => { let n; do n = WISHES[(Math.random() * WISHES.length) | 0]; while (n === w && WISHES.length > 1); return n })
    setCopied(false); setOpen(true)
    setTimeout(() => { burst(innerWidth / 2, innerHeight * 0.3, 50); burst(innerWidth * 0.3, innerHeight * 0.45, 30); burst(innerWidth * 0.7, innerHeight * 0.45, 30) }, 120)
  }
  return (
    <>
      <button type="button" onClick={show} aria-label={g.aria} title={g.aria}
        className={`tet-lixi fixed left-3 z-30 flex h-16 w-12 flex-col items-center justify-center rounded-xl border-2 bg-gradient-to-b ${g.btn} hover:scale-110 bottom-[calc(8rem+env(safe-area-inset-bottom))] md:left-5 md:bottom-[5.5rem] md:h-20 md:w-16 max-md:[.has-buybar_&]:hidden md:[.has-buybar_&]:bottom-[10.5rem] max-md:[.checkout-bar_&]:hidden ${cls}`}>
        <span className="text-2xl leading-none md:text-3xl">{g.icon}</span><span className="mt-0.5 whitespace-nowrap text-[9px] font-extrabold tracking-wide md:text-[11px]">{g.label}</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={g.title} onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className={`tet-pop relative w-full max-w-sm rounded-3xl border-2 border-[#fbbf24] bg-gradient-to-b ${g.box} p-6 text-center text-[#fef3c7] shadow-2xl`}>
            <button type="button" onClick={() => setOpen(false)} aria-label="Đóng" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white/10 hover:bg-white/20"><X size={16} /></button>
            <div className="text-6xl">{g.icon}</div>
            <p className="mt-2 text-xs font-bold uppercase tracking-widest text-[#fcd34d]">{g.title}</p>
            <p className="mt-2 font-display text-xl font-extrabold leading-snug text-[#fde047]">{wish}</p>
            {code ? <>
              <p className="mt-4 text-sm text-[#fef3c7]/85">Shop gửi bạn mã giảm giá, nhập ở bước thanh toán:</p>
              <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#fcd34d]/70 bg-black/30 px-4 py-3">
                <code className="select-all text-2xl font-extrabold tracking-widest text-[#fcd34d]">{normCode(code)}</code>
                <button type="button" onClick={async () => setCopied(await copyCode(code))} className="rounded-lg bg-[#fbbf24] px-4 py-2 text-xs font-bold text-[#450a0a] hover:bg-[#fcd34d]">{copied ? 'Đã chép ✓' : 'Sao chép'}</button>
              </div>
              {copied && <p className="mt-2 text-xs text-[#fef3c7]/80">Mã sẽ tự điền khi bạn thanh toán.</p>}
            </> : <p className="mt-4 text-sm text-[#fef3c7]/85">{g.thanks}</p>}
            <button type="button" onClick={show} className="mt-5 text-sm font-semibold text-[#fcd34d] underline-offset-4 hover:underline">{g.again}</button>
          </div>
        </div>)}
    </>
  )
}

/* ---------- Hoạt cảnh đêm giao thừa: canh nồi bánh chưng + máy in 3D đang chạy (góc dưới trái, trang chủ, máy tính) ---------- */
function SceneBox({ id, label, tip, wide, children }) {
  const key = `ll3d:${id}-scene-off`
  const [hide, setHide] = useState(() => { try { return sessionStorage.getItem(key) === '1' } catch { return false } })
  const [nearEnd, setNearEnd] = useState(false)
  useEffect(() => { // gần cuối trang thì ẩn để không che chân trang
    const f = () => setNearEnd(innerHeight + scrollY > document.documentElement.scrollHeight - 420)
    f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f)
  }, [])
  if (hide) return null
  const close = () => { setHide(true); try { sessionStorage.setItem(key, '1') } catch { /* bỏ qua */ } }
  return (
    <div className={`group fixed bottom-[9.5rem] right-2 z-30 hidden ${wide ? 'w-[262px]' : 'w-[250px]'} drop-shadow-[0_16px_32px_rgba(0,0,0,.5)] transition-opacity duration-300 min-[1760px]:block ${nearEnd ? 'pointer-events-none opacity-0' : ''}`} role="img" aria-label={label}>
      <button type="button" onClick={close} aria-label="Ẩn hoạt cảnh" className="absolute -top-2 right-6 z-10 grid h-6 w-6 place-items-center rounded-full bg-ink-900/90 text-zinc-300 opacity-0 transition group-hover:opacity-100"><X size={13} /></button>
      <span className="pointer-events-none absolute bottom-full left-3 mb-1 whitespace-nowrap rounded-lg border border-[#facc15]/70 bg-[#1a0a0d]/95 px-3 py-1.5 text-xs font-semibold text-[#fef3c7] opacity-0 transition group-hover:opacity-100">{tip}</span>
      {children}
    </div>
  )
}
function TetScene() {
  const L = { stroke: '#dcfce7', strokeWidth: 1, strokeOpacity: 0.78 }
  return (
    <SceneBox id="tet" label="Hoạt cảnh đêm giao thừa: canh nồi bánh chưng bên máy in 3D đang chạy" tip="Đêm giao thừa: vừa canh nồi bánh chưng vừa in đơn Tết 🔥">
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
    </SceneBox>
  )
}

/* ---------- Hoạt cảnh Noel: người tuyết vẫy tay bên máy in 3D đang in cây thông, tuyết rơi, hộp quà ---------- */
function NoelScene() {
  return (
    <SceneBox id="noel" label="Hoạt cảnh Noel: người tuyết chờ máy in 3D in xong cây thông" tip="Người tuyết đang chờ máy in xong cây thông Noel 🎄">
      <svg viewBox="0 0 290 180" fill="none" className="h-auto w-full">
        <path d="M12 172Q18 150 80 152T200 150 280 164Q286 176 270 176H22Q10 176 12 172Z" fill="#f8fafc" /><path d="M30 166Q100 158 170 164T262 162" stroke="#cbd5e1" strokeWidth="1.5" />
        {[[30, 0, 0], [90, -1.4, 4], [140, -2.6, -5], [200, -0.7, 7], [250, -3.2, -3], [60, -2, 5], [175, -3.6, 3]].map(([x, d, sx]) => <circle key={x} cx={x} cy="4" r="2.2" fill="#fff" className="ts-snow" style={{ animationDelay: `${d}s`, '--sx': `${sx}px` }} />)}
        {/* người tuyết */}
        <g transform="translate(40 58)">
          <circle cx="32" cy="80" r="26" fill="#f8fafc" stroke="#cbd5e1" /><circle cx="32" cy="38" r="19" fill="#f8fafc" stroke="#cbd5e1" />
          <circle cx="32" cy="72" r="2.5" fill="#334155" /><circle cx="32" cy="84" r="2.5" fill="#334155" />
          <circle cx="25" cy="34" r="2.4" fill="#1e293b" /><circle cx="39" cy="34" r="2.4" fill="#1e293b" /><path d="M32 39l14 3-14 2z" fill="#f97316" />
          <path d="M25 45q7 5 14 0" stroke="#334155" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M14 54q18 8 36 0v7q-18 8-36 0z" fill="#dc2626" /><path d="M42 58l6 20h-8z" fill="#dc2626" />
          <path d="M14 8h36l-4 12H18z" fill="#dc2626" /><rect x="12" y="18" width="40" height="6" rx="3" fill="#fff" /><path d="M46 8q14-6 16 10" stroke="#dc2626" strokeWidth="6" strokeLinecap="round" /><circle cx="62" cy="20" r="4.5" fill="#fff" />
          <path d="M8 68L-12 58" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
          <g className="ts-wave"><path d="M56 68l18-20M70 52l6-4M70 52l2-8" stroke="#78350f" strokeWidth="3" strokeLinecap="round" /></g>
        </g>
        {/* hộp quà */}
        <g transform="translate(118 132)"><g className="ts-float" style={{ animationDuration: '3.4s' }}><rect width="26" height="22" rx="2" fill="#16a34a" /><path d="M13 0v22M0 9h26" stroke="#facc15" strokeWidth="3" /><path d="M13 0q-8-8-10 0M13 0q8-8 10 0" stroke="#facc15" strokeWidth="2.4" /></g></g>
        <g transform="translate(146 140)"><rect width="20" height="16" rx="2" fill="#dc2626" /><path d="M10 0v16M0 7h20" stroke="#fff" strokeWidth="2.4" /><circle cx="10" cy="-1" r="2.5" fill="#fff" className="ts-led" /></g>
        {/* máy in 3D in cây thông */}
        <g transform="translate(184 56)">
          <rect y="72" width="80" height="30" rx="4" fill="#7f1d1d" stroke="#450a0a" strokeWidth="1.2" /><path d="M0 72h80" stroke="#fff" strokeWidth="4" strokeDasharray="6 4" />
          <rect x="8" y="64" width="64" height="8" rx="2" fill="#334155" /><rect x="12" y="10" width="6" height="54" rx="1" fill="#64748b" /><rect x="62" y="10" width="6" height="54" rx="1" fill="#64748b" /><rect x="12" y="8" width="56" height="6" rx="1.5" fill="#475569" />
          <g className="ts-spool"><circle cx="58" cy="-2" r="12" fill="#1e293b" stroke="#475569" strokeWidth="1.2" /><circle cx="58" cy="-2" r="8" stroke="#22c55e" strokeWidth="4" strokeDasharray="14 6" /><circle cx="58" cy="-2" r="3" fill="#cbd5e1" /></g>
          <g className="ts-grow"><path d="M40 30l12 16h-6l8 10h-6l7 8H25l7-8h-6l8-10h-6z" fill="#16a34a" stroke="#14532d" /><circle cx="34" cy="50" r="1.8" fill="#facc15" /><circle cx="46" cy="58" r="1.8" fill="#ef4444" /><circle cx="42" cy="42" r="1.6" fill="#38bdf8" /></g>
          <rect x="14" y="22" width="52" height="4" rx="1" fill="#94a3b8" />
          <g className="ts-head"><rect x="21" y="16" width="12" height="14" rx="2" fill="#1e293b" stroke="#64748b" strokeWidth=".9" /><path d="M25 30h4l-2 5z" fill="#f59e0b" /><circle cx="27" cy="35" r="2.2" fill="#22c55e" className="ts-led" /></g>
          <path d="M40 30l-2 -4" stroke="#facc15" strokeWidth="2" />
          <path d="M56 8C52 16 42 14 38 18" stroke="#22c55e" strokeWidth="1.5" />
        </g>
      </svg>
    </SceneBox>
  )
}

/* ---------- Hoạt cảnh Trung thu: bé cầm đèn ông sao bên máy in 3D đang in đèn lồng, đĩa bánh nướng, thỏ ngọc ---------- */
function TrungScene() {
  return (
    <SceneBox id="trungthu" label="Hoạt cảnh Trung thu: bé cầm đèn ông sao bên máy in 3D đang in đèn lồng" tip="Đêm rằm: máy in 3D in đèn lồng cho bé rước đèn 🏮">
      <svg viewBox="0 0 290 180" fill="none" className="h-auto w-full">
        <circle cx="250" cy="30" r="22" fill="#fde68a" className="ts-glow" /><circle cx="250" cy="30" r="16" fill="#fef3c7" />
        <path d="M12 172Q18 152 80 154T200 152 280 164Q286 176 270 176H22Q10 176 12 172Z" fill="#14532d" opacity=".85" />
        {/* thỏ ngọc */}
        <g transform="translate(14 140)" className="ts-cat"><ellipse cx="14" cy="14" rx="13" ry="9" fill="#f8fafc" stroke="#cbd5e1" /><circle cx="25" cy="8" r="6" fill="#f8fafc" stroke="#cbd5e1" /><ellipse cx="24" cy="-3" rx="2.2" ry="7" fill="#f8fafc" stroke="#cbd5e1" /><ellipse cx="28" cy="-2" rx="2.2" ry="7" fill="#f8fafc" stroke="#cbd5e1" /><circle cx="27" cy="7" r="1.2" fill="#e11d48" /></g>
        {/* đĩa bánh nướng */}
        <g transform="translate(52 150)"><ellipse cx="22" cy="12" rx="26" ry="5" fill="#e2e8f0" /><rect x="6" y="0" width="16" height="10" rx="3" fill="#b45309" stroke="#78350f" /><rect x="22" y="2" width="16" height="9" rx="3" fill="#d97706" stroke="#78350f" /><circle cx="14" cy="5" r="2.5" stroke="#fde68a" /><circle cx="30" cy="6" r="2.5" stroke="#fde68a" /></g>
        {/* bé cầm đèn ông sao */}
        <g transform="translate(104 64)">
          <path d="M22 60L16 98h10l4-20 4 20h10l-6-38z" fill="#1d4ed8" /><rect x="12" y="36" width="34" height="30" rx="10" fill="#f59e0b" stroke="#b45309" />
          <circle cx="29" cy="20" r="18" fill="#fde6d2" stroke="#c2957a" strokeWidth=".9" /><path d="M11 18C11 0 47 0 47 18 41 10 35 12 29 8 23 12 16 10 11 18Z" fill="#291d18" />
          <circle cx="22" cy="22" r="2.6" fill="#1e1b18" /><circle cx="35" cy="22" r="2.6" fill="#1e1b18" /><circle cx="17" cy="27" r="2.4" fill="#fda4af" opacity=".7" /><circle cx="40" cy="27" r="2.4" fill="#fda4af" opacity=".7" />
          <path d="M25 28Q29 32 33 28" stroke="#7c2d12" strokeWidth="1.5" strokeLinecap="round" />
          <g className="ts-wave"><path d="M44 44l18-26" stroke="#92400e" strokeWidth="2.5" strokeLinecap="round" /><path transform="translate(64 12) scale(.45)" d={starPath(26)} fill="#dc2626" stroke="#facc15" strokeWidth="3" /><circle cx="64" cy="12" r="3" fill="#fde047" className="ts-led" /></g>
        </g>
        {/* máy in 3D in đèn lồng */}
        <g transform="translate(190 66)">
          <rect y="72" width="80" height="30" rx="4" fill="#1e3a8a" stroke="#172554" strokeWidth="1.2" />
          <rect x="8" y="64" width="64" height="8" rx="2" fill="#334155" /><rect x="12" y="10" width="6" height="54" rx="1" fill="#64748b" /><rect x="62" y="10" width="6" height="54" rx="1" fill="#64748b" /><rect x="12" y="8" width="56" height="6" rx="1.5" fill="#475569" />
          <g className="ts-spool"><circle cx="58" cy="-2" r="12" fill="#1e293b" stroke="#475569" strokeWidth="1.2" /><circle cx="58" cy="-2" r="8" stroke="#ef4444" strokeWidth="4" strokeDasharray="14 6" /><circle cx="58" cy="-2" r="3" fill="#cbd5e1" /></g>
          <g className="ts-grow"><ellipse cx="40" cy="50" rx="15" ry="13" fill="#dc2626" /><path d="M40 37v26M28 44q12 6 24 0M28 56q12-6 24 0" stroke="#7f1d1d" strokeOpacity=".5" /><rect x="34" y="61" width="12" height="3" fill="#f59e0b" /></g>
          <rect x="14" y="22" width="52" height="4" rx="1" fill="#94a3b8" />
          <g className="ts-head"><rect x="21" y="16" width="12" height="14" rx="2" fill="#1e293b" stroke="#64748b" strokeWidth=".9" /><path d="M25 30h4l-2 5z" fill="#f59e0b" /><circle cx="27" cy="35" r="2.2" fill="#fde047" className="ts-led" /></g>
          <path d="M56 8C52 16 42 14 38 18" stroke="#ef4444" strokeWidth="1.5" />
        </g>
      </svg>
    </SceneBox>
  )
}

/* ---------- Hoạt cảnh 30/4, 2/9: máy in 3D in lá cờ, chim bồ câu bay, hồ sen ---------- */
const Dove = ({ x, y, d = 0 }) => <g transform={`translate(${x} ${y})`}><g className="ts-float" style={{ animationDelay: `${d}s`, animationDuration: '3s' }}><path d="M0 8Q8 0 18 6 24 2 30 4 26 8 22 9 16 16 4 13Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth=".8" /><path d="M10 6Q12-6 22-4 16 2 16 6" fill="#e2e8f0" stroke="#94a3b8" strokeWidth=".8" /><circle cx="25" cy="5" r=".9" fill="#1e293b" /></g></g>
function FlagScene({ label = 'Mừng Quốc khánh 2/9' }) {
  return (
    <SceneBox id="flag" label={`Hoạt cảnh ${label}: máy in 3D đang in lá cờ đỏ sao vàng, chim bồ câu bay`} tip={`${label}: máy in 3D in cờ đỏ sao vàng 🇻🇳`}>
      <svg viewBox="0 0 290 180" fill="none" className="h-auto w-full">
        <Dove x={30} y={30} /><Dove x={90} y={12} d={-1.2} /><Dove x={150} y={36} d={-2} />
        <ellipse cx="80" cy="160" rx="72" ry="14" fill="#0ea5e9" opacity=".45" /><ellipse cx="80" cy="158" rx="60" ry="9" fill="#38bdf8" opacity=".35" />
        {[[40, 150, 0.6], [86, 156, 0.75], [124, 148, 0.55]].map(([x, y, sc]) => <g key={x} transform={`translate(${x} ${y}) scale(${sc})`}><path d="M-26 6Q0 18 26 6Q0 24-26 6Z" fill="#15803d" />{[-45, -20, 0, 20, 45].map((a) => <ellipse key={a} cx="0" cy="-10" rx="6" ry="14" transform={`rotate(${a} 0 4)`} fill={a ? '#f9a8d4' : '#f472b6'} stroke="#db2777" strokeWidth=".8" />)}<circle cy="-3" r="3.5" fill="#facc15" /></g>)}
        <g transform="translate(176 56)">
          <rect y="72" width="84" height="32" rx="4" fill="#7f1d1d" stroke="#450a0a" strokeWidth="1.2" /><path d="M8 88h68" stroke="#facc15" strokeWidth="2" strokeDasharray="3 5" />
          <rect x="8" y="64" width="68" height="8" rx="2" fill="#334155" /><rect x="12" y="10" width="6" height="54" rx="1" fill="#64748b" /><rect x="66" y="10" width="6" height="54" rx="1" fill="#64748b" /><rect x="12" y="8" width="60" height="6" rx="1.5" fill="#475569" />
          <g className="ts-spool"><circle cx="62" cy="-2" r="12" fill="#1e293b" stroke="#475569" strokeWidth="1.2" /><circle cx="62" cy="-2" r="8" stroke="#da251d" strokeWidth="4" strokeDasharray="14 6" /><circle cx="62" cy="-2" r="3" fill="#cbd5e1" /></g>
          <g className="ts-grow"><rect x="22" y="38" width="40" height="26" rx="1" fill="#da251d" /><path transform="translate(42 51) scale(.33)" d={starPath(26, 10)} fill="#ffcd00" /></g>
          <rect x="14" y="22" width="56" height="4" rx="1" fill="#94a3b8" />
          <g className="ts-head"><rect x="21" y="16" width="12" height="14" rx="2" fill="#1e293b" stroke="#64748b" strokeWidth=".9" /><path d="M25 30h4l-2 5z" fill="#f59e0b" /><circle cx="27" cy="35" r="2.2" fill="#ffcd00" className="ts-led" /></g>
          <path d="M60 8C56 16 46 14 42 18" stroke="#da251d" strokeWidth="1.5" />
        </g>
        <g transform="translate(268 60)"><rect x="-1.5" y="0" width="3" height="110" fill="#a16207" /><g className="fd-flag"><path d="M1.5 2h26v18h-26z" fill="#da251d" /><path transform="translate(14.5 11) scale(.25)" d={starPath(26, 10)} fill="#ffcd00" /></g></g>
      </svg>
    </SceneBox>
  )
}

const DOCLAP = ['ĐỘC', 'LẬP', 'TỰ', 'DO', 'HẠNH', 'PHÚC']
/** Mỗi dịp lớn: màu pháo, tự bắn pháo hoa ở trang chủ (máy tính), đồ treo 2 bên, hoạt cảnh */
const FEST = {
  tet: { cols: TET_COLS, auto: true, sides: <><Couplet words={['AN', 'KHANG', 'THỊNH', 'VƯỢNG']} cls="left-3" /><Couplet words={['VẠN', 'SỰ', 'NHƯ', 'Ý']} cls="right-3" delay="-2.4s" /></>, Scene: TetScene },
  noel: { cols: NOEL_COLS, sides: <><Stocking lines={['Merry', 'Christmas']} cls="left-3" /><Stocking lines={['Happy', 'New Year']} cls="right-3" delay="-2.3s" flip /></>, Scene: NoelScene },
  trungthu: { cols: TT_COLS, sides: <><StarSide lines={['Trung thu', 'sum vầy']} cls="left-3" /><StarSide lines={['Rước đèn', 'phá cỗ']} cls="right-3" delay="-2.5s" /></>, Scene: TrungScene },
  qk29: { cols: FLAG_COLS, auto: true, sides: <><Couplet words={DOCLAP} cls="left-3" /><Couplet words={['MỪNG', 'QUỐC', 'KHÁNH', '2/9']} cls="right-3" delay="-2.4s" /></>, Scene: FlagScene },
  gp304: { cols: GP_COLS, auto: true, sides: <><Couplet words={['NON', 'SÔNG', 'LIỀN', 'MỘT', 'DẢI']} cls="left-3" /><Couplet words={['BẮC', 'NAM', 'SUM', 'HỌP']} cls="right-3" delay="-2.4s" bg={BLUE_BG} /></>, Scene: TankScene },
}

/* ---------- Hoạt cảnh 30/4: xe tăng mang cờ húc đổ cổng Dinh Độc Lập, cờ kéo lên nóc dinh, pháo hoa (10 giây/lần, xem index.css) ---------- */
const MiniLib = ({ x, y, w = 22 }) => <g transform={`translate(${x} ${y}) scale(${w / 170})`}><WaveFlag lib /></g>
function TankScene() {
  return (
    <SceneBox id="gp304" wide label="Hoạt cảnh 30/4/1975: xe tăng húc đổ cổng Dinh Độc Lập, cờ tung bay trên nóc dinh" tip="Trưa 30/4/1975: xe tăng húc đổ cổng Dinh Độc Lập 🇻🇳">
      <svg viewBox="0 0 320 190" fill="none" className="h-auto w-full">
        {/* pháo hoa sau khi cờ lên */}
        {[[70, 34, '#ffcd00', 0], [150, 20, '#ef4444', -0.25], [280, 30, '#60a5fa', -0.5]].map(([x, y, c, d]) => (
          <g key={x} className="ts-boom" style={{ animationDelay: `${d}s` }}>{Array.from({ length: 10 }, (_, i) => <line key={i} x1={x} y1={y} x2={x + Math.cos(i * 0.628) * 14} y2={y + Math.sin(i * 0.628) * 14} stroke={c} strokeWidth="2" strokeLinecap="round" />)}</g>))}
        {/* Dinh Độc Lập */}
        <g>
          <rect x="176" y="62" width="140" height="6" fill="#e2e8f0" /><rect x="182" y="68" width="128" height="62" fill="#cbd5e1" />
          {Array.from({ length: 21 }, (_, i) => <line key={i} x1={185 + i * 6} y1="70" x2={185 + i * 6} y2="128" stroke="#94a3b8" strokeWidth="1.6" />)}
          <path d="M182 90h128M182 110h128" stroke="#64748b" strokeWidth="1.2" /><rect x="236" y="112" width="20" height="18" fill="#475569" />
          <rect x="172" y="130" width="148" height="5" fill="#e2e8f0" /><rect x="166" y="135" width="154" height="4" fill="#cbd5e1" />
          <rect x="245" y="26" width="2" height="36" fill="#a16207" />
          <g className="ts-raise"><MiniLib x={247} y={26} w={26} /></g>
        </g>
        {/* đất + hàng rào */}
        <path d="M0 172H320V190H0Z" fill="#475569" /><path d="M0 172H320" stroke="#94a3b8" />
        <g stroke="#1f2937" strokeWidth="1.6">{Array.from({ length: 14 }, (_, i) => <line key={i} x1={214 + i * 8} y1="146" x2={214 + i * 8} y2="172" />)}<line x1="210" y1="150" x2="320" y2="150" /><line x1="210" y1="168" x2="320" y2="168" /></g>
        <rect x="146" y="138" width="6" height="34" fill="#e2e8f0" /><rect x="206" y="138" width="6" height="34" fill="#e2e8f0" />
        {/* cổng sắt 2 cánh */}
        <g className="ts-gate-l"><g stroke="#d4a017" strokeWidth="2"><rect x="152" y="144" width="27" height="28" fill="none" />{[158, 164, 170, 176].map((x) => <line key={x} x1={x} y1="144" x2={x} y2="172" />)}<line x1="152" y1="158" x2="179" y2="158" /></g></g>
        <g className="ts-gate-r"><g stroke="#d4a017" strokeWidth="2"><rect x="179" y="144" width="27" height="28" fill="none" />{[185, 191, 197, 203].map((x) => <line key={x} x1={x} y1="144" x2={x} y2="172" />)}<line x1="179" y1="158" x2="206" y2="158" /></g></g>
        <g className="ts-dust">{[[176, 160, 12], [190, 166, 9], [164, 166, 8]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#d6d3d1" opacity=".75" />)}</g>
        {/* xe tăng 390 */}
        <g className="ts-tank">
          <rect x="96" y="150" width="104" height="22" rx="11" fill="#1f2937" />
          {[108, 122, 136, 150, 164, 178, 190].map((x) => <circle key={x} cx={x} cy="161" r="6" fill="#4b5563" stroke="#111827" />)}
          <path d="M98 150l8-14h88l10 14z" fill="#4d5d2a" stroke="#2f3a18" />
          <rect x="122" y="118" width="48" height="20" rx="7" fill="#556b2f" stroke="#2f3a18" />
          <rect x="168" y="124" width="46" height="5" rx="2" fill="#3f4f1f" />
          <text x="148" y="147" textAnchor="middle" fontSize="9" fontWeight="800" fill="#fde047">390</text>
          <line x1="130" y1="118" x2="126" y2="88" stroke="#111827" strokeWidth="1.4" /><MiniLib x={126} y={88} w={24} />
        </g>
      </svg>
    </SceneBox>
  )
}

/** Gắn trong Layout (ngoài <main>): chỉ chạy khi đang là một dịp lớn trong FEST */
export default function TetExtras() {
  const ss = useSeason(), { pathname } = useLocation(), [st] = useStore('settings')
  const id = ss?.s.id, f = FEST[id]
  if (!f) return null
  const home = pathname === '/', fx = ss.fx, key = GIFT_KEYS.find((g) => g[0] === id)[1]
  return (
    <>
      <Fireworks home={home} auto={f.auto} cols={f.cols} />
      {fx.couplet && f.sides}
      {fx.scene && home && <f.Scene />}
      {fx.lixi && <Lixi key={id} kind={id} code={st.season?.[key] || ''} cls={pathname === '/shop' ? 'lg:hidden' : ''} />}
    </>
  )
}
