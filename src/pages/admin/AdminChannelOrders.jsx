import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatVND as $ } from '../../data/products.js'
import { useStore } from '../../lib/store.js'
import { downloadCSV } from '../../lib/export.js'
import { inRange, dayKey, presetRange, revenueDay } from '../../lib/finance.js'
import { channelsOf, isChannelOrder } from '../../lib/channelOrders.js'
import { useOrderActions } from '../../lib/orderActions.js'
import { orderCost } from '../../lib/orderTools.js'
import { dueOf, paidOf } from '../../lib/receivables.js'
import DateRange from '../../components/DateRange.jsx'
import Rank from '../../components/Rank.jsx'
import { Badge, DataTable, ORDER_STATUS, Modal, PAY_STATUS, btn, btn2, inp, payStatusOf, td } from '../../components/ui.jsx'
import ManualOrder from './ManualOrder.jsx'
import { useWset } from './wui.jsx'

const SELECT_STATUSES = ['new', 'confirmed', 'preparing', 'printing', 'shipping', 'done', 'cancelled']
const PAGE = 20

/** Đơn ngoài web: đơn từ TikTok, mạng xã hội, bán trực tiếp. Doanh thu chỉ được ghi nhận khi đơn Hoàn thành (đã giao). */
export default function AdminChannelOrders() {
  const [orders] = useStore('orders'), [products] = useStore('products'), [ws] = useStore('ws'), [st] = useStore('settings'), wset = useWset()
  const act = useOrderActions()
  const [make, setMake] = useState(false), [msg, setMsg] = useState(''), [deliver, setDeliver] = useState(null)
  const [tab, setTab] = useState('active'), [src, setSrc] = useState(''), [range, setRange] = useState(['', '']), [q, setQ] = useState(''), [page, setPage] = useState(1)

  const mine = useMemo(() => orders.filter(isChannelOrder), [orders])
  const month = presetRange('month')
  const recognized = mine.filter((o) => o.status === 'done' && inRange(revenueDay(o), month[0], month[1]))
  const pending = mine.filter((o) => !['done', 'cancelled'].includes(o.status))
  const bySource = useMemo(() => { const m = {}; recognized.forEach((o) => { const k = o.source || 'Khác'; m[k] = (m[k] || 0) + o.total }); return Object.entries(m).map(([k, v]) => ({ k, v })).sort((a, b) => b.v - a.v) }, [mine])
  const kpi = { active: pending.length, shipping: mine.filter((o) => o.status === 'shipping').length, recN: recognized.length, rec: recognized.reduce((t, o) => t + o.total, 0), pend: pending.reduce((t, o) => t + o.total, 0), due: mine.reduce((t, o) => t + dueOf(o), 0) }
  const counts = { all: mine.length, active: pending.length, shipping: kpi.shipping, done: mine.filter((o) => o.status === 'done').length, cancelled: mine.filter((o) => o.status === 'cancelled').length }

  const list = useMemo(() => mine.filter((o) => (tab === 'all' || (tab === 'active' ? !['done', 'cancelled'].includes(o.status) : o.status === tab)) && (!src || o.source === src) && inRange(dayKey(o.createdAt), range[0], range[1])
    && (!q.trim() || `${o.id} ${o.customer?.name} ${o.customer?.phone} ${o.platformId || ''} ${(o.items || []).map((i) => i.name).join(' ')}`.toLowerCase().includes(q.trim().toLowerCase()))).sort((a, b) => b.createdAt - a.createdAt), [mine, tab, src, range, q])
  const pages = Math.max(1, Math.ceil(list.length / PAGE)), cur = Math.min(page, pages)

  const changeStatus = (o, to) => {
    if (to === o.status) return
    if (to === 'done') return setDeliver(o)
    if (to === 'cancelled' && !confirm(`Hủy đơn ${o.id} của ${o.customer.name}? Tồn kho sản phẩm sẽ được hoàn lại.`)) return
    setMsg(act.setStatus(o, to))
  }
  const confirmDeliver = (collect) => { const m = act.deliver(deliver, collect); setMsg(`Đã hoàn thành đơn ${deliver.id} – doanh thu ${$(deliver.total)} đã được ghi nhận.${m ? ` ${m}` : ''}`); setDeliver(null) }
  const exportCsv = () => downloadCsvRows()
  function downloadCsvRows() {
    downloadCSV('don-ngoai-web.csv', [['Mã', 'Ngày đặt', 'Kênh', 'Mã trên kênh', 'Khách', 'SĐT', 'Món', 'Tổng', 'Đã thu', 'Còn nợ', 'Phí sàn', 'Ship thực trả', 'Trạng thái', 'Ngày ghi nhận doanh thu'],
      ...list.map((o) => [o.id, new Date(o.createdAt).toLocaleDateString('vi-VN'), o.source, o.platformId || '', o.customer.name, o.customer.phone || '', (o.items || []).map((i) => `${i.name} x${i.qty}`).join('; '), o.total, paidOf(o), dueOf(o), o.platformFee || 0, o.shipCost || 0, ORDER_STATUS[o.status]?.[0], o.status === 'done' ? new Date(o.doneAt || o.createdAt).toLocaleDateString('vi-VN') : ''])])
  }
  const chip = (on) => `rounded-full px-3 py-1.5 text-xs ${on ? 'bg-accent font-semibold text-ink-950' : 'bg-white/10 text-zinc-300 hover:bg-white/20'}`

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3"><h1 className="mr-auto font-display text-3xl font-bold text-white">Đơn ngoài web</h1>
        <button onClick={exportCsv} className={btn2}>Xuất Excel (CSV)</button><button onClick={() => setMake(true)} className={btn}>+ Lên đơn mới</button></div>
      <p className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-sm text-sky-200">Lên đơn cho khách mua qua TikTok, Facebook, Zalo, Shopee hoặc trực tiếp – sản phẩm có sẵn hoặc chưa có trên web. <b>Doanh thu chỉ được tính vào báo cáo khi bạn bấm "Đã giao" (đơn chuyển sang Hoàn thành)</b>, theo ngày giao.</p>
      {msg && <p className="rounded-lg bg-accent/10 p-3 text-sm text-accent">{msg}</p>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[['Đơn đang xử lý', kpi.active, kpi.active ? 'text-accent' : 'text-white', `${kpi.shipping} đang giao`], ['Doanh thu đã ghi nhận tháng này', $(kpi.rec), 'text-emerald-400', `${kpi.recN} đơn đã giao`], ['Doanh thu chờ ghi nhận', $(kpi.pend), 'text-amber-300', 'đơn chưa giao xong'], ['Còn phải thu từ khách', $(kpi.due), kpi.due ? 'text-amber-300' : 'text-white', ''], ['Tổng số đơn ngoài web', mine.length, 'text-white', '']].map(([l, v, c, s]) => (
          <div key={l} className="rounded-xl border border-white/10 bg-ink-800 p-4"><p className="text-sm text-zinc-400">{l}</p><p className={`mt-1 font-display text-2xl font-bold ${c}`}>{v}</p>{s && <p className="text-[11px] text-zinc-500">{s}</p>}</div>))}
      </div>
      {bySource.length > 0 && <div className="rounded-2xl border border-white/10 bg-ink-800 p-5"><p className="mb-3 text-sm text-zinc-400">Doanh thu đã ghi nhận tháng này theo kênh</p><Rank rows={bySource} fmt={$} /></div>}

      <div className="space-y-3 rounded-2xl border border-white/10 bg-ink-800 p-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo trạng thái">{[['active', 'Đang xử lý'], ['shipping', 'Đang giao'], ['done', 'Đã giao'], ['cancelled', 'Đã hủy'], ['all', 'Tất cả']].map(([k, l]) => <button key={k} onClick={() => { setTab(k); setPage(1) }} className={chip(tab === k)}>{l} ({counts[k]})</button>)}</div>
        <DateRange value={range} onChange={(r) => { setRange(r); setPage(1) }} />
        <div className="flex flex-wrap gap-2"><select value={src} onChange={(e) => { setSrc(e.target.value); setPage(1) }} aria-label="Lọc theo kênh" className={`${inp} w-52`}><option value="">Mọi kênh</option>{[...new Set([...channelsOf(st), ...mine.map((o) => o.source)])].filter(Boolean).map((s) => <option key={s}>{s}</option>)}</select>
          <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} placeholder="Tìm khách, SĐT, mã đơn, món…" aria-label="Tìm đơn ngoài web" className={`${inp} w-64`} /></div>
      </div>

      <DataTable heads={['Đơn', 'Khách · kênh', 'Món', 'Tổng', 'Thanh toán', 'Trạng thái', 'Doanh thu', 'Lãi dự kiến', '']} empty="Chưa có đơn nào. Bấm “+ Lên đơn mới” để lên đơn đầu tiên.">
        {list.slice((cur - 1) * PAGE, cur * PAGE).map((o) => { const c = orderCost(o, products, wset, ws), profit = c ? o.total - c.cost - (o.platformFee || 0) - (o.shipCost || 0) : null, due = dueOf(o); return (
          <tr key={o.id}>
            <td className={`${td} font-medium text-white`}>{o.id}<small className="block font-normal text-zinc-500">{new Date(o.createdAt).toLocaleDateString('vi-VN')}</small></td>
            <td className={td}>{o.customer.name}<small className="block text-sky-300">{o.source}{o.platformId && ` · ${o.platformId}`}</small></td>
            <td className={`${td} max-w-48 truncate`} title={(o.items || []).map((i) => `${i.name} ×${i.qty}`).join(', ')}>{o.items?.[0]?.name}{o.items?.length > 1 && ` +${o.items.length - 1}`}<small className="block text-zinc-500">{(o.items || []).reduce((t, i) => t + i.qty, 0)} cái</small></td>
            <td className={td}>{$(o.total)}</td>
            <td className={td}><Badge map={PAY_STATUS} v={payStatusOf(o)} />{due > 0 && paidOf(o) > 0 && <small className="block text-amber-300">còn {$(due)}</small>}</td>
            <td className={td}><select value={o.status} onChange={(e) => changeStatus(o, e.target.value)} aria-label={`Trạng thái đơn ${o.id}`} className="rounded border border-white/10 bg-ink-900 px-2 py-1 text-xs text-white">{SELECT_STATUSES.map((k) => <option key={k} value={k}>{ORDER_STATUS[k][0]}</option>)}</select></td>
            <td className={td}>{o.status === 'done' ? <span className="text-emerald-400">✓ {new Date(o.doneAt || o.createdAt).toLocaleDateString('vi-VN')}</span> : o.status === 'cancelled' ? <span className="text-zinc-600">—</span> : <span className="text-amber-300">Chờ giao</span>}</td>
            <td className={`${td} ${profit != null && profit < 0 ? 'text-red-400' : ''}`}>{profit == null ? <span className="text-zinc-600">—</span> : $(profit)}</td>
            <td className={`${td} whitespace-nowrap text-right`}>{!['done', 'cancelled'].includes(o.status) && <button onClick={() => setDeliver(o)} className={`${btn} !px-3 !py-1.5 text-xs`}>Đã giao ✓</button>}<Link to={`/admin/orders?open=${o.id}`} className="ml-2 text-sm text-accent">Chi tiết</Link></td>
          </tr>) })}
      </DataTable>
      {pages > 1 && <div className="flex items-center justify-center gap-3 text-sm"><button disabled={cur <= 1} onClick={() => setPage(cur - 1)} className={btn2}>‹</button>Trang {cur}/{pages} ({list.length} đơn)<button disabled={cur >= pages} onClick={() => setPage(cur + 1)} className={btn2}>›</button></div>}
      <p className="text-xs text-zinc-500">Lãi dự kiến = tổng đơn − giá vốn (nhập khi lên đơn, hoặc tính theo số gram của sản phẩm) − phí sàn − ship thực trả. Chỉ hiện khi biết giá vốn. Đơn hủy sẽ hoàn lại tồn kho sản phẩm có sẵn trên web.</p>

      {make && <ManualOrder onClose={() => setMake(false)} onCreate={(n, extra) => { act.createOrder(n, extra); setMake(false); setMsg(n.status === 'done' ? `Đã tạo đơn ${n.id} và ghi nhận doanh thu ${$(n.total)}.` : `Đã tạo đơn ${n.id}. Doanh thu ${$(n.total)} sẽ được ghi nhận khi bạn bấm "Đã giao".`) }} />}
      {deliver && (
        <Modal title={`Giao xong đơn ${deliver.id}`} onClose={() => setDeliver(null)}>
          <div className="space-y-3 text-sm">
            <p className="text-zinc-300">{deliver.customer.name} · {deliver.source} · tổng <b className="text-white">{$(deliver.total)}</b>{dueOf(deliver) > 0 ? <> · còn thiếu <b className="text-amber-300">{$(dueOf(deliver))}</b></> : <> · <span className="text-emerald-400">đã thu đủ</span></>}</p>
            <p className="rounded-lg bg-ink-900 p-3 text-xs text-zinc-400">Khi xác nhận, đơn chuyển sang <b className="text-zinc-200">Hoàn thành</b> và doanh thu {$(deliver.total)} được ghi nhận vào hôm nay. Nhựa của món có khai báo số gram sẽ được trừ khỏi kho.</p>
            <div className="flex flex-wrap justify-end gap-2">
              <button onClick={() => setDeliver(null)} className={btn2}>Hủy</button>
              {dueOf(deliver) > 0 ? <><button onClick={() => confirmDeliver(false)} className={btn2}>Đã giao, chưa thu đủ (ghi công nợ)</button><button onClick={() => confirmDeliver(true)} className={btn}>Đã giao & thu đủ {$(dueOf(deliver))}</button></> : <button onClick={() => confirmDeliver(false)} className={btn}>Xác nhận đã giao</button>}
            </div>
          </div>
        </Modal>)}
    </div>
  )
}
