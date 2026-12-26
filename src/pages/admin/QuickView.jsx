import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Phone, MessageCircle } from 'lucide-react'
import { formatVND } from '../../data/products.js'
import { useStore } from '../../lib/store.js'
import { dayKey, periodStats } from '../../lib/finance.js'
import { addPayment, dueOf, paidOf, receivableKind, KIND } from '../../lib/receivables.js'
import { statusPatch } from '../../lib/orderStatus.js'
import { todoItems, zaloLink } from '../../lib/orderTools.js'
import { rulesOf } from '../../lib/rules.js'
import { fmtDT, planAll } from '../../lib/workshop.js'
import { useWset } from './wui.jsx'

const card = 'rounded-2xl border border-white/10 bg-ink-800 p-4'
const big = 'inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-3 text-sm font-semibold'
const left = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} giờ ${m % 60} phút` : `${m} phút` }
const methodFor = (o) => (o.customer?.payment === 'bank' ? 'bank' : o.customer?.payment === 'cod' ? 'cod' : 'cash')

/** Xem nhanh (dành cho điện thoại): tiền hôm nay, đơn mới cần xác nhận, khách còn nợ, máy in đang chạy, việc gấp. Bấm là xử lý luôn. */
export default function QuickView() {
  const [orders, setOrders] = useStore('orders'), [wo] = useStore('wo'), [wc] = useStore('wc'), [ws] = useStore('ws'), [products] = useStore('products'), [printers] = useStore('printers'), [st] = useStore('settings'), [reqs] = useStore('requests'), [mkt] = useStore('mkt')
  const S = useWset(), [msg, setMsg] = useState(''), [more, setMore] = useState(false)
  const today = dayKey(Date.now())
  const T = useMemo(() => periodStats({ orders, wo, wc, products, wset: S, ws, mkt }, today, today), [orders, wo, wc, products, S, ws, mkt, today])
  const fresh = useMemo(() => orders.filter((o) => o.status === 'new').sort((a, b) => b.createdAt - a.createdAt), [orders])
  const debts = useMemo(() => { const rank = { delivered: 0, partial: 1, bank: 2, cod: 3 }; return orders.filter((o) => dueOf(o) > 0).sort((a, b) => rank[receivableKind(a)] - rank[receivableKind(b)] || a.createdAt - b.createdAt) }, [orders])
  const debtTotal = debts.reduce((t, o) => t + dueOf(o), 0)
  const machines = useMemo(() => planAll(wo, S, printers), [wo, S, printers])
  const todo = useMemo(() => todoItems({ orders, products, ws, wo, printers, wset: S, rules: rulesOf(st) }), [orders, products, ws, wo, printers, S, st])
  const pendingReq = reqs.filter((r) => r.status === 'pending').length

  const patch = (id, d) => setOrders((c) => c.map((x) => (x.id === id ? { ...x, ...d } : x)))
  const confirmOrder = (o) => { const { d, msg: m } = statusPatch(o, 'confirmed', 'đơn web', ' (Xem nhanh)'); patch(o.id, d); setMsg(`Đã xác nhận đơn ${o.id}.${m ? ` ${m}` : ''}`) }
  const collect = (o) => {
    const due = dueOf(o)
    if (!confirm(`Ghi nhận đã thu đủ ${formatVND(due)} cho đơn ${o.id} (${o.customer?.name})?`)) return
    patch(o.id, { ...addPayment(o, { amount: due, method: methodFor(o), note: 'Thu đủ (Xem nhanh)' }), history: [...(o.history || []), { t: Date.now(), text: `Thu ${formatVND(due)} (Xem nhanh)` }].slice(-50) })
    setMsg(`Đã ghi nhận thu ${formatVND(due)} cho đơn ${o.id}. Tài chính, Thu chi và Xưởng đã cập nhật.`)
  }
  const Contact = ({ o }) => o.customer?.phone ? <>
    <a href={`tel:${o.customer.phone}`} className={`${big} bg-white/10 text-white`}><Phone size={16} />Gọi</a>
    <a href={zaloLink(o.customer.phone)} target="_blank" rel="noreferrer" className={`${big} bg-sky-500/20 text-sky-200`}><MessageCircle size={16} />Zalo</a></> : null
  const items = (o) => (o.items || []).map((i) => `${i.name} ×${i.qty}`).join(', ')

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex items-center justify-between gap-2"><h1 className="font-display text-2xl font-bold text-white">Xem nhanh</h1><span className="text-sm text-zinc-500">{new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' })}</span></div>
      {msg && <p className="rounded-xl bg-accent/10 p-3 text-sm text-accent">{msg}</p>}

      <section className={card}>
        <p className="mb-3 text-sm font-semibold text-zinc-300">💰 Tiền hôm nay</p>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[['Doanh thu', T.revenue, 'text-white'], ['Đã thu', T.collected, 'text-emerald-400'], ['Khách còn nợ', debtTotal, debtTotal ? 'text-amber-300' : 'text-white']].map(([l, v, c]) => (
            <div key={l} className="rounded-xl bg-ink-900 p-2"><p className="text-[11px] text-zinc-500">{l}</p><p className={`font-display text-lg font-bold ${c}`}>{formatVND(v)}</p></div>))}
        </div>
        <p className="mt-2 text-[11px] text-zinc-500">{T.orders} đơn hôm nay{pendingReq > 0 && <> · <Link to="/admin/requests" className="text-accent">{pendingReq} yêu cầu báo giá đang chờ</Link></>}</p>
      </section>

      <section className={card}>
        <p className="mb-3 text-sm font-semibold text-zinc-300">🛒 Đơn mới chưa xác nhận ({fresh.length})</p>
        {!fresh.length && <p className="text-sm text-zinc-500">Không có đơn mới. 👍</p>}
        <ul className="space-y-3">{fresh.slice(0, 10).map((o) => (
          <li key={o.id} className="rounded-xl bg-ink-900 p-3">
            <div className="flex items-start justify-between gap-2"><Link to={`/admin/orders?open=${o.id}`} className="font-semibold text-white underline-offset-2 hover:underline">{o.id} · {o.customer?.name}</Link><b className="shrink-0 text-accent">{formatVND(o.total)}</b></div>
            <p className="mt-1 text-xs text-zinc-400">{items(o)}</p>
            <p className="text-[11px] text-zinc-500">{new Date(o.createdAt).toLocaleString('vi-VN')} · {o.customer?.payment === 'bank' ? 'Chuyển khoản' : 'COD'}{paidOf(o) > 0 && ` · đã thu ${formatVND(paidOf(o))}`}</p>
            <div className="mt-2 flex flex-wrap gap-2"><button onClick={() => confirmOrder(o)} className={`${big} bg-accent text-onaccent`}>✓ Xác nhận</button><Contact o={o} /></div>
          </li>))}</ul>
        {fresh.length > 10 && <Link to="/admin/orders?status=new" className="mt-2 block text-sm text-accent">Xem cả {fresh.length} đơn mới →</Link>}
      </section>

      <section className={card}>
        <p className="mb-3 text-sm font-semibold text-zinc-300">🧾 Khách còn nợ ({debts.length} đơn · {formatVND(debtTotal)})</p>
        {!debts.length && <p className="text-sm text-zinc-500">Không ai còn nợ. 👍</p>}
        <ul className="space-y-3">{debts.slice(0, more ? 30 : 6).map((o) => (
          <li key={o.id} className="rounded-xl bg-ink-900 p-3">
            <div className="flex items-start justify-between gap-2"><Link to={`/admin/orders?open=${o.id}`} className="font-semibold text-white underline-offset-2 hover:underline">{o.id} · {o.customer?.name}</Link><b className="shrink-0 text-amber-300">{formatVND(dueOf(o))}</b></div>
            <p className="text-[11px] text-zinc-500">{KIND[receivableKind(o)]} · tổng {formatVND(o.total)}{paidOf(o) > 0 && ` · đã thu ${formatVND(paidOf(o))}`}</p>
            <div className="mt-2 flex flex-wrap gap-2"><button onClick={() => collect(o)} className={`${big} bg-emerald-500 text-onaccent`}>Đã thu đủ {formatVND(dueOf(o))}</button><Contact o={o} /></div>
          </li>))}</ul>
        {debts.length > 6 && <div className="mt-2 flex gap-4 text-sm">{!more && <button onClick={() => setMore(true)} className="text-accent">Hiện thêm</button>}<Link to="/admin/receivables" className="text-accent">Mở trang Công nợ →</Link></div>}
      </section>

      <section className={card}>
        <p className="mb-3 text-sm font-semibold text-zinc-300">🖨 Máy in</p>
        {!machines.length && <p className="text-sm text-zinc-500">Chưa có máy in đang hoạt động.</p>}
        <ul className="space-y-2">{machines.map(({ printer, plan }) => { const run = plan.find((x) => x.run), wait = plan.filter((x) => !x.run); return (
          <li key={printer.id} className="rounded-xl bg-ink-900 p-3 text-sm">
            <div className="flex items-center justify-between gap-2"><b className="text-white">{printer.name}</b>{run ? <span className="rounded-full bg-accent/20 px-2 py-0.5 text-xs text-accent">Đang in</span> : <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-zinc-300">Đang rảnh</span>}</div>
            {run && <p className="mt-1 text-zinc-300">{run.o.name} · {run.o.cust}<br /><span className={`text-xs ${run.late ? 'text-red-300' : 'text-zinc-500'}`}>Xong khoảng {fmtDT(run.e)} (còn {left(run.e - Date.now())}){run.late && ' – trễ hạn giao!'}</span></p>}
            <p className="mt-1 text-xs text-zinc-500">{wait.length ? `Hàng đợi: ${wait.length} đơn${wait.some((x) => x.late) ? ` · ${wait.filter((x) => x.late).length} đơn dự kiến trễ` : ''}` : 'Không có đơn chờ in'}</p>
          </li>) })}</ul>
        <Link to="/admin/queue" className="mt-2 block text-sm text-accent">Mở hàng đợi in →</Link>
      </section>

      <section className={card}>
        <p className="mb-3 text-sm font-semibold text-zinc-300">⚡ Việc cần làm</p>
        {!todo.length && <p className="text-sm text-zinc-500">Không có việc gấp. 👍</p>}
        <ul className="space-y-2">{todo.map((t, i) => (
          <li key={i}><Link to={t.to} className={`block rounded-xl p-3 text-sm ${t.level === 'high' ? 'bg-red-500/15 text-red-200' : t.level === 'mid' ? 'bg-amber-500/15 text-amber-200' : 'bg-ink-900 text-zinc-300'}`}>{t.text} →</Link></li>))}</ul>
      </section>
    </div>
  )
}
