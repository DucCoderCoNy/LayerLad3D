// Trung tâm điều hành máy in: tính trạng thái từng máy, vị trí trên kệ, tiến độ – dùng chung cho Kệ (mặt trước), Kệ 3D, Danh sách và panel chi tiết.
// Máy CHƯA nhập IP (hoặc cầu nối ở xưởng không chạy): "Đang in", tiến độ, thời gian còn lại TÍNH THEO LỊCH (giờ bấm "Đang in" + số giờ in của đơn).
// Máy ĐÃ kết nối LAN qua cầu nối: trạng thái, tiến độ, nhiệt độ lấy SỐ THẬT từ máy (conn.t) – xem printerAdapters.js.
import { isDone, num, plan, printerOf } from './workshop.js'
import { maintStatus, printerHours, progress } from './workshopTools.js'
import { connOf } from './printerAdapters.js'

/** Trạng thái hiển thị. Thứ tự key = thứ tự ô KPI */
export const STATE = {
  printing: { label: 'Đang in', en: 'Printing', dot: 'bg-accent', text: 'text-accent', chip: 'bg-accent/20 text-accent', ring: 'ring-accent', hex: '#ff6a13' },
  idle: { label: 'Sẵn sàng', en: 'Ready', dot: 'bg-emerald-400', text: 'text-emerald-300', chip: 'bg-emerald-500/20 text-emerald-300', ring: 'ring-emerald-400', hex: '#34d399' },
  paused: { label: 'Tạm dừng', en: 'Paused', dot: 'bg-sky-400', text: 'text-sky-300', chip: 'bg-sky-500/20 text-sky-300', ring: 'ring-sky-400', hex: '#38bdf8' },
  error: { label: 'Lỗi', en: 'Error', dot: 'bg-red-500', text: 'text-red-300', chip: 'bg-red-500/20 text-red-300', ring: 'ring-red-500', hex: '#ef4444' },
  maintenance: { label: 'Bảo trì', en: 'Maintenance', dot: 'bg-amber-400', text: 'text-amber-300', chip: 'bg-amber-500/20 text-amber-300', ring: 'ring-amber-400', hex: '#fbbf24' },
  offline: { label: 'Tắt / không dùng', en: 'Offline', dot: 'bg-zinc-500', text: 'text-zinc-400', chip: 'bg-white/10 text-zinc-400', ring: 'ring-zinc-500', hex: '#71717a' },
}
/** Trạng thái chọn tay được (Đang in tự nhận từ đơn xưởng) */
export const MANUAL_STATES = ['idle', 'paused', 'error', 'maintenance', 'offline']

/** Trạng thái hiện tại: Tạm dừng / Lỗi do bạn chọn tay luôn được ưu tiên; có đơn "Đang in" thì là Đang in; máy ngừng dùng = Tắt */
export function stateOf(p, run, t) {
  if (!p.active) return 'offline'
  if (t) { // có số liệu thật: máy báo gì hiện nấy (riêng "Bảo trì" bạn chọn tay thì giữ khi máy rảnh)
    if (t.st === 'printing' || t.st === 'preparing') return 'printing'
    if (t.st === 'paused' || t.st === 'error') return t.st
    return p.status === 'maintenance' ? 'maintenance' : 'idle'
  }
  if (p.status === 'paused' || p.status === 'error') return p.status
  if (run) return 'printing'
  return STATE[p.status] && p.status !== 'printing' ? p.status : 'idle'
}

/* ---------- Kệ ---------- */
export const RACK_DEFAULT = { levels: 4, slots: 3, countFrom: 'top', name: 'Kệ trung tải' }
export const rackOf = (wset = {}) => ({ ...RACK_DEFAULT, ...(wset.rack || {}) })
/** Nhãn tầng theo cách đếm (row 0 = tầng trên cùng của kệ) */
export const levelLabel = (row, rack) => (rack.countFrom === 'bottom' ? rack.levels - row : row + 1)
/** Đổi "tầng N" (theo cách đếm của bạn) → row tính từ trên xuống */
export const rowOfLevel = (n, rack) => (rack.countFrom === 'bottom' ? rack.levels - n : n - 1)
/** Vị trí hợp lệ của máy trên kệ, hoặc null nếu chưa xếp / nằm ngoài kệ (vd sau khi giảm số tầng) */
export const posOf = (p, rack) => (p.rack && p.rack.row >= 0 && p.rack.row < rack.levels && p.rack.slot >= 0 && p.rack.slot < rack.slots ? p.rack : null)

/** Gợi ý vị trí theo tên máy (dùng 1 lần khi chưa máy nào được xếp): Kobra X, SparkX i7 → tầng 2; A1 Mini → tầng 3 */
export function suggestPlacement(printers, rack) {
  const rules = [[/kobra|i7|sparkx/i, 2], [/a1/i, 3]], used = new Set(), out = {}
  for (const p of printers) {
    const hit = rules.find(([re]) => re.test(`${p.name} ${p.brand || ''} ${p.model || ''}`)); if (!hit) continue
    const row = rowOfLevel(hit[1], rack); if (row < 0 || row >= rack.levels) continue
    for (let s = 0; s < rack.slots; s++) if (!used.has(`${row}:${s}`)) { used.add(`${row}:${s}`); out[p.id] = { row, slot: s }; break }
  }
  return out
}

/* ---------- Đội máy ---------- */
/** Mọi thông tin của từng máy cho trung tâm điều hành. now truyền vào để cả trang dùng chung 1 mốc thời gian */
export function fleetOf({ printers = [], wo = [], wlog = [], ptel = [], S = {}, now = Date.now() }) {
  return printers.map((p) => {
    const mine = wo.filter((o) => printerOf(o, printers) === p.id), pl = plan(mine, S)
    const run = pl.find((x) => x.run) || null, queue = pl.filter((x) => !x.run)
    const conn = connOf(p, ptel, now), t = conn.t
    const state = stateOf(p, run, t), hours = printerHours(p, wo, wlog, printers, now), maint = maintStatus(p, hours, now)
    const busy = t && ['printing', 'preparing', 'paused'].includes(t.st)
    const prog = busy ? { pct: (t.pct || 0) / 100, left: t.left != null ? t.left * 6e4 : null, over: false, live: true } : run ? progress(run.o, now) : null
    const history = mine.filter(isDone).sort((a, b) => (b.finishedAt || 0) - (a.finishedAt || 0) || (b.date || '').localeCompare(a.date || ''))
    const waste = wlog.filter((w) => w.printer === p.id).sort((a, b) => b.t - a.t)
    return { p, run, queue, state, hours, maint, prog, history, waste, conn }
  })
}

/** Đếm theo trạng thái cho ô KPI */
export const countStates = (fleet) => Object.fromEntries(Object.keys(STATE).map((k) => [k, fleet.filter((f) => f.state === k).length]))

/** Điện năng ƯỚC TÍNH đang dùng = tổng công suất ghi trong hồ sơ các máy đang in (W). missing = số máy đang in chưa khai công suất */
export function powerEstimate(fleet) {
  const on = fleet.filter((f) => f.state === 'printing')
  return { watts: on.reduce((t, f) => t + num(f.p.power), 0), missing: on.filter((f) => !(num(f.p.power) > 0)).length, on: on.length }
}

/** Màu cuộn nhựa để vẽ (lấy từ màu của đơn đang in, khớp bảng màu nhựa) */
export function spoolHex(o, colors = []) {
  const c = String(o?.colors || '').toLowerCase()
  const hit = c && [...colors].sort((a, b) => b.name.length - a.name.length).find((x) => c.includes(String(x.name).toLowerCase()))
  return hit?.hex || null
}
export const fmtLeft = (ms) => { const m = Math.max(0, Math.round(ms / 6e4)); return m >= 60 ? `${Math.floor(m / 60)} giờ ${String(m % 60).padStart(2, '0')} phút` : `${m} phút` }
