import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Copy, Download, FileBox, MessageCircle } from 'lucide-react'
import { formatVND } from '../../data/products.js'
import { supa, useStore } from '../../lib/store.js'
import { hasVid, vidCodes } from '../../lib/packvideo.js'
import { downloadCSV, printSlips } from '../../lib/export.js'
import { printSummary, printTickets, progressOf, ticketOfWeb, toggleLine } from '../../lib/jobTicket.js'
import { linkToWorkshop, linkedWoOf } from '../../lib/bridge.js'
import { restoreForOrder } from '../../lib/filament.js'
import { restorePack } from '../../lib/supplies.js'
import { moveProducts, statusPatch } from '../../lib/orderStatus.js'
import { dayKey, inRange } from '../../lib/finance.js'
import ManualOrder from './ManualOrder.jsx'
import BankTxPanel from './BankTxPanel.jsx'
import { safeUrl } from '../../components/OrderTracking.jsx'
import { copyText } from '../../lib/clipboard.js'
import { logMoves, prodMove } from '../../lib/warehouse.js'
import { PAY_METHODS, addPayment, dueOf, methodLabel, paidOf, resync, setPayments } from '../../lib/receivables.js'
import { needsPriceConfirm, orderCost, templates, zaloLink } from '../../lib/orderTools.js'
import { autoTrackUrl, carriersOf } from '../../lib/payments.js'
import { timeLeft } from '../../lib/deposit.js'
import DateRange from '../../components/DateRange.jsx'
import { Badge, DataTable, FLOW, Modal, ORDER_STATUS, PAY_STATUS, btn, btn2, inp, payStatusOf, td } from '../../components/ui.jsx'

const PAGE = 20
const ACTIVE = ['new', 'confirmed', 'preparing', 'printing', 'finishing'] // đơn còn đang phải làm (cho phiếu tổng hợp)

export default function AdminOrders() {
  const [pv] = useStore('packvid'), vids = useMemo(() => vidCodes(pv), [pv])
  const [orders, setOrders] = useStore('orders'), [products, setProducts] = useStore('products'), [st] = useStore('settings')
  const [sp] = useSearchParams(), [wset] = useStore('wset'), [stock] = useStore('ws'), [wo] = useStore('wo'), [edit, setEdit] = useState(false)
  const [sel, setSel] = useState(sp.get('open') || null), [srcF, setSrcF] = useState(''), [filter, setFilter] = useState(sp.get('status') || ''), [payF, setPayF] = useState(sp.get('pay') || ''), [need, setNeed] = useState(sp.get('need') === 'price'), [pick, setPick] = useState([]), [manual, setManual] = useState(false), [bulk, setBulk] = useState(''), [q, setQ] = useState(''), [range, setRange] = useState(['', '']), [page, setPage] = useState(1), [msg, setMsg] = useState('')
  const o = orders.find((x) => x.id === sel)
  const [printers] = useStore('printers'), pName = (w) => printers.find((p) => p.id === w.printer)?.name || ''
  const tk = (x) => ticketOfWeb(x, wo, pName), shop = st.storeName || 'LayerLab 3D'
  useEffect(() => { const id = sp.get('open'); if (id) { setSel(id); setEdit(false); setMsg('') } }, [sp]) // mở đơn từ Tìm nhanh / link ?open=
  const createManual = (n, extra = []) => { // trừ tồn kho cho sản phẩm chọn từ kho, rồi thêm đơn vào đầu danh sách
    setProducts((c) => c.map((p) => { const q = n.items.filter((i) => i.id === p.id).reduce((t, i) => t + i.qty, 0); return q ? { ...p, stock: Math.max(0, p.stock - q) } : p }))
    logMoves(products.filter((p) => n.items.some((i) => i.id === p.id)).map((p) => { const q = n.items.filter((i) => i.id === p.id).reduce((t, i) => t + i.qty, 0); return prodMove(p, -q, 'Xuất cho đơn web', Math.max(0, p.stock - q), { ref: n.id, note: `Đơn thủ công · ${n.customer.name}` }) }))
    if (extra.length) setProducts((c) => [...extra, ...c])
    setOrders((c) => [n, ...c]); setManual(false); setSel(n.id); setMsg('Đã tạo đơn. Khách tra cứu được bằng mã đơn + số điện thoại.')
  }
  const patch = (id, d) => setOrders((c) => c.map((x) => (x.id === id ? { ...x, ...d } : x)))
  /** Ghi lịch sử thao tác của đơn (ai/lúc nào/đổi gì) */
  const hist = (o, text) => [...(o.history || []), { t: Date.now(), text }].slice(-50)

  /** Đổi trạng thái đơn (Hủy → hoàn tồn kho; Hoàn thành → trừ nhựa 1 lần; rời Hoàn thành/Hủy → khôi phục). Logic chung ở src/lib/orderStatus.js */
  const setStatus = (o, status) => { const { d, msg } = statusPatch(o, status, 'đơn web'); setMsg([msg, status === 'shipping' && !o.trackingCode && `Đơn ${o.id}: nhớ nhập mã vận đơn ở khung "Vận chuyển" để khách bấm theo dõi được.`].filter(Boolean).join(' ')); patch(o.id, d) }
  /** Đổi nhanh trạng thái thanh toán: "Đã thanh toán" = ghi nhận thu nốt phần còn thiếu; "Chưa thanh toán"/"Hoàn tiền" = xóa số đã thu (có ghi bút toán đảo để còn dấu vết) */
  const setPay = (o, ps) => {
    const from = PAY_STATUS[payStatusOf(o)][0], h = (t) => hist(o, `Thanh toán: ${from} → ${PAY_STATUS[ps][0]}${t || ''}`)
    if (ps === 'paid') return patch(o.id, { ...addPayment(o, { amount: dueOf(o), method: o.customer?.payment === 'bank' ? 'bank' : 'cod', note: 'Đánh dấu đã thanh toán' }), history: h() })
    const back = paidOf(o) > 0 ? [...(o.payments || []), { t: Date.now(), amount: -paidOf(o), method: 'other', note: ps === 'refunded' ? 'Hoàn tiền' : 'Đặt lại chưa thanh toán' }] : o.payments
    patch(o.id, { payStatus: ps, paid: false, paidAmount: 0, payments: back, history: h() })
  }
  /** Đơn COD chờ cọc: shop thấy tiền cọc về → ghi khoản thu cọc + chuyển đơn sang "Mới" để xử lý. skip = bỏ yêu cầu cọc (khách quen) */
  const gotDeposit = (o, skip) => {
    const { d, msg } = statusPatch(o, 'new', 'đơn web'), amt = Math.round(+o.depositDue || 0)
    if (skip) return patch(o.id, { ...d, history: hist({ history: d.history }, 'Bỏ yêu cầu đặt cọc') })
    setMsg(msg || `Đã ghi nhận cọc ${formatVND(amt)}. Đơn chuyển sang "Mới" để xử lý.`)
    patch(o.id, { ...d, ...addPayment(o, { amount: amt, method: 'bank', note: 'Tiền cọc đơn COD' }), history: hist({ history: d.history }, `Đã nhận cọc ${formatVND(amt)}`) })
  }
  /** Khách tự hủy khi đã cọc, trước khi in → shop chuyển trả tiền rồi bấm "Đã hoàn cọc" */
  const refundDone = (o) => {
    const amt = Math.round(+o.refund?.amount || 0); if (!confirm(`Xác nhận đã chuyển trả ${formatVND(amt)} cho khách?`)) return
    patch(o.id, { ...addPayment(o, { amount: -amt, method: 'bank', note: 'Hoàn cọc (khách hủy đơn)' }), payStatus: 'refunded', refund: { ...o.refund, state: 'done', doneAt: Date.now() }, history: hist(o, `Đã hoàn cọc ${formatVND(amt)}`) })
  }
  const pay = (o, p) => { const amt = Math.round(+p.amount || 0); if (!amt) return; patch(o.id, { ...addPayment(o, p), history: hist(o, `${amt > 0 ? 'Thu' : 'Hoàn'} ${formatVND(Math.abs(amt))} (${methodLabel(p.method)})${p.note ? ` – ${p.note}` : ''}`) }) }
  const discount = (o, v, note) => { const d = Math.max(0, Math.round(+v || 0)), total = Math.max(0, (o.subtotal || 0) + (o.ship || 0) + (o.giftFee || 0) - d); patch(o.id, { discount: d, discountNote: note.trim().slice(0, 120), total, ...resync(o, total), history: hist(o, `Giảm giá ${formatVND(d)}${note ? ` (${note})` : ''} → tổng ${formatVND(total)}`) }) }
  /** Xác nhận giá chốt cho món in theo yêu cầu sau khi đã kiểm tra file; tính lại tổng đơn (giữ nguyên phí ship) */
  const confirmPrice = (o, idx, price) => {
    const v = Math.max(0, Math.round(+price || 0)); if (!v) return
    const items = o.items.map((i, k) => (k === idx ? { ...i, price: v, cfg: { ...i.cfg, estimate: false } } : i)), subtotal = items.reduce((t, i) => t + i.price * i.qty, 0)
    const total = Math.max(0, subtotal + (o.ship || 0) + (o.giftFee || 0) - (o.discount || 0))
    patch(o.id, { items, subtotal, total, ...resync(o, total), history: hist(o, `Chốt giá "${o.items[idx].name}": ${formatVND(o.items[idx].price)} → ${formatVND(v)} / sp`) })
  }
  /** Sửa / xóa 1 khoản thu đã ghi (amount = null là xóa). Số đã thu, trạng thái thanh toán, Thu chi và Tài chính tự tính lại. */
  const editPay = (o, idx, amount, date) => {
    const old = o.payments[idx], when = (t) => new Date(t).toLocaleDateString('vi-VN')
    if (amount == null) {
      if (!confirm(`Xóa khoản ${old.amount > 0 ? 'thu' : 'hoàn'} ${formatVND(Math.abs(old.amount))} ngày ${when(old.t)}?`)) return
      return patch(o.id, { ...setPayments(o, o.payments.filter((_, k) => k !== idx)), history: hist(o, `Xóa khoản ${formatVND(old.amount)} ngày ${when(old.t)}`) })
    }
    const amt = Math.round(+amount || 0); if (!amt) return alert('Số tiền phải khác 0. Muốn bỏ khoản này thì bấm Xóa.')
    const t = date && date !== dayKey(old.t) ? (() => { const d = new Date(old.t), [y, m, dd] = date.split('-').map(Number); d.setFullYear(y, m - 1, dd); return d.getTime() })() : old.t
    patch(o.id, { ...setPayments(o, o.payments.map((p, k) => (k === idx ? { ...p, amount: amt, t } : p))), history: hist(o, `Sửa khoản thu ngày ${when(old.t)}: ${formatVND(old.amount)} → ${formatVND(amt)}${t !== old.t ? ` (ngày ${when(t)})` : ''}`) })
  }
  /** Sửa đơn: số lượng, giá từng món, phí ship, giảm giá, ngày đơn (= ngày ghi doanh thu). Tồn kho thành phẩm được điều chỉnh theo phần chênh lệch số lượng. */
  const saveEdit = (o, e) => {
    const items = e.items.map((i) => ({ ...i, name: String(i.name).trim() || i.name, qty: Math.max(0, Math.round(+i.qty || 0)), price: Math.max(0, Math.round(+i.price || 0)) })).filter((i) => i.qty > 0)
      .map((i) => { const was = o.items.find((x) => (x.key || x.id) === (i.key || i.id)); return was && i.cfg?.estimate && was.price !== i.price ? { ...i, cfg: { ...i.cfg, estimate: false } } : i })
    if (!items.length) return alert('Đơn phải còn ít nhất 1 món. Muốn bỏ cả đơn thì dùng "Xóa đơn" hoặc chuyển sang Đã hủy.')
    const ship = Math.max(0, Math.round(+e.ship || 0)), disc = Math.max(0, Math.round(+e.discount || 0)), subtotal = items.reduce((t, i) => t + i.price * i.qty, 0), total = Math.max(0, subtotal + ship + (o.giftFee || 0) - disc)
    if (o.status !== 'cancelled' && !o.restocked) { // chênh lệch số lượng sản phẩm có trong cửa hàng → trừ / cộng tồn kho
      const q = (list, id) => list.filter((i) => i.id === id).reduce((t, i) => t + i.qty, 0), ids = [...new Set([...o.items, ...items].map((i) => i.id))]
      const diff = ids.map((id) => ({ id, qty: q(items, id) - q(o.items, id), combo: [...items, ...o.items].find((i) => i.id === id)?.combo })) // combo → trừ / cộng món bên trong
      moveProducts({ id: o.id, items: diff.filter((x) => x.qty > 0) }, -1, 'Xuất cho đơn web', `Sửa đơn ${o.id}`)
      moveProducts({ id: o.id, items: diff.filter((x) => x.qty < 0).map((x) => ({ ...x, qty: -x.qty })) }, 1, 'Hoàn lại', `Sửa đơn ${o.id}`)
    }
    let createdAt = o.createdAt
    if (e.date && e.date !== dayKey(o.createdAt)) { const d = new Date(o.createdAt), [y, m, dd] = e.date.split('-').map(Number); d.setFullYear(y, m - 1, dd); createdAt = d.getTime() }
    const note = [total !== o.total && `tổng ${formatVND(o.total)} → ${formatVND(total)}`, createdAt !== o.createdAt && `ngày đơn → ${new Date(createdAt).toLocaleDateString('vi-VN')}`].filter(Boolean).join(', ')
    patch(o.id, { items, subtotal, ship, discount: disc, discountNote: String(e.discountNote || '').trim().slice(0, 120), total, createdAt, ...resync(o, total), history: hist(o, `Sửa đơn${note ? `: ${note}` : ''}`) })
    setEdit(false); setMsg('Đã lưu đơn. Doanh thu, công nợ và đơn xưởng (nếu có) đã cập nhật theo.')
  }
  /** Xóa đơn: hoàn tồn kho (nếu chưa hủy), hoàn nhựa đã trừ, xóa luôn đơn xưởng nối với đơn. Doanh thu và tiền thu của đơn biến mất khỏi Tài chính. */
  const removeOrder = (o) => {
    const w = linkedWoOf(o, wo)
    const txt = [`Xóa hẳn đơn ${o.id} của ${o.customer?.name || 'khách'}?`, '', `• Doanh thu ${formatVND(o.total)}${paidOf(o) ? ` và ${formatVND(paidOf(o))} đã thu` : ''} sẽ bị bỏ khỏi Tài chính / Thu chi.`,
      o.status !== 'cancelled' && !o.restocked && o.items.some((i) => products.some((p) => p.id === i.id)) && '• Tồn kho sản phẩm được cộng lại.', o.deducted && '• Nhựa đã trừ cho đơn được cộng lại kho.', o.packed && '• Đồ đóng gói đã trừ được cộng lại kho.',
      w && `• Đơn xưởng "${w.name}" nối với đơn này cũng bị xóa.`, '', 'Nếu chỉ là khách không lấy nữa, nên chuyển sang "Đã hủy" để còn lưu vết.'].filter((x) => x !== false && x != null).join('\n')
    if (!confirm(txt)) return
    if (o.status !== 'cancelled' && !o.restocked) moveProducts(o, 1, 'Hoàn lại', `Xóa đơn ${o.id}`)
    if (o.deducted) restoreForOrder(o)
    if (o.packed) restorePack(o)
    setOrders((c) => c.filter((x) => x.id !== o.id)); setSel(null); setEdit(false)
  }
  const copy = (t) => copyText(t).then((ok) => setMsg(ok ? 'Đã copy tin nhắn – dán vào Zalo/Messenger.' : 'Không copy được. Hãy bôi đen nội dung và copy thủ công.'))
  const bulkSet = () => { if (!bulk || !pick.length || !confirm(`Đổi ${pick.length} đơn sang "${ORDER_STATUS[bulk][0]}"?`)) return; orders.filter((x) => pick.includes(x.id) && x.status !== bulk).forEach((x) => setStatus(x, bulk)); setPick([]); setBulk('') }

  const base = useMemo(() => orders.filter((x) => (!payF || payStatusOf(x) === payF) && (!srcF || (x.source || 'Website') === srcF) && (!need || needsPriceConfirm(x)) && inRange(dayKey(x.createdAt), range[0], range[1])
    && (!q.trim() || `${x.id} ${x.customer?.name} ${x.customer?.phone}`.toLowerCase().includes(q.trim().toLowerCase()))), [orders, payF, srcF, need, range, q])
  const shown = useMemo(() => (filter ? base.filter((x) => x.status === filter) : base), [base, filter])
  const counts = useMemo(() => base.reduce((m, x) => ({ ...m, [x.status]: (m[x.status] || 0) + 1 }), {}), [base])
  /** Bước tiếp theo của đơn (nút chuyển nhanh ở danh sách) – đơn chờ cọc phải xác nhận cọc trong chi tiết đơn */
  const nextOf = (x) => { const i = FLOW.indexOf(x.status); return i >= 0 && i < FLOW.length - 1 ? FLOW[i + 1] : null }
  const quick = (x) => { const n = nextOf(x); if (n && confirm(`Chuyển đơn ${x.id} (${x.customer?.name || 'khách'}) sang "${ORDER_STATUS[n][0]}"?`)) setStatus(x, n) }
  const NextBtn = ({ x }) => { const n = nextOf(x); return n ? <button type="button" onClick={(e) => { e.stopPropagation(); quick(x) }} title={`Chuyển sang ${ORDER_STATUS[n][0]}`} className="whitespace-nowrap rounded-lg border border-white/15 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-accent hover:text-accent">→ {ORDER_STATUS[n][0]}</button> : x.status === 'deposit' ? <span className="text-xs text-amber-300">chờ cọc</span> : null }
  const open = (x) => { setSel(x.id); setMsg(''); setEdit(false) }
  const pages = Math.max(1, Math.ceil(shown.length / PAGE)), cur = Math.min(page, pages)
  const dl = async (path) => { if (!supa) return alert('Chế độ demo (1 máy) không lưu file thật'); const { data, error } = await supa.storage.from('stl-files').createSignedUrl(path, 300); error ? alert(error.message) : window.open(data.signedUrl) }

  const exportXls = () => downloadCSV('don-hang.csv', [['Mã', 'Ngày', 'Khách', 'SĐT', 'Địa chỉ', 'Sản phẩm', 'Thanh toán', 'TT thanh toán', 'Phí ship', 'Giảm giá', 'Tổng', 'Đã thu', 'Còn lại', 'Trạng thái', 'Mã vận đơn'],
    ...shown.map((x) => [x.id, new Date(x.createdAt).toLocaleDateString('vi-VN'), x.customer.name, x.customer.phone, x.customer.address, x.items.map((i) => `${i.name}${i.color ? ` (${i.color})` : ''} x${i.qty}`).join('; '), x.customer.payment === 'bank' ? 'Chuyển khoản' : 'COD', PAY_STATUS[payStatusOf(x)][0], x.ship, x.discount || 0, x.total, paidOf(x), dueOf(x), ORDER_STATUS[x.status]?.[0] || x.status, x.trackingCode || ''])])
  const toWorkshop = (o) => { const w = linkToWorkshop(o); setMsg(`Đã tạo đơn xưởng "${w.name}" với giá ${formatVND(w.price)}, đã thu ${formatVND(w.paid)}. Từ giờ tiền thu, giá và trạng thái được đồng bộ 2 chiều với xưởng.`) }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold text-white">Đơn hàng</h1>
        <div className="no-scrollbar flex w-full gap-2 overflow-x-auto pb-1 sm:w-auto sm:flex-wrap [&>button]:shrink-0 [&>button]:whitespace-nowrap"><button onClick={() => setManual(true)} className={btn}>+ Tạo đơn thủ công</button><button onClick={() => printSlips(shown, st)} className={btn2}>In phiếu giao ({shown.length})</button><button onClick={() => printSummary(shown.filter((x) => ACTIVE.includes(x.status)).map(tk), shop)} className={btn2} title="Gộp mọi sản phẩm chưa làm xong của các đơn đang hiển thị (Mới → Hoàn thiện)">Phiếu tổng hợp việc cần làm</button><button onClick={exportXls} className={btn2}>Xuất Excel (CSV)</button></div>
      </div>
      <BankTxPanel open={(id) => { setSel(id); setEdit(false) }} />
      {msg && !o && <p className="rounded-xl bg-accent/10 p-3 text-sm text-accent">{msg}<button type="button" onClick={() => setMsg('')} className="ml-2 text-zinc-400">✕</button></p>}
      <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="tablist" aria-label="Lọc theo trạng thái đơn">
        {[['', 'Tất cả', base.length], ...['deposit', ...FLOW, 'cancelled'].map((k) => [k, ORDER_STATUS[k][0], counts[k] || 0])].map(([k, l, n]) => (
          <button key={k || 'all'} type="button" role="tab" aria-selected={filter === k} onClick={() => { setFilter(k); setPage(1) }}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-sm ${filter === k ? 'bg-accent font-semibold text-onaccent' : n ? 'bg-ink-800 text-zinc-200 ring-1 ring-white/10 hover:ring-accent' : 'bg-ink-800/60 text-zinc-500 ring-1 ring-white/5'}`}>
            {l}<span className={`rounded-full px-1.5 text-xs ${filter === k ? 'bg-black/15' : ['new', 'deposit'].includes(k) && n ? 'bg-accent text-onaccent' : 'bg-white/10'}`}>{n}</span></button>))}
      </div>
      <div className="space-y-3 rounded-2xl border border-white/10 bg-ink-800 p-4">
        <DateRange value={range} onChange={(r) => { setRange(r); setPage(1) }} />
        <div className="flex flex-wrap gap-2">
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} placeholder="Tìm mã đơn / tên / SĐT" className={`${inp} w-full sm:w-60`} />
          <select value={payF} onChange={(e) => { setPayF(e.target.value); setPage(1) }} className={`${inp} w-full sm:w-60`}><option value="">Mọi trạng thái thanh toán</option>{Object.entries(PAY_STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select>
          <select value={srcF} onChange={(e) => { setSrcF(e.target.value); setPage(1) }} aria-label="Lọc theo nguồn đơn" className={`${inp} w-full sm:w-60`}><option value="">Mọi nguồn (web + ngoài web)</option>{[...new Set(orders.map((x) => x.source || 'Website'))].map((s) => <option key={s}>{s}</option>)}</select>
          <label className="flex items-center gap-2 text-sm text-zinc-300"><input type="checkbox" checked={need} onChange={(e) => { setNeed(e.target.checked); setPage(1) }} className="accent-orange-500" />Chỉ đơn cần xác nhận giá in</label>
        </div>
      </div>
      {pick.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-accent/40 bg-accent/10 p-3 text-sm">
          <b className="text-white">Đã chọn {pick.length} đơn</b>
          <select value={bulk} onChange={(e) => setBulk(e.target.value)} className={`${inp} w-48`}><option value="">Đổi trạng thái sang…</option>{['deposit', ...FLOW, 'cancelled'].map((k) => <option key={k} value={k}>{ORDER_STATUS[k][0]}</option>)}</select>
          <button onClick={bulkSet} disabled={!bulk} className={btn}>Áp dụng</button><button onClick={() => printSlips(orders.filter((x) => pick.includes(x.id)), st)} className={btn2}>In phiếu giao</button><button onClick={() => printTickets(orders.filter((x) => pick.includes(x.id)).map(tk), shop)} className={btn2}>In phiếu việc</button><button onClick={() => printSummary(orders.filter((x) => pick.includes(x.id)).map(tk), shop)} className={btn2}>Phiếu tổng hợp</button><button onClick={() => setPick([])} className="ml-auto text-zinc-400">Bỏ chọn</button>
        </div>)}
      {/* Điện thoại: thẻ đơn dễ bấm */}
      <ul className="space-y-2 md:hidden">
        {shown.length === 0 && <li className="rounded-xl border border-white/10 p-6 text-center text-sm text-zinc-500">Không có đơn nào trong bộ lọc</li>}
        {shown.slice((cur - 1) * PAGE, cur * PAGE).map((x) => (
          <li key={x.id} onClick={() => open(x)} className="cursor-pointer rounded-xl border border-white/10 bg-ink-800 p-3.5 active:bg-white/5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><p className="font-semibold text-white">{x.customer.name}{hasVid(vids, x) && <> <span title="Đã quay video đóng hàng – tra ở Bán hàng → Quay video đóng hàng">🎥</span></>}</p><p className="text-xs text-zinc-500">{x.id} · {new Date(x.createdAt).toLocaleDateString('vi-VN')}</p></div>
              <Badge map={ORDER_STATUS} v={x.status} />
            </div>
            <p className="mt-1.5 truncate text-sm text-zinc-400">{x.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}</p>
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="text-sm"><b className="text-white">{formatVND(x.total)}</b> <span className="text-xs text-zinc-500">{x.customer.payment === 'bank' ? 'CK' : 'COD'}</span> <Badge map={PAY_STATUS} v={payStatusOf(x)} /></div>
              <NextBtn x={x} />
            </div>
          </li>))}
      </ul>
      <div className="hidden md:block"><DataTable heads={['', 'Mã', 'Ngày', 'Khách', 'Thanh toán', 'Tổng', 'Trạng thái đơn', 'Bước tiếp']} empty="Không có đơn nào trong bộ lọc">
        {shown.slice((cur - 1) * PAGE, cur * PAGE).map((x) => (
          <tr key={x.id} onClick={() => open(x)} className="cursor-pointer">
            <td className={td} onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Chọn ${x.id}`} checked={pick.includes(x.id)} onChange={(e) => setPick((c) => (e.target.checked ? [...c, x.id] : c.filter((y) => y !== x.id)))} className="accent-orange-500" /></td>
            <td className={`${td} font-medium text-white`}>{x.id}{needsPriceConfirm(x) && <span className="ml-1 rounded bg-amber-500/20 px-1.5 text-[10px] text-amber-300">cần chốt giá</span>}{x.items.some((i) => i.cfg?.filePath) && <FileBox size={14} className="ml-1 inline text-neon" aria-label="Có file STL/3MF" />}{x.done?.length > 0 && (() => { const pr = progressOf(tk(x)); return <span className={`ml-1 rounded px-1.5 text-[10px] ${pr.done >= pr.total ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-zinc-300'}`} title="Số dòng sản phẩm đã làm xong">✓ {pr.done}/{pr.total}</span> })()}</td>
            <td className={td}>{new Date(x.createdAt).toLocaleDateString('vi-VN')}</td><td className={td}>{x.customer.name}{hasVid(vids, x) && <> <span title="Đã quay video đóng hàng – tra ở Bán hàng → Quay video đóng hàng">🎥</span></>}</td>
            <td className={td}>{x.customer.payment === 'bank' ? 'CK' : 'COD'} · <Badge map={PAY_STATUS} v={payStatusOf(x)} />{dueOf(x) > 0 && paidOf(x) > 0 && <small className="block text-amber-300">còn {formatVND(dueOf(x))}</small>}</td>
            <td className={td}>{formatVND(x.total)}</td><td className={td}><Badge map={ORDER_STATUS} v={x.status} /></td><td className={td}><NextBtn x={x} /></td></tr>))}
      </DataTable></div>
      {pages > 1 && <div className="flex items-center justify-center gap-3 text-sm"><button disabled={cur <= 1} onClick={() => setPage(cur - 1)} className={btn2}>‹</button>Trang {cur}/{pages} ({shown.length} đơn)<button disabled={cur >= pages} onClick={() => setPage(cur + 1)} className={btn2}>›</button></div>}
      {manual && <ManualOrder onClose={() => setManual(false)} onCreate={createManual} />}
      {o && (
        <Modal title={`Đơn ${o.id}${o.manual ? ` · ${o.source || 'thủ công'}` : ''}${hasVid(vids, o) ? ' · 🎥 đã quay video' : ''}`} onClose={() => { setSel(null); setEdit(false) }} wide>
          <div className="space-y-4 text-sm">
            <div className="rounded-lg bg-ink-900 p-3 text-zinc-300">{o.customer.name} · {o.customer.phone || 'không có SĐT'}<br />{o.customer.address}{(o.manual || o.external) && <><br /><span className="text-sky-300">Đơn ngoài web · kênh {o.source || '—'}{o.platformId && ` · mã ${o.platformId}`}{o.platformFee > 0 && ` · phí sàn ${formatVND(o.platformFee)}`}</span></>}<br /><span className="text-xs text-zinc-500">{o.status === 'cancelled' ? 'Đơn đã hủy nên không tính doanh thu.' : `Doanh thu ghi nhận theo ngày tạo đơn: ${new Date(o.createdAt).toLocaleDateString('vi-VN')}`}</span>{o.customer.note && <><br /><i className="text-zinc-500">Ghi chú: {o.customer.note}</i></>}</div>
            {(() => { const t = tk(o), pr = progressOf(t); return <p className="flex items-center gap-2 text-xs text-zinc-400"><span>Tích ô bên trái khi làm xong từng sản phẩm:</span><b className={pr.done >= pr.total ? 'text-emerald-300' : 'text-white'}>đã xong {pr.done}/{pr.total}</b>{o.woId && <span className="text-zinc-600">· đơn xưởng cũng thấy dấu tích này</span>}</p> })()}
            <ul className="space-y-3">{o.items.map((i, k) => { const t = tk(o), key = t.lines[k].key, on = t.done.includes(key); return (
              <li key={i.key || k}>
                <div className="flex justify-between gap-3"><label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={on} onChange={() => toggleLine(t, key)} aria-label={`Đã làm xong ${i.name}`} className="h-4 w-4 accent-emerald-500" /><span className={on ? 'text-zinc-500 line-through' : ''}>{i.name}{i.color ? ` (${i.color})` : ''} × {i.qty}</span></label><span>{formatVND(i.price * i.qty)}</span></div>
                {Array.isArray(i.combo) && <p className="mt-1 text-xs text-violet-300">Combo gồm: {i.combo.map((c) => `${c.name || c.id} × ${(c.n || 1) * i.qty}`).join(' · ')}</p>}
                {i.salePct > 0 && <p className="mt-1 text-xs text-red-300">⚡ Flash sale −{i.salePct}% (giá gốc {formatVND(i.base)})</p>}
                {i.notes?.some((n) => n.value) && (
                  <div className="mt-1.5 space-y-1 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5">
                    {i.notes.filter((n) => n.value).map((n, j) => <p key={j} className="flex flex-wrap items-center gap-2 text-amber-100"><span className="text-xs text-zinc-400">{n.label}:</span><b className="select-all text-base text-white">{n.value}</b>
                      <button type="button" onClick={() => copyText(n.value).then((ok) => setMsg(ok ? `Đã copy "${n.value}"` : 'Không copy được'))} title="Copy" className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white"><Copy size={13} /></button></p>)}
                  </div>)}
                {i.cfg?.material && (
                  <div className="mt-1 rounded-lg bg-ink-900 p-2 text-xs text-zinc-400">
                    {i.cfg.material} · layer {i.cfg.layer}mm · infill {i.cfg.infill}% · ~{i.cfg.grams}g · ~{i.cfg.hours}h / sp{i.cfg.dims?.length ? ` · ${i.cfg.dims.join('×')}mm` : ''}{i.cfg.design && ' · cần thiết kế'}
                    {i.cfg.estimate ? <span className="ml-1 text-amber-300">(giá ước tính – cần xác nhận)</span> : <span className="ml-1 text-emerald-400">(đã chốt giá)</span>}{i.cfg.note && <><br /><i>Ghi chú: {i.cfg.note}</i></>}
                    {i.cfg.estimate && <span className="mt-2 flex items-center gap-2"><input type="number" step="1000" id={`cp-${o.id}-${k}`} defaultValue={i.price} aria-label="Giá chốt mỗi sản phẩm" className={`${inp} w-32`} /><button onClick={() => confirmPrice(o, k, document.getElementById(`cp-${o.id}-${k}`).value)} className={btn}>Chốt giá / sp</button></span>}
                    {i.cfg.filePath && <button onClick={() => dl(i.cfg.filePath)} className="mt-2 flex items-center gap-1 text-neon"><Download size={14} />Tải {i.cfg.fileName || 'file'} ({(i.cfg.fileSize / 1048576).toFixed(1)} MB)</button>}
                  </div>)}
              </li>) })}</ul>
            {o.gift?.on && <div className="rounded-lg border border-pink-500/40 bg-pink-500/10 p-2.5 text-pink-100">🎁 <b>Gói quà + thiệp</b> ({formatVND(o.giftFee || 0)}){o.gift.noPrice && <b className="ml-2 text-amber-300">· KHÔNG in giá trên phiếu</b>}{o.gift.msg && <p className="mt-1 whitespace-pre-line text-white">Lời nhắn: “{o.gift.msg}”</p>}</div>}
            <div className="flex justify-between border-t border-white/10 pt-2 font-bold text-white"><span>Tổng (gồm ship {formatVND(o.ship)}{o.giftFee > 0 && `, gói quà ${formatVND(o.giftFee)}`}{o.discount > 0 && `, giảm ${formatVND(o.discount)}`})</span><span className="text-accent">{formatVND(o.total)}</span></div>
            {o.promos?.length > 0 && <p className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">Mã khuyến mãi:{o.promos.map((x) => <span key={x.code} className="rounded-full border border-dashed border-emerald-500/50 bg-emerald-500/10 px-2 py-0.5 font-semibold tracking-wider text-emerald-300">{x.code} −{formatVND(x.off)}{x.auto ? ' · tự động' : ''}</span>)}</p>}
            <button onClick={() => setEdit(true)} className={btn2}>Sửa đơn (số lượng, giá, ship, giảm giá, ngày đơn)</button>
            {edit && <EditOrder key={o.id + o.total} o={o} onCancel={() => setEdit(false)} onSave={(e) => saveEdit(o, e)} />}
            {(() => { const w = linkedWoOf(o, wo); return o.woId ? <p className="rounded-lg border border-violet-500/30 bg-violet-500/10 p-3 text-xs text-violet-200">{w ? <>Đã chuyển sang xưởng · trạng thái xưởng: <b>{w.status}</b> · giá {formatVND(w.price)} · đã thu {formatVND(w.paid)}. Giá, tiền thu và trạng thái được đồng bộ 2 chiều; tiền chỉ tính 1 lần ở đơn này.</> : 'Đơn xưởng nối với đơn này không còn.'}</p>
              : o.wo ? <p className="rounded-lg bg-ink-900 p-3 text-xs text-zinc-400">Đơn này chuyển sang xưởng theo cách cũ (trước khi có đồng bộ): tiền và doanh thu đang tính ở đơn xưởng, không đồng bộ với đơn này.</p> : null })()}

            {o.status === 'deposit' && (
              <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-amber-100">
                <p><b>Chờ khách chuyển cọc {formatVND(o.depositDue)}</b> (nội dung CK: <b className="select-all">{o.id} COC</b>). {timeLeft(o) ? `Còn ${timeLeft(o)}, quá hạn đơn tự hủy và hoàn tồn kho.` : 'Đã quá hạn – đơn sẽ tự hủy.'}</p>
                <p className="text-xs text-zinc-400">Kiểm tra tài khoản ngân hàng. Thấy tiền về thì bấm "Đã nhận cọc", đơn chuyển sang "Mới" để xử lý như bình thường.</p>
                <div className="flex flex-wrap gap-2"><button onClick={() => gotDeposit(o)} className={btn}>Đã nhận cọc {formatVND(o.depositDue)}</button><button onClick={() => confirm('Bỏ yêu cầu cọc, xử lý đơn luôn?') && gotDeposit(o, true)} className={btn2}>Bỏ qua cọc (khách quen)</button></div>
              </div>)}
            {o.status === 'cancelled' && o.cancelBy && (
              <div className="space-y-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-red-100">
                <p>Đơn {o.cancelBy === 'tự hủy' ? 'tự hủy vì quá hạn chưa cọc' : 'do khách tự hủy'} lúc {new Date(o.cancelledAt).toLocaleString('vi-VN')}{o.cancelReason && o.cancelBy !== 'tự hủy' ? ` – lý do: ${o.cancelReason}` : ''}. Tồn kho đã được cộng lại.</p>
                {o.refund?.state === 'pending' && <p className="flex flex-wrap items-center gap-2"><b>Cần hoàn cọc {formatVND(o.refund.amount)} cho khách</b> (hủy trước khi in).<button onClick={() => refundDone(o)} className={btn2}>Đã hoàn cọc</button></p>}
                {o.refund?.state === 'kept' && <p>Khách hủy khi đơn đã vào in: shop giữ cọc {formatVND(o.refund.amount)} theo chính sách.</p>}
                {o.refund?.state === 'done' && <p className="text-emerald-300">Đã hoàn cọc {formatVND(o.refund.amount)}.</p>}
              </div>)}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-zinc-400">Trạng thái đơn
                <select value={o.status} onChange={(e) => setStatus(o, e.target.value)} className={`${inp} mt-1`}>{['deposit', ...FLOW, 'cancelled'].map((k) => <option key={k} value={k}>{ORDER_STATUS[k][0]}</option>)}</select></label>
              <label className="text-zinc-400">Trạng thái thanh toán <span className="text-zinc-600">(tách riêng)</span>
                <select value={payStatusOf(o)} onChange={(e) => setPay(o, e.target.value)} className={`${inp} mt-1`}>{Object.entries(PAY_STATUS).filter(([k]) => k !== 'partial' || payStatusOf(o) === 'partial').map(([k, [l]]) => <option key={k} value={k} disabled={k === 'partial'}>{l}</option>)}</select></label>
            </div>
            <PayPanel key={o.id + paidOf(o) + (o.discount || 0) + o.total + (o.payments?.length || 0)} o={o} onPay={(p) => pay(o, p)} onDiscount={(v, n) => discount(o, v, n)} onEditPay={(i, a, d) => editPay(o, i, a, d)} />
            <ShipForm key={o.id + (o.shippedAt || '')} o={o} onSave={(d) => { patch(o.id, { ...d, shippedAt: Date.now(), history: hist(o, `Vận chuyển: ${d.shipProvider || '—'} · mã ${d.trackingCode || '—'}`) }); setMsg('Đã lưu thông tin vận chuyển – khách thấy ngay trong Tài khoản và Tra cứu đơn.') }} />
            {(() => { const c = orderCost(o, products, wset, stock); return c && <p className="rounded-lg bg-ink-900 p-3 text-xs text-zinc-400">Giá vốn ước tính (nhựa + máy + đóng gói){c.partial ? ', chỉ phần món có khai báo gram' : ''}: <b className="text-zinc-200">{formatVND(c.cost)}</b> · Lãi gộp ước tính (chưa tính ship): <b className={c.profit < 0 ? 'text-red-400' : 'text-emerald-400'}>{formatVND(c.profit)}</b>{c.profit < 0 && ' – đơn đang lỗ!'}{o.shipCost > 0 && <> · Ship: khách trả {formatVND(o.ship || 0)}, thực trả {formatVND(o.shipCost)} (<b className={o.shipCost > (o.ship || 0) ? 'text-red-400' : 'text-emerald-400'}>{o.shipCost > (o.ship || 0) ? 'lỗ' : 'dư'} {formatVND(Math.abs(o.shipCost - (o.ship || 0)))}</b>)</>}</p> })()}
            <details className="rounded-lg bg-ink-900 p-3">
              <summary className="cursor-pointer text-zinc-300">Tin nhắn mẫu gửi khách</summary>
              <div className="mt-3 space-y-3">{templates(o, st).map((t) => (
                <div key={t.label}><div className="mb-1 flex items-center gap-2"><b className="text-white">{t.label}</b><button onClick={() => copy(t.text)} className="flex items-center gap-1 text-xs text-neon"><Copy size={12} />Copy</button></div><p className="whitespace-pre-line rounded bg-ink-800 p-2 text-xs text-zinc-400">{t.text}</p></div>))}
                <a href={zaloLink(o.customer.phone)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-accent"><MessageCircle size={14} />Mở Zalo của khách ({o.customer.phone})</a></div>
            </details>
            {msg && <p className="rounded-lg bg-accent/10 p-3 text-accent">{msg}</p>}
            {o.deducted && <p className="text-xs text-zinc-500">Đã trừ nhựa: {o.deductLog?.map((l) => `${l.name} −${l.g}g`).join(', ')}</p>}
            {o.history?.length > 0 && <details className="text-xs text-zinc-500"><summary className="cursor-pointer">Lịch sử đơn ({o.history.length})</summary><ul className="mt-2 space-y-1">{[...o.history].reverse().map((h, k) => <li key={k}>{new Date(h.t).toLocaleString('vi-VN')} – {h.text}</li>)}</ul></details>}
            <div className="flex flex-wrap items-center gap-3">
              <button onClick={() => printSlips([o], st)} className={btn2}>In phiếu giao</button>
              <button onClick={() => printTickets([tk(o)], shop)} className={btn2}>In phiếu việc</button>
              <button disabled={o.wo} onClick={() => toWorkshop(o)} className={btn2}>{o.wo ? 'Đã chuyển sang xưởng' : 'Tạo đơn xưởng'}</button>
              <button onClick={() => removeOrder(o)} className={`${btn2} ml-auto text-red-400`}>Xóa đơn</button>
            </div>
          </div>
        </Modal>)}
    </div>
  )
}

/** Nhập thông tin vận chuyển để khách theo dõi: đơn vị, mã vận đơn, link tra cứu của đơn vị vận chuyển, ghi chú hiển thị cho khách */
function ShipForm({ o, onSave }) {
  const [st] = useStore('settings')
  const [f, setF] = useState({ shipProvider: o.shipProvider || 'SPX Express', trackingCode: o.trackingCode || '', trackingUrl: o.trackingUrl || '', shipNote: o.shipNote || '', shipCost: o.shipCost ?? '' })
  const [err, setErr] = useState(''), set = (k, v) => setF((c) => ({ ...c, [k]: v }))
  const save = () => {
    const url = f.trackingUrl.trim()
    if (url && !safeUrl(url)) return setErr('Link theo dõi phải bắt đầu bằng http:// hoặc https://')
    setErr(''); onSave({ shipCost: f.shipCost === '' ? 0 : Math.max(0, Math.round(+f.shipCost || 0)), shipProvider: f.shipProvider, trackingCode: f.trackingCode.trim(), trackingUrl: url ? safeUrl(url) : '', shipNote: f.shipNote.trim().slice(0, 300) })
  }
  return (
    <fieldset className="space-y-3 rounded-xl border border-white/10 p-3">
      <legend className="px-2 text-zinc-300">Vận chuyển (khách xem được)</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-zinc-400">Đơn vị vận chuyển<select value={f.shipProvider} onChange={(e) => set('shipProvider', e.target.value)} className={`${inp} mt-1`}>{carriersOf(st).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
        <label className="text-zinc-400">Mã vận đơn<input value={f.trackingCode} onChange={(e) => set('trackingCode', e.target.value)} className={`${inp} mt-1`} /></label>
        <label className="text-zinc-400 sm:col-span-2">Phí ship thực trả cho đơn vị vận chuyển (₫) – chỉ để tính lãi, khách không thấy<input type="number" min="0" step="1000" value={f.shipCost} onChange={(e) => set('shipCost', e.target.value)} className={`${inp} mt-1`} placeholder={`Khách trả ${formatVND(o.ship || 0)}`} /></label>
        <label className="text-zinc-400 sm:col-span-2">Link theo dõi đơn {autoTrackUrl(f.shipProvider, 'x') ? '(để trống = web tự tạo link theo mã vận đơn)' : '(dán link đơn vị vận chuyển gửi cho bạn)'}<input value={f.trackingUrl} onChange={(e) => set('trackingUrl', e.target.value)} placeholder={autoTrackUrl(f.shipProvider, f.trackingCode) || 'https://…'} className={`${inp} mt-1`} />
          {!f.trackingUrl.trim() && autoTrackUrl(f.shipProvider, f.trackingCode) && <span className="mt-1 block text-xs text-emerald-400">Khách sẽ bấm vào: <a href={autoTrackUrl(f.shipProvider, f.trackingCode)} target="_blank" rel="noopener noreferrer" className="underline">{autoTrackUrl(f.shipProvider, f.trackingCode)}</a></span>}</label>
        <label className="text-zinc-400 sm:col-span-2">Ghi chú cho khách (tùy chọn)<input value={f.shipNote} maxLength={300} onChange={(e) => set('shipNote', e.target.value)} placeholder="VD: Đã bàn giao cho GHN lúc 15:00, dự kiến giao 2–3 ngày" className={`${inp} mt-1`} /></label>
      </div>
      {err && <p className="text-red-400">{err}</p>}
      <div className="flex flex-wrap items-center gap-3"><button type="button" onClick={save} className={btn}>Lưu thông tin vận chuyển</button>
        {o.status !== 'shipping' && o.status !== 'done' && o.status !== 'cancelled' && <span className="text-xs text-zinc-500">Nhớ chuyển trạng thái đơn sang "Đang giao" nếu đã gửi hàng.</span>}</div>
    </fieldset>
  )
}

/** Thu tiền (cả đặt cọc / trả nhiều lần) và giảm giá cho đơn */
function PayPanel({ o, onPay, onDiscount, onEditPay }) {
  const [ed, setEd] = useState(null) // { i, amount, date } khoản thu đang sửa
  const due = dueOf(o), [f, setF] = useState({ amount: due || '', method: o.customer?.payment === 'bank' ? 'bank' : 'cash', note: '' }), [d, setD] = useState({ v: o.discount || '', note: o.discountNote || '' })
  return (
    <fieldset className="space-y-3 rounded-xl border border-white/10 p-3">
      <legend className="px-2 text-zinc-300">Thanh toán & giảm giá</legend>
      <div className="grid grid-cols-3 gap-2 text-center"><div className="rounded-lg bg-ink-900 p-2"><p className="text-[11px] text-zinc-500">Tổng đơn</p><b className="text-white">{formatVND(o.total)}</b></div><div className="rounded-lg bg-ink-900 p-2"><p className="text-[11px] text-zinc-500">Đã thu</p><b className="text-emerald-400">{formatVND(paidOf(o))}</b></div><div className="rounded-lg bg-ink-900 p-2"><p className="text-[11px] text-zinc-500">Còn lại</p><b className={due > 0 ? 'text-amber-300' : 'text-zinc-400'}>{formatVND(due)}</b></div></div>
      <div className="grid gap-2 sm:grid-cols-4">
        <label className="text-zinc-400 sm:col-span-1">Số tiền thu<input type="number" step="1000" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} className={`${inp} mt-1`} /></label>
        <label className="text-zinc-400">Hình thức<select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })} className={`${inp} mt-1`}>{PAY_METHODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="text-zinc-400">Ghi chú<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="VD: cọc 50%" className={`${inp} mt-1`} /></label>
        <button type="button" onClick={() => onPay(f)} className={`${btn} self-end`}>Ghi nhận thu</button>
      </div>
      <p className="text-[11px] text-zinc-500">Nhập số âm để ghi hoàn lại / chỉnh sai. Thu đủ thì đơn tự chuyển "Đã thanh toán", thu một phần là "Đã đặt cọc".</p>
      {o.payments?.length > 0 && <ul className="space-y-1 text-xs text-zinc-500">{o.payments.map((p, i) => ({ p, i })).reverse().map(({ p, i }) => (
        <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-1">{ed?.i === i ? <>
          <input type="number" step="1000" value={ed.amount} onChange={(e) => setEd({ ...ed, amount: e.target.value })} aria-label="Số tiền" className={`${inp} !w-32 !py-1 text-xs`} />
          <input type="date" value={ed.date} onChange={(e) => setEd({ ...ed, date: e.target.value })} aria-label="Ngày thu" className={`${inp} !w-40 !py-1 text-xs`} />
          <button type="button" onClick={() => { onEditPay(i, ed.amount, ed.date); setEd(null) }} className="text-emerald-400 hover:underline">Lưu</button><button type="button" onClick={() => setEd(null)} className="text-zinc-400 hover:underline">Thôi</button></>
          : <>{new Date(p.t).toLocaleString('vi-VN')} · <b className={p.amount < 0 ? 'text-red-300' : 'text-zinc-300'}>{p.amount > 0 ? '+' : ''}{formatVND(p.amount)}</b> · {methodLabel(p.method)}{p.note && ` · ${p.note}`}
            <button type="button" onClick={() => setEd({ i, amount: p.amount, date: dayKey(p.t) })} className="text-sky-300 hover:underline">Sửa</button><button type="button" onClick={() => onEditPay(i, null)} className="text-red-400 hover:underline">Xóa</button></>}</li>))}</ul>}
      <div className="grid gap-2 border-t border-white/10 pt-3 sm:grid-cols-4">
        <label className="text-zinc-400">Giảm giá (₫)<input type="number" min="0" step="1000" value={d.v} onChange={(e) => setD({ ...d, v: e.target.value })} className={`${inp} mt-1`} /></label>
        <label className="text-zinc-400 sm:col-span-2">Lý do<input value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} placeholder="VD: khách quen, đặt nhiều" className={`${inp} mt-1`} /></label>
        <button type="button" onClick={() => onDiscount(d.v, d.note)} className={`${btn2} self-end`}>Áp dụng giảm giá</button>
      </div>
    </fieldset>
  )
}

/** Sửa đơn: tên, số lượng, giá từng món; phí ship; giảm giá; ngày đơn (= ngày ghi doanh thu). Số lượng 0 = bỏ món. */
function EditOrder({ o, onSave, onCancel }) {
  const [f, setF] = useState(() => ({ items: o.items.map((i) => ({ ...i })), ship: o.ship || 0, discount: o.discount || 0, discountNote: o.discountNote || '', date: dayKey(o.createdAt) }))
  const setItem = (k, key, v) => setF((c) => ({ ...c, items: c.items.map((i, j) => (j === k ? { ...i, [key]: v } : i)) }))
  const sub = f.items.reduce((t, i) => t + Math.max(0, +i.qty || 0) * Math.max(0, +i.price || 0), 0), total = Math.max(0, sub + (+f.ship || 0) - (+f.discount || 0))
  return (
    <fieldset className="space-y-3 rounded-xl border border-sky-500/40 bg-sky-500/5 p-3">
      <legend className="px-2 text-sky-200">Sửa đơn</legend>
      <div className="space-y-2">{f.items.map((i, k) => (
        <div key={i.key || k} className="grid grid-cols-12 items-center gap-2">
          <input value={i.name} onChange={(e) => setItem(k, 'name', e.target.value)} aria-label="Tên món" className={`${inp} col-span-6`} />
          <label className="col-span-2 text-[11px] text-zinc-500">SL<input type="number" min="0" value={i.qty} onChange={(e) => setItem(k, 'qty', e.target.value)} className={inp} /></label>
          <label className="col-span-4 text-[11px] text-zinc-500">Giá / sp (₫)<input type="number" min="0" step="1000" value={i.price} onChange={(e) => setItem(k, 'price', e.target.value)} className={inp} /></label>
        </div>))}</div>
      <div className="grid gap-2 sm:grid-cols-4">
        <label className="text-zinc-400">Phí ship (₫)<input type="number" min="0" step="1000" value={f.ship} onChange={(e) => setF({ ...f, ship: e.target.value })} className={`${inp} mt-1`} /></label>
        <label className="text-zinc-400">Giảm giá (₫)<input type="number" min="0" step="1000" value={f.discount} onChange={(e) => setF({ ...f, discount: e.target.value })} className={`${inp} mt-1`} /></label>
        <label className="text-zinc-400">Lý do giảm<input value={f.discountNote} onChange={(e) => setF({ ...f, discountNote: e.target.value })} className={`${inp} mt-1`} /></label>
        <label className="text-zinc-400">Ngày đơn (ghi doanh thu)<input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} className={`${inp} mt-1`} /></label>
      </div>
      <p className="text-[11px] text-zinc-500">Số lượng 0 = bỏ món. Tồn kho sản phẩm tự trừ / cộng theo phần chênh lệch.{o.deducted && ' Đơn đã trừ nhựa: đổi số lượng không tự trừ thêm nhựa.'}{o.woId && ' Đơn xưởng nối với đơn này sẽ nhận giá mới.'}</p>
      <div className="flex flex-wrap items-center gap-3"><b className="text-white">Tổng mới: {formatVND(total)}</b>{total !== o.total && <span className="text-xs text-amber-300">(trước: {formatVND(o.total)})</span>}
        <button type="button" onClick={onCancel} className={`${btn2} ml-auto`}>Thôi</button><button type="button" onClick={() => onSave(f)} className={btn}>Lưu đơn</button></div>
    </fieldset>
  )
}
