import { comboOf, comboStock } from './product.js'
/** Món làm riêng theo yêu cầu (in theo file; các loại cũ keychain/timetable vẫn được nhận diện cho giỏ hàng đã lưu): cần chuyển khoản 100% trước khi in */
export const isCustomItem = (i) => String(i.id || '').startsWith('cfg-') || ['keychain', 'timetable', 'custom_print'].includes(i.kind)

/** Còn thiếu bao nhiêu để được miễn phí ship (0 = đã đủ, null = shop không đặt mức miễn phí) */
export const freeShipGap = (st, subtotal) => (st.freeShipOver > 0 ? Math.max(0, st.freeShipOver - subtotal) : null)

const KEY = 'll3d:addr'
/** Nhớ thông tin giao hàng lần trước trên máy khách để lần sau không phải gõ lại */
export const loadAddr = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} } }
export const saveAddr = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a)) } catch { /* bỏ qua */ } }

/** Tình trạng hiện tại của 1 món trong giỏ so với sản phẩm đang bán: null = món tùy biến (không kiểm tra);
 *  { gone } = ngừng bán / bị xóa / phân loại không còn; còn lại { p, stock, price } theo phân loại khách chọn */
export function liveOf(i, products) {
  if (isCustomItem(i)) return null
  const p = products.find((x) => x.id === i.id)
  if (!p || !p.active) return { gone: true }
  const v = i.variant ? (p.variants || []).find((x) => x.id === i.variant) : null
  if (i.variant && !v) return { gone: true }
  return { p, stock: Math.max(0, Math.floor(v ? +v.stock || 0 : comboOf(p).length ? comboStock(p, products) : +p.stock || 0)), price: v ? +v.price : +p.price } // price = giá niêm yết (flash sale / mua nhiều tính ở CartContext)
}

/** Ngày nhận hàng dự kiến từ settings.shipEta ("2–4 ngày", "3 ngày"…): "28/12 – 30/12"; không đọc được số thì trả '' */
export function etaRange(st, now = new Date()) {
  const n = String(st?.shipEta || '2–4 ngày').match(/\d+/g)?.map(Number)
  if (!n?.length) return ''
  const d = (k) => { const x = new Date(now); x.setDate(x.getDate() + k); return `${x.getDate()}/${x.getMonth() + 1}` }
  return n.length > 1 && n[1] !== n[0] ? `${d(n[0])} – ${d(n[1])}` : d(n[0])
}

if (import.meta.env.DEV) {
  const ps = [{ id: 'a', active: true, price: 10, stock: 3 }, { id: 'b', active: false, price: 5, stock: 1 }, { id: 'c', active: true, price: 9, stock: 9, variants: [{ id: 'v1', price: 20, stock: 2 }] }]
  console.assert(liveOf({ id: 'a' }, ps).stock === 3 && liveOf({ id: 'b' }, ps).gone && liveOf({ id: 'x' }, ps).gone && liveOf({ id: 'c', variant: 'v1' }, ps).price === 20 && liveOf({ id: 'c', variant: 'v9' }, ps).gone && liveOf({ id: 'cfg-1' }, ps) === null, 'liveOf sai')
  console.assert(etaRange({ shipEta: '2–4 ngày' }, new Date(2026, 11, 30)) === '1/1 – 3/1' && etaRange({ shipEta: '3 ngày' }, new Date(2026, 0, 1)) === '4/1' && etaRange({ shipEta: 'nhanh' }) === '', 'etaRange sai')
}
