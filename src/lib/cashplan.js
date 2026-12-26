// Phân tích & kế hoạch tiền cho Tài chính: tiền đi đâu (thác nước), dự báo số dư, nhận xét tự động, ngân sách, mốc doanh thu phát triển, lãi từng món / kênh.
// Mọi con số dự báo là ƯỚC TÍNH từ dữ liệu đã ghi (giao diện luôn ghi rõ là ước tính và cách tính).
import { dayKey, inRange, periodStats, presetRange, revenueDay, sum, FIXED_CATS } from './finance.js'
import { balances, dueRecurring, isFlow } from './ledger.js'
import { EQUIPMENT_CATS, FINANCING_IN, REPAY_CAT, debtOf } from './loans.js'
import { dueOf } from './receivables.js'
import { legacyWo } from './channelOrders.js'
import { mktCostOf } from './marketplace.js'
import { itemCost } from './orderTools.js'
import { DEFSET } from './workshop.js'

const n = (x) => Number(x) || 0
const amt = (r) => r.amount
export const addDays = (k, d) => dayKey(new Date(new Date(k + 'T12:00:00').getTime() + d * 864e5))
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5)
export const SALES_IN = ['Thu đơn web', 'Thu đơn hàng']
const short = (v) => { const a = Math.abs(v); return (v < 0 ? '−' : '') + (a >= 1e9 ? `${+(a / 1e9).toFixed(1)} tỷ` : a >= 1e6 ? `${+(a / 1e6).toFixed(1)} tr` : a >= 1e3 ? `${Math.round(a / 1e3)}k` : `${Math.round(a)}`) + '₫' }
export const vndShort = short
const dm = (k) => `${+k.slice(8)}/${+k.slice(5, 7)}`

/** Tổng số dư (mọi tài khoản) trước ngày `day` (không gồm ngày đó) */
export const balanceBefore = (ledger, st, day) => balances(ledger.filter((r) => r.date && r.date < day), st).total

/** Thác nước tiền: số dư đầu kỳ → + tiền vào theo nhóm → − tiền ra theo nhóm → số dư cuối kỳ. Chuyển tiền giữa tài khoản không xuất hiện (không đổi tổng). */
export function waterfall(ledger, st, from, to, topN = 6) {
  const open = balanceBefore(ledger, st, from), rows = ledger.filter((r) => r.date && inRange(r.date, from, to) && !r.tf)
  const ins = rows.filter((r) => !r.adj && r.type === 'in'), outs = rows.filter((r) => !r.adj && r.type === 'out')
  const steps = [{ label: 'Số dư đầu kỳ', kind: 'total', v: open }]
  const sales = sum(ins.filter((r) => SALES_IN.includes(r.cat)), amt), fin = sum(ins.filter((r) => FINANCING_IN.includes(r.cat)), amt), otherIn = sum(ins, amt) - sales - fin
  ;[['Tiền bán hàng', sales], ['Vay & vốn bỏ thêm', fin], ['Thu khác', otherIn]].forEach(([label, v]) => v > 0 && steps.push({ label, kind: 'in', v }))
  const byCat = {}; outs.forEach((r) => { byCat[r.cat || 'Khác'] = (byCat[r.cat || 'Khác'] || 0) + r.amount })
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1])
  cats.slice(0, topN).forEach(([label, v]) => steps.push({ label, kind: 'out', v }))
  const rest = sum(cats.slice(topN), (c) => c[1]); if (rest > 0) steps.push({ label: `Chi khác (${cats.length - topN} nhóm)`, kind: 'out', v: rest })
  const adj = sum(rows.filter((r) => r.adj && r.type === 'in'), amt) - sum(rows.filter((r) => r.adj && r.type === 'out'), amt)
  if (adj) steps.push({ label: 'Điều chỉnh khi đối soát', kind: adj > 0 ? 'in' : 'out', v: Math.abs(adj) })
  const close = open + sum(ins, amt) - sum(outs, amt) + adj
  steps.push({ label: 'Số dư cuối kỳ', kind: 'total', v: close })
  let run = 0; for (const s of steps) { if (s.kind === 'total') { s.a = 0; s.b = s.v; run = s.v } else { s.a = run; run += s.kind === 'in' ? s.v : -s.v; s.b = run } }
  return { steps, open, close, inTotal: sum(ins, amt), outTotal: sum(outs, amt), adj }
}

/** Dự báo số dư `days` ngày tới.
 *  Đường "Bình thường": tiền bán hàng thu được và chi biến đổi (nhựa, vật tư, ship…) giữ như trung bình 90 ngày qua, cộng chi phí định kỳ đúng ngày và các khoản đã lên kế hoạch.
 *  Đường "Không bán được gì": chỉ trừ chi phí định kỳ và khoản đã lên kế hoạch – cho biết tiền hiện có cầm cự được bao lâu. */
export function forecast({ ledger, st = {}, recurring = [], wc = [], wset = {}, orders = [] }, days = 60, now = new Date()) {
  const today = dayKey(now), start = balances(ledger.filter((r) => r.date && r.date <= today), st).total
  const flow = ledger.filter((r) => isFlow(r) && r.date && r.date <= today)
  const first = flow.map((r) => r.date).sort()[0], span = first ? Math.min(90, daysBetween(first, today) + 1) : 0
  const hist = flow.filter((r) => r.date >= addDays(today, -89))
  const recCats = new Set(recurring.filter((x) => x.active).map((x) => x.cat)) // nhóm đã có khoản định kỳ → không tính lại vào chi biến đổi
  const isVar = (r) => r.type === 'out' && !r.recur && !EQUIPMENT_CATS.includes(r.cat) && r.cat !== REPAY_CAT && !(FIXED_CATS.includes(r.cat) && recCats.has(r.cat))
  const avgIn = span ? sum(hist.filter((r) => r.type === 'in' && SALES_IN.includes(r.cat)), amt) / span : 0
  const avgOut = span ? sum(hist.filter(isVar), amt) / span : 0
  const posted = (r, m) => wc.some((c) => c.recurId === r.id && c.recurMonth === m)
  const overdue = sum(dueRecurring(recurring, wc, now), (d) => n(d.r.amount)) // đến hạn mà chưa ghi sổ → coi như phải trả ngay ngày mai
  const plans = (wset.cashPlan || []).filter((p) => p.date > today)
  let base = start, cons = start, recTotal = 0, planIn = 0, planOut = 0
  const points = [{ d: today, base, cons, rec: 0, plan: 0 }]
  for (let i = 1; i <= days; i++) {
    const d = addDays(today, i), m = d.slice(0, 7), dd = +d.slice(8)
    let rec = i === 1 ? overdue : 0
    for (const r of recurring) if (r.active && (!r.from || m >= r.from) && Math.min(28, Math.max(1, Math.round(n(r.day)) || 1)) === dd && !posted(r, m)) rec += n(r.amount)
    recTotal += rec
    const pl = plans.filter((p) => p.date === d), pin = sum(pl.filter((p) => p.type === 'in'), (p) => n(p.amount)), pout = sum(pl.filter((p) => p.type !== 'in'), (p) => n(p.amount))
    planIn += pin; planOut += pout
    base += avgIn - avgOut - rec + pin - pout; cons += -rec + pin - pout
    points.push({ d, base, cons, rec, plan: pin - pout })
  }
  const minP = points.reduce((a, p) => (p.base < a.base ? p : a), points[0])
  const neg = points.find((p) => p.cons < 0)
  const fixedMonthly = sum(recurring.filter((x) => x.active), (x) => n(x.amount))
  return {
    start, points, avgIn, avgOut, span, thin: span < 30, overdue, recTotal, planIn, planOut, fixedMonthly,
    receivable: sum(orders, dueOf), minBase: { d: minP.d, v: minP.base }, endBase: points.at(-1).base, endCons: points.at(-1).cons,
    runway: neg ? daysBetween(today, neg.d) : null, // số ngày tới khi hết tiền nếu không bán được gì (null = đủ quá `days` ngày)
  }
}

/** Ngân sách chi theo nhóm trong tháng (wset.budget = { nhóm: số tiền tối đa / tháng }) */
export function budgetStatus(ledger, budget = {}, now = new Date()) {
  const today = dayKey(now), m = today.slice(0, 7), dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), pace = +today.slice(8) / dim
  const out = ledger.filter((r) => isFlow(r) && r.type === 'out' && (r.date || '').startsWith(m))
  return Object.entries(budget).filter(([, cap]) => n(cap) > 0).map(([cat, cap]) => {
    const spent = sum(out.filter((r) => r.cat === cat), amt), pct = spent / n(cap)
    return { cat, cap: n(cap), spent, pct, pace, left: n(cap) - spent, state: pct > 1 ? 'over' : pct >= 0.8 || pct > pace + 0.25 ? 'warn' : 'ok' }
  }).sort((a, b) => b.pct - a.pct)
}

/** Ba mốc doanh thu mỗi tháng: hòa vốn → đủ trả lương → phát triển bền vững. Tính theo số liệu 90 ngày gần nhất.
 *  "Phần giữ lại" = mỗi 100₫ doanh thu còn lại bao nhiêu sau khi trừ giá vốn (nhựa, điện, máy), ship thực trả và phí sàn.
 *  Doanh thu cần = chi phí phải gánh mỗi tháng ÷ phần giữ lại. */
export function growthTargets({ data, recurring = [], wc = [], wset = {} }, now = new Date()) {
  const today = dayKey(now), N = periodStats(data, addDays(today, -89), today)
  const [ms] = presetRange('month'), M = periodStats(data, ms, today)
  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), dayN = +today.slice(8)
  const g = wset.growth || {}, salary = n(g.salary), fund = n(g.fund), debtMonths = Math.max(1, n(g.debtMonths) || 12), debt = debtOf(wc)
  const fixedRec = sum(recurring.filter((x) => x.active), (x) => n(x.amount)), fixed = fixedRec > 0 ? fixedRec : N.fixed / 3
  const otherM = N.other / 3, debtM = debt / debtMonths
  const base = { N, M, dim, dayN, pace: dayN ? (M.revenue / dayN) * dim : 0, fixed, fixedFromRec: fixedRec > 0, otherM, salary, fund, debt, debtM, debtMonths, aov: N.orders ? N.revenue / N.orders : 0 }
  if (!N.revenue) return { ...base, ready: false, reason: 'Chưa có doanh thu trong 90 ngày gần nhất nên chưa tính được.' }
  const keep = (N.revenue - N.cogs - N.shipCost - N.platformFee) / N.revenue
  if (keep <= 0) return { ...base, keep, ready: false, reason: 'Đang bán dưới giá vốn: mỗi đơn bán ra chưa đủ bù giá vốn + ship + phí sàn, bán càng nhiều càng lỗ. Cần tăng giá hoặc giảm giá vốn trước.' }
  const lv = [
    { key: 'be', label: 'Hòa vốn', hint: 'không lỗ: đủ trả chi phí cố định và chi vận hành', need: fixed + otherM },
    { key: 'pay', label: 'Đủ trả lương', hint: 'hòa vốn + trả được lương cho người làm (kể cả mày)', need: fixed + otherM + salary },
    { key: 'grow', label: 'Phát triển bền vững', hint: 'đủ lương + trả dần nợ vay + để dành quỹ mua máy / mở rộng', need: fixed + otherM + salary + debtM + fund },
  ].map((l) => ({ ...l, rev: l.need / keep, orders: base.aov ? Math.ceil(l.need / keep / base.aov) : null, perDay: l.need / keep / 30 }))
  // Mô phỏng cho mốc cao nhất: cần bán LƯỢNG HÀNG trị giá bao nhiêu (tính theo giá cũ) và khoảng bao nhiêu đơn.
  // Tăng giá 5%: cùng lượng hàng mỗi 100₫ (giá cũ) giữ lại thêm 5₫ → cần ít hàng hơn. Giảm chi vận hành 10%: gánh nặng mỗi tháng nhẹ hơn.
  const top = lv[2], goods = (need, k) => ({ goods: need / k, orders: base.aov ? Math.ceil(need / k / base.aov) : null })
  const tips = [{ label: 'Tăng giá bán 5%', ...goods(top.need, keep + 0.05) }, { label: 'Giảm chi vận hành khác 10%', ...goods(top.need - otherM * 0.1, keep) }, { label: 'Làm cả hai', ...goods(top.need - otherM * 0.1, keep + 0.05) }]
  return { ...base, ready: true, keep, lv, tips }
}

const PRODUCT_LABEL = { 'cfg-keychain': 'Móc khóa tùy biến', 'cfg-timetable': 'Thời khóa biểu tùy biến' }
/** Lãi theo kênh bán và theo món trong khoảng ngày (cùng cách tính doanh thu với periodStats).
 *  Doanh thu món đã trừ phần giảm giá của đơn (chia theo giá trị món). Ship thực trả trừ phí ship khách trả, cộng phí sàn, cũng chia theo giá trị món. */
export function profitBy({ orders = [], wo = [], products = [], wset = {}, ws = [], mkt = [] }, from, to) {
  const S = { ...DEFSET, ...wset }, woById = new Map(wo.map((w) => [w.id, w])), byCh = {}, byItem = {}
  const add = (m, key, x) => { const r = (m[key] ||= { key, qty: 0, rev: 0, revKnown: 0, cost: 0, extra: 0, orders: 0 }); r.qty += x.qty || 0; r.rev += x.rev; r.orders += x.o || 0; if (x.cost != null) { r.revKnown += x.rev; r.cost += x.cost; r.extra += x.extra } }
  for (const o of orders) {
    if (o.status === 'cancelled' || legacyWo(o) || !inRange(revenueDay(o), from, to)) continue
    const items = o.items || [], sub = sum(items, (i) => n(i.price) * n(i.qty)); if (!sub) continue
    const factor = Math.max(0, (n(o.total) - n(o.ship)) / sub), extra = n(o.shipCost) - n(o.ship) + n(o.platformFee)
    const w = o.woId && woById.get(o.woId), woCost = w && n(w.cost) > 0 ? n(w.cost) : null
    let chRev = 0, chCost = 0, chKnown = 0
    for (const i of items) {
      const share = (n(i.price) * n(i.qty)) / sub, rev = n(i.price) * n(i.qty) * factor
      const c = woCost != null ? woCost * share : (() => { const v = itemCost(i, products, S, ws); return v == null ? null : v + S.pack * share })()
      const p = products.find((x) => x.id === i.id), key = p?.name || PRODUCT_LABEL[i.id] || (i.name || 'Món khác').replace(/:.*$/, '')
      add(byItem, key, { qty: n(i.qty), rev, cost: c, extra: extra * share })
      chRev += rev; if (c != null) { chCost += c; chKnown += rev }
    }
    const k = o.source || 'Website', r = (byCh[k] ||= { key: k, qty: 0, rev: 0, revKnown: 0, cost: 0, extra: 0, orders: 0 })
    r.orders++; r.rev += chRev + n(o.ship); r.revKnown += chKnown + (chKnown ? n(o.ship) : 0); r.cost += chCost; r.extra += chKnown ? n(o.shipCost) + n(o.platformFee) : 0
  }
  for (const o of wo) {
    if (o.status === 'Huỷ' || o.webId || !inRange(o.date || '', from, to)) continue
    const c = n(o.cost) > 0 ? n(o.cost) : null
    add(byItem, 'In theo yêu cầu (đơn xưởng)', { qty: n(o.q) || 1, rev: n(o.price), cost: c, extra: 0 })
    add(byCh, `Xưởng (${o.src || 'khác'})`, { rev: n(o.price), cost: c, extra: 0, o: 1 })
  }
  for (const x of mkt) { // đơn sàn: doanh thu = tiền sàn thực trả, giá vốn ước tính theo % giá bán
    if (!inRange(x.date || '', from, to)) continue
    const c = mktCostOf(x, wset); add(byItem, `Đơn sàn ${x.ch} (giá vốn ước tính)`, { qty: 1, rev: n(x.net), cost: c, extra: 0 }); add(byCh, `${x.ch} (sàn)`, { rev: n(x.net), cost: c, extra: 0, o: 1 })
  }
  const fin = (m) => Object.values(m).map((r) => { const profit = r.revKnown - r.cost - r.extra; return { ...r, profit, margin: r.revKnown ? profit / r.revKnown : null, unknown: r.rev ? 1 - r.revKnown / r.rev : 0 } })
  return { channels: fin(byCh), items: fin(byItem) }
}
export const marginTag = (m) => (m == null ? ['Chưa có giá vốn', 'bg-white/10 text-zinc-400'] : m < 0 ? ['Lỗ', 'bg-red-500/20 text-red-300'] : m < 0.2 ? ['Lãi thấp', 'bg-amber-500/20 text-amber-200'] : m < 0.4 ? ['Lãi vừa', 'bg-sky-500/20 text-sky-200'] : ['Lãi tốt', 'bg-emerald-500/20 text-emerald-300'])

/** Nhận xét tự động bằng lời: tone 'bad' | 'warn' | 'good' | 'info'. Sắp xếp việc cần chú ý lên đầu. */
export function insights({ S, P, F, G, B = [], orders = [], recon = {}, now = new Date() }) {
  const out = [], push = (tone, text) => out.push({ tone, text }), pct = (a, b) => (b ? Math.round(((a - b) / Math.abs(b)) * 100) : null)
  if (S.revenue > 0 && S.profit < 0) push('bad', `Kỳ này đang lỗ ${short(-S.profit)}: chi phí kinh doanh (${short(S.businessCost)}) lớn hơn doanh thu (${short(S.revenue)}).`)
  if (F) {
    if (F.minBase.v < 0) push('bad', `Theo dự báo, khoảng ngày ${dm(F.minBase.d)} tổng tiền có thể xuống ${short(F.minBase.v)}. Nên thu nợ khách sớm hoặc dời bớt khoản chi lớn.`)
    else if (F.fixedMonthly > 0 && F.minBase.v < F.fixedMonthly) push('warn', `Tiền dự kiến thấp nhất ${short(F.minBase.v)} (ngày ${dm(F.minBase.d)}), chưa đủ 1 tháng chi phí cố định (${short(F.fixedMonthly)}). Nên giữ dự phòng ít nhất bằng 1 tháng chi phí cố định.`)
    if (F.runway != null) push(F.runway < 30 ? 'bad' : 'info', `Nếu không bán được gì, tiền hiện có đủ trả chi phí cố định khoảng ${F.runway} ngày.`)
    else if (F.fixedMonthly > 0 && F.start > 0) push('good', `Nếu không bán được gì, tiền hiện có vẫn đủ trả chi phí cố định hơn ${F.points.length - 1} ngày tới.`)
  }
  for (const b of B.filter((x) => x.state === 'over')) push('bad', `Vượt ngân sách "${b.cat}": đã chi ${short(b.spent)} / ${short(b.cap)} tháng này.`)
  for (const b of B.filter((x) => x.state === 'warn')) push('warn', `"${b.cat}" đã dùng ${Math.round(b.pct * 100)}% ngân sách tháng (${short(b.spent)} / ${short(b.cap)}) khi tháng mới đi ${Math.round(b.pace * 100)}%.`)
  if (P) {
    const r = pct(S.revenue, P.revenue)
    if (r != null && r >= 15) push('good', `Doanh thu tăng ${r}% so với kỳ trước (${short(P.revenue)} → ${short(S.revenue)}).`)
    if (r != null && r <= -15) push('bad', `Doanh thu giảm ${-r}% so với kỳ trước (${short(P.revenue)} → ${short(S.revenue)}).`)
    const spikes = Object.entries(S.byCat).map(([k, v]) => ({ k, v, p: P.byCat[k] || 0 })).filter((x) => x.p > 0 && x.v - x.p >= Math.max(200000, S.expense * 0.1) && x.v / x.p >= 1.3).sort((a, b) => b.v - b.p - (a.v - a.p)).slice(0, 2)
    for (const x of spikes) push('warn', `Chi "${x.k}" tăng ${pct(x.v, x.p)}% so với kỳ trước (+${short(x.v - x.p)}).`)
    const m1 = S.revenue ? S.gross / S.revenue : null, m0 = P.revenue ? P.gross / P.revenue : null
    if (m1 != null && m0 != null && Math.abs(m1 - m0) >= 0.05) { const up = m1 > m0; push(up ? 'good' : 'warn', `Biên lãi gộp ${up ? 'tăng' : 'giảm'} từ ${Math.round(m0 * 100)}% ${up ? 'lên' : 'xuống'} ${Math.round(m1 * 100)}%${up ? '.' : ' – giá vốn hoặc giảm giá đang ăn vào lãi.'}`) }
  }
  const top = Object.entries(S.byCat).sort((a, b) => b[1] - a[1])[0]
  if (top && S.expense > 0) push('info', `Khoản chi lớn nhất là "${top[0]}": ${short(top[1])}, chiếm ${Math.round((top[1] / S.expense) * 100)}% tổng chi.`)
  if (S.revenue > 0 && S.collected / S.revenue < 0.7) push('warn', `Mới thu được ${Math.round((S.collected / S.revenue) * 100)}% doanh thu kỳ này, phần còn lại khách chưa trả.`)
  const debtors = {}; for (const o of orders) { const d = dueOf(o); if (d > 0) { const k = o.customer?.name || o.customer?.phone || o.id; debtors[k] = (debtors[k] || 0) + d } }
  const dl = Object.entries(debtors).sort((a, b) => b[1] - a[1]), R = sum(dl, (x) => x[1])
  if (R > 0) { const t3 = dl.slice(0, 3), s3 = sum(t3, (x) => x[1]); push(dl.length > 3 && s3 / R >= 0.6 ? 'warn' : 'info', `Khách còn nợ tổng ${short(R)}${dl.length > 1 ? `; ${t3.length} khách nợ nhiều nhất (${t3.map((x) => x[0]).join(', ')}) chiếm ${Math.round((s3 / R) * 100)}%` : ` (${dl[0][0]})`}.`) }
  if (G?.ready) {
    const hit = [...G.lv].reverse().find((l) => G.pace >= l.rev), next = G.lv.find((l) => G.pace < l.rev)
    push(hit ? 'good' : 'warn', `Với tốc độ bán hiện tại, tháng này dự kiến đạt ${short(G.pace)} doanh thu${hit ? `, qua mốc "${hit.label}"` : ', chưa tới mốc hòa vốn'}${next ? `; cần thêm khoảng ${short(next.rev - G.pace)} để đạt mốc "${next.label}"` : ''}.`)
  } else if (G && G.keep != null && G.keep <= 0) push('bad', G.reason)
  if (S.noCost > 0) push('info', `${S.noCost} đơn chưa tính được giá vốn (món chưa khai số gram) nên lãi có thể đang cao hơn thực tế.`)
  const last = Math.max(0, ...['cash', 'bank'].map((k) => (recon[k]?.date ? new Date(recon[k].date + 'T12:00:00').getTime() : 0)))
  if (!last || now - last > 30 * 864e5) push('info', last ? `Đã ${Math.floor((now - last) / 864e5)} ngày chưa đối soát số dư. Nên đếm tiền mặt và xem số dư ngân hàng rồi bấm "Đối soát số dư" ở Thu chi.` : 'Chưa đối soát số dư lần nào. Vào Thu chi → "Đối soát số dư" để số tiền trên web khớp với tiền thật.')
  const order = { bad: 0, warn: 1, good: 2, info: 3 }
  return out.sort((a, b) => order[a.tone] - order[b.tone])
}
