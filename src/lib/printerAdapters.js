// Kết nối LAN với máy in thật qua "cầu nối" chạy ở xưởng (thư mục cau-noi-may-in/).
// Cầu nối đọc máy rồi ghi số liệu vào bộ sưu tập `ptel` (mỗi máy 1 bản ghi, id = id máy; bản ghi '_bridge' = tín hiệu cầu nối còn sống).
// Web CHỈ ĐỌC: máy không nhập IP → chế độ Thủ công như cũ. Không có số liệu mới → hiện "—", không giả lập.
// Camera và điều khiển từ xa: CHƯA làm (caps = false).

const NONE = { camera: false, control: false, telemetry: false }
const manual = () => ({ mode: 'manual', online: false, label: 'Thủ công', note: 'Chưa nhập IP – trạng thái do bạn cập nhật', t: null })

/** Mỗi dòng máy một bộ chuyển đổi. match: nhận diện theo hãng / model / tên máy */
export const ADAPTERS = [
  { id: 'bambu', label: 'Bambu Lab', match: /bambu|\ba1\b|a1 mini|p1s|p1p|x1/i, caps: NONE, code: true, how: 'Nhập IP + Access Code (trên màn hình máy: Cài đặt → WLAN). Số serial cầu nối tự đọc.' },
  { id: 'anycubic', label: 'Anycubic', match: /anycubic|kobra/i, caps: NONE, how: 'Bật LAN Mode trên máy (Cài đặt → Mạng) rồi nhập IP.' },
  { id: 'sparkx', label: 'Creality / SparkX', match: /sparkx|\bi7\b|creality|\bk1\b|\bk2\b/i, caps: NONE, how: 'Nhập IP của máy (Cài đặt → Mạng trên màn hình máy).' },
  { id: 'generic', label: 'Máy khác', match: /.*/, caps: NONE, how: 'Nhập IP: cầu nối tự dò máy Klipper (Mainsail/Fluidd), Bambu Lab, Anycubic, Creality.' },
]
export const adapterFor = (p = {}) => ADAPTERS.find((a) => a.match.test(`${p.brand || ''} ${p.model || ''} ${p.name || ''}`)) || ADAPTERS[ADAPTERS.length - 1]

/** Tên loại máy do cầu nối nhận ra */
export const KIND = { bambu: 'Bambu LAN', anycubic: 'Anycubic LAN', creality: 'Creality LAN', moonraker: 'Klipper' }
/** Trạng thái máy báo về → chữ tiếng Việt */
export const MST = { printing: 'Đang in', preparing: 'Đang chuẩn bị', paused: 'Tạm dừng', finished: 'In xong', idle: 'Rảnh', error: 'Lỗi' }

const STALE = 120000 // quá 2 phút không có tin = coi như mất kết nối
export const BRIDGE_ID = '_bridge'
/** Cầu nối ở xưởng còn chạy không */
export function bridgeOf(ptel = [], now = Date.now()) {
  const b = ptel.find((x) => x.id === BRIDGE_ID)
  return { alive: !!b && now - b.at < STALE, at: b?.at || 0, host: b?.host || '', v: b?.v || '' }
}

/** Trạng thái kết nối của 1 máy. t = số liệu thật (chỉ có khi đang kết nối và còn mới) */
export function connOf(p, ptel = [], now = Date.now()) {
  if (!String(p.ip || '').trim()) return manual()
  const bad = ipError(String(p.ip).trim()); if (bad) return { mode: 'lan', online: false, label: 'IP sai', note: `${bad} – sửa trong hồ sơ máy`, t: null }
  const br = bridgeOf(ptel, now), r = ptel.find((x) => x.id === p.id)
  if (!br.alive) return { mode: 'lan', online: false, label: 'Cầu nối tắt', note: br.at ? `Cầu nối ở xưởng không chạy – tin cuối lúc ${new Date(br.at).toLocaleString('vi-VN')}` : 'Cầu nối ở xưởng chưa chạy lần nào (xem thư mục cau-noi-may-in)', t: null, last: r || null }
  if (!r) return { mode: 'lan', online: false, label: 'Đang dò…', note: 'Cầu nối đang dò máy này', t: null }
  const fresh = now - r.at < STALE, on = fresh && r.online
  return { mode: 'lan', online: on, label: KIND[r.kind] || 'LAN', note: on ? `Số liệu thật từ máy · ${new Date(r.at).toLocaleTimeString('vi-VN')}` : r.err || 'Mất kết nối với máy', t: on ? r : null, last: r }
}

/** Kết quả cầu nối dò mạng: máy in tìm thấy mà CHƯA gán cho máy nào trên web (so theo IP) */
export function scanOf(ptel = [], printers = []) {
  const r = ptel.find((x) => x.id === '_scan'), used = new Set(printers.map((p) => String(p.ip || '').trim()).filter(Boolean))
  return { at: r?.at || 0, nets: r?.nets || [], all: r?.found || [], fresh: (r?.found || []).filter((d) => !used.has(d.ip)) }
}
/** Gợi ý máy trên web hợp với thiết bị tìm thấy (cùng hãng / model, đang chưa có số liệu) */
export function guessPrinter(d, printers = [], ptel = []) {
  const live = new Set(ptel.filter((x) => x.online).map((x) => x.id))
  const re = d.kind === 'bambu' ? /bambu|\ba1\b|a1 ?mini|p1|x1/i : d.kind === 'anycubic' ? /anycubic|kobra/i : /creality|sparkx|\bi7\b|\bk1\b|\bk2\b|klipper/i
  return printers.find((p) => p.active !== false && !live.has(p.id) && re.test(`${p.brand || ''} ${p.model || ''} ${p.name || ''}`)) || null
}
/** IP hợp lệ: 4 phần số 0–255 (hoặc tên máy trong mạng như printer.local) */
export const ipError = (ip) => {
  if (!ip) return ''
  if (/^[\d.]+$/.test(ip)) { const a = ip.split('.'); return a.length === 4 && a.every((x) => x !== '' && +x <= 255) ? '' : `IP "${ip}" không đúng: phải có đủ 4 phần số (mỗi phần 0–255), VD 192.168.1.171` }
  return /^[a-z0-9][\w.-]*$/i.test(ip) ? '' : `IP "${ip}" không hợp lệ`
}
