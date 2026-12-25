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
/** Cả shop bật giảm mua nhiều không (Cài đặt → tierOn, mặc định bật) */
export const tierOnOf = (st) => st?.tierOn !== false
/** Giảm giá khi mua nhiều: p.tiers = [{ min, pct }] (tối đa 3 mức, min ≥ 2, pct 1–90) – giống trigger orders_00tier (017) */
export const MAX_TIERS = 3
export const tiersOf = (p) => (Array.isArray(p?.tiers) ? p.tiers.slice(0, MAX_TIERS).map((t) => ({ min: Math.floor(+t?.min || 0), pct: Math.min(90, +t?.pct || 0) })).filter((t) => t.min >= 2 && t.pct > 0).sort((a, b) => a.min - b.min) : [])
export const tierPct = (p, qty) => tiersOf(p).reduce((m, t) => (qty >= t.min ? Math.max(m, t.pct) : m), 0)
export const tierPrice = (base, pct) => (pct > 0 ? Math.round((base * (100 - pct)) / 100) : base)
/** Mức giảm kế tiếp: { need: còn thiếu mấy cái, pct } hoặc null */
export const tierNext = (p, qty) => { const t = tiersOf(p).find((x) => x.min > qty && x.pct > tierPct(p, qty)); return t ? { need: t.min - qty, pct: t.pct } : null }
/** Giá giỏ hàng sau giảm mua nhiều: số lượng gộp mọi màu / phân loại của cùng sản phẩm; giữ giá gốc ở `base` */
export function withTiers(items, products, on = true) {
  const tot = {}
  items.forEach((i) => { tot[i.id] = (tot[i.id] || 0) + i.qty })
  return items.map((i) => {
    const { base, tierPct: _t, ...raw } = i, pct = on ? tierPct(products.find((p) => p.id === i.id), tot[i.id]) : 0 // eslint-disable-line no-unused-vars
    if (base > 0) raw.price = base // món đã tính giảm rồi → tính lại từ giá gốc, không giảm chồng
    return pct > 0 ? { ...raw, price: tierPrice(raw.price, pct), base: raw.price, tierPct: pct } : raw
  })
}
if (import.meta.env?.DEV) {
  const ps = [{ id: 'a', tiers: [{ min: 3, pct: 10 }, { min: 5, pct: 15 }, { min: 1, pct: 50 }] }]
  const r = withTiers([{ id: 'a', qty: 2, price: 10000 }, { id: 'a', qty: 1, price: 20000 }, { id: 'b', qty: 9, price: 5 }], ps)
  console.assert(withTiers(r, ps)[1].price === 18000 && r[0].price === 9000 && r[1].price === 18000 && r[1].base === 20000 && r[2].price === 5 && !r[2].base && tierPct(ps[0], 6) === 15 && tierPct(ps[0], 2) === 0, 'withTiers sai')
}
