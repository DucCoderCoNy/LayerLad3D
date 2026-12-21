// Tìm nhanh trong Admin: đơn hàng, đơn xưởng, khách hàng. Gõ không dấu vẫn ra ("nguyen an" → "Nguyễn An"); số điện thoại bỏ qua dấu cách, dấu chấm, +84.
import { normPhone } from './seo.js'
import { dueOf } from './receivables.js'

/** Bỏ dấu tiếng Việt + chữ thường */
export const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase()

/** Hàm kiểm tra 1 bản ghi có khớp câu tìm không: mọi từ đều phải có trong chữ; hoặc dãy số (≥ 3 chữ số) nằm trong SĐT */
function matcher(q) {
  const words = fold(q).trim().split(/\s+/).filter(Boolean), digits = q.replace(/\D/g, '')
  const phoneQ = digits.length >= 3 && digits.length >= q.replace(/\s/g, '').length - 1 ? normPhone(digits) : ''
  return (text, phones = []) => {
    if (phoneQ && phones.some((p) => normPhone(p).includes(phoneQ))) return true
    const t = fold(text)
    return words.length > 0 && words.every((w) => t.includes(w))
  }
}

/** Trả về { orders, wo, customers } – mỗi nhóm tối đa `limit` kết quả, mới nhất trước */
export function searchAll(q, { orders = [], wo = [] }, limit = 6) {
  if (!String(q || '').trim()) return { orders: [], wo: [], customers: [] }
  const hit = matcher(String(q))
  const ro = orders.filter((o) => hit(`${o.id} ${o.customer?.name || ''} ${o.platformId || ''} ${o.source || ''} ${(o.items || []).map((i) => i.name).join(' ')}`, [o.customer?.phone]))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
  const rw = wo.filter((w) => hit(`${w.name || ''} ${w.cust || ''} ${w.webId || ''} ${w.file || ''} ${w.colors || ''}`, [w.phone]))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.q || 0) - (a.q || 0))
  const cm = new Map() // khách = gộp đơn theo SĐT
  for (const o of orders) {
    const k = normPhone(o.customer?.phone); if (!k) continue
    const c = cm.get(k) || { phone: k, name: o.customer?.name || '', n: 0, due: 0, last: 0 }
    if (o.status !== 'cancelled') c.n++
    c.due += dueOf(o)
    if ((o.createdAt || 0) >= c.last) { c.last = o.createdAt || 0; c.name = o.customer?.name || c.name }
    cm.set(k, c)
  }
  const rc = [...cm.values()].filter((c) => hit(c.name, [c.phone])).sort((a, b) => b.last - a.last)
  return { orders: ro.slice(0, limit), wo: rw.slice(0, limit), customers: rc.slice(0, limit), total: ro.length + rw.length + rc.length }
}
