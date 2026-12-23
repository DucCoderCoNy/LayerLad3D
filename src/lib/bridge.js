// Nối đơn Bán hàng ↔ đơn xưởng.
// NGUYÊN TẮC: mỗi đơn chỉ có MỘT nơi giữ tiền là đơn Bán hàng (tổng tiền + các khoản thu). Đơn xưởng nối với nó (đơn bán có woId, đơn xưởng có webId)
// chỉ lo việc in; giá và "đã thu" của đơn xưởng luôn được chép từ đơn Bán hàng. Thu tiền ở xưởng = ghi khoản thu vào đơn Bán hàng, KHÔNG ghi thêm dòng Thu chi
// → không bao giờ có 2 dòng tiền cho 1 đơn. Doanh thu tính từ đơn Bán hàng; giá vốn lấy từ đơn xưởng (gram/giờ thực tế).
// Đồng bộ tự động (startOrderSync, bật 1 lần ở AdminLayout):
//  • Bán hàng đổi tổng tiền / khoản thu / tên, SĐT khách → đơn xưởng cập nhật giá, đã thu, khách. Hủy đơn bán → đơn xưởng Huỷ (khôi phục → Chờ in). Xóa đơn bán → xóa đơn xưởng.
//  • Xưởng đổi trạng thái: Đang in → Đang in · Hoàn thành → Hoàn thiện · Đã giao → Hoàn thành · Huỷ → hỏi rồi hủy đơn bán. Xóa đơn xưởng → đơn bán tách khỏi xưởng (tiền vẫn ở đơn bán).
// Đơn chuyển xưởng theo cách cũ (có o.wo nhưng không có woId) giữ nguyên như trước, không đồng bộ.
import { getStore, myRole, onRemote, onWrite, write } from './store.js'
import { BLANK, DEFSET, calc, uid } from './workshop.js'
import { addPayment, paidOf } from './receivables.js'
import { histAdd, statusPatch } from './orderStatus.js'
import { formatVND } from '../data/products.js'
import { noteText } from './product.js'

const n = (x) => Number(x) || 0

/** Tạo đơn xưởng. Đơn KHÔNG nối với đơn Bán hàng (vd từ Yêu cầu báo giá) mà đã thu tiền thì ghi luôn vào Thu chi. */
export function addWorkshopOrder(d) {
  const o = { ...BLANK, id: uid('wo'), deducted: false, q: Date.now(), ...d }
  o.cost = calc(o, { ...DEFSET, ...getStore('wset') }, getStore('ws')).cost
  write('wo', [o, ...getStore('wo')])
  if (o.paid > 0 && !o.webId) write('wc', [...getStore('wc'), { id: uid('c'), date: o.date, type: 'in', cat: 'Thu đơn hàng', amount: o.paid, note: `${o.cust} · ${o.name}`, orderId: o.id }])
  return o
}

/** Phần của đơn xưởng luôn chép từ đơn Bán hàng */
const mirror = (o) => ({ price: Math.round(n(o.total)), paid: Math.round(paidOf(o)), cust: o.customer?.name || 'Khách lẻ', phone: o.customer?.phone || '' })
const srcOf = (o) => { const s = (o.source || '').toLowerCase(); return !(o.external || o.manual) ? 'Website' : s.includes('shopee') ? 'Shopee' : /facebook|zalo|messenger/.test(s) ? 'Facebook/Zalo' : 'Đơn ngoài khác' }
/** Đơn xưởng đang nối với đơn Bán hàng này (nếu có) */
export const linkedWoOf = (o, wo = getStore('wo')) => (o?.woId ? wo.find((w) => w.id === o.woId) || null : null)

/** Chuyển đơn Bán hàng sang xưởng: tạo đơn xưởng nối với nó, chép đúng tổng tiền và số đã thu (kể cả tiền cọc). Trả về đơn xưởng mới. */
export function linkToWorkshop(order) {
  const items = order.items || []
  const w = addWorkshopOrder({
    ...mirror(order), webId: order.id, src: srcOf(order),
    name: items.map((i) => `${i.name} ×${i.qty}${noteText(i) ? ` [${noteText(i)}]` : ''}`).join(', '), colors: [...new Set(items.map((i) => i.color).filter(Boolean))].join(', '),
    g: Math.round(items.reduce((s, i) => s + (i.cfg?.grams || 0) * i.qty, 0)), h: +items.reduce((s, i) => s + (i.cfg?.hours || 0) * i.qty, 0).toFixed(1),
    status: paidOf(order) > 0 ? 'Đã cọc' : 'Chờ in', note: `Đơn bán hàng ${order.id}`, history: [{ t: Date.now(), text: `Tạo từ đơn bán hàng ${order.id}` }],
  })
  write('orders', getStore('orders').map((x) => (x.id === order.id ? { ...x, wo: true, woId: w.id, history: histAdd(x, 'Chuyển sang xưởng (giá và tiền thu được đồng bộ 2 chiều)') } : x)))
  return w
}

/** Thu tiền cho đơn xưởng đã nối: ghi vào đơn Bán hàng (đơn xưởng tự cập nhật "đã thu"). Trả về false nếu không còn đơn bán. */
export function payLinked(w, p) {
  const o = getStore('orders').find((x) => x.id === w.webId && x.woId === w.id)
  if (!o) return false
  const amt = Math.round(n(p.amount)); if (!amt) return true
  const method = p.method || (o.customer?.payment === 'bank' ? 'bank' : 'cash')
  write('orders', getStore('orders').map((x) => (x.id === o.id ? { ...x, ...addPayment(x, { amount: amt, method, note: p.note || 'Thu ở xưởng' }), history: histAdd(x, `${amt > 0 ? 'Thu' : 'Hoàn'} ${formatVND(Math.abs(amt))} (ghi ở xưởng)${p.note ? ` – ${p.note}` : ''}`) } : x)))
  return true
}

/* ---------- Đồng bộ tự động ---------- */
const WO_TO_ORDER = { 'Đang in': 'printing', 'Hoàn thành': 'finishing', 'Đã giao': 'done', 'Huỷ': 'cancelled' }
const wHist = (w, text) => [...(w.history || []), { t: Date.now(), text }].slice(-60)

/** Đơn Bán hàng vừa đổi → cập nhật đơn xưởng đang nối */
function fromOrders(old, nv) {
  const wo = getStore('wo')
  if (!wo.some((w) => w.webId)) return
  const now = new Map(nv.map((o) => [o.id, o])), before = new Map(old.map((o) => [o.id, o]))
  const gone = new Set(old.filter((o) => o.woId && !now.has(o.id)).map((o) => o.woId))
  let changed = false
  const next = []
  for (const w of wo) {
    if (w.webId && gone.has(w.id)) { changed = true; continue } // đơn bán bị xóa → xóa luôn đơn xưởng
    const o = w.webId && now.get(w.webId)
    if (!o || o.woId !== w.id) { next.push(w); continue }
    const d = {}, m = mirror(o)
    for (const k of Object.keys(m)) if (w[k] !== m[k]) d[k] = m[k]
    if (o.status === 'cancelled' && w.status !== 'Huỷ') { d.status = 'Huỷ'; d.history = wHist(w, `Trạng thái: ${w.status} → Huỷ (theo đơn bán hàng ${o.id})`) }
    else if (o.status !== 'cancelled' && w.status === 'Huỷ' && before.get(o.id)?.status === 'cancelled') { d.status = 'Chờ in'; d.history = wHist(w, `Trạng thái: Huỷ → Chờ in (đơn bán hàng ${o.id} được khôi phục)`) }
    if (Object.keys(d).length) { changed = true; next.push({ ...w, ...d }) } else next.push(w)
  }
  if (changed) write('wo', next)
}

/** Đơn xưởng vừa đổi → cập nhật đơn Bán hàng đang nối */
function fromWo(old, nv) {
  if (!old.some((w) => w.webId) && !nv.some((w) => w.webId)) return
  const now = new Map(nv.map((w) => [w.id, w])), before = new Map(old.map((w) => [w.id, w]))
  let orders = getStore('orders'), changed = false
  const upd = (id, fn) => { orders = orders.map((x) => (x.id === id ? fn(x) : x)); changed = true }
  const mine = (w) => orders.find((x) => x.id === w.webId && x.woId === w.id)
  for (const w of old) {
    if (!w.webId || now.has(w.id)) continue
    const o = mine(w) // đơn xưởng bị xóa → đơn bán tách ra, tiền và doanh thu vẫn tính ở đơn bán
    if (o) upd(o.id, (x) => { const { woId, ...rest } = x; return { ...rest, wo: false, history: histAdd(x, 'Đơn xưởng đã bị xóa – đơn tách khỏi xưởng') } })
  }
  for (const w of nv) {
    const prev = w.webId && before.get(w.id)
    if (!prev || prev.status === w.status) continue
    const to = WO_TO_ORDER[w.status], o = to && mine(w)
    if (!o || o.status === to) continue
    if (to === 'cancelled' && !confirm(`Đơn xưởng "${w.name}" đã chuyển sang Huỷ.\nHuỷ luôn đơn bán hàng ${o.id} của ${o.customer?.name || 'khách'}? Tồn kho sản phẩm sẽ được hoàn lại.\n(Bấm Cancel để giữ đơn bán hàng.)`)) continue
    const { d } = statusPatch(o, to, 'đơn (từ xưởng)', ' (theo xưởng)')
    upd(o.id, (x) => ({ ...x, ...d }))
  }
  if (changed) write('orders', orders)
}

let started = false
/** Bật đồng bộ Bán hàng ↔ xưởng (gọi 1 lần khi vào khu quản trị) */
export function startOrderSync() {
  if (started) return
  started = true
  onWrite((k, old, nv) => { if (k === 'orders') fromOrders(old || [], nv || []); else if (k === 'wo') fromWo(old || [], nv || []) })
  // Máy chủ tự ghi tiền vào đơn (SePay – migration 015) → đơn xưởng đang nối cập nhật "đã thu". Chỉ máy admin làm (thành viên có thể không có quyền sửa đơn xưởng)
  onRemote((k, old, nv) => { if (k === 'orders' && myRole() === 'admin') fromOrders(old || [], nv || []) })
}
