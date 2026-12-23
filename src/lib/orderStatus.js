// Đổi trạng thái đơn Bán hàng kèm các việc đi theo – dùng chung cho trang Đơn hàng, Đơn ngoài web và khi xưởng đổi trạng thái (bridge.js).
//  - Hủy: cộng lại tồn kho thành phẩm; khôi phục đơn đã hủy: trừ lại.
//  - Hoàn thành: trừ nhựa (1 lần). Riêng đơn đã chuyển sang xưởng (o.woId) thì xưởng trừ nhựa theo số gram thực tế, ở đây không trừ để khỏi trừ 2 lần.
//  - Rời khỏi Hoàn thành / bị hủy: hoàn lại nhựa đã trừ.
//  - Sang Đang giao (hoặc Hoàn thành): trừ đồ đóng gói theo quy tắc đóng gói (1 lần). Quay lại trước đó / bị hủy: hoàn lại.
import { ORDER_STATUS, payStatusOf } from '../components/ui.jsx'
import { getStore, write } from './store.js'
import { deductForOrder, restoreForOrder, usageOf } from './filament.js'
import { logMoves, prodMove } from './warehouse.js'
import { autoFilOn } from './printJobs.js'
import { PACKED_ST, deductPack, packFor, restorePack } from './supplies.js'

const qtyOf = (o, id) => (o.items || []).filter((i) => i.id === id).reduce((n, i) => n + (Number(i.qty) || 0), 0)
/** Thêm 1 dòng vào lịch sử đơn */
export const histAdd = (o, text) => [...(o.history || []), { t: Date.now(), text }].slice(-50)

/** Cộng (dir = 1) hoặc trừ (dir = -1) tồn kho thành phẩm theo các món của đơn, có ghi nhật ký kho */
export function moveProducts(o, dir, reason, note) {
  const products = getStore('products'), hit = products.filter((p) => qtyOf(o, p.id))
  if (!hit.length) return
  const after = (p) => Math.max(0, p.stock + dir * qtyOf(o, p.id))
  logMoves(hit.map((p) => prodMove(p, dir * qtyOf(o, p.id), reason, after(p), { ref: o.id, note })))
  const vq = (p, v) => (o.items || []).filter((i) => i.id === p.id && i.variant === v.id).reduce((n, i) => n + (Number(i.qty) || 0), 0) // tồn kho của phân loại
  write('products', products.map((p) => (qtyOf(o, p.id) ? { ...p, stock: after(p), ...(p.variants?.length && { variants: p.variants.map((v) => (vq(p, v) ? { ...v, stock: Math.max(0, (+v.stock || 0) + dir * vq(p, v)) } : v)) }) } : p)))
}

/** Tính phần cần cập nhật vào đơn khi đổi trạng thái (và làm luôn việc kho). Trả về { d, msg } – msg là câu thông báo cho admin (có thể rỗng). */
export function statusPatch(o, status, label = 'đơn', why = '') {
  const d = { status, stAt: { ...(o.stAt || {}), [status]: Date.now() }, history: histAdd(o, `Trạng thái: ${ORDER_STATUS[o.status]?.[0] || o.status} → ${ORDER_STATUS[status]?.[0] || status}${why}`) }
  if (status === 'done') { if (!o.doneAt) d.doneAt = Date.now() } else if (o.doneAt) d.doneAt = 0
  if (status === 'cancelled' && !o.restocked) { moveProducts(o, 1, 'Hoàn lại', `Hủy ${label}`); d.restocked = true }
  if (status !== 'cancelled' && o.restocked) { moveProducts(o, -1, 'Xuất cho đơn web', `Khôi phục ${label} đã hủy`); d.restocked = false }
  if (o.deducted && status !== 'done') { restoreForOrder(o); d.deducted = false; d.deductLog = [] }
  const msg = []
  if (o.packed && !PACKED_ST.includes(status)) { restorePack(o); d.packed = false; d.packLog = []; msg.push('Đã hoàn lại đồ đóng gói vào kho.') }
  if (PACKED_ST.includes(status) && !o.packed && packFor(o).length) {
    const r = deductPack(o, label); d.packed = r.log.length > 0; d.packLog = r.log
    if (r.log.length) msg.push(`Đã trừ đồ đóng gói: ${r.log.map((l) => `${l.name} ×${l.qty}`).join(', ')}.`)
    if (r.missing.length) msg.push(`Kho thiếu: ${r.missing.join('; ')}.`)
  }
  if (status === 'done' && !o.deducted) {
    if (o.woId) msg.push('Đơn này đã chuyển sang xưởng nên nhựa được trừ ở xưởng (theo số gram thực tế khi in xong).')
    else if (autoFilOn() && getStore('printers').some((p) => p.ip)) msg.push('Nhựa được trừ tự động theo máy in (máy nối LAN in xong là tự trừ) nên không trừ thêm khi hoàn thành đơn.')
    else {
      const r = deductForOrder(o); d.deducted = r.log.length > 0; d.deductLog = r.log
      const used = r.log.reduce((s, l) => s + l.g, 0)
      if (used) msg.push(`Đã trừ ${used}g nhựa khỏi kho.`)
      else if (!usageOf(o).length) msg.push('Đơn này không khai báo lượng nhựa nên không trừ kho.')
      if (r.missing.length) msg.push(`Không tìm được cuộn phù hợp: ${r.missing.join('; ')}. Hãy kiểm tra Kho nhựa.`)
    }
  }
  if (status === 'done' && payStatusOf(o) === 'unpaid' && o.customer?.payment === 'cod') msg.push('Đơn COD đã hoàn thành: nhớ đánh dấu "Đã thanh toán" khi nhận tiền.')
  return { d, msg: msg.join(' ') }
}
