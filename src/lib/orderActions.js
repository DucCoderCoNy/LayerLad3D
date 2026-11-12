// Thao tác đơn hàng dùng ở các trang ngoài "Đơn hàng" (vd Đơn ngoài web): đổi trạng thái (kèm trừ/hoàn kho), ghi nhận thu tiền, giao xong, tạo đơn.
// Logic đổi trạng thái giống trang Đơn hàng: Hoàn thành → trừ nhựa (1 lần) & ghi ngày hoàn thành; Hủy → hoàn tồn kho; rời Hoàn thành/Hủy → khôi phục.
import { ORDER_STATUS } from '../components/ui.jsx'
import { useStore } from './store.js'
import { deductForOrder, restoreForOrder, usageOf } from './filament.js'
import { addPayment, dueOf, methodLabel } from './receivables.js'
import { logMoves, prodMove } from './warehouse.js'
import { formatVND } from '../data/products.js'

export function useOrderActions() {
  const [, setOrders] = useStore('orders'), [products, setProducts] = useStore('products')
  const patch = (id, d) => setOrders((c) => c.map((x) => (x.id === id ? { ...x, ...d } : x)))
  const hist = (o, text) => [...(o.history || []), { t: Date.now(), text }].slice(-50)
  const qtyOf = (o, id) => (o.items || []).filter((i) => i.id === id).reduce((n, i) => n + i.qty, 0)

  /** Đổi trạng thái đơn; trả về câu thông báo cho admin (có thể rỗng) */
  const setStatus = (o, status) => {
    const d = { status, history: hist(o, `Trạng thái: ${ORDER_STATUS[o.status]?.[0]} → ${ORDER_STATUS[status]?.[0]}`) }
    if (status === 'done') { if (!o.doneAt) d.doneAt = Date.now() } else if (o.doneAt) d.doneAt = 0
    if (status === 'cancelled' && !o.restocked) {
      setProducts((c) => c.map((p) => (qtyOf(o, p.id) ? { ...p, stock: p.stock + qtyOf(o, p.id) } : p)))
      logMoves(products.filter((p) => qtyOf(o, p.id)).map((p) => prodMove(p, qtyOf(o, p.id), 'Hoàn lại', p.stock + qtyOf(o, p.id), { ref: o.id, note: 'Hủy đơn ngoài web' }))); d.restocked = true
    }
    if (status !== 'cancelled' && o.restocked) {
      setProducts((c) => c.map((p) => (qtyOf(o, p.id) ? { ...p, stock: Math.max(0, p.stock - qtyOf(o, p.id)) } : p)))
      logMoves(products.filter((p) => qtyOf(o, p.id)).map((p) => prodMove(p, -qtyOf(o, p.id), 'Xuất cho đơn web', Math.max(0, p.stock - qtyOf(o, p.id)), { ref: o.id, note: 'Khôi phục đơn đã hủy' }))); d.restocked = false
    }
    if (o.deducted && status !== 'done') { restoreForOrder(o); d.deducted = false; d.deductLog = [] }
    let msg = ''
    if (status === 'done' && !o.deducted) {
      const r = deductForOrder(o); d.deducted = r.log.length > 0; d.deductLog = r.log
      const used = r.log.reduce((s, l) => s + l.g, 0)
      msg = [used ? `Đã trừ ${used}g nhựa khỏi kho.` : '', r.missing.length ? `Không tìm được cuộn phù hợp: ${r.missing.join('; ')}.` : ''].filter(Boolean).join(' ')
      void usageOf
    }
    patch(o.id, d); return msg
  }
  /** Ghi nhận một khoản thu cho đơn */
  const addPay = (o, p) => { const amt = Math.round(Number(p.amount) || 0); if (!amt) return; patch(o.id, { ...addPayment(o, p), history: hist(o, `${amt > 0 ? 'Thu' : 'Hoàn'} ${formatVND(Math.abs(amt))} (${methodLabel(p.method)})${p.note ? ` – ${p.note}` : ''}`) }) }
  /** Giao xong: hoàn thành đơn (doanh thu được ghi nhận). collect = true thì ghi nhận luôn đã thu đủ phần còn thiếu */
  const deliver = (o, collect) => {
    let base = o
    if (collect && dueOf(o) > 0) {
      const pay = addPayment(o, { amount: dueOf(o), method: o.customer?.payment === 'bank' ? 'bank' : 'cash', note: 'Thu khi giao hàng' }), h = hist(o, `Thu ${formatVND(dueOf(o))} khi giao hàng`)
      patch(o.id, { ...pay, history: h }); base = { ...o, ...pay, history: h }
    }
    return setStatus(base, 'done')
  }
  /** Tạo đơn mới: trừ tồn kho sản phẩm có trong cửa hàng, thêm sản phẩm mới (ẩn) nếu có, ghi nhật ký kho */
  const createOrder = (n, extra = []) => {
    setProducts((c) => [...extra, ...c.map((p) => { const q = n.items.filter((i) => i.id === p.id).reduce((t, i) => t + i.qty, 0); return q ? { ...p, stock: Math.max(0, p.stock - q) } : p })])
    logMoves(products.filter((p) => n.items.some((i) => i.id === p.id)).map((p) => { const q = n.items.filter((i) => i.id === p.id).reduce((t, i) => t + i.qty, 0); return prodMove(p, -q, 'Xuất cho đơn web', Math.max(0, p.stock - q), { ref: n.id, note: `Đơn ngoài web · ${n.customer.name}` }) }))
    setOrders((c) => [n, ...c])
  }
  return { setStatus, addPay, deliver, createOrder, patch, hist }
}
