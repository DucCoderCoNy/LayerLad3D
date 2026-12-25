import { getStore, supa, write } from './store.js'
import { normPhone } from './restock.js'
import { imagesOf } from './product.js'

/** Đánh giá sản phẩm – chỉ đơn Hoàn thành, đúng SĐT (hoặc đúng tài khoản). Máy chủ: review_items / review_submit (019) */
export const REVIEW_MAX = 500, REVIEW_IMGS = 3
// "Nguyễn Văn Lan" → "N. V. Lan" (giống review_name 019)
export const reviewName = (t) => { const w = String(t || '').trim().split(/\s+/).filter(Boolean); return w.length ? w.map((x, i) => (i < w.length - 1 ? x[0] + '.' : x)).join(' ') : 'Khách hàng' }
const rvId = (oid, pid) => 'rv-' + oid + '-' + pid // chế độ máy: chỉ cần không trùng

function localOrder(oid, phone, userId) {
  const o = getStore('orders').find((x) => x.id === String(oid).trim().toUpperCase())
  if (!o) throw new Error('Không tìm thấy đơn hàng')
  if (!((userId && o.userId === userId) || (normPhone(phone) && normPhone(phone) === normPhone(o.customer?.phone)))) throw new Error('Số điện thoại không khớp với đơn hàng')
  if (o.status !== 'done') throw new Error('Đơn chưa hoàn thành – nhận hàng xong mới đánh giá được')
  return o
}

/** Các món trong đơn để đánh giá: { reviewed: [pid], items: [{ id, name, image, slug }] } */
export async function reviewItems(oid, phone, userId) {
  if (supa) { const { data, error } = await supa.rpc('review_items', { p_order: oid, p_phone: phone }); if (error) throw new Error(error.message); return data }
  const o = localOrder(oid, phone, userId), ps = getStore('products')
  const items = [...new Set(o.items.map((i) => i.id))].map((id) => { const p = ps.find((x) => x.id === id); return p && { id, name: p.name, image: imagesOf(p)[0] || '', slug: p.slug } }).filter(Boolean)
  return { ok: true, reviewed: o.reviewed || [], items }
}

export async function submitReview(oid, phone, userId, pid, stars, text, imgs) {
  if (supa) { const { error } = await supa.rpc('review_submit', { p_order: oid, p_phone: phone, p_pid: pid, p_stars: stars, p_text: text, p_imgs: imgs }); if (error) throw new Error(error.message); return }
  const o = localOrder(oid, phone, userId), id = rvId(o.id, pid)
  if (!o.items.some((i) => i.id === pid)) throw new Error('Món này không có trong đơn')
  if (getStore('reviews').some((r) => r.id === id)) throw new Error('Bạn đã đánh giá món này rồi')
  const p = getStore('products').find((x) => x.id === pid)
  write('reviews', [{ id, pid, pname: p?.name || '', order: o.id, name: reviewName(o.customer?.name), stars, text: text.trim().slice(0, REVIEW_MAX), imgs: imgs.slice(0, REVIEW_IMGS), t: Date.now(), state: 'wait' }, ...getStore('reviews')])
  write('orders', getStore('orders').map((x) => (x.id === o.id ? { ...x, reviewed: [...(x.reviewed || []), pid] } : x)))
}

/** Admin: chép đánh giá đã duyệt (tối đa 30 cái mới nhất) + điểm trung bình sang sản phẩm để khách xem */
export function publishReviews(pid, reviews = getStore('reviews')) {
  const ok = reviews.filter((r) => r.pid === pid && r.state === 'ok').sort((a, b) => b.t - a.t)
  const rating = ok.length ? Math.round((ok.reduce((t, r) => t + +r.stars, 0) / ok.length) * 10) / 10 : 0
  write('products', getStore('products').map((p) => (p.id === pid ? { ...p, reviews: ok.slice(0, 30).map(({ id, name, stars, text, imgs, t, reply }) => ({ id, name, stars, text, imgs, t, ...(reply && { reply }) })), rating, rcount: ok.length } : p)))
}
if (import.meta.env?.DEV) console.assert(reviewName(' Nguyễn  Văn Lan ') === 'N. V. Lan' && reviewName('') === 'Khách hàng', 'reviewName sai')
