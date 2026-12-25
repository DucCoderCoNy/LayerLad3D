// Thống kê truy cập (không lưu IP, không lưu từng người): mỗi lượt chỉ gửi các bộ đếm +1, máy chủ cộng dồn vào 1 bản ghi / ngày
// (records: collection 'stats', id 'd-YYYY-MM-DD' theo giờ Việt Nam). Chế độ máy chủ: gửi /api/hit → Worker thêm tỉnh/thành (Cloudflare) → hàm stats_hit
// (migration 016, tự giới hạn mỗi số tối đa +1 / lượt). Chế độ demo: cộng thẳng vào localStorage. Admin / thành viên xưởng không được đếm.
// Cấu trúc 1 ngày: pv lượt xem, uv khách (máy khác nhau trong ngày), ses lượt ghé, h giờ, dev thiết bị, os, app mở từ, reg tỉnh/thành, src nguồn,
// page trang, pp lượt xem theo id sản phẩm, fun phễu (view/cart/checkout/order – mỗi lượt ghé tính 1 lần), q từ khóa tìm, q0 từ khóa tìm không ra.
import { getStore, myRole, supa, write } from './store.js'

const VN = 'Asia/Ho_Chi_Minh'
const vnParts = (d = new Date()) => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: VN, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]))
/** Ngày theo giờ Việt Nam: '2026-12-25' */
export const vnDay = (d) => { const p = vnParts(d); return `${p.year}-${p.month}-${p.day}` }
export const vnHour = (d) => String(+vnParts(d).hour)

/** Thiết bị / hệ điều hành / mở từ app nào – đọc từ chuỗi trình duyệt (User-Agent) */
export function uaInfo(ua = '') {
  const dev = /iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) ? 'Máy tính bảng' : /Mobi|iPhone|iPod|Android/i.test(ua) ? 'Điện thoại' : 'Máy tính'
  const os = /iPhone|iPad|iPod/i.test(ua) ? 'iPhone / iPad' : /Android/i.test(ua) ? 'Android' : /Windows/i.test(ua) ? 'Windows' : /Macintosh|Mac OS X/i.test(ua) ? 'macOS' : /Linux|CrOS/i.test(ua) ? 'Linux / ChromeOS' : 'Khác'
  const app = /Zalo/i.test(ua) ? 'Zalo' : /Messenger|FB_IAB\/MESSENGER/i.test(ua) ? 'Messenger' : /FBAN|FBAV|FB_IAB|FBIOS/i.test(ua) ? 'Facebook' : /Instagram/i.test(ua) ? 'Instagram'
    : /musical_ly|TikTok|BytedanceWebview|trill/i.test(ua) ? 'TikTok' : /coc_coc/i.test(ua) ? 'Trình duyệt Cốc Cốc' : 'Trình duyệt'
  return { dev, os, app }
}

const SRC = [[/facebook|fb\.|fb$|messenger/, 'Facebook'], [/zalo/, 'Zalo'], [/tiktok/, 'TikTok'], [/instagram/, 'Instagram'], [/youtube|youtu\.be/, 'YouTube'], [/shopee/, 'Shopee'], [/google/, 'Google'], [/coccoc|bing|yahoo|duckduckgo/, 'Tìm kiếm khác'], [/threads/, 'Threads']]
/** Khách đến từ đâu: ưu tiên ?utm_source=, rồi trang trước đó; app Zalo/Facebook hay giấu trang trước nên đoán theo app đang mở */
export function srcOf(ref = '', search = '', host = '', app = '') {
  const utm = new URLSearchParams(search).get('utm_source')
  let h = ''; try { h = ref ? new URL(ref).hostname.replace(/^www\./, '') : '' } catch { h = '' }
  const s = (utm || h).toLowerCase()
  if (s && h !== host.replace(/^www\./, '')) return SRC.find(([re]) => re.test(s))?.[1] || s.slice(0, 40)
  return ['Zalo', 'Facebook', 'Messenger', 'Instagram', 'TikTok'].includes(app) ? (app === 'Messenger' ? 'Facebook' : app) : 'Gõ trực tiếp / không rõ'
}

/** Gom trang: mọi trang sản phẩm thành 1 dòng (từng sản phẩm đã đếm riêng ở pp), mọi trang đặt hàng xong thành 1 dòng */
export const pageKey = (path) => (path.startsWith('/shop/') ? '/shop/(trang sản phẩm)' : path.startsWith('/order/') ? '/order/(đặt hàng xong)' : path.replace(/\/+$/, '') || '/').slice(0, 60)
export const termKey = (q) => String(q || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 40)

/** Cộng dồn bộ đếm (dùng cho chế độ demo và để cộng nhiều ngày ở trang Admin) */
export function addCounts(a = {}, b = {}) {
  const o = { ...a }
  for (const [k, v] of Object.entries(b || {})) o[k] = typeof v === 'number' ? (+o[k] || 0) + v : v && typeof v === 'object' ? addCounts(o[k] && typeof o[k] === 'object' ? o[k] : {}, v) : o[k]
  return o
}

/** Bộ đếm cho 1 lượt. st = { newDay, newSes, ua, ref, search, host, now } (trạng thái máy khách, tách ra để kiểm tra được) */
export function hitDelta(kind, o = {}, st = {}) {
  const d = {}
  if (kind === 'pv') {
    Object.assign(d, { pv: 1, h: { [vnHour(st.now)]: 1 }, page: { [pageKey(o.path || '/')]: 1 } })
    const u = uaInfo(st.ua)
    if (st.newDay) Object.assign(d, { uv: 1, dev: { [u.dev]: 1 }, os: { [u.os]: 1 }, app: { [u.app]: 1 } })
    if (st.newSes) Object.assign(d, { ses: 1, src: { [srcOf(st.ref, st.search, st.host, u.app)]: 1 } })
  } else if (kind === 'view') { d.pp = { [o.id]: 1 }; if (st.firstStep) d.fun = { view: 1 } }
  else if (['cart', 'checkout', 'order'].includes(kind)) { if (st.firstStep) d.fun = { [kind]: 1 } }
  else if (kind === 'search') { const t = termKey(o.q); if (t && st.firstStep) { d.q = { [t]: 1 }; if (!o.n) d.q0 = { [t]: 1 } } }
  return Object.keys(d).length ? d : null
}

/* ---------- Gửi từ trình duyệt ---------- */
const LS = 'll3d:st-day', SS = 'll3d:st-ses', SF = 'll3d:st-f'
const skip = () => typeof window === 'undefined' || myRole() === 'admin' || myRole() === 'staff' || navigator.webdriver === true
/** Ghi 1 lượt: track('pv', { path }) · track('view', { id }) · track('cart') · track('checkout') · track('order') · track('search', { q, n }) */
export function track(kind, o = {}) {
  try {
    if (skip()) return
    const today = vnDay(), done = new Set(JSON.parse(sessionStorage.getItem(SF) || '[]'))
    const step = kind === 'search' ? 'q:' + termKey(o.q) : kind === 'view' ? 'view' : kind
    const st = { now: new Date(), ua: navigator.userAgent, ref: document.referrer, search: location.search, host: location.hostname,
      newDay: kind === 'pv' && localStorage.getItem(LS) !== today, newSes: kind === 'pv' && !sessionStorage.getItem(SS), firstStep: !done.has(step) }
    const d = hitDelta(kind, o, st)
    if (kind === 'pv') { localStorage.setItem(LS, today); sessionStorage.setItem(SS, '1') }
    if (kind !== 'pv') { done.add(step); sessionStorage.setItem(SF, JSON.stringify([...done].slice(-60))) }
    if (!d) return
    if (supa) { const b = new Blob([JSON.stringify(d)], { type: 'application/json' }); if (!navigator.sendBeacon?.('/api/hit', b)) fetch('/api/hit', { method: 'POST', body: b, keepalive: true }).catch(() => {}) }
    else { const id = 'd-' + today, all = getStore('stats'), cur = all.find((x) => x.id === id); write('stats', cur ? all.map((x) => (x.id === id ? addCounts(x, d) : x)) : [...all, addCounts({ id }, d)]) }
  } catch { /* thống kê lỗi không được làm hỏng trang */ }
}

if (import.meta.env?.DEV) {
  const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Zalo iOS/471'
  console.assert(JSON.stringify(uaInfo(ua)) === JSON.stringify({ dev: 'Điện thoại', os: 'iPhone / iPad', app: 'Zalo' }), 'uaInfo sai')
  console.assert(uaInfo('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120').dev === 'Máy tính' && uaInfo('Mozilla/5.0 (Linux; Android 13; SM-X200) Safari').dev === 'Máy tính bảng', 'uaInfo thiết bị sai')
  console.assert(srcOf('https://l.facebook.com/x', '', 'layerlab3d.io.vn') === 'Facebook' && srcOf('', '?utm_source=tiktok', 'a.vn') === 'TikTok' && srcOf('', '', 'a.vn', 'Zalo') === 'Zalo' && srcOf('https://a.vn/shop', '', 'a.vn') === 'Gõ trực tiếp / không rõ', 'srcOf sai')
  console.assert(pageKey('/shop/moc-khoa') === '/shop/(trang sản phẩm)' && pageKey('/tin-tuc/') === '/tin-tuc' && pageKey('/order/DH1') === '/order/(đặt hàng xong)' && termKey('  Nhựa  PETG ') === 'nhua petg', 'pageKey/termKey sai')
  const d = hitDelta('pv', { path: '/' }, { newDay: true, newSes: true, ua, now: new Date('2026-12-25T14:30:00Z') })
  console.assert(d.pv === 1 && d.uv === 1 && d.h['21'] === 1 && d.app.Zalo === 1 && d.src.Zalo === 1, 'hitDelta pv sai', d)
  console.assert(hitDelta('search', { q: 'abc', n: 0 }, { firstStep: true }).q0.abc === 1 && hitDelta('cart', {}, { firstStep: false }) === null, 'hitDelta sự kiện sai')
  console.assert(addCounts({ pv: 2, src: { A: 1 } }, { pv: 1, src: { A: 1, B: 1 } }).src.A === 2, 'addCounts sai')
  console.assert(vnDay(new Date('2026-12-24T18:00:00Z')) === '2026-12-25', 'vnDay sai')
}
