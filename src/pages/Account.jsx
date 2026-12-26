import { useEffect, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { Ban, Check, ChevronDown, Coins, Heart, LayoutDashboard, LogOut, MapPin, Package, Pencil, Plus, RotateCcw, Search, Shield, Star, Trash2, Truck, UserRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useCart } from '../context/CartContext.jsx'
import { useWish } from '../context/WishlistContext.jsx'
import { formatVND } from '../data/products.js'
import { useStore } from '../lib/store.js'
import { useTitle } from '../lib/seo.js'
import { variantsOf } from '../lib/product.js'
import { GENDERS, LABELS, MAX_ADDR, addrsOf, completeness, infoOf, initials, okPhone, removeAddr, setDefAddr, upsertAddr } from '../lib/profile.js'
import { Badge, Field, Modal, ORDER_STATUS, PAY_STATUS, REQ_STATUS, Thumb, btn, btn2, inp, payStatusOf } from '../components/ui.jsx'
import { ShipBox, Steps } from '../components/OrderTracking.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { dueOf, paidOf } from '../lib/receivables.js'
import { CANCEL_REASONS, REFUNDABLE, canCancel, cancelMyOrder, expireDeposits } from '../lib/deposit.js'
import DepositBox from '../components/DepositBox.jsx'
import { noteText } from '../lib/product.js'
import { canEditNotes, notableItems, saveMyNotes } from '../lib/orderNotes.js'
import { pointsLog, useLoyalty } from '../lib/loyalty.js'
import CopyBtn from '../components/CopyBtn.jsx'
import AddressInput from '../components/AddressInput.jsx'
import { addrErr, parseAddr, zoneFor } from '../lib/addr.js'
import { copyText } from '../lib/clipboard.js'

const TABS = [['overview', 'Tổng quan', LayoutDashboard], ['orders', 'Đơn hàng', Package], ['address', 'Sổ địa chỉ', MapPin], ['profile', 'Hồ sơ', UserRound], ['wish', 'Yêu thích', Heart], ['points', 'Điểm thưởng', Coins], ['security', 'Bảo mật', Shield]]
const ACTIVE = ['deposit', 'new', 'confirmed', 'preparing', 'printing', 'finishing']
const FILTERS = [['all', 'Tất cả', () => true], ['deposit', 'Chờ cọc', (o) => o.status === 'deposit'], ['active', 'Đang xử lý', (o) => ACTIVE.includes(o.status)], ['shipping', 'Đang giao', (o) => o.status === 'shipping'], ['done', 'Hoàn thành', (o) => o.status === 'done'], ['cancelled', 'Đã hủy', (o) => o.status === 'cancelled']]
const card = 'rounded-2xl border border-white/10 bg-ink-800 p-5'
const fmtDate = (t) => (t ? new Date(t).toLocaleDateString('vi-VN') : '')

/** Trang "Tài khoản của tôi": tổng quan, đơn hàng, sổ địa chỉ, hồ sơ, yêu thích, bảo mật */
export default function Account() {
  useTitle('Tài khoản của tôi', '', { noindex: true })
  const { user, logout, ready } = useAuth()
  const [orders] = useStore('orders'), [reqs] = useStore('requests'), [products] = useStore('products'), [st] = useStore('settings')
  const wish = useWish(), [sp, setSp] = useSearchParams()
  const tab = TABS.some((t) => t[0] === sp.get('tab')) ? sp.get('tab') : 'overview'
  const go = (t) => { setSp(t === 'overview' ? {} : { tab: t }); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  useEffect(() => { if (user) expireDeposits().catch(() => {}) }, [user?.id]) // đơn quá hạn cọc → tự hủy
  if (!ready) return null
  if (!user) return <Navigate to="/login" replace />
  const mine = orders.filter((o) => o.userId === user.id).sort((a, b) => b.createdAt - a.createdAt), myReqs = reqs.filter((r) => r.userId === user.id)
  const ctx = { user, mine, myReqs, products, st, wish, go }
  const isStaff = user.role === 'admin' || user.role === 'staff'
  return (
    <div className="mx-auto max-w-site px-5 py-10">
      <div className="grid gap-6 lg:grid-cols-[17rem_1fr]">
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className={`${card} flex items-center gap-4 lg:block`}>
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-accent font-display text-xl font-bold text-onaccent lg:h-16 lg:w-16">{initials(user.name || user.email)}</div>
            <div className="min-w-0 lg:mt-3">
              <p className="truncate font-display text-lg font-bold text-white">{user.name || 'Khách hàng'}</p>
              <p className="truncate text-sm text-zinc-500">{user.email}</p>
              {(user.createdAt || user.created_at) && <p className="mt-1 text-xs text-zinc-500">Thành viên từ {fmtDate(user.createdAt || user.created_at)}</p>}
            </div>
          </div>
          <nav aria-label="Mục tài khoản" className="-mx-5 flex gap-1 overflow-x-auto px-5 pb-1 lg:mx-0 lg:block lg:space-y-1 lg:overflow-visible lg:rounded-2xl lg:border lg:border-white/10 lg:bg-ink-800 lg:p-2">
            {TABS.map(([id, label, Icon]) => {
              const n = id === 'orders' ? mine.length : id === 'wish' ? wish.ids.length : id === 'address' ? addrsOf(user).length : 0
              return (
                <button key={id} onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined}
                  className={`flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition lg:w-full ${tab === id ? 'bg-accent/15 text-accent' : 'text-zinc-300 hover:bg-white/5 hover:text-white'}`}>
                  <Icon size={18} />{label}{n > 0 && <span className={`ml-auto rounded-full px-2 py-0.5 text-[11px] ${tab === id ? 'bg-accent/20' : 'bg-white/10 text-zinc-400'}`}>{n}</span>}
                </button>
              )
            })}
            <div className="hidden border-t border-white/10 pt-1 lg:mt-1 lg:block">
              {isStaff && <Link to="/admin" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-300 hover:bg-white/5 hover:text-white"><LayoutDashboard size={18} />Trang quản trị</Link>}
              <button onClick={logout} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-300 hover:bg-red-500/10 hover:text-red-300"><LogOut size={18} />Đăng xuất</button>
            </div>
          </nav>
          <div className="flex gap-2 lg:hidden">{isStaff && <Link to="/admin" className={`${btn2} flex-1 text-center`}>Trang quản trị</Link>}<button onClick={logout} className={`${btn2} flex-1`}>Đăng xuất</button></div>
        </aside>
        <section className="min-w-0">
          {tab === 'overview' && <Overview {...ctx} />}
          {tab === 'orders' && <Orders {...ctx} />}
          {tab === 'address' && <Addresses {...ctx} />}
          {tab === 'profile' && <Profile {...ctx} />}
          {tab === 'wish' && <Wish {...ctx} />}
          {tab === 'points' && <Points {...ctx} />}
          {tab === 'security' && <Security {...ctx} />}
        </section>
      </div>
    </div>
  )
}

const Head = ({ title, sub, children }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="font-display text-2xl font-bold text-white md:text-3xl">{title}</h1>{sub && <p className="mt-1 text-sm text-zinc-400">{sub}</p>}</div>{children}
  </div>
)
const Msg = ({ m }) => (m ? <p role="status" className={`rounded-lg px-3 py-2 text-sm ${m.ok ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>{m.text}</p> : null)

/* ---------- Tổng quan ---------- */
function Overview({ user, mine, wish, go }) {
  const spent = mine.filter((o) => o.status !== 'cancelled' && o.status !== 'deposit').reduce((s, o) => s + (+o.total || 0), 0)
  const running = mine.filter((o) => ACTIVE.includes(o.status) || o.status === 'shipping'), cur = running[0]
  const { items, pct } = completeness(user), addr = addrsOf(user)[0]
  const hour = new Date().getHours(), hi = hour < 11 ? 'Chào buổi sáng' : hour < 14 ? 'Chào buổi trưa' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối'
  const stats = [['Tổng đơn hàng', mine.length, 'orders', Package], ['Đang xử lý / giao', running.length, 'orders', Truck], ['Đã mua', formatVND(spent), 'orders', Star], ['Yêu thích', wish.ids.length, 'wish', Heart]]
  return (
    <div className="space-y-5">
      <Head title={`${hi}, ${(user.name || '').trim().split(/\s+/).pop() || 'bạn'}!`} sub="Theo dõi đơn hàng, quản lý địa chỉ nhận hàng và thông tin cá nhân của bạn." />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map(([l, v, t, Icon]) => (
          <button key={l} onClick={() => go(t)} className={`${card} text-left transition hover:border-accent/40`}>
            <Icon size={18} className="text-accent" /><p className="mt-3 font-display text-2xl font-bold text-white">{v}</p><p className="text-sm text-zinc-500">{l}</p>
          </button>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-5">
        <div className={`${card} xl:col-span-3`}>
          <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold text-white">Đơn đang thực hiện</h2>{mine.length > 0 && <button onClick={() => go('orders')} className="text-sm text-accent hover:underline">Tất cả đơn →</button>}</div>
          {cur ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><div><b className="text-white">{cur.id}</b><p className="text-xs text-zinc-500">{new Date(cur.createdAt).toLocaleString('vi-VN')} · {cur.items.length} món</p></div><div className="flex items-center gap-2"><Badge map={ORDER_STATUS} v={cur.status} /><b className="text-accent">{formatVND(cur.total)}</b></div></div>
              <Steps o={cur} />
              <DepositBox o={cur} compact />
              <ShipBox o={cur} />
              {running.length > 1 && <p className="text-sm text-zinc-500">Bạn còn {running.length - 1} đơn khác đang xử lý.</p>}
            </div>
          ) : <div className="py-6 text-center text-sm text-zinc-500">Không có đơn nào đang thực hiện.<br /><Link to="/shop" className="mt-3 inline-block text-accent hover:underline">Khám phá sản phẩm →</Link></div>}
        </div>
        <div className="space-y-5 xl:col-span-2">
          <div className={card}>
            <div className="flex items-center justify-between"><h2 className="font-semibold text-white">Hồ sơ của bạn</h2><span className="text-sm font-semibold text-accent">{pct}%</span></div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} /></div>
            <ul className="mt-4 space-y-2 text-sm">{items.map(([l, ok, t]) => <li key={l} className="flex items-center gap-2">{ok ? <Check size={16} className="text-emerald-400" /> : <i className="h-4 w-4 rounded-full border border-white/25" />}<span className={ok ? 'text-zinc-400' : 'text-zinc-200'}>{l}</span>{!ok && <button onClick={() => go(t)} className="ml-auto text-xs text-accent hover:underline">Bổ sung</button>}</li>)}</ul>
          </div>
          <div className={card}>
            <div className="flex items-center justify-between"><h2 className="font-semibold text-white">Địa chỉ mặc định</h2><button onClick={() => go('address')} className="text-sm text-accent hover:underline">{addr ? 'Quản lý' : 'Thêm'}</button></div>
            {addr ? <div className="mt-3 text-sm"><p className="text-white">{addr.name} · {addr.phone}</p><p className="mt-1 text-zinc-400">{addr.address}</p></div> : <p className="mt-3 text-sm text-zinc-500">Lưu địa chỉ để lần sau đặt hàng không phải gõ lại.</p>}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------- Đơn hàng ---------- */
function Orders({ mine, myReqs, products }) {
  const [open, setOpen] = useState(null), [flt, setFlt] = useState('all'), [q, setQ] = useState(''), [note, setNote] = useState(null), [cx, setCx] = useState(null), [ne, setNe] = useState(null)
  const { addItem } = useCart()
  const test = FILTERS.find((f) => f[0] === flt)[2]
  const list = mine.filter(test).filter((o) => !q.trim() || o.id.toLowerCase().includes(q.trim().toLowerCase()) || o.items.some((i) => i.name.toLowerCase().includes(q.trim().toLowerCase())))
  const prodOf = (i) => products.find((p) => p.id === i.id)
  const rebuy = (o) => {
    let ok = 0, miss = 0
    o.items.forEach((i) => {
      const p = prodOf(i), v = p && i.variant ? variantsOf(p).find((x) => x.id === i.variant) : null
      const stock = v ? +v.stock : p?.stock
      if (!p || !p.active || (i.variant && !v) || !(stock > 0)) { miss++; return }
      addItem(p, p.noColor ? '' : i.color || '', Math.min(i.qty, stock), v, i.notes || []); ok++
    })
    setNote({ id: o.id, text: ok ? `Đã thêm ${ok} món vào giỏ${miss ? `, ${miss} món đã hết hàng hoặc ngừng bán` : ''}.` : 'Các món trong đơn này hiện đã hết hàng hoặc ngừng bán.' })
  }
  return (
    <div>
      <Head title="Đơn hàng của tôi" sub="Bấm vào đơn để xem tiến độ, vận chuyển và thanh toán." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {FILTERS.map(([id, l, f]) => { const n = mine.filter(f).length; return <button key={id} onClick={() => setFlt(id)} className={`rounded-full px-3.5 py-1.5 text-sm transition ${flt === id ? 'bg-accent text-onaccent' : 'bg-white/5 text-zinc-300 hover:bg-white/10'}`}>{l}{n > 0 && <span className="ml-1.5 opacity-70">{n}</span>}</button> })}
        <label className="relative ml-auto w-full sm:w-64"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã đơn, tên sản phẩm" className={`${inp} pl-9`} /></label>
      </div>
      <div className="space-y-3">
        {list.map((o) => {
          const on = open === o.id
          return (
            <div key={o.id} className={`rounded-2xl border bg-ink-800 transition ${on ? 'border-accent/60' : 'border-white/10'}`}>
              <button onClick={() => setOpen(on ? null : o.id)} aria-expanded={on} className="flex w-full items-center gap-4 p-4 text-left">
                <div className="flex shrink-0 -space-x-3">{o.items.slice(0, 3).map((i, k) => { const p = prodOf(i); return <Thumb key={k} p={{ name: i.name, hue: p?.hue || i.hue, image: p?.images?.[0] || p?.image }} className="h-12 w-12 rounded-lg border-2 border-ink-800" /> })}</div>
                <div className="min-w-0 flex-1"><b className="text-white">{o.id}</b><p className="truncate text-xs text-zinc-500">{new Date(o.createdAt).toLocaleString('vi-VN')} · {o.items.map((i) => i.name).join(', ')}</p>
                  {o.trackingCode && o.status !== 'done' && <p className="mt-1 text-xs text-accent">Đã có mã vận đơn – bấm để theo dõi</p>}</div>
                <div className="shrink-0 text-right"><Badge map={ORDER_STATUS} v={o.status} /><p className="mt-1 text-sm font-semibold text-accent">{formatVND(o.total)}</p></div>
                <ChevronDown size={18} className={`hidden shrink-0 text-zinc-500 transition sm:block ${on ? 'rotate-180' : ''}`} />
              </button>
              {on && (
                <div className="space-y-4 border-t border-white/10 p-4 text-sm">
                  {o.status !== 'cancelled' && <Steps o={o} />}
                  <DepositBox o={o} compact />
                  {o.status === 'cancelled' && <p className="rounded-xl bg-red-500/10 p-3 text-red-200">Đơn đã hủy{o.cancelledAt ? ` lúc ${new Date(o.cancelledAt).toLocaleString('vi-VN')}` : ''}{o.cancelBy === 'tự hủy' ? ' vì quá hạn chưa chuyển cọc' : o.cancelBy === 'khách tự hủy' ? ' theo yêu cầu của bạn' : ''}.
                    {o.refund?.state === 'pending' && <> Shop sẽ hoàn lại tiền cọc <b>{formatVND(o.refund.amount)}</b> cho bạn.</>}{o.refund?.state === 'done' && <> Đã hoàn lại {formatVND(o.refund.amount)}.</>}{o.refund?.state === 'kept' && <> Đơn đã vào in nên tiền cọc {formatVND(o.refund.amount)} không được hoàn.</>}</p>}
                  <ShipBox o={o} />
                  <ul className="divide-y divide-white/5 rounded-xl border border-white/10">{o.items.map((i, k) => <li key={k} className="flex justify-between gap-3 px-3 py-2"><span className="text-zinc-300">{i.name}{i.color ? ` (${i.color})` : ''} × {i.qty}{noteText(i) && <span className="mt-0.5 block text-xs text-accent">✎ {noteText(i)}</span>}</span><span>{formatVND(i.price * i.qty)}</span></li>)}
                    <li className="flex justify-between gap-3 px-3 py-2 text-zinc-500"><span>Phí giao hàng</span><span>{o.ship ? formatVND(o.ship) : 'Miễn phí'}</span></li>
                    {o.giftFee > 0 && <li className="flex justify-between gap-3 px-3 py-2 text-zinc-500"><span>Gói quà + thiệp{o.gift?.msg && <span className="block text-xs text-zinc-400">“{o.gift.msg}”</span>}</span><span>{formatVND(o.giftFee)}</span></li>}
                    {o.discount > 0 && <li className="flex justify-between gap-3 px-3 py-2 text-emerald-400"><span>Giảm giá{o.promos?.length ? ` (${o.promos.map((x) => x.code).join(', ')})` : ''}</span><span>−{formatVND(o.discount)}</span></li>}
                    <li className="flex justify-between gap-3 px-3 py-2 font-semibold text-white"><span>Tổng</span><span className="text-accent">{formatVND(o.total)}</span></li></ul>
                  <p className="flex flex-wrap items-center gap-2 text-zinc-500">Thanh toán: <Badge map={PAY_STATUS} v={payStatusOf(o)} />{paidOf(o) > 0 && dueOf(o) > 0 && <span className="text-zinc-300">đã trả {formatVND(paidOf(o))}, còn {formatVND(dueOf(o))}</span>}</p>
                  <p className="text-zinc-500">Giao đến: <span className="text-zinc-300">{o.customer?.name} · {o.customer?.phone} · {o.customer?.address}</span></p>
                  {note?.id === o.id && <p role="status" className="rounded-lg bg-accent/10 px-3 py-2 text-accent">{note.text}</p>}
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => rebuy(o)} className={`${btn} inline-flex items-center gap-2`}><RotateCcw size={16} />Mua lại</button>
                    {o.status === 'done' && <Link to={`/danh-gia/${o.id}`} className={`${btn2} inline-flex items-center gap-2`}><Star size={16} />{o.reviewed?.length ? 'Đánh giá thêm' : 'Đánh giá sản phẩm'}</Link>}
                    <Link to={`/order/${o.id}`} className={btn2}>Trang đơn hàng / mã QR</Link>
                    {canEditNotes(o, products) && <button onClick={() => setNe(o)} className={`${btn2} inline-flex items-center gap-2`}><Pencil size={16} />Sửa ghi chú in</button>}
                    {canCancel(o) && <button onClick={() => setCx(o)} className="ml-auto inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-red-300 hover:bg-red-500/10"><Ban size={16} />Hủy đơn</button>}
                  </div>
                </div>)}
            </div>
          )
        })}
        {list.length === 0 && <div className={`${card} py-12 text-center text-zinc-500`}>{mine.length ? 'Không có đơn nào khớp bộ lọc.' : <>Bạn chưa có đơn hàng nào. <Link to="/shop" className="text-accent hover:underline">Mua sắm ngay</Link></>}</div>}
      </div>
      {ne && <NotesDialog o={ne} products={products} onClose={() => setNe(null)} onDone={() => { setNe(null); setNote({ id: ne.id, text: 'Đã lưu ghi chú mới.' }) }} />}
      {cx && <CancelDialog o={cx} onClose={() => setCx(null)} onDone={(t) => { setCx(null); setNote({ id: cx.id, text: t }) }} />}
      {myReqs.length > 0 && <>
        <h2 className="mb-3 mt-10 text-lg font-semibold text-white">Yêu cầu in theo yêu cầu</h2>
        <div className="space-y-3">{myReqs.map((r) => (
          <div key={r.id} className="flex items-center justify-between rounded-2xl border border-white/10 bg-ink-800 p-4">
            <div><b className="text-white">{r.id}</b> <span className="text-sm text-zinc-500">{r.fileName}</span>{r.adminNote && <p className="text-xs text-zinc-400">Ghi chú: {r.adminNote}</p>}</div>
            <div className="text-right"><Badge map={REQ_STATUS} v={r.status} /><p className="mt-1 text-sm text-accent">{formatVND(r.quote ?? r.estimate)}{r.quote == null && ' (ước tính)'}</p></div>
          </div>))}</div>
      </>}
    </div>
  )
}

/** Khách sửa ghi chú in (tên cần in…) khi đơn chưa được xác nhận */
function NotesDialog({ o, products, onClose, onDone }) {
  const rows = notableItems(o, products)
  const valOf = (i, label) => i.notes?.find((n) => n.label === label)?.value || ''
  const [v, setV] = useState(() => Object.fromEntries(rows.map(({ i, k, fields }) => [k, Object.fromEntries((fields.length ? fields : i.notes.map((n) => ({ label: n.label }))).map((f) => [f.label, valOf(i, f.label)]))])))
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const submit = async () => {
    for (const { i, k, fields } of rows) for (const f of fields) if (f.req && !(v[k][f.label] || '').trim()) return setErr(`Vui lòng nhập "${f.label}" cho ${i.name}`)
    const list = o.items.map((i, k) => (v[k] ? Object.entries(v[k]).map(([label, value]) => ({ label, value: String(value).trim() })).filter((n) => n.value) : i.notes || []))
    setBusy(true); setErr('')
    try { await saveMyNotes(o, list); onDone() } catch (e) { setErr(e.message); setBusy(false) }
  }
  return (
    <Modal title="Sửa ghi chú in" onClose={onClose}>
      <div className="space-y-4 text-sm">
        <p className="text-zinc-400">Bạn sửa được tới khi shop xác nhận đơn. Shop in đúng chữ bạn nhập, nhớ kiểm tra chính tả và dấu.</p>
        {rows.map(({ i, k, fields }) => (
          <fieldset key={k} className="space-y-2 rounded-xl border border-white/10 p-3"><legend className="px-1 font-medium text-white">{i.name}{i.color ? ` (${i.color})` : ''} × {i.qty}</legend>
            {(fields.length ? fields : i.notes.map((n) => ({ label: n.label, max: 200 }))).map((f) => { const val = v[k][f.label] || ''; return (
              <label key={f.label} className="block text-zinc-400"><span className="mb-1 flex justify-between"><span>{f.label}{f.req && <b className="text-accent"> *</b>}</span><span className="text-zinc-500">{val.length}/{f.max}</span></span>
                <input value={val} maxLength={f.max} placeholder={f.ph || ''} onChange={(e) => setV({ ...v, [k]: { ...v[k], [f.label]: e.target.value } })} className={inp} /></label>) })}
          </fieldset>))}
        {err && <p className="text-red-400">{err}</p>}
        <div className="flex justify-end gap-2"><button onClick={onClose} className={btn2}>Hủy</button><button disabled={busy} onClick={submit} className={btn}>{busy ? 'Đang lưu…' : 'Lưu ghi chú'}</button></div>
      </div>
    </Modal>
  )
}

/** Hộp xác nhận hủy đơn: chọn lý do, báo trước chuyện tiền cọc */
function CancelDialog({ o, onClose, onDone }) {
  const [why, setWhy] = useState(CANCEL_REASONS[0]), [other, setOther] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const paid = paidOf(o), keep = paid > 0 && !REFUNDABLE.includes(o.status)
  const submit = async () => {
    setBusy(true); setErr('')
    try { await cancelMyOrder(o, why === 'Khác' ? other.trim() || 'Khác' : why); onDone(paid > 0 && !keep ? `Đã hủy đơn. Shop sẽ hoàn lại ${formatVND(paid)} cho bạn.` : 'Đã hủy đơn.') } catch (e) { setErr(e.message); setBusy(false) }
  }
  return (
    <Modal title={`Hủy đơn ${o.id}?`} onClose={onClose}>
      <div className="space-y-4 text-sm">
        {paid > 0 && (keep
          ? <p className="rounded-lg bg-red-500/10 p-3 text-red-200">Đơn đã vào in / hoàn thiện nên <b>tiền cọc {formatVND(paid)} sẽ không được hoàn lại</b>.</p>
          : <p className="rounded-lg bg-emerald-500/10 p-3 text-emerald-200">Đơn chưa vào in: shop sẽ <b>hoàn lại {formatVND(paid)}</b> bạn đã chuyển.</p>)}
        <fieldset className="space-y-2"><legend className="mb-2 text-zinc-400">Lý do hủy</legend>
          {[...CANCEL_REASONS, 'Khác'].map((r) => <label key={r} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-2.5 ${why === r ? 'border-accent bg-accent/10' : 'border-white/10'}`}><input type="radio" name="why" checked={why === r} onChange={() => setWhy(r)} className="accent-orange-500" />{r}</label>)}
        </fieldset>
        {why === 'Khác' && <textarea rows={2} maxLength={200} value={other} onChange={(e) => setOther(e.target.value)} placeholder="Lý do của bạn" className={inp} />}
        {err && <p className="text-red-400">{err}</p>}
        <div className="flex justify-end gap-2"><button onClick={onClose} className={btn2}>Giữ đơn</button><button disabled={busy} onClick={submit} className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-paper hover:bg-red-500 disabled:opacity-50">{busy ? 'Đang hủy…' : 'Xác nhận hủy'}</button></div>
      </div>
    </Modal>
  )
}

/* ---------- Sổ địa chỉ ---------- */
function Addresses({ user, st }) {
  const { saveProfile } = useAuth(), list = addrsOf(user), zones = st.shipZones || []
  const [ed, setEd] = useState(null), [msg, setMsg] = useState(null), [busy, setBusy] = useState(false)
  const save = async (next, text) => { setBusy(true); try { await saveProfile({ addresses: next }); setMsg({ ok: true, text }); return true } catch (e) { setMsg({ ok: false, text: e.message }); return false } finally { setBusy(false) } }
  const del = (a) => confirm(`Xóa địa chỉ "${a.label || a.address}"?`) && save(removeAddr(list, a.id), 'Đã xóa địa chỉ.')
  return (
    <div>
      <Head title="Sổ địa chỉ" sub={`Lưu tối đa ${MAX_ADDR} địa chỉ. Địa chỉ mặc định được điền sẵn khi thanh toán.`}>
        <button disabled={list.length >= MAX_ADDR} onClick={() => setEd({ label: LABELS[0], name: user.name || '', phone: user.phone || '', address: '', zone: zones[0]?.id || '', def: list.length === 0 })} className={`${btn} inline-flex items-center gap-2`}><Plus size={16} />Thêm địa chỉ</button>
      </Head>
      <div className="mb-4"><Msg m={msg} /></div>
      <div className="grid gap-4 md:grid-cols-2">
        {list.map((a) => (
          <div key={a.id} className={`${card} flex flex-col ${a.def ? 'border-accent/50' : ''}`}>
            <div className="flex items-center gap-2"><MapPin size={16} className="text-accent" /><b className="text-white">{a.label || 'Địa chỉ'}</b>{a.def && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent">Mặc định</span>}</div>
            <p className="mt-3 text-sm text-white">{a.name} · {a.phone}</p>
            <p className="mt-1 flex-1 text-sm text-zinc-400">{a.address}</p>
            {a.zone && zones.find((z) => z.id === a.zone) && <p className="mt-1 text-xs text-zinc-500">Khu vực: {zones.find((z) => z.id === a.zone).name}</p>}
            <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-3 text-sm">
              <button onClick={() => setEd(a)} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-zinc-300 hover:bg-white/5 hover:text-white"><Pencil size={14} />Sửa</button>
              {!a.def && <button disabled={busy} onClick={() => save(setDefAddr(list, a.id), 'Đã đặt làm địa chỉ mặc định.')} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-zinc-300 hover:bg-white/5 hover:text-white"><Check size={14} />Đặt mặc định</button>}
              <button disabled={busy} onClick={() => del(a)} className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-red-300 hover:bg-red-500/10"><Trash2 size={14} />Xóa</button>
            </div>
          </div>
        ))}
        {list.length === 0 && <div className={`${card} py-12 text-center text-zinc-500 md:col-span-2`}><MapPin className="mx-auto mb-3 text-zinc-600" size={32} />Chưa có địa chỉ nào. Thêm địa chỉ để thanh toán nhanh hơn.</div>}
      </div>
      {ed && <AddrForm a={ed} zones={zones} busy={busy} onClose={() => setEd(null)} onSave={async (a) => { if (await save(upsertAddr(list, a), a.id ? 'Đã cập nhật địa chỉ.' : 'Đã thêm địa chỉ mới.')) setEd(null) }} />}
    </div>
  )
}

function AddrForm({ a, zones, busy, onClose, onSave }) {
  const [f, setF] = useState(a), [err, setErr] = useState('')
  const set = (k) => (e) => { const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value; setF((c) => ({ ...c, [k]: v })) }
  const submit = (e) => {
    e.preventDefault()
    if (!f.name.trim()) return setErr('Vui lòng nhập tên người nhận')
    if (!okPhone(f.phone)) return setErr('Số điện thoại không hợp lệ (10 số, bắt đầu bằng 0)')
    if (addrErr(f.address)) return setErr(addrErr(f.address))
    onSave({ ...f, name: f.name.trim(), phone: f.phone.trim(), address: f.address.trim() })
  }
  return (
    <Modal title={a.id ? 'Sửa địa chỉ' : 'Thêm địa chỉ mới'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div className="flex flex-wrap gap-2">{LABELS.map((l) => <button type="button" key={l} onClick={() => setF((c) => ({ ...c, label: l }))} className={`rounded-full px-3 py-1.5 text-sm ${f.label === l ? 'bg-accent text-onaccent' : 'bg-white/5 text-zinc-300 hover:bg-white/10'}`}>{l}</button>)}</div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tên người nhận"><input autoFocus value={f.name} onChange={set('name')} className={inp} /></Field>
          <Field label="Số điện thoại"><input value={f.phone} onChange={set('phone')} inputMode="tel" className={inp} /></Field>
        </div>
        <Field label="Địa chỉ"><AddressInput value={f.address} onChange={(v) => setF((c) => { const p = parseAddr(v).prov, z = p !== parseAddr(c.address).prov && zoneFor(zones, p); return { ...c, address: v, ...(z && { zone: z }) } })} /></Field>
        {zones.length > 0 && <Field label="Khu vực giao hàng"><select value={f.zone || ''} onChange={set('zone')} className={inp}>{zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}</select></Field>}
        <label className="flex items-center gap-2 text-sm text-zinc-300"><input type="checkbox" checked={!!f.def} onChange={set('def')} className="accent-orange-500" />Đặt làm địa chỉ mặc định</label>
        {err && <p className="text-sm text-red-400">{err}</p>}
        <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={onClose} className={btn2}>Hủy</button><button disabled={busy} className={btn}>{busy ? 'Đang lưu…' : 'Lưu địa chỉ'}</button></div>
      </form>
    </Modal>
  )
}

/* ---------- Hồ sơ ---------- */
function Profile({ user }) {
  const { saveProfile } = useAuth(), info = infoOf(user)
  const init = () => ({ name: user.name || '', phone: user.phone || '', birthday: info.birthday || '', gender: info.gender || '' })
  const [f, setF] = useState(init), [msg, setMsg] = useState(null), [busy, setBusy] = useState(false)
  useEffect(() => { setF(init()) }, [user.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const today = new Date().toISOString().slice(0, 10)
  const submit = async (e) => {
    e.preventDefault(); setMsg(null)
    if (!f.name.trim()) return setMsg({ ok: false, text: 'Vui lòng nhập họ tên' })
    if (f.phone.trim() && !okPhone(f.phone)) return setMsg({ ok: false, text: 'Số điện thoại không hợp lệ (10 số, bắt đầu bằng 0)' })
    if (f.birthday && f.birthday > today) return setMsg({ ok: false, text: 'Ngày sinh không hợp lệ' })
    setBusy(true)
    try { await saveProfile({ name: f.name, phone: f.phone, info: { ...info, birthday: f.birthday, gender: f.gender } }); setMsg({ ok: true, text: 'Đã lưu thông tin cá nhân.' }) } catch (x) { setMsg({ ok: false, text: x.message }) } finally { setBusy(false) }
  }
  return (
    <div>
      <Head title="Hồ sơ cá nhân" sub="Thông tin này giúp LayerLab 3D liên hệ và giao hàng cho bạn nhanh hơn." />
      <form onSubmit={submit} className={`${card} max-w-2xl space-y-4`}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Họ và tên"><input value={f.name} onChange={set('name')} maxLength={80} className={inp} /></Field>
          <Field label="Số điện thoại"><input value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="VD: 0912345678" className={inp} /></Field>
          <Field label="Email (dùng để đăng nhập)"><input value={user.email || ''} disabled className={`${inp} opacity-60`} /></Field>
          <Field label="Ngày sinh"><input type="date" value={f.birthday} max={today} onChange={set('birthday')} className={inp} /></Field>
          <Field label="Giới tính"><select value={f.gender} onChange={set('gender')} className={inp}>{GENDERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        </div>
        <Msg m={msg} />
        <div className="flex justify-end"><button disabled={busy} className={btn}>{busy ? 'Đang lưu…' : 'Lưu thay đổi'}</button></div>
      </form>
    </div>
  )
}

/* ---------- Yêu thích ---------- */
function Points({ user, mine }) {
  const L = useLoyalty(user), log = pointsLog(user.id, mine), link = L.code ? `${location.origin}/?ref=${L.code}` : ''
  const [shared, setShared] = useState(false)
  const share = async () => { try { if (navigator.share) return await navigator.share({ title: 'LayerLab 3D', text: `Dùng mã ${L.code} để được giảm ${formatVND(L.refOff)} cho đơn đầu tiên ở LayerLab 3D`, url: link }) } catch { return } if (await copyText(link)) { setShared(true); setTimeout(() => setShared(false), 2000) } }
  if (L.loading) return <p className="text-zinc-500">Đang tải…</p>
  if (!L.ptOn && !L.refOn) return <div className={card}><p className="text-zinc-400">Chương trình khách thân thiết đang tạm dừng.</p></div>
  return (
    <div className="space-y-4">
      {L.ptOn && <div className={card}>
        <p className="text-sm text-zinc-400">Điểm hiện có</p>
        <p className="font-display text-4xl font-bold text-accent">{L.points || 0} <span className="text-lg text-zinc-400">điểm</span></p>
        <p className="mt-1 text-sm text-zinc-400">≈ {formatVND((L.points || 0) * L.ptVal)} – dùng ở bước thanh toán, tối đa {L.ptMax}% giá trị đơn.</p>
        <p className="mt-3 text-xs text-zinc-500">Cứ {formatVND(L.ptPer)} tiền hàng được 1 điểm, cộng khi đơn giao xong. Đơn bị hủy thì điểm đã dùng được trả lại.</p>
      </div>}
      {L.refOn && L.code && <div className={card}>
        <h2 className="font-semibold text-white">Giới thiệu bạn bè</h2>
        <p className="mt-1 text-sm text-zinc-400">Bạn bè dùng mã của bạn được <b className="text-white">giảm {formatVND(L.refOff)}</b> cho đơn đầu tiên{L.ptOn && L.refPts > 0 && <>, bạn nhận <b className="text-white">+{L.refPts} điểm</b> khi đơn của họ giao xong</>}.</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-dashed border-accent px-3 py-1.5 font-display text-lg font-bold tracking-widest text-accent">{L.code}</span><CopyBtn text={L.code} />
          <button type="button" onClick={share} className="rounded-lg border border-white/15 px-3 py-1.5 text-sm text-zinc-200 hover:border-white/40">{shared ? 'Đã chép link ✓' : 'Chia sẻ link'}</button>
        </div>
        <p className="mt-3 text-sm text-zinc-500">Đã giới thiệu thành công: <b className="text-white">{L.refDone || 0}</b> bạn{L.refWait > 0 && ` · ${L.refWait} đơn đang chờ giao`}</p>
      </div>}
      {L.ptOn && <div className={card}>
        <h2 className="mb-3 font-semibold text-white">Lịch sử điểm</h2>
        {log.length ? <ul className="divide-y divide-white/5 text-sm">{log.map((x, k) => (
          <li key={k} className="flex items-center justify-between gap-3 py-2"><span className="min-w-0 text-zinc-300">{x.text}<small className="block text-xs text-zinc-500">{fmtDate(x.t)}{x.wait && ' · cộng khi đơn giao xong'}</small></span>
            <b className={x.pts < 0 ? 'text-zinc-400' : x.wait ? 'text-zinc-500' : 'text-emerald-400'}>{x.pts > 0 ? '+' : ''}{x.pts}</b></li>))}</ul>
          : <p className="text-sm text-zinc-500">Chưa có điểm. <Link to="/shop" className="text-accent hover:underline">Mua sắm ngay</Link></p>}
      </div>}
    </div>
  )
}

function Wish({ wish, products }) {
  const list = wish.ids.map((id) => products.find((p) => p.id === id && p.active)).filter(Boolean)
  return (
    <div>
      <Head title="Sản phẩm yêu thích" sub="Bấm biểu tượng trái tim trên sản phẩm để lưu vào đây. Danh sách được lưu theo tài khoản." />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      {list.length === 0 && <div className={`${card} py-12 text-center text-zinc-500`}><Heart className="mx-auto mb-3 text-zinc-600" size={32} />Chưa có sản phẩm yêu thích. <Link to="/shop" className="text-accent hover:underline">Đến cửa hàng</Link></div>}
    </div>
  )
}

/* ---------- Bảo mật ---------- */
function Security() {
  const { changePassword, logoutAll } = useAuth()
  const [f, setF] = useState({ old: '', pw: '', pw2: '' }), [msg, setMsg] = useState(null), [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setMsg(null)
    if (f.pw.length < 6) return setMsg({ ok: false, text: 'Mật khẩu mới cần ít nhất 6 ký tự' })
    if (f.pw !== f.pw2) return setMsg({ ok: false, text: 'Hai lần nhập mật khẩu mới không khớp' })
    setBusy(true)
    try { await changePassword(f.old, f.pw); setF({ old: '', pw: '', pw2: '' }); setMsg({ ok: true, text: 'Đã đổi mật khẩu.' }) } catch (x) { setMsg({ ok: false, text: x.message }) } finally { setBusy(false) }
  }
  return (
    <div>
      <Head title="Bảo mật" sub="Đổi mật khẩu và quản lý đăng nhập." />
      <div className="grid max-w-4xl gap-5 lg:grid-cols-2">
        <form onSubmit={submit} className={`${card} space-y-3`}>
          <h2 className="font-semibold text-white">Đổi mật khẩu</h2>
          <Field label="Mật khẩu hiện tại"><input type="password" autoComplete="current-password" value={f.old} onChange={set('old')} className={inp} required /></Field>
          <Field label="Mật khẩu mới (ít nhất 6 ký tự)"><input type="password" autoComplete="new-password" value={f.pw} onChange={set('pw')} className={inp} required /></Field>
          <Field label="Nhập lại mật khẩu mới"><input type="password" autoComplete="new-password" value={f.pw2} onChange={set('pw2')} className={inp} required /></Field>
          <Msg m={msg} />
          <div className="flex justify-end"><button disabled={busy} className={btn}>{busy ? 'Đang đổi…' : 'Đổi mật khẩu'}</button></div>
        </form>
        <div className={`${card} h-fit space-y-3`}>
          <h2 className="font-semibold text-white">Đăng xuất khỏi mọi thiết bị</h2>
          <p className="text-sm text-zinc-400">Dùng khi bạn từng đăng nhập trên máy lạ hoặc làm mất điện thoại. Bạn sẽ phải đăng nhập lại trên tất cả thiết bị.</p>
          <button onClick={() => confirm('Đăng xuất khỏi tất cả thiết bị?') && logoutAll()} className={`${btn2} inline-flex items-center gap-2`}><LogOut size={16} />Đăng xuất tất cả</button>
        </div>
      </div>
    </div>
  )
}
