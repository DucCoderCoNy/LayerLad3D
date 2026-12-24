// Tiện ích sản phẩm dùng chung cho Cửa hàng, thẻ sản phẩm và trang chi tiết.
import { formatVND } from '../data/products.js'

/** Danh sách ảnh của sản phẩm (hỗ trợ cả dữ liệu cũ chỉ có 1 ảnh `image`) */
export const imagesOf = (p) => (p.images?.length ? p.images : p.image ? [p.image] : [])
/** Màu khách được chọn: các màu admin gán cho sản phẩm; chưa gán thì dùng mọi màu đang bật. noColor = sản phẩm không cho chọn màu (màu theo mẫu / như hình) */
export const colorsOf = (p, all) => {
  if (p?.noColor) return []
  const on = all.filter((c) => c.active).sort((a, b) => (a.sort || 0) - (b.sort || 0))
  return p.colorIds?.length ? on.filter((c) => p.colorIds.includes(c.id)) : on
}
/** Phân loại hàng (giá + tồn kho riêng). Rỗng = sản phẩm không có phân loại */
export const variantsOf = (p) => (Array.isArray(p.variants) ? p.variants.filter((v) => v?.name) : [])
/** Khoảng giá: "39.000₫" hoặc "39.000₫ – 59.000₫" khi các phân loại khác giá */
export function priceRange(p) {
  const vs = variantsOf(p); if (!vs.length) return formatVND(p.price)
  const a = Math.min(...vs.map((v) => +v.price || 0)), b = Math.max(...vs.map((v) => +v.price || 0))
  return a === b ? formatVND(a) : `${formatVND(a)} – ${formatVND(b)}`
}
/** Giá thấp nhất (thẻ sản phẩm hiện "Từ …" nếu có nhiều mức giá) */
export const minPrice = (p) => { const vs = variantsOf(p); return vs.length ? Math.min(...vs.map((v) => +v.price || 0)) : p.price }
export const hasManyPrices = (p) => new Set(variantsOf(p).map((v) => +v.price || 0)).size > 1
/** Ô ghi chú khách phải điền khi đặt (in tên, lời chúc…): [{ id, label, ph, max, req }] – tối đa 3 ô */
export const MAX_NOTE_FIELDS = 3
export const noteFieldsOf = (p) => (Array.isArray(p?.noteFields) ? p.noteFields.filter((f) => f?.label?.trim()).slice(0, MAX_NOTE_FIELDS) : [])
/** Ghi chú của 1 món trong giỏ / đơn: "Tên cần in: Minh · Lời chúc: HPBD" */
export const noteText = (i) => (Array.isArray(i?.notes) ? i.notes.filter((n) => n?.value).map((n) => `${n.label}: ${n.value}`).join(' · ') : '')
/** Khách phải vào trang chi tiết để chọn (có phân loại, hoặc nhiều màu) thay vì thêm nhanh vào giỏ */
export const needsChoice = (p, colors) => variantsOf(p).length > 0 || colorsOf(p, colors).length > 1 || noteFieldsOf(p).length > 0
/** Khung "Lưu ý hàng in 3D" ở trang sản phẩm (Cài đặt → Chung): mỗi dòng 1 ý; settings.printNoteOff = ẩn */
export const PRINT_NOTE_DEFAULT = 'Sản phẩm in 3D từng lớp nên có thể thấy vân lớp in nhỏ – đó là đặc trưng, không phải lỗi.\nMàu thực tế có thể lệch nhẹ so với ảnh do ánh sáng và màn hình.\nKích thước có thể chênh khoảng 1–2 mm giữa các lần in.\nTránh để sản phẩm nhựa PLA nơi nắng gắt hoặc nhiệt độ cao (trên 50°C).'
export const printNotesOf = (st) => (st?.printNoteOff ? [] : String(st?.printNote?.trim() ? st.printNote : PRINT_NOTE_DEFAULT).split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 8))
/** Bỏ dấu tiếng Việt + chữ thường để tìm kiếm: "Móc Khóa" → "moc khoa" */
export const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()
/** Sản phẩm khớp từ khóa (không cần dấu, mọi từ phải có trong tên / danh mục / mô tả ngắn / tên phân loại) */
export function matchProduct(p, q, cats = []) {
  const words = fold(q).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const hay = fold([p.name, cats.find((c) => c.id === p.category)?.label, p.desc, ...variantsOf(p).map((v) => v.name), ...(p.specs || []).map((x) => `${x?.k || ''} ${x?.v || ''}`)].join(' '))
  return words.every((w) => hay.includes(w))
}
/** Điểm xếp hạng gợi ý tìm kiếm: tên bắt đầu bằng từ khóa > tên chứa từ khóa > khớp chỗ khác */
export const matchScore = (p, q) => { const n = fold(p.name), k = fold(q).trim(); return n.startsWith(k) ? 3 : n.includes(k) ? 2 : 1 }
/** Mốc lọc giá ở Cửa hàng */
export const PRICE_RANGES = [['lt50', 'Dưới 50k', 0, 49999], ['50-100', '50k – 100k', 50000, 100000], ['gt100', 'Trên 100k', 100001, Infinity]]
