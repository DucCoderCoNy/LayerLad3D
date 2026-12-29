// Quay video đóng hàng: quét mã vận đơn (QR trên phiếu Shopee / SPX, TikTok / J&T…) → quay → giơ lại mã → dừng.
// Phần logic thuần (lọc mã, "giơ gần + giữ 1 giây", tên file, nhật ký trên máy) – trang ở pages/admin/AdminPackVideo.jsx.

export const MIN_SEC = 10        // quay ít nhất 10 giây mới cho dừng bằng mã
export const WARN_SEC = 5 * 60   // nhắc khi quay quá 5 phút
export const MAX_SEC = 10 * 60   // tự dừng sau 10 phút
export const NEAR = 0.12         // mã QR phải rộng ≥ 12% khung hình (giơ gần camera) – phiếu nằm trên bàn thì mã nhỏ hơn
export const HOLD_MS = 700       // giữ mã liên tục ≥ 0,7 giây (≥ 3 lần đọc) mới nhận

/** Mã vận đơn / mã đơn hợp lệ: chữ + số, 6–40 ký tự. Bỏ link quảng cáo (QR "Quét ngay" trên phiếu TikTok) và chữ lạ. */
export const okCode = (t) => /^[A-Z0-9][A-Z0-9-]{5,39}$/i.test(String(t || '').trim())

/** Thêm 1 lần đọc mã { code, size (tỉ lệ bề rộng khung), t } – chỉ giữ 1,5 giây gần nhất */
export const pushHit = (hits, code, size, t) => [...hits.filter((h) => t - h.t < 1500), { code, size, t }]
/** Mã đã được giơ gần và giữ đủ lâu chưa: ≥ 3 lần đọc gần (size ≥ NEAR) trong 1,5 giây, cách nhau ≥ HOLD_MS */
export const stableCode = (hits) => {
  const near = hits.filter((h) => h.size >= NEAR), by = {}
  near.forEach((h) => (by[h.code] ||= []).push(h.t))
  return Object.keys(by).find((c) => by[c].length >= 3 && by[c][by[c].length - 1] - by[c][0] >= HOLD_MS) || ''
}

const two = (n) => String(n).padStart(2, '0')
export const stamp = (d = new Date()) => `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`
export const mmss = (s) => `${two(Math.floor(s / 60))}:${two(Math.floor(s % 60))}`
/** Tên file: <mã>_<YYYY-MM-DD>_<HH-mm>.<mp4|webm> */
export const fileName = (code, d, ext) => `${String(code).replace(/[^A-Z0-9-]/gi, '')}_${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}_${two(d.getHours())}-${two(d.getMinutes())}.${ext}`

// Nhật ký video đã quay – chỉ lưu trên máy đang quay (video cũng nằm trên máy đó)
const KEY = 'll3d:packlog'
export const readLog = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : [] } catch { return [] } }
export const addLog = (e) => { const l = [e, ...readLog()].slice(0, 300); try { localStorage.setItem(KEY, JSON.stringify(l)) } catch { /* đầy bộ nhớ thì thôi */ } return l }
export const markSaved = (id) => { const l = readLog().map((e) => (e.id === id ? { ...e, saved: true } : e)); try { localStorage.setItem(KEY, JSON.stringify(l)) } catch { /* bỏ qua */ } return l }

if (import.meta.env?.DEV) { // tự kiểm tra nhỏ
  console.assert(okCode('SPXVN06757729567C') && okCode('863041922962') && !okCode('https://m.tiktok.shop/s/ALjk') && !okCode('abc'), 'okCode')
  let h = []; h = pushHit(h, 'A12345', 0.2, 0); h = pushHit(h, 'A12345', 0.2, 300); console.assert(!stableCode(h), 'chưa đủ lâu')
  h = pushHit(h, 'A12345', 0.2, 800); console.assert(stableCode(h) === 'A12345', 'giơ gần đủ lâu')
  console.assert(!stableCode([0, 400, 900].map((t) => ({ code: 'B12345', size: 0.05, t }))), 'mã xa (nằm trên bàn) không nhận')
  console.assert(fileName('SPXVN067', new Date(2026, 11, 29, 14, 5), 'mp4') === 'SPXVN067_2026-12-29_14-05.mp4', 'fileName')
}
