// Đặt cọc đơn COD + khách tự hủy đơn. Máy chủ làm thật bằng migration 012 (trigger orders_deposit, cancel_my_order, expire_deposits);
// chế độ 1 máy (không có Supabase) làm cùng quy tắc ngay trong trình duyệt.
import { getStore, loadCollection, supa, write } from './store.js'
import { histAdd, moveProducts } from './orderStatus.js'
import { paidOf } from './receivables.js'

/** % cọc của đơn COD (mặc định 20, 0 = tắt) và số giờ chờ cọc (mặc định 24) */
export const depPct = (st) => Math.max(0, Math.min(100, st?.depositPct == null || st.depositPct === '' ? 20 : +st.depositPct || 0))
export const depHours = (st) => (+st?.depositHours > 0 ? +st.depositHours : 24)
/** Số tiền cọc: làm tròn lên nghìn đồng, không quá tổng đơn */
export const depositOf = (st, total) => Math.min(total, Math.ceil((total * depPct(st)) / 100 / 1000) * 1000)
/** Khách tự hủy được khi đơn chưa giao */
export const CANCELABLE = ['deposit', 'new', 'confirmed', 'preparing', 'printing', 'finishing']
/** Hủy ở các bước này thì được hoàn cọc; từ "Đang in" trở đi shop giữ cọc */
export const REFUNDABLE = ['deposit', 'new', 'confirmed', 'preparing']
export const canCancel = (o) => CANCELABLE.includes(o?.status)
export const CANCEL_REASONS = ['Đặt nhầm / muốn đổi sản phẩm', 'Muốn đổi địa chỉ hoặc số điện thoại', 'Tìm được chỗ khác rẻ hơn', 'Chờ lâu quá', 'Không cần nữa']

/** Thời gian còn lại để chuyển cọc, dạng "5 giờ 20 phút" ('' khi đã quá hạn) */
export function timeLeft(o, now = Date.now()) {
  const ms = (o?.depositUntil || 0) - now
  if (ms <= 0) return ''
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000)
  return h ? `${h} giờ ${m} phút` : `${Math.max(1, m)} phút`
}

/** Phần thay đổi của đơn khi bị hủy (dùng ở chế độ 1 máy; máy chủ có hàm order_cancel_core làm y hệt) */
function cancelPatch(o, why, who) {
  const paid = paidOf(o), d = { status: 'cancelled', restocked: true, cancelledAt: Date.now(), cancelBy: who, cancelReason: why, history: histAdd(o, `Trạng thái → Đã hủy (${who}${why ? `: ${why}` : ''})`) }
  if (paid > 0) d.refund = { amount: paid, state: REFUNDABLE.includes(o.status) ? 'pending' : 'kept' }
  return d
}
function cancelLocal(o, why, who) {
  if (!o.restocked) moveProducts(o, 1, 'Hoàn lại', `Hủy đơn web (${who})`)
  write('orders', getStore('orders').map((x) => (x.id === o.id ? { ...x, ...cancelPatch(x, why, who) } : x)))
  if (o.woId) write('wo', getStore('wo').map((w) => (w.id === o.woId && w.status !== 'Huỷ' ? { ...w, status: 'Huỷ', history: [...(w.history || []), { t: Date.now(), text: `Trạng thái: ${w.status} → Huỷ (đơn bán hàng ${o.id} bị hủy: ${who})` }] } : w)))
}

/** Khách tự hủy đơn của mình */
export async function cancelMyOrder(o, reason) {
  if (!canCancel(o)) throw new Error('Đơn đã giao hoặc đã hủy, không hủy được nữa')
  if (!supa) return cancelLocal(o, reason, 'khách tự hủy')
  const { error } = await supa.rpc('cancel_my_order', { p_id: o.id, p_reason: reason })
  if (error) throw new Error(/cancel_my_order|PGRST202|schema cache/i.test(error.message + error.code) ? 'Máy chủ chưa hỗ trợ tự hủy đơn (cần chạy file 012_deposit_cancel.sql trên Supabase). Vui lòng liên hệ shop để hủy.' : error.message)
  await loadCollection('orders'); loadCollection('products')
}

/** Hủy các đơn quá hạn chuyển cọc (gọi khi mở trang quản trị / trang tài khoản) */
export async function expireDeposits() {
  if (supa) { const { data } = await supa.rpc('expire_deposits'); if (data > 0) loadCollection('orders'); return }
  getStore('orders').filter((o) => o.status === 'deposit' && o.depositUntil && o.depositUntil < Date.now()).forEach((o) => cancelLocal(o, 'Quá hạn chưa chuyển tiền cọc', 'tự hủy'))
}
