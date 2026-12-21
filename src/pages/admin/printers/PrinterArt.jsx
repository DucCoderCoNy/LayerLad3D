import { memo } from 'react'
import { STATE } from '../../../lib/printerFleet.js'

// Hiệu ứng theo trạng thái (áp cho cả hình vẽ lẫn ảnh máy). Viết đủ tên class để Tailwind nhận ra.
const FX = {
  printing: 'drop-shadow-[0_0_14px_rgba(255,106,19,.6)]',
  paused: 'drop-shadow-[0_0_10px_rgba(56,189,248,.45)]',
  error: 'drop-shadow-[0_0_14px_rgba(239,68,68,.7)] motion-safe:animate-pulse',
  idle: 'drop-shadow-[0_8px_10px_rgba(0,0,0,.55)]',
  maintenance: 'opacity-80 drop-shadow-[0_8px_10px_rgba(0,0,0,.55)]',
  offline: 'grayscale opacity-40',
}

/** Hình máy in (kiểu bàn trượt như Kobra / A1 Mini / i7) vẽ bằng SVG, thân TRẮNG cho nổi trên nền tối – dùng khi máy chưa có ảnh.
 *  Đang in: phát sáng cam, đầu in chạy qua lại, cuộn nhựa quay, mẫu in cao dần theo tiến độ, đèn nhấp nháy.
 *  Tạm dừng: sáng xanh, đứng yên · Lỗi: sáng đỏ nhấp nháy · Sẵn sàng: đứng yên, đèn xanh lá · Bảo trì: hơi mờ · Tắt: xám mờ.
 *  spool: màu cuộn nhựa (lấy từ đơn đang in). Ảnh máy (image) nếu có sẽ dùng thay hình vẽ, vẫn có hiệu ứng theo trạng thái. */
function PrinterArt({ image, state = 'idle', spool, pct = 0, className = '' }) {
  const s = STATE[state] || STATE.idle, fx = FX[state] || FX.idle, fil = spool || '#94a3b8', printing = state === 'printing'
  const work = printing || state === 'paused' || state === 'error', h = 4 + Math.round(16 * Math.min(1, pct || 0)), off = state === 'offline'
  if (image) return <img src={image} alt="" loading="lazy" className={`h-full w-full object-contain transition ${fx} ${className}`} />
  const headY = work ? 44 - h : 32
  return (
    <svg viewBox="0 0 124 100" className={`h-full w-full transition ${fx} ${className}`} role="img" aria-label={`Máy in 3D – ${s.label}`}>
      {/* chân đế trắng + dải đèn trước */}
      <rect x="8" y="79" width="86" height="14" rx="3" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth=".6" />
      <rect x="10" y="91" width="82" height="2.5" rx="1" fill="#94a3b8" />
      <rect x="30" y="86.5" width="42" height="1.6" rx=".8" fill={off ? '#475569' : s.hex} opacity=".9">
        {(printing || state === 'error') && <animate attributeName="opacity" values=".95;.3;.95" dur={printing ? '1.6s' : '.9s'} repeatCount="indefinite" />}
      </rect>
      {/* màn hình nhỏ */}
      <rect x="76" y="82" width="14" height="8" rx="1.2" fill="#0f172a" /><rect x="77.5" y="83.5" width={work ? 11 * Math.max(0.1, Math.min(1, pct || 0)) : 0} height="1.6" fill={s.hex} />
      {/* bàn in tối + mẫu in */}
      <rect x="28" y="73" width="52" height="5" rx="1.2" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth=".5" />
      <rect x="30" y="72" width="48" height="2.2" rx=".6" fill="#334155" />
      {work && <rect x="48" y={72 - h} width="12" height={h} rx="2" fill={fil} stroke="rgba(0,0,0,.25)" strokeWidth=".5" />}
      {/* khung chữ U trắng */}
      <rect x="18" y="14" width="7" height="67" rx="1.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth=".6" />
      <rect x="84" y="14" width="7" height="67" rx="1.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth=".6" />
      <rect x="16" y="9" width="77" height="8" rx="2" fill="#f8fafc" stroke="#cbd5e1" strokeWidth=".6" />
      <rect x="40" y="11.5" width="30" height="2.5" rx="1" fill="#cbd5e1" />
      {/* trục X + đầu in (chạy qua lại khi đang in) */}
      <rect x="22" y={headY + 6} width="66" height="4" rx="1" fill="#e2e8f0" stroke="#94a3b8" strokeWidth=".5" />
      <g transform={`translate(${work && !printing ? 24 : 46} ${headY})`}>
        <g>
          {printing && <animateTransform attributeName="transform" type="translate" values="-14 0;12 0;-14 0" dur="1.8s" repeatCount="indefinite" />}
          <rect width="16" height="15" rx="2.5" fill="#ffffff" stroke="#94a3b8" strokeWidth=".6" />
          <circle cx="8" cy="6.5" r="3.4" fill="#1e293b" />
          <circle cx="8" cy="6.5" r="1.6" fill={off ? '#334155' : s.hex}>{(printing || state === 'error') && <animate attributeName="opacity" values="1;.3;1" dur={printing ? '1.2s' : '.8s'} repeatCount="indefinite" />}</circle>
          <rect x="3" y="15" width="10" height="3" rx="1" fill="#334155" />
          <path d="M6.5 18h3l-1.5 3z" fill="#f59e0b" />
          {printing && <circle cx="8" cy="21.5" r="1.5" fill="#fde047"><animate attributeName="r" values="1;2;1" dur=".5s" repeatCount="indefinite" /></circle>}
        </g>
      </g>
      {/* cuộn nhựa (quay khi in) */}
      <rect x="95" y="30" width="3" height="10" rx="1" fill="#e2e8f0" />
      <g>
        {printing && <animateTransform attributeName="transform" type="rotate" from="0 108 35" to="360 108 35" dur="3s" repeatCount="indefinite" />}
        <circle cx="108" cy="35" r="13" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth=".8" />
        <circle cx="108" cy="35" r="10.5" fill={fil} />
        <circle cx="108" cy="35" r="3.6" fill="#e2e8f0" />
        {[0, 90, 180, 270].map((a) => <rect key={a} x="107" y="24.8" width="2" height="6" rx="1" fill="#f8fafc" opacity=".85" transform={`rotate(${a} 108 35)`} />)}
      </g>
    </svg>
  )
}
export default memo(PrinterArt)
