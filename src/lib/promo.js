// Mã khuyến mãi. Bộ sưu tập "promos" (Admin → Bán hàng → Khuyến mãi):
// { code, name, desc, kind: 'percent'|'amount'|'ship', value, maxOff, minOrder, start, end (YYYY-MM-DD), limit, perUser, cats, prods, public, ticker, auto, active }
// Máy chủ tính thật bằng promo_eval (supabase/migrations/014_promos.sql); evalPromo dưới đây làm y hệt cho chế độ chạy thử (local) và xem trước.
import { useEffect, useState } from 'react'
import { getStore, supa, useStore } from './store.js'
import { formatVND } from '../data/products.js'

export const KINDS = [['percent', 'Giảm theo %'], ['amount', 'Giảm số tiền'], ['ship', 'Miễn phí ship']]
export const MAX_CODES = 2 // 1 mã giảm tiền + 1 mã miễn phí ship
export const normCode = (c) => String(c || '').trim().toUpperCase().replace(/\s+/g, '')
export const todayVN = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10)
const phoneKey = (p) => String(p || '').replace(/\D/g, '').replace(/^84/, '0')
const num = (v) => (Number.isFinite(+v) ? +v : 0)
const k = (n) => (n >= 1000 && n % 1000 === 0 ? n / 1000 + 'k' : formatVND(n))
const dmy = (d) => d.split('-').reverse().join('/')

/** Trạng thái chương trình: off (tắt) | soon (sắp diễn ra) | ended (hết hạn) | live (đang chạy) */
export const promoState = (p, d = todayVN()) => (p.active === false ? 'off' : p.start && p.start > d ? 'soon' : p.end && p.end < d ? 'ended' : 'live')
export const STATE = { live: ['Đang chạy', 'bg-emerald-500/15 text-emerald-300'], soon: ['Sắp diễn ra', 'bg-sky-500/15 text-sky-300'], ended: ['Hết hạn', 'bg-zinc-500/20 text-zinc-400'], off: ['Đã tắt', 'bg-zinc-500/20 text-zinc-500'] }
export const slotOf = (p) => (p.kind === 'ship' ? 'ship' : 'disc')

/** "Giảm 10% (tối đa 50k)" / "Giảm 30k" / "Miễn phí ship" */
export const offText = (p) => p.kind === 'ship' ? (num(p.value) > 0 ? `Giảm ship ${k(num(p.value))}` : 'Miễn phí ship') : p.kind === 'percent' ? `Giảm ${num(p.value)}%${num(p.maxOff) > 0 ? ` (tối đa ${k(num(p.maxOff))})` : ''}` : `Giảm ${k(num(p.value))}`
/** Điều kiện ngắn: "Đơn từ 200k · đến 31/12" */
export const condText = (p) => [num(p.minOrder) > 0 ? `Đơn từ ${k(num(p.minOrder))}` : !(p.cats?.length || p.prods?.length) && 'Mọi đơn', (p.cats?.length || p.prods?.length) && 'Sản phẩm chọn lọc', p.end && `đến ${dmy(p.end)}`].filter(Boolean).join(' · ')
/** Số ngày còn lại tới hết ngày kết thúc (giờ VN), null nếu không có hạn */
export const endsIn = (p, now = Date.now()) => (p.end ? Date.parse(p.end + 'T23:59:59+07:00') - now : null)

/** Tiền hàng thuộc phạm vi mã (để trống danh mục + sản phẩm = mọi sản phẩm) */
export function eligibleOf(p, items, products = getStore('products')) {
  const cats = Array.isArray(p.cats) ? p.cats : [], prods = Array.isArray(p.prods) ? p.prods : []
  return (items || []).reduce((s, i) => {
    const cat = products.find((x) => x.id === i.id)?.category || ''
    const ok = (!cats.length && !prods.length) || prods.includes(i.id) || cats.includes(cat)
    return ok ? s + num(i.price) * Math.max(0, num(i.qty)) : s
  }, 0)
}
/** Còn thiếu bao nhiêu tiền hàng để dùng được mã (0 = đủ điều kiện về giá trị đơn) */
export const missingOf = (p, items, products) => { const e = eligibleOf(p, items, products); return e <= 0 ? null : Math.max(0, num(p.minOrder) - e) }

const usedBy = (orders, code, phone) => orders.filter((o) => o.status !== 'cancelled' && (o.promos || []).some((x) => x.code === code) && (phone == null || phoneKey(o.customer?.phone) === phone)).length

/** Giống promo_eval trên máy chủ. Trả về { disc, ship, errors } */
export function evalPromo({ items, ship, phone, codes, promos = getStore('promos'), orders = getStore('orders'), products = getStore('products'), strict = false }) {
  const cs = [...new Set((codes || []).map(normCode).filter(Boolean))].slice(0, MAX_CODES), ph = phoneKey(phone), today = todayVN()
  const best = {}, errors = {}
  for (const d of promos) {
    const code = normCode(d.code), given = cs.includes(code)
    if (!given && !d.auto) continue
    let reason = d.active === false ? 'Mã không còn hiệu lực' : d.start && d.start > today ? 'Chương trình chưa bắt đầu' : d.end && d.end < today ? 'Mã đã hết hạn' : null
    if (!reason && num(d.limit) > 0 && usedBy(orders, code) >= num(d.limit)) reason = 'Mã đã hết lượt dùng'
    const per = d.perUser == null || d.perUser === '' ? 1 : num(d.perUser)
    if (!reason && ph && per > 0 && usedBy(orders, code, ph) >= per) reason = 'Bạn đã dùng hết lượt của mã này'
    let off = 0, slot = slotOf(d)
    if (!reason) {
      const elig = eligibleOf(d, items, products), mn = num(d.minOrder), v = num(d.value)
      if (elig <= 0) reason = 'Mã không áp dụng cho sản phẩm trong giỏ'
      else if (elig < mn) reason = `Đơn cần từ ${formatVND(mn)}, còn thiếu ${formatVND(mn - elig)}`
      else if (slot === 'ship') { if (num(ship) <= 0) reason = 'Đơn đã được miễn phí ship'; else off = v > 0 ? Math.min(v, ship) : ship }
      else if (d.kind === 'percent') { off = Math.floor((elig * Math.min(100, Math.max(0, v))) / 100); if (num(d.maxOff) > 0) off = Math.min(off, num(d.maxOff)) }
      else off = Math.min(Math.max(0, v), elig)
    }
    if (reason) { if (given) errors[code] = reason; continue }
    off = Math.round(off)
    if (off > 0 && (!best[slot] || best[slot].off < off)) best[slot] = { code, name: d.name || code, kind: d.kind || 'amount', off, auto: !given }
  }
  cs.forEach((c) => { if (!promos.some((p) => normCode(p.code) === c)) errors[c] = 'Mã không tồn tại' })
  if (strict && Object.keys(errors).length) { const [c, r] = Object.entries(errors)[0]; throw new Error(`Mã khuyến mãi ${c}: ${r}`) }
  return { disc: best.disc || null, ship: best.ship || null, errors }
}

/** Gắn kết quả khuyến mãi vào đơn (giống trigger orders_0promo) */
export function withPromo(o, res) {
  const list = [res.disc, res.ship].filter(Boolean), sub = num(o.subtotal), shp = num(o.ship)
  const discount = Math.min(list.reduce((s, x) => s + x.off, 0), sub + shp)
  const { promoCodes, promos, discountNote, ...rest } = o // eslint-disable-line no-unused-vars
  const note = list.map((x) => `Mã ${x.code}${x.kind === 'ship' ? ' (miễn phí ship)' : ''} −${formatVND(x.off)}`).join(' · ')
  return { ...rest, discount, total: sub + shp - discount, ...(list.length && { promos: list, discountNote: note }) }
}

/** Xem trước ở trang thanh toán: máy chủ → promo_check (không lộ mã bí mật), chạy thử → evalPromo */
export async function checkPromo(codes, items, ship, phone) {
  const its = items.map((i) => ({ id: i.id, price: i.price, qty: i.qty }))
  if (!supa) return evalPromo({ items: its, ship, phone, codes })
  const { data, error } = await supa.rpc('promo_check', { p_codes: codes, p_items: its, p_ship: ship, p_phone: phone || '' })
  if (error) throw new Error(/promo_check|PGRST202/.test(error.message + error.code) ? 'Cửa hàng chưa bật mã khuyến mãi' : error.message)
  return { disc: data?.disc || null, ship: data?.ship || null, errors: data?.errors || {} }
}

// Danh sách chương trình công khai đang chạy (dòng chữ chạy, khung Ưu đãi, ví mã ở trang thanh toán)
let pub = null, pubAt = 0, pubP = null
const subs = new Set()
function loadPublic() {
  if (pubP || (pub && Date.now() - pubAt < 300000)) return
  pubP = supa.rpc('promo_list').then(({ data, error }) => { pub = error ? [] : data || []; pubAt = Date.now(); pubP = null; subs.forEach((f) => f()) })
}
const visible = (p, d) => promoState(p, d) === 'live' && (p.public || p.auto)
export function usePublicPromos() {
  const [local] = useStore('promos'), [, tick] = useState(0)
  useEffect(() => { if (!supa) return; const f = () => tick((n) => n + 1); subs.add(f); loadPublic(); return () => subs.delete(f) }, [])
  if (!supa) { const d = todayVN(); return local.filter((p) => visible(p, d)) }
  return pub || []
}

// Mã khách bấm ở dòng chữ chạy / khung ưu đãi: nhớ trong phiên để trang thanh toán tự điền
export const rememberCode = (c) => { try { sessionStorage.setItem('ll3d:promo', normCode(c)) } catch { /* bỏ qua */ } }
export const takeRemembered = () => { try { return sessionStorage.getItem('ll3d:promo') || '' } catch { return '' } }
export const forgetCode = () => { try { sessionStorage.removeItem('ll3d:promo') } catch { /* bỏ qua */ } }
export async function copyCode(c) { rememberCode(c); try { await navigator.clipboard.writeText(normCode(c)); return true } catch { return false } }

/** Thống kê theo mã: số đơn, tổng tiền đã giảm, doanh thu đơn có mã (không tính đơn hủy) */
export function promoStats(orders) {
  const m = {}
  for (const o of orders) {
    if (o.status === 'cancelled') continue
    for (const x of o.promos || []) { const s = (m[x.code] ||= { uses: 0, off: 0, revenue: 0 }); s.uses++; s.off += num(x.off); s.revenue += num(o.total) }
  }
  return m
}

/** Gợi ý ở giỏ hàng: mã gần đạt nhất (còn thiếu ít tiền nhất) và mã đã đủ điều kiện */
export function nudgeOf(list, items) {
  const rows = list.map((p) => ({ p, miss: missingOf(p, items) })).filter((x) => x.miss != null)
  const near = rows.filter((x) => x.miss > 0).sort((a, b) => a.miss - b.miss)[0] || null
  const ok = rows.filter((x) => x.miss === 0).map((x) => x.p)
  return { near, ok }
}
