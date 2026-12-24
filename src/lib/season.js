// Hiệu ứng giao diện theo dịp lễ (Tết, Noel, 2/9, Trung thu…) cho trang khách.
// Tự bật theo ngày; Admin → Cài đặt → "Giao diện" có thể tắt, ép một dịp, đổi ngày, đổi lời chúc.
// Lưu trong settings.season = { mode: 'auto' | 'off' | <id dịp>, fx: { bg, accent, corner, lights, sky, fall, greet, count, deco, lixi, scene, couplet, drum }, lixi | gift | ttGift | gpGift | qkGift: mã giảm giá trong nút quà (xem GIFT_KEYS), off: [id tắt], dates: { id: { from: 'MM-DD', to: 'MM-DD' } }, greet: { id: 'lời chúc' } }
import { useEffect, useState } from 'react'
import { useStore } from './store.js'

// Mùng 1 Tết và Rằm tháng 8 (âm lịch) theo dương lịch. Năm ngoài bảng → Admin tự nhập ngày.
const TET = { 2026: '02-17', 2027: '02-06', 2028: '01-26', 2029: '02-13', 2030: '02-03', 2031: '01-23', 2032: '02-11', 2033: '01-31', 2034: '02-19', 2035: '02-08' }
const THU = { 2026: '09-25', 2027: '09-15', 2028: '10-03', 2029: '09-22', 2030: '09-12', 2031: '10-01', 2032: '09-19', 2033: '09-08', 2034: '09-27', 2035: '09-16' }

// Bảng màu từng dịp (nền, chữ, màu nhấn – riêng cho sáng và tối) nằm trong src/index.css, mục "CHỦ ĐỀ LỄ HỘI"
const FLAG = 'flag' // cờ đỏ sao vàng vẽ bằng SVG (emoji cờ không hiện trên Windows)

/** Danh sách dịp – thứ tự = ưu tiên khi trùng ngày. lunar: [bảng, số ngày trước, số ngày sau] */
export const SEASONS = [
  { id: 'tet', name: 'Tết Nguyên đán', lunar: [TET, 10, 7], day: 'lunar', dayName: 'Tết Nguyên đán', tag: 'Quà Tết', sky: 'fw', lights: ['#ef4444', '#facc15', '#f97316'], greet: 'Chúc mừng năm mới', fall: ['🌼', '🌸', '🌼'], deco: '🧧' },
  { id: 'valentine', name: 'Valentine 14/2', from: '02-10', to: '02-14', day: '02-14', dayName: 'Valentine', tag: 'Quà Valentine', lights: ['#ec4899', '#f9a8d4', '#f43f5e'], greet: 'Valentine ngọt ngào – chọn quà tặng người thương', fall: ['💗', '💕', '🌹'], deco: '💝' },
  { id: 'pn83', name: 'Quốc tế Phụ nữ 8/3', from: '03-04', to: '03-08', day: '03-08', dayName: 'ngày Quốc tế Phụ nữ 8/3', tag: 'Quà 8/3', lights: ['#f43f5e', '#fda4af', '#fbbf24'], greet: 'Chúc mừng ngày Quốc tế Phụ nữ 8/3', fall: ['🌷', '🌸', '💐'], deco: '🌷' },
  { id: 'gp304', name: 'Giải phóng miền Nam 30/4', from: '04-25', to: '05-01', day: '04-30', dayName: 'ngày Giải phóng miền Nam 30/4', sky: 'fw', lights: ['#da251d', '#ffcd00', '#3b82f6'], greet: 'Kỷ niệm ngày Giải phóng miền Nam, thống nhất đất nước 30/4', fall: ['⭐'], deco: FLAG },
  { id: 'tn16', name: 'Quốc tế Thiếu nhi 1/6', from: '05-28', to: '06-01', day: '06-01', dayName: 'ngày Quốc tế Thiếu nhi 1/6', tag: 'Quà 1/6', lights: ['#38bdf8', '#facc15', '#f472b6', '#4ade80'], greet: 'Chúc các bé ngày Quốc tế Thiếu nhi 1/6 thật vui', fall: ['🎈', '🍭', '🍬'], deco: '🎈', up: true },
  { id: 'qk29', name: 'Quốc khánh 2/9', from: '08-28', to: '09-02', day: '09-02', dayName: 'Quốc khánh 2/9', sky: 'fw', lights: ['#da251d', '#ffcd00'], greet: 'Mừng Quốc khánh nước Cộng hòa Xã hội Chủ nghĩa Việt Nam 2/9', fall: ['⭐'], deco: FLAG },
  { id: 'trungthu', name: 'Tết Trung thu', lunar: [THU, 10, 1], day: 'lunar', dayName: 'Tết Trung thu', tag: 'Quà Trung thu', lights: ['#f97316', '#fbbf24', '#ef4444'], greet: 'Tết Trung Thu sum vầy', fall: ['🏮', '🏮', '🌕'], deco: '🏮', up: true },
  { id: 'pn2010', name: 'Phụ nữ Việt Nam 20/10', from: '10-16', to: '10-20', day: '10-20', dayName: 'ngày Phụ nữ Việt Nam 20/10', tag: 'Quà 20/10', lights: ['#f43f5e', '#fda4af', '#fbbf24'], greet: 'Chúc mừng ngày Phụ nữ Việt Nam 20/10', fall: ['🌹', '🌸', '💐'], deco: '🌹' },
  { id: 'halloween', name: 'Halloween 31/10', from: '10-25', to: '10-31', day: '10-31', dayName: 'Halloween', tag: 'Halloween', lights: ['#f97316', '#a855f7', '#84cc16'], greet: 'Happy Halloween – quà tặng ma mị cho mùa lễ hội', fall: ['🎃', '🦇', '👻'], deco: '🎃' },
  { id: 'noel', name: 'Giáng sinh & năm mới', from: '12-15', to: '01-01', day: '12-25', dayName: 'Giáng sinh', tag: 'Quà Noel', lights: ['#ef4444', '#22c55e', '#facc15', '#38bdf8'], greet: 'Giáng sinh an lành & năm mới hạnh phúc', fall: ['❄️', '❄️', '⛄'], deco: '🎄' },
]
export const FX = [['bg', 'Đổi màu nền theo dịp'], ['accent', 'Đổi màu điểm nhấn + nhãn quà'], ['corner', 'Họa tiết góc (có chuyển động nhẹ)'], ['lights', 'Dây đèn nháy dưới đầu trang'], ['sky', 'Pháo hoa / ánh sáng nền đầu trang'], ['fall', 'Vật rơi nhẹ trên màn hình'], ['greet', 'Lời chúc đầu trang chủ'], ['count', 'Đếm ngược tới ngày lễ'], ['deco', 'Trang trí cạnh logo'], ['lixi', 'Nút quà may mắn (lì xì, hộp quà Noel, phá cỗ, quà mừng 30/4 – 2/9)', 1], ['scene', 'Hoạt cảnh góc màn hình (máy tính màn rộng)', 1], ['couplet', 'Treo 2 bên màn hình rộng (câu đối, tất Noel, đèn ông sao, băng rôn)', 1], ['drum', 'Hình lớn mờ sau đầu trang chủ (trống đồng, bông tuyết, trăng rằm, sao vàng)', 1]] // phần tử thứ 3 = 1: chỉ có ở các dịp lớn (GIFT_KEYS)
/** Dịp lớn có nút quà: [id dịp, khóa trong settings.season chứa mã giảm giá, nhãn] */
export const GIFT_KEYS = [['tet', 'lixi', '🧧 Mã trong bao lì xì (Tết)'], ['noel', 'gift', '🎁 Mã trong hộp quà (Noel)'], ['trungthu', 'ttGift', '🥮 Mã phá cỗ (Trung thu)'], ['gp304', 'gpGift', '🕊️ Mã quà mừng 30/4'], ['qk29', 'qkGift', '🎉 Mã quà mừng 2/9']]

const pad = (n) => String(n).padStart(2, '0')
const md = (d) => `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const shift = (y, mmdd, days) => { const [m, d] = mmdd.split('-').map(Number), t = new Date(y, m - 1, d + days); return md(t) }
const inRange = (x, a, b) => (a <= b ? x >= a && x <= b : x >= a || x <= b) // a > b = vắt qua năm mới (vd 15/12 → 01/01)

/** Đếm ngược tới ngày chính của dịp: chuỗi để hiện ở trang chủ, null = không hiện (đã qua ngày lễ).
 *  Noel: sau 25/12 chuyển sang đếm tới Năm mới; Tết: sau mùng 1 hiện "Hôm nay mùng N Tết". */
export function countdown(s, now = new Date()) {
  const y = now.getFullYear(), today = new Date(y, now.getMonth(), now.getDate())
  const at = (yy, mmdd) => { const [m, d] = mmdd.split('-').map(Number); return new Date(yy, m - 1, d) }
  let name = s.dayName, target
  if (s.day === 'lunar') { const md = s.lunar[0][y]; if (!md) return null; target = at(y, md) }
  else if (s.id === 'noel' && (now.getMonth() === 0 || today > at(y, '12-25'))) { target = at(now.getMonth() === 0 ? y : y + 1, '01-01'); name = 'Năm mới' }
  else target = at(y, s.day)
  const n = Math.round((target - today) / 864e5)
  if (n > 1) return `Còn ${n} ngày đến ${name}`
  if (n === 1) return `Ngày mai là ${name}`
  if (n === 0) return name === 'Năm mới' ? 'Chúc mừng năm mới 🎉' : `Hôm nay là ${name} 🎉`
  if (s.id === 'tet' && n > -10) return `Hôm nay mùng ${1 - n} Tết 🧧`
  return null
}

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

/** Dịp đang áp dụng + các hiệu ứng được bật: { s, fx: { bg, accent, corner, lights, sky, fall, greet, count, deco }, greet } */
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
