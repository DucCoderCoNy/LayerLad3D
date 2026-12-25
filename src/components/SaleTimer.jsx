import { useEffect, useState } from 'react'

const two = (n) => String(n).padStart(2, '0')
/** Đếm ngược tới end (ms): "2 ngày 03:12:09" – tự chạy mỗi giây, hết giờ hiện "Đã kết thúc" */
export const leftText = (ms) => { if (ms <= 0) return 'Đã kết thúc'; const s = Math.floor(ms / 1000), d = Math.floor(s / 86400); return `${d ? `${d} ngày ` : ''}${two(Math.floor((s % 86400) / 3600))}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}` }
export default function SaleTimer({ end, className = '' }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  return <span className={`tabular-nums ${className}`}>{leftText(end - now)}</span>
}
