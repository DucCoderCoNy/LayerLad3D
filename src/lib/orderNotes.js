// Khách sửa ghi chú in theo yêu cầu (tên cần in…) khi đơn còn "Chờ đặt cọc" hoặc "Mới".
// Máy chủ: hàm update_my_order_notes (migration 013) kiểm tra lại ô bắt buộc và số ký tự theo cài đặt của sản phẩm.
import { getStore, loadCollection, supa, write } from './store.js'
import { histAdd } from './orderStatus.js'
import { noteFieldsOf } from './product.js'

export const NOTE_EDITABLE = ['deposit', 'new']
/** Các món trong đơn có ô ghi chú (theo cài đặt sản phẩm hiện tại, hoặc món đã có ghi chú) */
export const notableItems = (o, products) => (o.items || []).map((i, k) => ({ i, k, fields: noteFieldsOf(products.find((p) => p.id === i.id)) })).filter((x) => x.fields.length || x.i.notes?.length)
export const canEditNotes = (o, products) => NOTE_EDITABLE.includes(o?.status) && notableItems(o, products).length > 0

/** list = ghi chú mới cho từng món theo thứ tự trong đơn: [[{ label, value }], …] */
export async function saveMyNotes(o, list) {
  if (supa) {
    const { error } = await supa.rpc('update_my_order_notes', { p_id: o.id, p_notes: list })
    if (error) throw new Error(/update_my_order_notes|PGRST202|schema cache/i.test(error.message + error.code) ? 'Máy chủ chưa hỗ trợ sửa ghi chú (cần chạy file 013_order_notes.sql trên Supabase). Vui lòng nhắn shop.' : error.message)
    return loadCollection('orders')
  }
  if (!NOTE_EDITABLE.includes(o.status)) throw new Error('Đơn đã được xác nhận, không sửa ghi chú được nữa. Vui lòng nhắn shop.')
  write('orders', getStore('orders').map((x) => (x.id === o.id ? { ...x, items: x.items.map((i, k) => { const n = (list[k] || []).filter((v) => v.value); return n.length ? { ...i, notes: n } : (({ notes, ...r }) => r)(i) }), history: histAdd(x, 'Khách sửa ghi chú in') } : x)))
}
