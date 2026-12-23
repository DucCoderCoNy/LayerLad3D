// Hiệu ứng giao diện theo dịp lễ (Tết, Noel, 2/9, Trung thu…) cho trang khách.
// Tự bật theo ngày; Admin → Cài đặt → "Thông báo & mở bán" có thể tắt, ép một dịp, đổi ngày, đổi lời chúc.
// Lưu trong settings.season = { mode: 'auto' | 'off' | <id dịp>, fx: { fall, accent, greet, deco }, off: [id tắt], dates: { id: { from: 'MM-DD', to: 'MM-DD' } }, greet: { id: 'lời chúc' } }
import { useEffect, useState } from 'react'
import { useStore } from './store.js'

// Mùng 1 Tết và Rằm tháng 8 (âm lịch) theo dương lịch. Năm ngoài bảng → Admin tự nhập ngày.
const TET = { 2026: '02-17', 2027: '02-06', 2028: '01-26', 2029: '02-13', 2030: '02-03', 2031: '01-23', 2032: '02-11', 2033: '01-31', 2034: '02-19', 2035: '02-08' }
const THU = { 2026: '09-25', 2027: '09-15', 2028: '10-03', 2029: '09-22', 2030: '09-12', 2031: '10-01', 2032: '09-19', 2033: '09-08', 2034: '09-27', 2035: '09-16' }

// Màu điểm nhấn: [màu chính, màu nhạt, chữ trên nền màu chính, màu chữ đậm ở giao diện sáng] – số RGB cách nhau dấu cách
const RED = ['220 38 38', '239 68 68', '255 255 255', '185 28 28'], PINK = ['225 29 72', '244 63 94', '255 255 255', '190 18 60']
const FLAG = 'flag' // cờ đỏ sao vàng vẽ bằng SVG (emoji cờ không hiện trên Windows)

/** Danh sách dịp – thứ tự = ưu tiên khi trùng ngày. lunar: [bảng, số ngày trước, số ngày sau] */
export const SEASONS = [
  { id: 'tet', name: 'Tết Nguyên đán', lunar: [TET, 10, 7], greet: 'Chúc mừng năm mới – An khang thịnh vượng', fall: ['🌼', '🌸', '🌼'], deco: '🧧', accent: RED },
  { id: 'valentine', name: 'Valentine 14/2', from: '02-10', to: '02-14', greet: 'Valentine ngọt ngào – chọn quà tặng người thương', fall: ['💗', '💕', '🌹'], deco: '💝', accent: ['236 72 153', '244 114 182', '255 255 255', '190 24 93'] },
  { id: 'pn83', name: 'Quốc tế Phụ nữ 8/3', from: '03-04', to: '03-08', greet: 'Chúc mừng ngày Quốc tế Phụ nữ 8/3', fall: ['🌷', '🌸', '💐'], deco: '🌷', accent: PINK },
  { id: 'gp304', name: 'Giải phóng miền Nam 30/4', from: '04-25', to: '05-01', greet: 'Kỷ niệm ngày Giải phóng miền Nam, thống nhất đất nước 30/4', fall: ['⭐'], deco: FLAG, accent: RED },
  { id: 'tn16', name: 'Quốc tế Thiếu nhi 1/6', from: '05-28', to: '06-01', greet: 'Chúc các bé ngày Quốc tế Thiếu nhi 1/6 thật vui', fall: ['🎈', '🍭', '🍬'], deco: '🎈', accent: ['14 165 233', '56 189 248', '10 12 15', '3 105 161'], up: true },
  { id: 'qk29', name: 'Quốc khánh 2/9', from: '08-28', to: '09-02', greet: 'Mừng Quốc khánh nước Cộng hòa Xã hội Chủ nghĩa Việt Nam 2/9', fall: ['⭐'], deco: FLAG, accent: RED },
  { id: 'trungthu', name: 'Tết Trung thu', lunar: [THU, 10, 1], greet: 'Trung thu đoàn viên – rước đèn vui vẻ', fall: ['🏮', '🏮', '🌕'], deco: '🏮', accent: ['245 158 11', '251 191 36', '10 12 15', '180 83 9'], up: true },
  { id: 'pn2010', name: 'Phụ nữ Việt Nam 20/10', from: '10-16', to: '10-20', greet: 'Chúc mừng ngày Phụ nữ Việt Nam 20/10', fall: ['🌹', '🌸', '💐'], deco: '🌹', accent: PINK },
  { id: 'halloween', name: 'Halloween 31/10', from: '10-25', to: '10-31', greet: 'Happy Halloween – quà tặng ma mị cho mùa lễ hội', fall: ['🎃', '🦇', '👻'], deco: '🎃', accent: ['147 51 234', '168 85 247', '255 255 255', '126 34 206'] },
  { id: 'noel', name: 'Giáng sinh & năm mới', from: '12-15', to: '01-01', greet: 'Giáng sinh an lành & năm mới hạnh phúc', fall: ['❄️', '❄️', '⛄'], deco: '🎄', accent: RED },
]
export const FX = [['fall', 'Vật rơi nhẹ trên màn hình'], ['accent', 'Đổi màu điểm nhấn'], ['greet', 'Lời chúc đầu trang chủ'], ['deco', 'Trang trí cạnh logo']]

const pad = (n) => String(n).padStart(2, '0')
const md = (d) => `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const shift = (y, mmdd, days) => { const [m, d] = mmdd.split('-').map(Number), t = new Date(y, m - 1, d + days); return md(t) }
const inRange = (x, a, b) => (a <= b ? x >= a && x <= b : x >= a || x <= b) // a > b = vắt qua năm mới (vd 15/12 → 01/01)

/** Khoảng ngày của một dịp trong năm y (ưu tiên ngày Admin tự nhập). Trả về { from, to } dạng MM-DD hoặc null nếu không biết ngày âm lịch. */
export function rangeOf(s, y, cfg = {}) {
  const own = cfg.dates?.[s.id]
  if (own?.from && own?.to) return own
  if (!s.lunar) return { from: s.from, to: s.to }
  const [tbl, before, after] = s.lunar, day = tbl[y]
  return day ? { from: shift(y, day, -before), to: shift(y, day, after) } : null
}

/** Dịp đang diễn ra theo cài đặt (null = không có) */
export function pickSeason(cfg = {}, now = new Date(), preview) {
  const mode = preview || cfg.mode || 'auto'
  if (mode === 'off') return null
  if (mode !== 'auto') return SEASONS.find((s) => s.id === mode) || null
  const x = md(now), y = now.getFullYear()
  return SEASONS.find((s) => {
    if (cfg.off?.includes(s.id)) return false
    const r = rangeOf(s, y, cfg) // Tết sớm nhất 21/1 → bắt đầu 11/1, không vắt qua năm cũ
    return r && inRange(x, r.from, r.to)
  }) || null
}

// Xem thử: mở trang với ?season=tet (hoặc ?season=off, ?season=auto để bỏ xem thử) – chỉ áp dụng trên máy đang xem
const KEY = 'll3d:season-preview'
function previewFromUrl() {
  try {
    const v = new URLSearchParams(location.search).get('season')
    if (v === 'auto') sessionStorage.removeItem(KEY)
    else if (v && (v === 'off' || SEASONS.some((s) => s.id === v))) sessionStorage.setItem(KEY, v)
    return sessionStorage.getItem(KEY) || undefined
  } catch { return undefined }
}

/** Dịp đang áp dụng + các hiệu ứng được bật: { s, fx: { fall, accent, greet, deco }, greet } */
export function useSeason() {
  const [st] = useStore('settings'), cfg = st.season || {}
  const [preview] = useState(previewFromUrl)
  const [today, setToday] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setToday(new Date()), 3600e3); return () => clearInterval(t) }, [])
  const s = pickSeason(cfg, today, preview)
  if (!s) return null
  const fx = Object.fromEntries(FX.map(([k]) => [k, cfg.fx?.[k] !== false]))
  return { s, fx, greet: cfg.greet?.[s.id]?.trim() || s.greet, preview: !!preview }
}
