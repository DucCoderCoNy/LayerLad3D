import { memo } from 'react'
import { STATE } from '../../../lib/printerFleet.js'

/** Hình máy in 3D (kiểu bàn trượt như Kobra / A1 Mini / i7) vẽ bằng SVG – dùng khi máy chưa có ảnh trong hồ sơ.
 *  spool: màu cuộn nhựa (lấy từ đơn đang in); state: tô đèn báo + vật đang in. Ảnh máy (p.image) nếu có sẽ được dùng thay hình vẽ. */
function PrinterArt({ image, state = 'idle', spool, pct = 0, className = '' }) {
  const s = STATE[state] || STATE.idle, fil = spool || '#9ca3af', printing = state === 'printing', h = 4 + Math.round(16 * Math.min(1, pct || 0))
  if (image) return <img src={image} alt="" loading="lazy" className={`h-full w-full object-contain drop-shadow-[0_8px_10px_rgba(0,0,0,.5)] ${className}`} />
  return (
    <svg viewBox="0 0 120 100" className={`h-full w-full drop-shadow-[0_8px_10px_rgba(0,0,0,.5)] ${className}`} role="img" aria-label="Máy in 3D">
      {/* chân đế */}
      <rect x="8" y="80" width="84" height="12" rx="2" fill="#18181b" />
      <rect x="12" y="83" width="18" height="6" rx="1" fill="#0b1220" /><rect x="13" y="84" width="16" height="4" fill={state === 'offline' ? '#1f2937' : '#1d4ed8'} opacity=".9" />
      {/* bàn in + vật in */}
      <rect x="30" y="74" width="50" height="5" rx="1" fill="#3f3f46" />
      <rect x="32" y="73" width="46" height="2" fill="#52525b" />
      {(printing || state === 'paused') && <rect x={51 - 6} y={73 - h} width="12" height={h} rx="2" fill={fil} opacity=".95" />}
      {/* khung đứng */}
      <rect x="20" y="14" width="6" height="68" fill="#111113" /><rect x="84" y="14" width="6" height="68" fill="#111113" />
      <rect x="18" y="10" width="74" height="8" rx="1.5" fill="#111113" />
      <rect x="40" y="12" width="30" height="3" rx="1" fill="#27272a" />
      {/* trục X + đầu in */}
      <rect x="24" y={printing ? 50 - h : 40} width="64" height="4" fill="#1f1f23" />
      <g transform={`translate(${printing ? 44 : 30} ${printing ? 44 - h : 34})`}>
        <rect width="16" height="14" rx="2" fill="#27272a" stroke="#3f3f46" strokeWidth=".6" />
        <circle cx="8" cy="6" r="3.2" fill="#18181b" stroke="#52525b" strokeWidth=".6" />
        <path d="M6.5 14h3l-1.5 3z" fill="#a1a1aa" />
      </g>
      {/* cuộn nhựa */}
      <rect x="94" y="30" width="3" height="10" fill="#27272a" />
      <ellipse cx="104" cy="35" rx="12" ry="14" fill="#0f0f10" />
      <ellipse cx="104" cy="35" rx="9.5" ry="11.5" fill={fil} />
      <ellipse cx="104" cy="35" rx="3" ry="3.8" fill="#18181b" />
      {/* đèn trạng thái */}
      <circle cx="86" cy="86" r="2.6" fill={s.hex}>{printing && <animate attributeName="opacity" values="1;.35;1" dur="1.6s" repeatCount="indefinite" />}</circle>
    </svg>
  )
}
export default memo(PrinterArt)
