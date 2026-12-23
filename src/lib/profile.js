// Hồ sơ khách: sổ địa chỉ nhận hàng + thông tin thêm (ngày sinh, giới tính, yêu thích).
// Chế độ server lưu ở bảng profiles qua hàm update_my_profile (migration 011); chế độ 1 máy lưu trong bộ sưu tập users.
import { uid } from './store.js'

export const MAX_ADDR = 10
export const PHONE_RE = /^(0|\+84)\d{9}$/
export const okPhone = (s) => PHONE_RE.test(String(s || '').replace(/[\s.-]/g, ''))
export const LABELS = ['Nhà riêng', 'Công ty', 'Khác']
export const GENDERS = [['', 'Không muốn nói'], ['nam', 'Nam'], ['nu', 'Nữ'], ['khac', 'Khác']]

/** Sổ địa chỉ: [{ id, label, name, phone, address, zone, def }] – địa chỉ mặc định luôn đứng đầu */
export const addrsOf = (u) => { const a = Array.isArray(u?.addresses) ? u.addresses.filter((x) => x?.address) : []; return [...a].sort((x, y) => (y.def ? 1 : 0) - (x.def ? 1 : 0)) }
export const defAddr = (u) => addrsOf(u)[0] || null
export const infoOf = (u) => (u?.info && typeof u.info === 'object' && !Array.isArray(u.info) ? u.info : {})
/** Thêm / sửa 1 địa chỉ; `def` = đặt làm mặc định (địa chỉ đầu tiên tự thành mặc định) */
export function upsertAddr(list, a) {
  const id = a.id || uid('ad'), rest = list.filter((x) => x.id !== id)
  const def = a.def || rest.length === 0 || !rest.some((x) => x.def)
  return [...rest.map((x) => (def ? { ...x, def: false } : x)), { ...a, id, def }]
}
export const removeAddr = (list, id) => { const r = list.filter((x) => x.id !== id); return r.length && !r.some((x) => x.def) ? r.map((x, i) => ({ ...x, def: i === 0 })) : r }
export const setDefAddr = (list, id) => list.map((x) => ({ ...x, def: x.id === id }))
/** Đã có địa chỉ này trong sổ chưa (so sánh bỏ khoảng trắng, không phân biệt hoa thường) */
const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim()
export const hasAddr = (list, address) => list.some((x) => norm(x.address) === norm(address))

/** Mức hoàn thiện hồ sơ: các mục còn thiếu + phần trăm */
export function completeness(u) {
  const info = infoOf(u)
  const items = [['Họ tên', !!u?.name?.trim(), 'profile'], ['Số điện thoại', okPhone(u?.phone), 'profile'], ['Ngày sinh', !!info.birthday, 'profile'], ['Địa chỉ nhận hàng', addrsOf(u).length > 0, 'address']]
  return { items, pct: Math.round((items.filter((x) => x[1]).length / items.length) * 100) }
}
export const initials = (name) => String(name || '?').trim().split(/\s+/).slice(-2).map((w) => w[0]).join('').toUpperCase()
