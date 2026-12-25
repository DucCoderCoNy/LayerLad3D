import { Link } from 'react-router-dom'
import { useStore } from '../../lib/store.js'
import { formatVND } from '../../data/products.js'
import { tierOnOf, tiersOf } from '../../lib/product.js'

/** Số liệu chương trình khách thân thiết + danh sách món đang giảm khi mua nhiều (trang Khách thân thiết & mua nhiều) */
export default function LoyalStats() {
  const [orders] = useStore('orders'), [products] = useStore('products'), [st] = useStore('settings')
  const live = orders.filter((o) => o.status !== 'cancelled'), sum = (a, k) => a.reduce((t, o) => t + (+o[k] || 0), 0)
  const done = live.filter((o) => o.status === 'done')
  const rows = [
    ['Điểm đã cộng cho khách', `${sum(done, 'ptEarn') + sum(done, 'refPts')} điểm`],
    ['Điểm chờ cộng (đơn chưa xong)', `${sum(live.filter((o) => o.status !== 'done'), 'ptEarn')} điểm`],
    ['Điểm khách đã dùng', `${sum(live, 'pointsUsed')} điểm = ${formatVND(sum(live, 'pointsOff'))}`],
    ['Đơn dùng mã giới thiệu', `${live.filter((o) => o.ref).length} đơn (${done.filter((o) => o.ref).length} đã giao) · giảm ${formatVND(sum(live, 'refOff'))}`],
    ['Tiền giảm khi mua nhiều', `${formatVND(sum(live, 'tierOff'))} trên ${live.filter((o) => +o.tierOff > 0).length} đơn`],
  ]
  const tiered = products.filter((p) => tiersOf(p).length)
  return (
    <div className="space-y-5">
      <fieldset className="space-y-2 rounded-2xl border border-white/10 bg-ink-800 p-5">
        <legend className="px-2 font-semibold text-accent">Kết quả (đơn không tính đơn hủy)</legend>
        {rows.map(([l, v]) => <p key={l} className="flex flex-wrap justify-between gap-2 border-b border-white/5 pb-2 text-sm last:border-0"><span className="text-zinc-400">{l}</span><b className="text-white">{v}</b></p>)}
      </fieldset>
      <fieldset className="space-y-2 rounded-2xl border border-white/10 bg-ink-800 p-5">
        <legend className="px-2 font-semibold text-accent">Món đang có giảm khi mua nhiều ({tiered.length})</legend>
        {!tierOnOf(st) && <p className="rounded-lg bg-amber-500/10 p-2 text-xs text-amber-200">Đang tắt cho cả shop – các mức dưới đây chưa áp dụng.</p>}
        {tiered.length ? <ul className="divide-y divide-white/5 text-sm">{tiered.map((p) => (
          <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2"><span className="text-zinc-200">{p.name}</span><span className="text-emerald-400">{tiersOf(p).map((t) => `−${t.pct}% từ ${t.min} cái`).join(' · ')}</span></li>))}</ul>
          : <p className="text-sm text-zinc-500">Chưa món nào. Đặt mức giảm ở <Link to="/admin/products" className="text-accent">Sản phẩm</Link> → sửa món → Giá & tồn kho.</p>}
      </fieldset>
    </div>
  )
}
