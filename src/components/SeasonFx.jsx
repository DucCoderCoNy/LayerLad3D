import { useEffect, useMemo } from 'react'
import { useSeason } from '../lib/season.js'

/** Cờ đỏ sao vàng (emoji cờ không hiện trên Windows nên vẽ bằng SVG) */
export const Flag = ({ className = '' }) => (
  <svg viewBox="0 0 30 20" className={className} aria-hidden="true"><rect width="30" height="20" rx="2" fill="#da251d" /><path fill="#ffcd00" d="M15 4.2l1.36 4.19h4.4l-3.56 2.59 1.36 4.18L15 12.57l-3.56 2.59 1.36-4.18-3.56-2.59h4.4z" /></svg>
)

/** Hình trang trí nhỏ cạnh logo theo dịp lễ */
export function SeasonDeco() {
  const ss = useSeason()
  if (!ss?.fx.deco) return null
  return (
    <span className="season-deco pointer-events-none absolute -right-2 -top-2.5 select-none text-base leading-none drop-shadow" title={ss.s.name}>
      {ss.s.deco === 'flag' ? <Flag className="h-3 w-[18px] rounded-sm" /> : ss.s.deco}
    </span>
  )
}

/** Hiệu ứng dịp lễ cho trang khách: đổi bảng màu (nền / nhấn) + vật rơi nhẹ (không bắt chuột, không che chữ, tắt khi máy bật "giảm chuyển động") */
export default function SeasonFx() {
  const ss = useSeason(), s = ss?.s
  // Gắn chủ đề lên <html>: data-festival + data-fx-bg / data-fx-accent → bảng màu trong index.css (kết hợp với data-mode sáng/tối).
  // Rời sang Admin (Layout tháo ra) thì gỡ đi → Admin giữ màu gốc.
  const bg = !!ss?.fx.bg, acc = !!ss?.fx.accent
  useEffect(() => {
    const d = document.documentElement.dataset
    if (!s || (!bg && !acc)) return
    d.festival = s.id
    if (bg) d.fxBg = ''
    if (acc) d.fxAccent = ''
    return () => { delete d.festival; delete d.fxBg; delete d.fxAccent }
  }, [s, bg, acc])

  const bits = useMemo(() => {
    if (!s) return []
    const n = typeof window !== 'undefined' && window.innerWidth < 640 ? 5 : 15
    // 3 lớp: xa (nhỏ, mờ, chậm) · giữa · gần (to, rõ, nhanh hơn) → có chiều sâu mà vẫn thưa
    return Array.from({ length: n }, (_, i) => {
      const layer = i % 3
      return {
        ch: s.fall[i % s.fall.length],
        left: `${(i * 97 + layer * 13) % 100}%`,
        size: [11, 15, 21][layer] + ((i * 7) % 5),
        op: [0.38, 0.62, 0.85][layer],
        blur: layer === 0 ? 'blur(1.2px)' : undefined,
        dur: [20, 15, 11][layer] + ((i * 5) % 5),
        delay: -((i * 1.9) % 20),
        dx: `${((i % 5) - 2) * (20 + layer * 12)}px`,
        rot: `${(i % 2 ? 1 : -1) * (120 + i * 20)}deg`,
      }
    })
  }, [s])
  if (!s || !ss.fx.fall) return null
  return (
    <div className="season-fall pointer-events-none fixed inset-0 z-30 overflow-hidden" aria-hidden="true">
      {bits.map((b, i) => (
        <span key={i} className={`season-bit select-none ${s.up ? 'up' : ''}`}
          style={{ left: b.left, fontSize: b.size, opacity: b.op, filter: b.blur, animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s`, '--dx': b.dx, '--rot': s.up ? '0deg' : b.rot }}>
          {s.deco === 'flag' && b.ch === '⭐' ? <Star size={b.size} /> : b.ch}
        </span>))}
    </div>
  )
}

/** Sao vàng 5 cánh (dịp 30/4, 2/9) – vẽ SVG để đều màu trên mọi máy */
const Star = ({ size }) => <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><path fill="#ffcd00" d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L10 14.9l-5.2 2.8 1-5.9L1.5 7.7l5.9-.8z" /></svg>
