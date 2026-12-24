// DANH MỤC 2 TẦNG + BỘ LỌC THÔNG SỐ cho trang Cửa hàng.
// Nhóm lớn (Đồ in 3D, Nhựa in 3D, Phụ kiện, Linh kiện…) lưu ở settings.catGroups = [{ id, label, icon, desc, state }]
//   state: khi nhóm chưa có sản phẩm nào → 'hide' ẩn | 'soon' hiện "Sắp có" | 'incoming' hiện "Đang về hàng".
// Mỗi danh mục (collection 'categories') có thêm: group (id nhóm), icon, desc, sort (thứ tự). Danh mục cũ chưa có group → nhóm đầu tiên.
// Bộ lọc thông số lấy tự động từ p.specs = [{ k, v }] (Admin → Sản phẩm → Thông số).

export const DEFAULT_GROUPS = [
  { id: 'print', label: 'Đồ in 3D', icon: '🎁', desc: 'Móc khóa, đồ dùng học tập, đồ chơi, quà tặng in 3D', state: 'hide' },
  { id: 'filament', label: 'Nhựa in 3D', icon: '🧵', desc: 'Cuộn nhựa PLA, PETG, TPU… cho máy in 3D', state: 'hide' },
  { id: 'acc', label: 'Phụ kiện', icon: '🔗', desc: 'Dây móc khóa, dây vải, khoen, hộp quà…', state: 'hide' },
  { id: 'parts', label: 'Linh kiện máy in', icon: '🔧', desc: 'Đầu phun, bàn in, dây curoa, linh kiện thay thế', state: 'hide' },
]
export const GROUP_STATES = [['hide', 'Ẩn khi chưa có hàng'], ['soon', 'Hiện "Sắp có"'], ['incoming', 'Hiện "Đang về hàng"']]
export const STATE_LABEL = { soon: 'Sắp có', incoming: 'Đang về hàng' }

export const groupsOf = (st) => (Array.isArray(st?.catGroups) && st.catGroups.length ? st.catGroups : DEFAULT_GROUPS)
/** Nhóm của một danh mục (danh mục cũ / nhóm đã xóa → nhóm đầu tiên) */
export const groupOf = (c, groups) => (groups.some((g) => g.id === c?.group) ? c.group : groups[0]?.id)
export const sortCats = (cats) => [...cats].sort((a, b) => (a.sort ?? 999) - (b.sort ?? 999))

/** Dòng thông số ngắn trên thẻ sản phẩm, vd "PETG · 1.75mm · 1kg" */
export const specLine = (p, n = 3) => (Array.isArray(p?.specs) ? p.specs.map((x) => String(x?.v || '').trim()).filter(Boolean).slice(0, n).join(' · ') : '')

const norm = (s) => String(s || '').trim()
/** Bộ lọc thông số: { tên thông số: [[giá trị, số sản phẩm], …] } – chỉ lấy thông số có ở ≥ 2 sản phẩm và có 2–12 giá trị khác nhau */
export function facetsOf(list) {
  const m = new Map()
  for (const p of list) for (const x of p.specs || []) {
    const k = norm(x?.k), v = norm(x?.v)
    if (!k || !v || v.length > 40) continue
    if (!m.has(k)) m.set(k, new Map())
    m.get(k).set(v, (m.get(k).get(v) || 0) + 1)
  }
  const out = {}
  for (const [k, vals] of m) {
    const total = [...vals.values()].reduce((a, b) => a + b, 0)
    if (total >= 2 && vals.size >= 2 && vals.size <= 12) out[k] = [...vals].sort((a, b) => a[0].localeCompare(b[0], 'vi', { numeric: true }))
  }
  return out
}
/** Sản phẩm khớp các thông số đã chọn: cùng thông số = HOẶC, khác thông số = VÀ. sel = { k: Set(v) } */
export const matchSpecs = (p, sel) => Object.entries(sel).every(([k, vs]) => !vs.size || (p.specs || []).some((x) => norm(x?.k) === k && vs.has(norm(x?.v))))

// Tự kiểm tra nhỏ khi chạy dev
if (import.meta.env?.DEV) {
  const L = [{ specs: [{ k: 'Chất liệu', v: 'PLA' }] }, { specs: [{ k: 'Chất liệu', v: 'PETG' }, { k: 'Màu', v: 'Đỏ' }] }, { specs: [{ k: 'Chất liệu', v: 'PLA' }] }]
  const f = facetsOf(L)
  console.assert(f['Chất liệu']?.length === 2 && !f['Màu'], 'facetsOf')
  console.assert(matchSpecs(L[1], { 'Chất liệu': new Set(['PETG']) }) && !matchSpecs(L[0], { 'Chất liệu': new Set(['PETG']) }), 'matchSpecs')
  console.assert(specLine({ specs: [{ v: 'PETG' }, { v: '1.75mm' }, { v: '1kg' }, { v: 'x' }] }) === 'PETG · 1.75mm · 1kg', 'specLine')
}
