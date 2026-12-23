import { useState } from 'react'
import { useStore } from '../../lib/store.js'
import { payOrderFromTx, setTx } from '../../lib/sepay.js'
import { formatVND } from '../../data/products.js'
import { ORDER_STATUS, btn, btn2, inp } from '../../components/ui.jsx'

/** Đơn hàng: các khoản tiền SePay báo về mà máy chủ không tự khớp được (khách ghi sai nội dung, đơn đã hủy…). Gán tay vào đơn hoặc bỏ qua. */
export default function BankTxPanel({ open }) {
  const [tx] = useStore('banktx'), [orders] = useStore('orders'), [msg, onMsg] = useState('')
  const list = tx.filter((x) => x.state === 'unmatched')
  if (!list.length) return msg ? <p className="rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-300">✓ {msg}</p> : null
  return (
    <div className="space-y-2 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
      <p className="font-semibold text-amber-200">💳 Tiền vào chưa khớp đơn ({list.length})</p>
      <p className="text-xs text-zinc-400">SePay báo có tiền nhưng không tìm thấy đơn phù hợp. Chọn đúng đơn để ghi tiền (đơn chờ cọc đủ tiền sẽ chuyển "Mới"), hoặc bấm "Bỏ qua" nếu không phải tiền đơn hàng.</p>
      {msg && <p className="text-sm text-emerald-300">✓ {msg}</p>}
      <ul className="space-y-2">{list.map((x) => <Row key={x.id} x={x} orders={orders} open={open} onMsg={onMsg} />)}</ul>
    </div>
  )
}

function Row({ x, orders, open, onMsg }) {
  const dead = x.orderId && orders.find((o) => o.id === x.orderId)?.status === 'cancelled'
  // Gợi ý: đơn còn chờ tiền có số tiền cọc / tổng / còn thiếu đúng bằng khoản này
  const hints = orders.filter((o) => o.status !== 'cancelled' && o.payStatus !== 'paid' && [o.depositDue, o.total, (+o.total || 0) - (+o.paidAmount || 0)].some((v) => Math.round(+v || 0) === Math.round(+x.amount))).slice(0, 4)
  const [id, setId] = useState(dead ? '' : hints[0]?.id || ''), [err, setErr] = useState('')
  const assign = () => {
    const o = orders.find((y) => y.id.toUpperCase() === id.trim().toUpperCase())
    if (!o) return setErr('Không có đơn mã này')
    if (o.status === 'cancelled') return setErr('Đơn đã hủy: khôi phục đơn trước rồi mới gán tiền')
    if (!confirm(`Ghi ${formatVND(x.amount)} vào đơn ${o.id} (${o.customer?.name || 'khách'})?`)) return
    onMsg?.(payOrderFromTx(o, x)); setErr('')
  }
  return (
    <li className="rounded-xl bg-ink-800 p-3 text-sm">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <b className="text-lg text-emerald-300">+{formatVND(x.amount)}</b>
        <span className="text-xs text-zinc-500">{x.at || new Date(x.t).toLocaleString('vi-VN')}{x.ref ? ` · ${x.ref}` : ''}</span>
      </div>
      <p className="mt-1 break-words text-zinc-300">Nội dung: <b className="text-white">{x.content || '(trống)'}</b></p>
      {x.note && <p className="text-xs text-amber-300">{x.note}{dead && <> – <button type="button" onClick={() => open(x.orderId)} className="underline">mở đơn {x.orderId}</button></>}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input value={id} onChange={(e) => { setId(e.target.value); setErr('') }} placeholder="Mã đơn, vd DH…" list={`tx-${x.id}`} className={`${inp} w-44 uppercase`} />
        <datalist id={`tx-${x.id}`}>{orders.filter((o) => o.status !== 'cancelled').slice(0, 50).map((o) => <option key={o.id} value={o.id}>{o.customer?.name} · {formatVND(o.total)}</option>)}</datalist>
        <button type="button" disabled={!id.trim()} onClick={assign} className={`${btn} disabled:opacity-50`}>Ghi vào đơn</button>
        <button type="button" onClick={() => confirm('Bỏ qua khoản này (không ghi vào đơn nào)?') && setTx(x, { state: 'ignored' })} className={btn2}>Bỏ qua</button>
        {err && <span className="text-red-300">{err}</span>}
      </div>
      {hints.length > 0 && <p className="mt-1.5 text-xs text-zinc-500">Đơn có số tiền khớp: {hints.map((o) => <button key={o.id} type="button" onClick={() => setId(o.id)} className="mr-2 text-accent hover:underline">{o.id} ({o.customer?.name}, {ORDER_STATUS[o.status]?.[0] || o.status})</button>)}</p>}
    </li>
  )
}
