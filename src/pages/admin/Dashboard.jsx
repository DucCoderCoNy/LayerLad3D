import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { formatVND } from '../../data/products.js'
import { useStore } from '../../lib/store.js'
import { todoItems } from '../../lib/orderTools.js'
import { rulesOf } from '../../lib/rules.js'
import { dueOf } from '../../lib/receivables.js'
import { legacyWo } from '../../lib/channelOrders.js'
import { useWset } from './wui.jsx'
import { dayKey, inRange, periodStats, presetRange, revenueDay } from '../../lib/finance.js'
import BarChart from '../../components/BarChart.jsx'
import DateRange from '../../components/DateRange.jsx'
import WorkshopSummary from './WorkshopSummary.jsx'
import { Badge, ORDER_STATUS, DataTable, PAY_STATUS, payStatusOf, td } from '../../components/ui.jsx'

export default function Dashboard() {
  const [orders] = useStore('orders'), [ws] = useStore('ws'), [printers] = useStore('printers'), wset = useWset(), [wo] = useStore('wo'), [wc] = useStore('wc'), [products] = useStore('products'), [st] = useStore('settings'), [reqs] = useStore('requests'), [mkt] = useStore('mkt')
  const [range, setRange] = useState(() => presetRange('month'))
  const [from, to] = range
  const S = useMemo(() => periodStats({ orders, wo, wc, products, wset, ws, mkt }, from, to), [orders, wo, wc, products, wset, ws, mkt, from, to])
  // Kỳ trước để so sánh: cả tháng → tháng trước; khoảng khác → cùng số ngày ngay trước đó
  const prev = useMemo(() => prevRange(from, to), [from, to])
  const P = useMemo(() => (prev ? periodStats({ orders, wo, wc, products, wset, ws, mkt }, prev[0], prev[1]) : null), [orders, wo, wc, products, wset, ws, mkt, prev])
  const nav = useNavigate()
  // Bán chạy trong kỳ (theo số lượng, đơn không hủy)
  const top = useMemo(() => {
    const m = new Map()
    orders.filter((o) => o.status !== 'cancelled' && o.status !== 'deposit' && inRange(dayKey(o.createdAt), from, to)).forEach((o) => (o.items || []).forEach((i) => { const k = i.name + (i.vname ? ` – ${i.vname}` : ''), c = m.get(k) || { q: 0, v: 0 }; m.set(k, { q: c.q + (+i.qty || 0), v: c.v + (+i.qty || 0) * (+i.price || 0) }) }))
    return [...m].sort((a, b) => b[1].q - a[1].q).slice(0, 6)
  }, [orders, from, to])

  // Biểu đồ doanh thu: theo ngày nếu khoảng ≤ 31 ngày, ngược lại gộp theo tháng
  const bars = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'cancelled' && !legacyWo(o) && revenueDay(o)), shop = wo.filter((o) => o.status !== 'Huỷ' && !o.webId)
    const rows = [...valid.map((o) => [revenueDay(o), o.total]), ...shop.map((o) => [o.date, o.price])].filter(([d]) => d && (!from || d >= from) && (!to || d <= to))
    const a = from || rows.map((r) => r[0]).sort()[0] || dayKey(Date.now()), b = to || dayKey(Date.now())
    const span = (new Date(b) - new Date(a)) / 864e5 + 1, byMonth = span > 31, m = new Map()
    for (let t = new Date(a); t <= new Date(b); t = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1)) { const k = dayKey(t); m.set(byMonth ? k.slice(0, 7) : k, 0) }
    rows.forEach(([d, v]) => { const k = byMonth ? d.slice(0, 7) : d; if (m.has(k)) m.set(k, m.get(k) + v) })
    return [...m].map(([k, v]) => ({ k, v, label: byMonth ? `${k.slice(5)}/${k.slice(2, 4)}` : `${+k.slice(8)}/${+k.slice(5, 7)}` }))
  }, [orders, wo, from, to])
  const cards = [
    ['Doanh thu bán hàng', formatVND(S.revenue), 'text-white', 'Không gồm tiền vay và vốn tự bổ sung', P && [S.revenue, P.revenue]],
    ['Chi phí kinh doanh', formatVND(S.businessCost), 'text-red-300', `Giá vốn ${formatVND(S.cogs)} + vận hành ${formatVND(S.businessCost - S.cogs)} (không gồm trả nợ, mua thiết bị)`],
    ['Lợi nhuận', formatVND(S.profit), S.profit < 0 ? 'text-red-400' : 'text-emerald-400', 'Doanh thu bán hàng − chi phí kinh doanh', P && [S.profit, P.profit]],
    ['Nợ còn phải trả', formatVND(S.debt), S.debt ? 'text-amber-300' : 'text-white', 'Tiền vay chưa trả – Thu chi → Khoản vay'],
    ['Mua máy móc, thiết bị', formatVND(S.equipment), 'text-white', 'Thống kê riêng, không tính vào lợi nhuận'],
    ['Dòng tiền ròng', formatVND(S.cashflow), S.cashflow < 0 ? 'text-red-300' : 'text-white', 'Tiền thu + vay/vốn − mọi khoản đã chi'],
    ['Đã chi (sổ Thu chi)', formatVND(S.expense), 'text-red-300', `Nhựa ${formatVND(S.filament)} · điện ${formatVND(S.power)} · khác ${formatVND(S.other)} · thiết bị ${formatVND(S.equipment)} · trả nợ ${formatVND(S.loanRepay)}`],
    ['Nhựa còn trong kho', formatVND(S.stockValue), 'text-white', 'Giá trị cuộn chưa dùng – là tài sản, không phải chi phí'],
    ['Còn phải thu (mọi đơn)', formatVND(orders.reduce((t, o) => t + dueOf(o), 0)), orders.some((o) => dueOf(o) > 0) ? 'text-amber-300' : 'text-white', 'Chi tiết: Bán hàng → Công nợ & thu tiền'],
    ['Số đơn', S.orders, 'text-white', '', P && [S.orders, P.orders]], ['Đơn đang xử lý', S.processing, 'text-accent', ''], ['Đã thu tiền', formatVND(S.collected), 'text-white', '', P && [S.collected, P.collected]],
  ]
  const todo = useMemo(() => todoItems({ orders, products, ws, wo, printers, wset, rules: rulesOf(st) }), [orders, products, ws, wo, printers, wset, st])
  const mine = [...orders].slice(0, 6)
  return (
    <div className="space-y-8">
      <h1 className="font-display text-3xl font-bold text-white">Tổng quan</h1>
      <div className="rounded-2xl border border-white/10 bg-ink-800 p-5">
        <h2 className="mb-3 font-semibold text-white">Việc cần làm hôm nay</h2>
        {todo.length === 0 ? <p className="text-sm text-emerald-400">✓ Không có việc tồn đọng. Mọi thứ đang ổn.</p> : (
          <ul className="space-y-2 text-sm">{todo.map((t) => (
            <li key={t.text}><Link to={t.to} className="flex items-start gap-3 rounded-lg bg-ink-900 p-3 hover:bg-white/5">
              <i className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${{ high: 'bg-red-400', mid: 'bg-amber-400', low: 'bg-sky-400' }[t.level]}`} /><span className="text-zinc-200">{t.text}</span><span className="ml-auto shrink-0 text-accent">Xử lý →</span></Link></li>))}</ul>)}
      </div>
      <div className="space-y-4 rounded-2xl border border-white/10 bg-ink-800 p-5">
        <DateRange value={range} onChange={setRange} />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">{cards.map(([l, v, c, n, d]) => (
          <div key={l} className="min-w-0 rounded-xl bg-ink-900 p-3 sm:p-4"><p className="text-sm text-zinc-400">{l}</p><p className={`mt-1 break-words font-display text-xl font-bold sm:text-2xl ${c}`}>{v}</p>{d && <Delta now={d[0]} was={d[1]} />}{n && <p className="mt-1 hidden text-[11px] leading-snug text-zinc-500 sm:block">{n}</p>}</div>))}</div>
        {prev && <p className="text-xs text-zinc-500">▲▼ so với kỳ trước: {fmtDay(prev[0])} – {fmtDay(prev[1])}</p>}
        <p className="text-xs leading-relaxed text-zinc-500">Mua cuộn nhựa dự trữ làm <b>dòng tiền</b> giảm ngay nhưng chưa làm <b>lãi</b> giảm – chỉ phần nhựa dùng cho đơn mới tính vào giá vốn.{S.noCost > 0 && <> <span className="text-amber-300">{S.noCost} đơn chưa tính được giá vốn (món chưa khai số gram) nên lãi có thể đang cao hơn thực tế.</span></>} Giá vốn dựa trên cài đặt ở mục Giá vốn.</p>
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        <div className="min-w-0 rounded-2xl border border-white/10 bg-ink-800 p-5 xl:col-span-2">
          <p className="mb-4 text-sm text-zinc-400">Doanh thu theo {bars.length && bars[0].k.length === 7 ? 'tháng' : 'ngày'}</p>
          <BarChart data={bars.map((b) => ({ key: b.k, label: b.label, values: [b.v] }))} series={[{ name: 'Doanh thu', color: 'bg-accent' }]} minColW={bars.length > 14 ? 22 : 44} />
        </div>
        <div className="rounded-2xl border border-white/10 bg-ink-800 p-5">
          <p className="mb-3 text-sm text-zinc-400">Bán chạy trong kỳ</p>
          {top.length === 0 ? <p className="text-sm text-zinc-500">Chưa có đơn trong kỳ này.</p> : (
            <ol className="space-y-2.5">{top.map(([name, x], i) => (
              <li key={name} className="text-sm"><div className="flex items-baseline gap-2"><b className="w-4 shrink-0 text-zinc-500">{i + 1}</b><span className="min-w-0 flex-1 truncate text-zinc-200" title={name}>{name}</span><b className="shrink-0 text-white">{x.q}</b></div>
                <div className="ml-6 mt-1 h-1.5 overflow-hidden rounded-full bg-white/5"><div className="h-full rounded-full bg-accent" style={{ width: `${(x.q / top[0][1].q) * 100}%` }} /></div></li>))}</ol>)}
        </div>
      </div>
      <WorkshopSummary />
      <div>
        <div className="mb-3 flex justify-between"><h2 className="text-lg font-semibold text-white">Đơn gần đây</h2><Link to="/admin/orders" className="text-sm text-accent">Xem tất cả</Link></div>
        <DataTable heads={['Mã', 'Khách', 'Tổng', 'Thanh toán', 'Trạng thái']} empty="Chưa có đơn hàng">
          {mine.map((o) => <tr key={o.id} onClick={() => nav(`/admin/orders?open=${o.id}`)} className="cursor-pointer"><td className={td}>{o.id}</td><td className={td}>{o.customer.name}</td><td className={td}>{formatVND(o.total)}</td><td className={td}><Badge map={PAY_STATUS} v={payStatusOf(o)} /></td><td className={td}><Badge map={ORDER_STATUS} v={o.status} /></td></tr>)}
        </DataTable>
      </div>
      {reqs.filter((r) => r.status === 'pending').length > 0 && <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-4 text-sm text-sky-200">Có {reqs.filter((r) => r.status === 'pending').length} yêu cầu báo giá cũ đang chờ – <Link to="/admin/requests" className="underline">xem</Link>.</div>}
    </div>
  )
}

const fmtDay = (d) => d.split('-').reverse().join('/')
/** Kỳ liền trước khoảng [from, to] (null nếu chọn "Tất cả") */
function prevRange(from, to) {
  if (!from || !to) return null
  const a = new Date(from + 'T00:00'), b = new Date(to + 'T00:00')
  if (a.getDate() === 1 && new Date(b.getFullYear(), b.getMonth(), b.getDate() + 1).getDate() === 1 && a.getMonth() === b.getMonth()) return [dayKey(new Date(a.getFullYear(), a.getMonth() - 1, 1)), dayKey(new Date(a.getFullYear(), a.getMonth(), 0))]
  const days = Math.round((b - a) / 864e5) + 1
  return [dayKey(new Date(a.getFullYear(), a.getMonth(), a.getDate() - days)), dayKey(new Date(a.getFullYear(), a.getMonth(), a.getDate() - 1))]
}
/** ▲ 12% / ▼ 5% so với kỳ trước */
function Delta({ now, was }) {
  if (!was && !now) return null
  if (!was) return <p className="mt-0.5 text-xs text-emerald-400">▲ mới có (kỳ trước 0)</p>
  const pct = Math.round(((now - was) / Math.abs(was)) * 100)
  return <p className={`mt-0.5 text-xs ${pct > 0 ? 'text-emerald-400' : pct < 0 ? 'text-red-400' : 'text-zinc-500'}`}>{pct > 0 ? '▲' : pct < 0 ? '▼' : '='} {Math.abs(pct)}% so với kỳ trước</p>
}
