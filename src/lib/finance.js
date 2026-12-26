// Số liệu doanh thu / chi phí / lợi nhuận theo khoảng thời gian (dùng cho Tổng quan & Báo cáo)
import { payStatusOf } from '../components/ui.jsx'
import { orderCost } from './orderTools.js'
import { paidOf } from './receivables.js'
import { isChannelOrder, legacyWo } from './channelOrders.js'
import { feeOf, mktCostOf, soldOf } from './marketplace.js'
import { ADJ_CAT, EQUIPMENT_CATS, EQUITY_CAT, LOAN_CAT, REPAY_CAT, debtOf } from './loans.js'

export const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
export const inRange = (key, from, to) => (!from || key >= from) && (!to || key <= to)
export const sum = (a, f) => a.reduce((s, x) => s + f(x), 0)
export const ACTIVE = ['new', 'confirmed', 'preparing', 'printing', 'finishing', 'shipping'] // đơn đang xử lý

const n = (x) => Number(x) || 0
/** Ngày ghi nhận doanh thu của một đơn Bán hàng: ngày tạo đơn (đơn web, ngoài web và thủ công đều vậy). Sửa ngày đơn ở "Sửa đơn" thì doanh thu chuyển theo. */
/** Ngày ghi nhận doanh thu (theo ngày tạo đơn). Đơn còn "Chờ đặt cọc" chưa tính doanh thu */
export const revenueDay = (o) => (o.status === 'deposit' ? '' : dayKey(o.createdAt))
const inRev = (o, from, to) => { const d = revenueDay(o); return !!d && inRange(d, from, to) }
/** Nhóm chi phí cố định hàng tháng (thuê chỗ, internet, lương…) – tách riêng khỏi chi phí vận hành khác */
export const FIXED_CATS = ['Thuê mặt bằng', 'Internet / phần mềm', 'Lương / thuê ngoài', 'Chi phí cố định khác']

/** from/to dạng 'YYYY-MM-DD' (bao gồm hai đầu).
 *  Doanh thu = đơn Bán hàng không hủy (theo ngày tạo) + đơn xưởng không huỷ và KHÔNG nối với đơn Bán hàng (đơn nối chỉ tính 1 lần, ở đơn Bán hàng).
 *  Đơn chuyển xưởng theo cách cũ (legacyWo) vẫn tính ở đơn xưởng như trước.
 *  Tiền đã thu của đơn Bán hàng tính theo NGÀY THU từng khoản (khớp với sổ Thu chi).
 *  Hai cách nhìn tiền – TÁCH RIÊNG để không nhầm:
 *   • Lãi ròng ước tính (dồn tích) = doanh thu − giá vốn hàng đã bán (nhựa + điện + máy thực dùng, ước tính) − phí ship thực trả − chi phí cố định − chi phí vận hành khác.
 *   • Dòng tiền ròng = tiền đã thu − MỌI khoản đã chi (kể cả mua cuộn nhựa dự trữ chưa dùng hết).
 *  Mua nhựa dự trữ là tài sản (nằm trong kho), không phải chi phí của đơn đã bán; chỉ phần nhựa dùng cho đơn mới thành giá vốn.
 *  Phí ship thực trả (o.shipCost) nhập ở đơn web; đừng ghi trùng khoản này vào Thu chi. */
export function periodStats({ orders, wo, wc, products = [], wset = {}, ws = [], mkt = [] }, from, to) {
  const sale = mkt.filter((x) => inRange(x.date || '', from, to)) // tiền sàn thực trả (Shopee/TikTok), đã trừ phí sàn
  const web = orders.filter((o) => o.status !== 'cancelled' && !legacyWo(o) && inRev(o, from, to))
  const shop = wo.filter((o) => o.status !== 'Huỷ' && !o.webId && inRange(o.date || '', from, to))
  const woById = new Map(wo.map((w) => [w.id, w]))
  const out = wc.filter((c) => c.type === 'out' && c.cat !== ADJ_CAT && inRange(c.date || '', from, to)) // điều chỉnh đối soát không phải chi phí
  const cat = (re) => sum(out.filter((c) => re.test(c.cat || '')), (c) => c.amount)
  const mktNet = sum(sale, (x) => n(x.net)), mktFee = sum(sale, feeOf)
  const revenue = sum(web, (o) => o.total) + sum(shop, (o) => o.price) + mktNet
  const filament = cat(/nhựa/i), power = cat(/điện/i), expense = sum(out, (c) => c.amount)
  const fixed = sum(out.filter((c) => FIXED_CATS.includes(c.cat)), (c) => c.amount)
  // Thống kê RIÊNG, không tính vào chi phí kinh doanh / lợi nhuận: mua máy móc thiết bị, trả nợ vay (tiền gốc); và tiền vào không phải doanh thu: vốn vay, vốn tự bổ sung
  const equipment = sum(out.filter((c) => EQUIPMENT_CATS.includes(c.cat)), (c) => c.amount), loanRepay = sum(out.filter((c) => c.cat === REPAY_CAT), (c) => c.amount)
  const inn = wc.filter((c) => c.type === 'in' && c.cat !== ADJ_CAT && inRange(c.date || '', from, to)), loanIn = sum(inn.filter((c) => c.cat === LOAN_CAT), (c) => c.amount), equityIn = sum(inn.filter((c) => c.cat === EQUITY_CAT), (c) => c.amount)
  const other = expense - filament - power - fixed - equipment - loanRepay
  const platformFee = sum(web, (o) => n(o.platformFee)), shipCost = sum(web, (o) => n(o.shipCost)), shipPaid = sum(web, (o) => n(o.ship))
  // Giá vốn đơn đã chuyển xưởng: lấy từ đơn xưởng (gram/giờ thực tế); còn lại ước tính theo món
  const webCosts = web.map((o) => { const w = o.woId && woById.get(o.woId); return w && n(w.cost) > 0 ? { cost: n(w.cost) } : orderCost(o, products, wset, ws) })
  const mktCogs = sum(sale, (x) => mktCostOf(x, wset)) // giá vốn đơn sàn: ước tính theo % giá bán
  const cogs = sum(shop, (o) => o.cost || 0) + sum(webCosts, (c) => c?.cost || 0) + mktCogs
  const noCost = web.filter((_, i) => !webCosts[i]).length + shop.filter((o) => !(o.cost > 0)).length
  const collected = webCollected(orders, from, to) + sum(shop, (o) => o.paid || 0)
  const byCat = {}; out.forEach((c) => { byCat[c.cat || 'Khác'] = (byCat[c.cat || 'Khác'] || 0) + c.amount })
  const bySource = {}; web.forEach((o) => { const k = o.source || 'Website'; bySource[k] = (bySource[k] || 0) + n(o.total) }); shop.forEach((o) => { const k = `Xưởng (${o.src || 'khác'})`; bySource[k] = (bySource[k] || 0) + n(o.price) }); sale.forEach((x) => { const k = `${x.ch} (tiền về)`; bySource[k] = (bySource[k] || 0) + n(x.net) })
  // Chia theo kênh: web / ngoài web (gõ tay) / xưởng / Shopee / TikTok Shop. Tổng lãi các kênh − chi phí cố định − chi phí khác = profit
  const chs = {}, g = (k) => (chs[k] ||= { key: k, n: 0, rev: 0, cogs: 0, fee: 0, kept: 0, gross: 0, paid: 0, subs: {} })
  web.forEach((o, i) => { const r = g(isChannelOrder(o) ? 'manual' : 'web'); r.n++; r.rev += n(o.total); r.cogs += webCosts[i]?.cost || 0; r.fee += n(o.shipCost) + n(o.platformFee)
    if (r.key === 'manual') { const s = (r.subs[o.source || 'Khác'] ||= { n: 0, rev: 0 }); s.n++; s.rev += n(o.total) } })
  shop.forEach((o) => { const r = g('wo'); r.n++; r.rev += n(o.price); r.cogs += n(o.cost) })
  sale.forEach((x) => { const r = g(x.ch); r.n++; r.rev += n(x.net); r.cogs += mktCostOf(x, wset); r.kept += feeOf(x); r.gross += soldOf(x) })
  for (const o of orders) { const p = legacyWo(o) ? 0 : orderPaidIn(o, from, to); if (p) g(isChannelOrder(o) ? 'manual' : 'web').paid += p }
  const woIds = new Set(wo.map((w) => w.id)); inn.forEach((c) => { if (c.orderId && woIds.has(c.orderId)) g('wo').paid += n(c.amount) }) // tiền thu đơn xưởng ghi ở Thu chi
  const channels = Object.values(chs).map((r) => ({ ...r, profit: r.rev - r.cogs - r.fee }))
  const gross = revenue - cogs
  const businessCost = cogs + shipCost + platformFee + fixed + other // chi phí kinh doanh = giá vốn hàng bán + ship thực trả + phí sàn + chi phí cố định + chi phí vận hành khác
  return {
    revenue, mktNet, mktFee, mktCogs, mktOrders: sale.length, channels, orders: web.length + shop.length + sale.length, collected, filament, power, other, expense, cogs, noCost, gross, fixed, shipCost, platformFee, shipPaid, byCat, bySource,
    businessCost, profit: revenue - businessCost, equipment, loanRepay, loanIn, equityIn, debt: debtOf(wc),
    cashflow: collected + loanIn + equityIn - expense,
    stockValue: sum(ws.filter((s) => s.kind === 'filament'), (s) => (s.qty * s.price) / 1000),
    processing: orders.filter((o) => ACTIVE.includes(o.status)).length,
  }
}

/** Tiền thực thu của đơn Bán hàng trong khoảng ngày, theo ngày thu từng khoản (trừ khoản hoàn lại). Đơn cũ chỉ có cờ "đã thanh toán" tính theo ngày đặt. */
export function webCollected(orders, from, to) {
  return sum(orders, (o) => (legacyWo(o) ? 0 : orderPaidIn(o, from, to)))
}
/** Tiền thu của 1 đơn trong khoảng ngày (theo ngày từng khoản; đơn cũ chỉ có cờ "đã thanh toán" tính theo ngày đặt – giống sổ Thu chi ledger.js) */
function orderPaidIn(o, from, to) {
  if (o.payments?.length) return sum(o.payments.filter((p) => inRange(dayKey(p.t), from, to)), (p) => n(p.amount))
  return o.paidAmount == null && o.paid && inRange(dayKey(o.createdAt), from, to) ? n(o.total) : 0
}

/** Kỳ liền trước để so sánh: tháng trọn vẹn → tháng trước; năm trọn vẹn → năm trước; còn lại → khoảng liền trước có cùng số ngày. null nếu chưa đủ hai đầu */
export function prevRange(from, to) {
  if (!from || !to) return null
  const d = (k) => new Date(k + 'T12:00:00'), a = d(from), z = d(to)
  const monthEnd = new Date(a.getFullYear(), a.getMonth() + 1, 0)
  if (a.getDate() === 1 && dayKey(monthEnd) === to) return [dayKey(new Date(a.getFullYear(), a.getMonth() - 1, 1)), dayKey(new Date(a.getFullYear(), a.getMonth(), 0))]
  if (a.getMonth() === 0 && a.getDate() === 1 && z.getMonth() === 11 && z.getDate() === 31 && a.getFullYear() === z.getFullYear()) return [`${a.getFullYear() - 1}-01-01`, `${a.getFullYear() - 1}-12-31`]
  const len = Math.round((z - a) / 864e5) + 1, pt = new Date(a.getTime() - 864e5), pf = new Date(pt.getTime() - (len - 1) * 864e5)
  return [dayKey(pf), dayKey(pt)]
}
/** Phần trăm thay đổi so với kỳ trước (null nếu kỳ trước bằng 0) */
export const pctChange = (cur, prev) => (prev ? Math.round(((cur - prev) / Math.abs(prev)) * 100) : null)

/** Thống kê từng tháng trong `months` tháng gần nhất (cũ → mới) */
export function monthlyStats(data, months = 12) {
  const now = new Date()
  return [...Array(months)].map((_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1) + i, 1), m = dayKey(d).slice(0, 7), last = dayKey(new Date(d.getFullYear(), d.getMonth() + 1, 0))
    return { m, ...periodStats(data, `${m}-01`, last) }
  })
}

/** Mốc nhanh cho bộ lọc ngày */
export function presetRange(p) {
  const now = new Date(), d = (y, m, day) => dayKey(new Date(y, m, day))
  if (p === 'today') return [dayKey(now), dayKey(now)]
  if (p === '7d') return [dayKey(new Date(now.getTime() - 6 * 864e5)), dayKey(now)]
  if (p === 'week' || p === 'lastweek') { const m = now.getDate() - ((now.getDay() + 6) % 7) - (p === 'lastweek' ? 7 : 0); return [d(now.getFullYear(), now.getMonth(), m), d(now.getFullYear(), now.getMonth(), m + 6)] } // tuần thứ Hai → Chủ nhật
  if (p === 'month') return [d(now.getFullYear(), now.getMonth(), 1), d(now.getFullYear(), now.getMonth() + 1, 0)]
  if (p === 'lastmonth') return [d(now.getFullYear(), now.getMonth() - 1, 1), d(now.getFullYear(), now.getMonth(), 0)]
  if (p === 'year') return [d(now.getFullYear(), 0, 1), d(now.getFullYear(), 11, 31)]
  return ['', '']
}
