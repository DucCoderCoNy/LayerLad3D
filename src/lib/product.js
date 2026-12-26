// Tiện ích sản phẩm dùng chung cho Cửa hàng, thẻ sản phẩm và trang chi tiết.
import { formatVND } from '../data/products.js'

/** Danh sách ảnh của sản phẩm (hỗ trợ cả dữ liệu cũ chỉ có 1 ảnh `image`) */
// Ảnh sản phẩm tải lên từ bản này có 2 cỡ: x.w.jpg (1280px, xem chi tiết) và x.t.jpg (600px, thẻ sản phẩm / ảnh nhỏ)
export const small = (u) => (typeof u === 'string' && /\/public-images\/.+\.w\.jpg$/.test(u) ? u.slice(0, -6) + '.t.jpg' : u)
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
export function priceRange(p, sale = true) {
  const f = (x) => (sale ? salePriceOf(p, x) : x), vs = variantsOf(p); if (!vs.length) return formatVND(f(p.price))
  const a = f(Math.min(...vs.map((v) => +v.price || 0))), b = f(Math.max(...vs.map((v) => +v.price || 0)))
  return a === b ? formatVND(a) : `${formatVND(a)} – ${formatVND(b)}`
}
/** Giá thấp nhất (thẻ sản phẩm hiện "Từ …" nếu có nhiều mức giá) */
export const minPrice = (p, sale = true) => { const vs = variantsOf(p), x = vs.length ? Math.min(...vs.map((v) => +v.price || 0)) : p.price; return sale ? salePriceOf(p, x) : x }
/** Flash sale: p.sale = { pct, start, end (ms), limit (0 = không giới hạn), sold } – giống place_order (019). Trả { pct, end, left } khi đang chạy */
export function saleOf(p, now = Date.now()) {
  const s = p?.sale, pct = Math.min(90, +s?.pct || 0)
  if (!s || pct <= 0 || now < +s.start || now >= +s.end) return null
  const left = +s.limit > 0 ? Math.max(0, +s.limit - (+s.sold || 0)) : null
  return left === 0 ? null : { pct, end: +s.end, left }
}
export const salePrice = (base, pct) => Math.round((base * (100 - pct)) / 100)
export const salePriceOf = (p, base) => { const s = saleOf(p); return s ? salePrice(base, s.pct) : base }
/** Combo: p.combo = [{ id, n }] (2–5 món không chia phân loại) – tồn kho = món bên trong ít nhất (giống combo_stock 019) */
export const MAX_COMBO = 5
export const comboOf = (p) => (Array.isArray(p?.combo) ? p.combo.filter((c) => c?.id).slice(0, MAX_COMBO).map((c) => ({ id: c.id, n: Math.max(1, Math.min(99, Math.floor(+c.n || 1))) })) : [])
export const comboStock = (p, products) => { const c = comboOf(p); return c.length ? Math.min(...c.map((x) => { const q = products.find((y) => y.id === x.id); return q && q.active !== false ? Math.floor((+q.stock || 0) / x.n) : 0 })) : +p.stock || 0 }
export const withComboStock = (products) => products.map((p) => (comboOf(p).length ? { ...p, stock: comboStock(p, products) } : p))
// Số cái của sản phẩm trong đơn – món combo (i.combo) tính vào các món bên trong, không tính vào chính combo
export const qtyOf = (o, id) => (o.items || []).reduce((n, i) => n + (Array.isArray(i.combo) ? i.combo.filter((c) => c.id === id).reduce((t, c) => t + (+c.n || 1) * (Number(i.qty) || 0), 0) : i.id === id ? Number(i.qty) || 0 : 0), 0)
/** Giá mua lẻ các món trong combo (để hiện "Tiết kiệm …") */
export const comboRetail = (p, products) => comboOf(p).reduce((t, x) => t + (+products.find((y) => y.id === x.id)?.price || 0) * x.n, 0)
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
    const { base, tierPct: _t, salePct: _s, ...raw } = i, pct = on ? tierPct(products.find((p) => p.id === i.id), tot[i.id]) : 0 // eslint-disable-line no-unused-vars
    if (base > 0) raw.price = base // món đã tính giảm rồi → tính lại từ giá gốc, không giảm chồng
    const sl = saleOf(products.find((p) => p.id === i.id))
    if (sl && (sl.left == null || sl.left >= tot[i.id])) return { ...raw, price: salePrice(raw.price, sl.pct), base: raw.price, salePct: sl.pct } // flash sale: không cộng giảm mua nhiều
    return pct > 0 ? { ...raw, price: tierPrice(raw.price, pct), base: raw.price, tierPct: pct } : raw
  })
}
if (import.meta.env?.DEV) {
  const ps = [{ id: 'a', tiers: [{ min: 3, pct: 10 }, { min: 5, pct: 15 }, { min: 1, pct: 50 }] }]
  const r = withTiers([{ id: 'a', qty: 2, price: 10000 }, { id: 'a', qty: 1, price: 20000 }, { id: 'b', qty: 9, price: 5 }], ps)
  const sp = [{ id: 's', price: 100, sale: { pct: 20, start: 0, end: 9e15, limit: 3, sold: 1 } }, { id: 'c', combo: [{ id: 's', n: 2 }, { id: 'a', n: 1 }] }, { id: 's2', stock: 5 }]
  console.assert(withTiers([{ id: 's', qty: 2, price: 100 }], sp)[0].price === 80 && withTiers([{ id: 's', qty: 3, price: 100 }], sp)[0].price === 100 && saleOf(sp[0]).left === 2, 'flash sale sai')
  console.assert(comboStock(sp[1], [{ id: 's', stock: 7 }, { id: 'a', stock: 2 }]) === 2 && comboStock(sp[1], [{ id: 's', stock: 7 }]) === 0, 'comboStock sai')
  console.assert(withTiers(r, ps)[1].price === 18000 && r[0].price === 9000 && r[1].price === 18000 && r[1].base === 20000 && r[2].price === 5 && !r[2].base && tierPct(ps[0], 6) === 15 && tierPct(ps[0], 2) === 0, 'withTiers sai')
}
