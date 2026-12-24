// Lượt bán sản phẩm – TRUNG THỰC: p.sold = số bán thực tế tự đếm từ Đơn hàng (đơn web + đơn ngoài lên tay; bỏ đơn hủy / chờ cọc),
// p.soldExtra = số admin cộng thêm cho hàng ĐÃ BÁN THẬT nhưng không có trong hệ thống (bán trước khi có web, hội chợ…). Khách thấy tổng 2 số,
// chỉ khi đạt ngưỡng settings.soldMin (mặc định 10). Không có ô gõ tự do con số hiển thị.
import { getStore, myRole, write } from './store.js'

export const SOLD_MIN = 10
const SKIP = ['cancelled', 'deposit']

/** Đếm số lượng đã bán theo id sản phẩm từ danh sách đơn */
export function countSold(orders) {
  const m = {}
  for (const o of orders || []) if (!SKIP.includes(o.status)) for (const i of o.items || []) if (i.id) m[i.id] = (m[i.id] || 0) + (Math.max(0, +i.qty) || 0)
  return m
}

/** Số khách thấy (0 = chưa đủ ngưỡng → ẩn) */
export const soldMinOf = (st) => (st?.soldMin === '' || st?.soldMin == null ? SOLD_MIN : Math.max(0, +st.soldMin || 0))
export const shownSold = (p, st) => { const n = (+p?.sold || 0) + (+p?.soldExtra || 0); return n >= soldMinOf(st) && n > 0 ? n : 0 }
/** 1234 → "1,2k" */
export const soldText = (n) => (n >= 1000 ? `${(Math.floor(n / 100) / 10).toString().replace('.', ',')}k` : String(n))

/** Ghi lại p.sold cho các sản phẩm lệch so với đơn hàng. Chỉ máy admin chạy (thành viên có thể không có quyền sửa sản phẩm). */
export function syncSold() {
  if (myRole() !== 'admin') return // shortcut: thành viên không tự cập nhật lượt bán, số chỉ cập nhật khi admin mở trang quản trị
  const m = countSold(getStore('orders')), ps = getStore('products')
  if (!ps.some((p) => (+p.sold || 0) !== (m[p.id] || 0))) return
  write('products', ps.map((p) => ((+p.sold || 0) === (m[p.id] || 0) ? p : { ...p, sold: m[p.id] || 0 })))
}

if (import.meta.env.DEV) {
  const c = countSold([{ status: 'done', items: [{ id: 'a', qty: 2 }, { id: 'b', qty: 1 }] }, { status: 'cancelled', items: [{ id: 'a', qty: 5 }] }, { status: 'deposit', items: [{ id: 'a', qty: 5 }] }, { status: 'new', items: [{ id: 'a', qty: 1 }] }])
  console.assert(c.a === 3 && c.b === 1, 'countSold sai', c)
  console.assert(soldText(1250) === '1,2k' && soldText(999) === '999', 'soldText sai')
  console.assert(shownSold({ sold: 4, soldExtra: 6 }, {}) === 10 && shownSold({ sold: 9 }, {}) === 0 && shownSold({ sold: 1 }, { soldMin: 0 }) === 1 && shownSold({ sold: 3 }, { soldMin: '' }) === 0, 'shownSold sai')
}
