import { imagesOf, variantsOf } from './product.js'

/** Giỏ lưu trong tài khoản (profiles.info.cart) – chỉ giữ thứ cần để dựng lại món: [{ id, v?, c?, q, n? }], tối đa 30 món (giới hạn 20 KB của update_my_profile) */
export const cartToAcc = (items) => items.filter((i) => !String(i.id).startsWith('cfg-')).slice(0, 30)
  .map((i) => ({ id: i.id, ...(i.variant && { v: i.variant }), ...(i.color && { c: i.color }), q: i.qty, ...(i.notes?.length && { n: i.notes }) }))
const keyOf = (id, v, c, notes) => id + (v ? '|' + v : '') + '|' + (c || '') + (notes?.length ? '|' + JSON.stringify(notes.map((n) => n.value)) : '') // giống addItem trong CartContext

/** Dựng lại món từ tài khoản theo sản phẩm hiện tại (món đã xóa / phân loại đã bỏ thì bỏ qua; giá luôn lấy giá hiện tại) */
export const cartFromAcc = (acc, products) => (Array.isArray(acc) ? acc : []).map((x) => {
  const p = products.find((y) => y.id === x?.id), v = p && x.v ? variantsOf(p).find((y) => y.id === x.v) : null
  if (!p || (x.v && !v)) return null
  return { key: keyOf(p.id, v?.id, x.c, x.n), id: p.id, name: v ? `${p.name} – ${v.name}` : p.name, price: v ? +v.price : p.price, image: v?.image || imagesOf(p)[0], hue: p.hue, color: x.c || '', qty: Math.max(1, Math.min(99, +x.q || 1)), ...(v && { variant: v.id, vname: v.name }), ...(x.n?.length && { notes: x.n }) }
}).filter(Boolean)

/** Gộp: món trùng thì lấy số lượng lớn hơn (không cộng dồn, tránh mỗi lần đăng nhập lại nhân đôi) */
export const mergeCart = (cur, acc) => [...cur.map((i) => { const a = acc.find((x) => x.key === i.key); return a ? { ...i, qty: Math.max(i.qty, a.qty) } : i }), ...acc.filter((a) => !cur.some((i) => i.key === a.key))]

if (import.meta.env?.DEV) {
  const ps = [{ id: 'a', name: 'A', price: 10 }, { id: 'b', name: 'B', price: 5, variants: [{ id: 'x', name: 'X', price: 7 }] }]
  const back = cartFromAcc(cartToAcc([{ key: 'a||Đỏ', id: 'a', color: 'Đỏ', qty: 2 }, { key: 'b|x|', id: 'b', variant: 'x', qty: 1 }, { id: 'cfg-1', qty: 1 }]).concat({ id: 'zz', q: 1 }), ps)
  const m = mergeCart([{ key: 'a||Đỏ', qty: 3 }], back)
  console.assert(back.length === 2 && back[0].key === 'a||Đỏ' && back[1].price === 7 && back[1].key === 'b|x|' && m.length === 2 && m[0].qty === 3, 'cartSync sai')
}
