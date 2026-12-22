import { useMemo, useState } from 'react'
import { formatVND as $ } from '../../../data/products.js'
import { dayKey, presetRange } from '../../../lib/finance.js'
import { marginTag, profitBy } from '../../../lib/cashplan.js'
import { downloadCSV } from '../../../lib/export.js'
import { DataTable, btn2, td } from '../../../components/ui.jsx'

const PERIODS = [['month', 'Tháng này'], ['lastmonth', 'Tháng trước'], ['90d', '90 ngày'], ['year', 'Năm nay']]
const rangeOf = (p) => (p === '90d' ? [dayKey(new Date(Date.now() - 89 * 864e5)), dayKey(new Date())] : presetRange(p))
const SORTS = [['profit', 'Lãi nhiều nhất'], ['margin', 'Biên lãi thấp nhất'], ['rev', 'Doanh thu cao nhất']]
const pct = (m) => (m == null ? '—' : `${Math.round(m * 100)}%`)

function Table({ rows, sort, kind }) {
  const list = [...rows].sort((a, b) => (sort === 'margin' ? (a.margin ?? 9) - (b.margin ?? 9) : b[sort] - a[sort]))
  const maxP = Math.max(1, ...rows.map((r) => Math.abs(r.profit)))
  return (
    <DataTable heads={[kind === 'ch' ? 'Kênh bán' : 'Món', kind === 'ch' ? 'Đơn' : 'SL', 'Doanh thu', 'Giá vốn', kind === 'ch' ? 'Ship & phí sàn' : 'Ship & phí sàn (chia)', 'Lãi', 'Biên lãi']} empty="Chưa có đơn nào trong kỳ.">
      {list.map((r) => { const [tag, tc] = marginTag(r.margin); return (
        <tr key={r.key}>
          <td className={`${td} max-w-56 font-medium text-white`}>{r.key}{r.unknown > 0.01 && <small className="block font-normal text-amber-300">{Math.round(r.unknown * 100)}% doanh thu chưa có giá vốn</small>}</td>
          <td className={td}>{kind === 'ch' ? r.orders : Math.round(r.qty)}</td>
          <td className={`${td} whitespace-nowrap`}>{$(r.rev)}</td><td className={`${td} whitespace-nowrap text-zinc-400`}>{$(r.cost)}</td><td className={`${td} whitespace-nowrap text-zinc-400`}>{r.extra ? $(r.extra) : '—'}</td>
          <td className={`${td} whitespace-nowrap`}><span className={r.profit < 0 ? 'text-red-400' : 'text-emerald-400'}>{$(r.profit)}</span>
            <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${r.profit < 0 ? 'bg-red-400' : 'bg-emerald-400'}`} style={{ width: `${(Math.abs(r.profit) / maxP) * 100}%` }} /></div></td>
          <td className={`${td} whitespace-nowrap`}><span className="mr-2 text-white">{pct(r.margin)}</span><span className={`rounded-full px-2 py-0.5 text-[11px] ${tc}`}>{tag}</span></td>
        </tr>) })}
    </DataTable>
  )
}

/** Tab "Lãi từng món": món nào, kênh nào lãi nhiều, lãi ít hay đang lỗ */
export default function ProfitTab({ data }) {
  const [period, setPeriod] = useState('month'), [sort, setSort] = useState('profit')
  const [from, to] = rangeOf(period), R = useMemo(() => profitBy(data, from, to), [data, from, to])
  const chip = (on) => `rounded-full px-3 py-1 text-xs ${on ? 'bg-accent font-semibold text-onaccent' : 'bg-white/10 text-zinc-300 hover:bg-white/20'}`
  const losers = R.items.filter((r) => r.margin != null && r.margin < 0.2).sort((a, b) => a.margin - b.margin)
  const best = [...R.items].filter((r) => r.profit > 0).sort((a, b) => b.profit - a.profit)[0]
  const exportCsv = () => downloadCSV(`lai-tung-mon-${from}-${to}.csv`, [['Loại', 'Tên', 'Số lượng/đơn', 'Doanh thu', 'Giá vốn', 'Ship & phí sàn', 'Lãi', 'Biên lãi %'], ...R.channels.map((r) => ['Kênh', r.key, r.orders, Math.round(r.rev), Math.round(r.cost), Math.round(r.extra), Math.round(r.profit), r.margin == null ? '' : Math.round(r.margin * 100)]), ...R.items.map((r) => ['Món', r.key, Math.round(r.qty), Math.round(r.rev), Math.round(r.cost), Math.round(r.extra), Math.round(r.profit), r.margin == null ? '' : Math.round(r.margin * 100)])])
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">{PERIODS.map(([k, l]) => <button key={k} onClick={() => setPeriod(k)} className={chip(period === k)}>{l}</button>)}
        <span className="ml-3 text-xs text-zinc-500">Xếp theo</span>{SORTS.map(([k, l]) => <button key={k} onClick={() => setSort(k)} className={chip(sort === k)}>{l}</button>)}
        <button onClick={exportCsv} className={`${btn2} ml-auto`}>Xuất Excel (CSV)</button></div>
      {(best || losers.length > 0) && (
        <div className="space-y-1 rounded-xl border border-white/10 bg-ink-800 p-4 text-sm">
          {best && <p className="text-zinc-300">Món mang lãi nhiều nhất: <b className="text-emerald-400">{best.key}</b> – lãi {$(best.profit)} ({pct(best.margin)} doanh thu).</p>}
          {losers.length > 0 && <p className="text-zinc-300">Cần xem lại giá: {losers.slice(0, 4).map((r, i) => <span key={r.key}>{i ? ', ' : ''}<b className={r.margin < 0 ? 'text-red-400' : 'text-amber-300'}>{r.key}</b> ({pct(r.margin)})</span>)}. Món lãi dưới 20% dễ bị lỗ khi có hàng hỏng, in lại hoặc phí ship tăng.</p>}
        </div>)}
      <div><h2 className="mb-2 font-semibold text-white">Theo kênh bán</h2><Table rows={R.channels} sort={sort} kind="ch" /></div>
      <div><h2 className="mb-2 font-semibold text-white">Theo món</h2><Table rows={R.items} sort={sort} kind="item" /></div>
      <p className="text-xs leading-relaxed text-zinc-500">Giá vốn = nhựa + điện + khấu hao máy (+ đóng gói) ước tính theo số gram/giờ in, hoặc lấy từ đơn xưởng nếu đơn đã chuyển xưởng, hoặc giá vốn bạn nhập ở đơn ngoài web. Doanh thu món đã trừ phần giảm giá của đơn. Ship & phí sàn = ship thực trả − phí ship khách trả + phí sàn, chia theo giá trị món. Chưa gồm chi phí cố định (thuê chỗ, lương…) – xem tab Mục tiêu phát triển.</p>
    </div>
  )
}
