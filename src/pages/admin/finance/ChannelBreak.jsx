import { Link } from 'react-router-dom'
import { formatVND as $ } from '../../../data/products.js'
import { pctChange } from '../../../lib/finance.js'
import { mktPct } from '../../../lib/marketplace.js'
import { Modal } from '../../../components/ui.jsx'

// Kênh bán: nhãn + trang xem danh sách đơn
const CH = { web: ['🌐 Đơn từ web', '/admin/orders'], manual: ['✍️ Đơn ngoài web', '/admin/channel-orders'], wo: ['🖨 Đơn xưởng', '/admin/workshop'], Shopee: ['🟠 Shopee', '/admin/mkt'], 'TikTok Shop': ['⚫ TikTok Shop', '/admin/mkt'] }
export const METRIC = {
  rev: ['Doanh thu', (r) => r.rev], cost: ['Chi phí kinh doanh', (r) => r.cogs + r.fee], profit: ['Lợi nhuận', (r) => r.profit],
  gross: ['Lãi gộp', (r) => r.rev - r.cogs], n: ['Số đơn', (r) => r.n], paid: ['Tiền thu thực', (r) => r.paid],
}
const pc = (a, b) => (b ? Math.round((a / b) * 100) : 0)

/** Bảng "Chia theo kênh bán" khi bấm 1 ô ở Tổng quan tài chính. S/P = periodStats kỳ này / kỳ trước, cin = tiền thu thực (sổ Thu chi) */
export default function ChannelBreak({ k, S, P, cin, wset, onClose }) {
  const [label, val] = METRIC[k], fmt = (v) => (k === 'n' ? v : $(v))
  const rows = S.channels.filter((r) => r.n || r.paid).sort((a, b) => val(b) - val(a))
  const prevOf = (key) => P?.channels.find((r) => r.key === key)
  const total = rows.reduce((t, r) => t + val(r), 0), revT = rows.reduce((t, r) => t + r.rev, 0)
  const top = rows[0], best = rows.filter((r) => r.rev > 0).sort((a, b) => b.profit / b.rev - a.profit / a.rev)[0]
  const kept = rows.reduce((t, r) => t + r.kept, 0), keptG = rows.reduce((t, r) => t + r.gross, 0)
  const extra = k === 'profit' || k === 'cost' ? [['Chi phí cố định (thuê chỗ, internet, lương…)', S.fixed], ['Chi phí vận hành khác', S.other]] : []
  const final = k === 'profit' ? S.profit : k === 'cost' ? S.businessCost : k === 'paid' ? cin : total
  return (
    <Modal title={`${label} chia theo kênh bán`} onClose={onClose} wide="xl">
      <div className="space-y-4 text-sm">
        {!rows.length ? <p className="text-zinc-400">Chưa có đơn nào trong kỳ.</p> : <>
          <ul className="space-y-1 rounded-xl bg-accent/10 p-3 text-zinc-200">
            {top && val(top) > 0 && <li>• {label} nhiều nhất: <b>{CH[top.key]?.[0] || top.key}</b> – {fmt(val(top))}{total ? ` (${pc(val(top), total)}%)` : ''}</li>}
            {best && best.rev > 0 && rows.length > 1 && <li>• Lãi trên mỗi đồng doanh thu cao nhất: <b>{CH[best.key]?.[0] || best.key}</b> – biên lãi {pc(best.profit, best.rev)}%</li>}
            {kept > 0 && <li>• Shopee / TikTok đã giữ lại <b className="text-amber-300">{$(kept)}</b> ({pc(kept, keptG)}% doanh thu sàn) tiền phí, ship, thuế.</li>}
          </ul>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] [&_td+td]:pl-3 [&_th+th]:pl-3">
              <thead><tr className="text-left text-xs text-zinc-500"><th className="py-1">Kênh</th><th className="text-right">Số đơn</th><th className="text-right">Doanh thu</th><th className="text-right">Giá vốn + phí</th><th className="text-right">Lãi kênh</th><th className="text-right">Đã thu</th><th className="text-right">{label} kỳ trước</th></tr></thead>
              <tbody>{rows.map((r) => {
                const pr = prevOf(r.key), d = P ? pctChange(val(r), pr ? val(pr) : 0) : null, hi = (m) => (m === k ? 'font-semibold text-white' : 'text-zinc-300')
                return [
                  <tr key={r.key} className="border-t border-white/5 align-top">
                    <td className="py-2 pr-2"><Link to={CH[r.key]?.[1] || '#'} onClick={onClose} className="font-medium text-white hover:text-accent">{CH[r.key]?.[0] || r.key}</Link>
                      <div className="mt-1 h-1.5 w-28 rounded bg-white/10"><div className="h-1.5 rounded bg-accent" style={{ width: `${Math.max(0, pc(val(r), total))}%` }} /></div>
                      <small className="text-zinc-500">{total ? `${pc(val(r), total)}% ${label.toLowerCase()}` : ''}</small></td>
                    <td className={`text-right ${hi('n')}`}>{r.n}</td>
                    <td className={`text-right ${hi('rev')}`}>{$(r.rev)}{r.n > 0 && <small className="block text-zinc-500">TB {$(r.rev / r.n)}/đơn</small>}</td>
                    <td className={`text-right ${hi('cost')} ${hi('gross')}`}>{$(r.cogs + r.fee)}{r.fee > 0 && <small className="block text-zinc-500">ship + phí sàn {$(r.fee)}</small>}{r.kept > 0 && <small className="block text-zinc-500">giá vốn ước tính {mktPct(wset, r.key)}%</small>}</td>
                    <td className={`text-right ${hi('profit')} ${r.profit < 0 ? 'text-red-400' : ''}`}>{$(r.profit)}{r.rev > 0 && <small className="block text-zinc-500">biên {pc(r.profit, r.rev)}%</small>}</td>
                    <td className={`text-right ${hi('paid')}`}>{r.kept > 0 ? <small className="text-zinc-500">qua sàn</small> : $(r.paid)}</td>
                    <td className="text-right text-zinc-400">{pr ? fmt(val(pr)) : '—'}{d != null && <small className={`block ${d >= 0 === (k !== 'cost') ? 'text-emerald-400' : 'text-red-400'}`}>{d > 0 ? '▲' : d < 0 ? '▼' : '='} {Math.abs(d)}%</small>}</td>
                  </tr>,
                  r.kept > 0 && <tr key={r.key + 'k'}><td colSpan={7} className="pb-2 text-xs text-zinc-500">↳ doanh thu sàn (sau giảm giá, hoàn tiền) {$(r.gross)} · sàn giữ lại {$(r.kept)} ({pc(r.kept, r.gross)}%) · thực nhận {$(r.rev)}</td></tr>,
                  Object.keys(r.subs).length > 0 && <tr key={r.key + 's'}><td colSpan={7} className="pb-2"><details className="text-xs text-zinc-400"><summary className="cursor-pointer">Xem theo nguồn ({Object.keys(r.subs).length})</summary>
                    <ul className="mt-1 space-y-0.5 pl-4">{Object.entries(r.subs).sort((a, b) => b[1].rev - a[1].rev).map(([s, x]) => <li key={s}>{s}: {x.n} đơn · {$(x.rev)}</li>)}</ul></details></td></tr>,
                ]
              })}</tbody>
              <tfoot className="text-sm">
                <tr className="border-t border-white/20"><td className="py-2 font-semibold text-white">Cộng các kênh</td><td className="text-right">{rows.reduce((t, r) => t + r.n, 0)}</td><td className="text-right">{$(revT)}</td><td className="text-right">{$(rows.reduce((t, r) => t + r.cogs + r.fee, 0))}</td><td className="text-right">{$(rows.reduce((t, r) => t + r.profit, 0))}</td><td className="text-right">{$(rows.reduce((t, r) => t + r.paid, 0))}</td><td /></tr>
                {extra.map(([l, v]) => <tr key={l} className="text-zinc-400"><td colSpan={4} className="py-1">{k === 'cost' ? '+' : '−'} {l}</td><td className="text-right">{$(v)}</td><td colSpan={2} /></tr>)}
                {k === 'paid' && cin !== total && <tr className="text-zinc-400"><td colSpan={5} className="py-1">+ Tiền vào khác (vay, vốn, thu khác, chênh lệch sổ)</td><td className="text-right">{$(cin - total)}</td><td /></tr>}
                {(extra.length > 0 || k === 'paid') && <tr className="border-t border-white/10 font-semibold text-white"><td colSpan={k === 'paid' ? 5 : 4} className="py-2">= {label}</td><td className="text-right">{$(final)}</td><td colSpan={k === 'paid' ? 1 : 2} /></tr>}
              </tfoot>
            </table>
          </div>
          <p className="text-xs text-zinc-500">Đơn sàn: doanh thu = tiền sàn thực trả, giá vốn ước tính theo % giá bán (chỉnh ở <Link to="/admin/mkt" onClick={onClose} className="text-accent underline">Tiền từ sàn</Link>); tiền sàn vào Thu chi khi bạn rút về ngân hàng. Đơn xưởng nối với đơn web chỉ tính 1 lần ở "Đơn từ web".</p>
        </>}
      </div>
    </Modal>
  )
}
