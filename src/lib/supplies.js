// VẬT TƯ & DỤNG CỤ trong kho (bộ sưu tập ws):
//  - kind 'supply', cat 'pack' = đồ đóng gói theo đơn (hộp, túi zip, băng keo, tem, thiệp…) → tự trừ khi đơn chuyển sang "Đang giao"
//  - kind 'supply', cat 'use'  = đồ tiêu hao của xưởng (keo dán bàn, cồn, giấy nhám, đầu phun, ốc, nam châm…) → bấm "Lấy dùng" / trừ khi ghi bảo dưỡng
//  - kind 'tool' = dụng cụ / thiết bị (kìm, dao, máy sấy nhựa, cân…) → không trừ, theo dõi ngày mua, giá, bảo hành, tình trạng, vị trí
// Mọi món đều có thể có group (nhóm) và loc (vị trí: kệ / ngăn).
// Quy tắc đóng gói lưu ở wset.pack = { order: [{ id, qty }], prod: { [productId]: [{ id, qty }] } }:
//   order = mỗi đơn dùng (vd 1 hộp + 1 thiệp), prod = mỗi 1 sản phẩm đó dùng thêm (vd móc khoá: 1 túi zip).
import { getStore, write } from './store.js'
import { logMoves, stockMove } from './warehouse.js'

export const SUP_CAT = { pack: 'Đóng gói đơn', use: 'Tiêu hao xưởng' }
export const catOf = (s) => (s.cat === 'pack' ? 'pack' : 'use')
export const TOOL_COND = { ok: ['Tốt', 'bg-emerald-500/15 text-emerald-300'], fix: ['Cần sửa', 'bg-amber-500/15 text-amber-300'], broken: ['Hỏng', 'bg-red-500/15 text-red-300'], lost: ['Thất lạc', 'bg-zinc-500/20 text-zinc-300'] }
/** Bảo hành: còn bao nhiêu ngày (âm = đã hết), null = không ghi */
export const warrantyDays = (t, now = Date.now()) => (t.warranty ? Math.ceil((new Date(t.warranty + 'T23:59:59').getTime() - now) / 864e5) : null)
export const toolValue = (t) => (Number(t.qty) || 1) * (Number(t.price) || 0)
const n = (v) => Number(v) || 0

/** Trạng thái đơn đã đóng gói xong (đồ đóng gói đã dùng) */
export const PACKED_ST = ['shipping', 'done']
export const packRules = (wset = getStore('wset')) => ({ order: wset?.pack?.order || [], prod: wset?.pack?.prod || {} })

/** Danh sách đồ đóng gói 1 đơn cần: [{ id, qty }] (gộp cùng món) */
export function packFor(o, wset) {
  const r = packRules(wset), m = {}
  const add = (list, k = 1) => (list || []).forEach((x) => { if (x.id && n(x.qty) > 0) m[x.id] = (m[x.id] || 0) + n(x.qty) * k })
  add(r.order)
  for (const i of o.items || []) add(r.prod[i.id], n(i.qty) || 1)
  return Object.entries(m).map(([id, qty]) => ({ id, qty }))
}

/** Trừ đồ đóng gói cho đơn. Trả về { log: [{ id, name, qty }], missing: [tên món thiếu] } */
export function deductPack(o, label = 'đơn') {
  const need = packFor(o), ws = getStore('ws').map((s) => ({ ...s })), log = [], missing = [], moves = []
  for (const x of need) {
    const s = ws.find((y) => y.id === x.id); if (!s) continue
    const take = Math.min(n(s.qty), x.qty); if (take < x.qty) missing.push(`${s.name} (thiếu ${x.qty - take} ${s.unit || ''})`)
    if (take <= 0) continue
    s.qty = n(s.qty) - take; log.push({ id: s.id, name: s.name, qty: take, unit: s.unit || 'cái' })
    moves.push(stockMove(s, -take, 'Đóng gói đơn', s.qty, { ref: o.id, note: `Đóng gói ${label} ${o.id}` }))
  }
  if (log.length) { write('ws', ws); logMoves(moves) }
  return { log, missing }
}
/** Hoàn lại đồ đóng gói đã trừ (đơn bị hủy / quay lại trạng thái trước khi giao) */
export function restorePack(o) {
  const log = o.packLog || []; if (!log.length) return
  const ws = getStore('ws').map((s) => ({ ...s })), moves = []
  for (const l of log) { const s = ws.find((y) => y.id === l.id); if (!s) continue; s.qty = n(s.qty) + l.qty; moves.push(stockMove(s, l.qty, 'Hoàn lại', s.qty, { ref: o.id, note: `Hoàn đồ đóng gói đơn ${o.id}` })) }
  write('ws', ws); logMoves(moves)
}

/** Lấy dùng / trả lại 1 món (delta âm = lấy ra). reason mặc định "Dùng cho xưởng" */
export function takeSupply(id, delta, note = '', reason = 'Dùng cho xưởng', ref = '') {
  const ws = getStore('ws'), s = ws.find((x) => x.id === id); if (!s || !delta) return null
  const after = Math.max(0, n(s.qty) + delta), real = after - n(s.qty); if (!real) return s
  write('ws', ws.map((x) => (x.id === id ? { ...x, qty: after } : x)))
  logMoves([stockMove(s, real, real > 0 && reason === 'Dùng cho xưởng' ? 'Hoàn lại' : reason, after, { note, ...(ref && { ref }) })])
  return { ...s, qty: after }
}
