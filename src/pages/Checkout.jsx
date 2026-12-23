import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { useCart } from '../context/CartContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { formatVND } from '../data/products.js'
import { findOrder, placeOrder, useStore } from '../lib/store.js'
import { Field, btn, inp } from '../components/ui.jsx'
import { useTitle } from '../lib/seo.js'
import { ShipBox, Steps } from '../components/OrderTracking.jsx'
import { PAYMENT_METHODS, qrUrl } from '../lib/payments.js'
import { MAX_ADDR, addrsOf, hasAddr, upsertAddr } from '../lib/profile.js'
import { depHours, depPct, depositOf } from '../lib/deposit.js'
import DepositBox from '../components/DepositBox.jsx'
import { noteText } from '../lib/product.js'
import PromoBox from '../components/PromoBox.jsx'
import { forgetCode } from '../lib/promo.js'
import { autoBankOn, useLivePay } from '../lib/sepay.js'

/** Phí ship: miễn phí khi đơn đạt ngưỡng trong Cài đặt */
export const shipOf = (st, subtotal, zone) => {
  if (subtotal >= st.freeShipOver) return 0
  const z = (st.shipZones || []).find((x) => x.id === zone)
  return z ? z.fee : st.shipFee
}

export { qrUrl }

export default function Checkout() {
  useTitle('Thanh toán', 'Hoàn tất đơn hàng LayerLab 3D: COD hoặc chuyển khoản VietQR.', { noindex: true })
  const { items, total, clear } = useCart()
  const { user, saveProfile } = useAuth()
  const [st] = useStore('settings')
  const [busy, setBusy] = useState(false)
  const nav = useNavigate()
  const [f, setF] = useState({ name: user?.name || '', phone: user?.phone || '', address: '', note: '', payment: 'cod', zone: '' })
  const [err, setErr] = useState('')
  // Sổ địa chỉ: điền sẵn địa chỉ mặc định khi tài khoản tải xong; chọn địa chỉ khác bằng 1 chạm
  const book = addrsOf(user), [pick, setPick] = useState(null), [keep, setKeep] = useState(true)
  const pickAddr = (a) => { setPick(a.id); setF((c) => ({ ...c, name: a.name || c.name, phone: a.phone || c.phone, address: a.address, zone: a.zone && (st.shipZones || []).some((z) => z.id === a.zone) ? a.zone : c.zone })) }
  useEffect(() => {
    if (!user) return
    if (book[0] && !f.address) return pickAddr(book[0])
    setF((c) => ({ ...c, name: c.name || user.name || '', phone: c.phone || user.phone || '' }))
  }, [user?.id, book.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const isNew = !!user && f.address.trim().length >= 8 && !hasAddr(book, f.address) && book.length < MAX_ADDR
  const zone = f.zone || st.shipZones?.[0]?.id || '', ship = shipOf(st, total, zone)
  const [promo, setPromo] = useState({ res: { disc: null, ship: null }, codes: [] }) // mã khuyến mãi (máy chủ tính lại khi đặt)
  const pd = promo.res.disc, ps = promo.res.ship, off = Math.min((pd?.off || 0) + (ps?.off || 0), total + ship), grand = total + ship - off
  const dep = f.payment === 'cod' && depPct(st) > 0 ? depositOf(st, grand) : 0 // đơn COD phải cọc trước, tính trên số tiền sau giảm (máy chủ tính lại)
  useEffect(() => { document.documentElement.classList.add('checkout-bar'); return () => document.documentElement.classList.remove('checkout-bar') }, [])
  const set = (k) => (e) => { if (k === 'address') setPick(null); setF({ ...f, [k]: e.target.value }) }

  if (items.length === 0) return <div className="py-32 text-center text-zinc-400">Giỏ hàng trống. <Link to="/shop" className="text-accent">Đến cửa hàng</Link></div>

  const closed = !!st.shopClosed
  const submit = (e) => {
    e.preventDefault()
    if (closed) return setErr(st.closedMessage || 'Cửa hàng đang tạm ngưng nhận đơn.')
    if (!/^(0|\+84)\d{9}$/.test(f.phone.replace(/\s/g, ''))) return setErr('Số điện thoại không hợp lệ')
    if (f.address.trim().length < 8) return setErr('Vui lòng nhập địa chỉ đầy đủ')
    const id = 'DH' + Date.now().toString(36).toUpperCase().slice(-5) + Math.random().toString(36).slice(2, 5).toUpperCase()
    setBusy(true)
    placeOrder({ id, userId: user?.id || null, customer: { ...f, zone }, items: items.map(({ image, ...i }) => i), subtotal: total, ship, discount: off, promoCodes: promo.codes, total: grand, status: 'new', paid: false, payStatus: 'unpaid', createdAt: Date.now() })
      .then(async () => {
        // Lưu địa chỉ mới vào sổ (lỗi cũng không chặn đơn đã đặt)
        if (isNew && keep) await saveProfile({ addresses: upsertAddr(book, { label: book.length ? 'Khác' : 'Nhà riêng', name: f.name.trim(), phone: f.phone.trim(), address: f.address.trim(), zone, def: !book.length }) }).catch(() => {})
        forgetCode(); clear(); nav('/order/' + id)
      })
      .catch((x) => { setErr(x.message); setBusy(false) })
  }
  return (
    <form onSubmit={submit} className="mx-auto grid max-w-site gap-10 px-5 py-8 max-md:pb-28 md:grid-cols-5 md:py-12">
      <div className="min-w-0 space-y-4 md:col-span-3">
        <h1 className="font-display text-3xl font-bold text-white">Thanh toán</h1>
        {book.length > 0 && (
          <div>
            <div className="mb-2 flex items-center justify-between text-sm"><span className="text-zinc-400">Địa chỉ đã lưu</span><Link to="/account?tab=address" className="text-accent hover:underline">Quản lý sổ địa chỉ</Link></div>
            <div className="grid gap-2 sm:grid-cols-2">{book.map((a) => (
              <button type="button" key={a.id} onClick={() => pickAddr(a)} aria-pressed={pick === a.id}
                className={`rounded-xl border p-3 text-left text-sm transition ${pick === a.id ? 'border-accent bg-accent/10' : 'border-white/10 hover:border-white/25'}`}>
                <p className="font-medium text-white">{a.label || 'Địa chỉ'}{a.def && <span className="ml-2 rounded-full bg-accent/15 px-2 py-0.5 text-[11px] text-accent">Mặc định</span>}</p>
                <p className="mt-1 text-zinc-300">{a.name} · {a.phone}</p><p className="line-clamp-2 text-zinc-500">{a.address}</p>
              </button>))}</div>
          </div>
        )}
        <Field label="Họ và tên"><input required autoComplete="name" value={f.name} onChange={set('name')} className={inp} /></Field>
        <Field label="Số điện thoại"><input required type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} className={inp} /></Field>
        <Field label="Địa chỉ giao hàng"><textarea required rows={2} autoComplete="street-address" value={f.address} onChange={set('address')} className={inp} /></Field>
        {isNew && <label className="flex items-center gap-2 text-sm text-zinc-300"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="accent-orange-500" />Lưu địa chỉ này vào sổ địa chỉ cho lần sau</label>}
        {!user && <p className="text-sm text-zinc-500"><Link to="/login" className="text-accent hover:underline">Đăng nhập</Link> để lưu địa chỉ và theo dõi đơn dễ hơn.</p>}
        {st.shipZones?.length > 0 && <Field label="Khu vực giao hàng"><select value={zone} onChange={set('zone')} className={inp}>{st.shipZones.map((z) => <option key={z.id} value={z.id}>{z.name} – {formatVND(z.fee)}</option>)}</select></Field>}
        <Field label="Ghi chú (màu tùy chọn, tên khắc...)"><textarea rows={2} value={f.note} onChange={set('note')} className={inp} /></Field>
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm text-zinc-400">Phương thức thanh toán</legend>
          {PAYMENT_METHODS.filter((m) => m.enabled).map(({ id: v, label: l }) => (
            <label key={v} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${f.payment === v ? 'border-accent bg-accent/10' : 'border-white/10'}`}>
              <input type="radio" name="pay" checked={f.payment === v} onChange={() => setF({ ...f, payment: v })} className="accent-orange-500" />
              <span>{l}{v === 'cod' && depPct(st) > 0 && <small className="block text-xs text-zinc-500">Cần đặt cọc trước {depPct(st)}% qua chuyển khoản</small>}</span>
            </label>
          ))}
        </fieldset>
        <PromoBox items={items} ship={ship} phone={f.phone} onChange={setPromo} />
        {dep > 0 && <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-100">Đơn thanh toán khi nhận hàng cần <b>đặt cọc {depPct(st)}% = {formatVND(dep)}</b> qua chuyển khoản (có mã QR sau khi đặt). Shop nhận cọc thì mới bắt đầu làm đơn; phần còn lại {formatVND(grand - dep)} trả khi nhận hàng. Sau {depHours(st)} giờ chưa cọc, đơn tự hủy.</p>}
      </div>
      <aside id="tom-tat-don" className="h-fit scroll-mt-20 rounded-2xl border border-white/10 bg-ink-800 p-6 md:sticky md:top-24 md:col-span-2">
        <h2 className="mb-4 font-semibold text-white">Đơn hàng</h2>
        <ul className="space-y-2 text-sm">{items.map((i) => <li key={i.key} className="flex justify-between gap-3"><span className="text-zinc-300">{i.name}{i.color ? ` (${i.color})` : ''} × {i.qty}{noteText(i) && <em className="block text-xs not-italic text-accent">✎ {noteText(i)}</em>}{i.cfg?.estimate && <em className="block text-xs not-italic text-amber-300">Giá ước tính · {i.cfg.material} {i.cfg.layer}mm infill {i.cfg.infill}%</em>}</span><span>{formatVND(i.price * i.qty)}</span></li>)}</ul>
        {items.some((i) => i.cfg?.estimate) && <p className="mt-3 rounded-lg bg-amber-500/10 p-3 text-xs text-amber-200">Đơn có món in theo yêu cầu: giá chỉ là <b>ước tính</b>. LayerLab 3D có thể xác nhận lại giá sau khi kiểm tra file và sẽ liên hệ trước khi in.</p>}
        <div className="mt-4 space-y-1 border-t border-white/10 pt-4 text-sm">
          <div className="flex justify-between text-zinc-400"><span>Tạm tính</span><span>{formatVND(total)}</span></div>
          <div className="flex justify-between text-zinc-400"><span>Phí giao hàng</span><span>{ship ? formatVND(ship) : 'Miễn phí'}</span></div>
          {pd && <div className="flex justify-between text-emerald-400"><span>{pd.auto ? pd.name : `Mã ${pd.code}`}</span><span>−{formatVND(pd.off)}</span></div>}
          {ps && <div className="flex justify-between text-emerald-400"><span>{ps.auto ? ps.name : `Mã ${ps.code}`} (phí ship)</span><span>−{formatVND(ps.off)}</span></div>}
          <div className="flex justify-between pt-2 text-lg font-bold text-white"><span>Tổng</span><span className="text-accent">{off > 0 && <s className="mr-2 text-sm font-normal text-zinc-500">{formatVND(total + ship)}</s>}{formatVND(grand)}</span></div>
          {off > 0 && <p className="text-right text-xs text-emerald-400">Bạn tiết kiệm {formatVND(off)}</p>}
          {dep > 0 && <><div className="flex justify-between pt-1 text-amber-300"><span>Cọc trước ({depPct(st)}%)</span><b>{formatVND(dep)}</b></div><div className="flex justify-between text-zinc-400"><span>Trả khi nhận hàng</span><span>{formatVND(grand - dep)}</span></div></>}
        </div>
        {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
        {closed && <p className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{st.closedMessage || 'Cửa hàng đang tạm ngưng nhận đơn.'}{st.reopenDate && ` Dự kiến mở lại: ${st.reopenDate.split('-').reverse().join('/')}.`}</p>}
        {/* Điện thoại: thanh tổng tiền + Đặt hàng luôn ở đáy màn hình */}
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink-900/95 px-4 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
          {err && <p className="mb-2 text-sm text-red-400">{err}</p>}
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => document.getElementById('tom-tat-don')?.scrollIntoView({ behavior: 'smooth' })} className="min-w-0 flex-1 text-left">
              <span className="block text-xs text-zinc-400">Tổng cộng{off > 0 && <span className="text-emerald-400"> · tiết kiệm {formatVND(off)}</span>}</span>
              <b className="font-display text-lg text-accent">{formatVND(grand)}</b>{dep > 0 && <span className="ml-1 text-xs text-amber-300">cọc {formatVND(dep)}</span>}
              <span className="block text-[11px] text-zinc-500 underline">Xem chi tiết</span>
            </button>
            <button disabled={busy || closed} className={`${btn} shrink-0 px-5 py-3 disabled:opacity-50`}>{busy ? 'Đang gửi…' : closed ? 'Tạm ngưng' : dep > 0 ? 'Đặt & chuyển cọc' : 'Đặt hàng'}</button>
          </div>
        </div>
        <button disabled={busy || closed} className={`${btn} mt-5 w-full disabled:opacity-50`}>{busy ? 'Đang gửi…' : closed ? 'Tạm ngưng nhận đơn' : dep > 0 ? 'Đặt hàng & chuyển cọc' : 'Đặt hàng'}</button>
      </aside>
    </form>
  )
}

/** Trang đặt hàng thành công + QR chuyển khoản */
export function OrderDone() {
  const { id } = useParams()
  const [st] = useStore('settings')
  useStore('orders')
  const { o, justPaid, waiting } = useLivePay(findOrder(id), autoBankOn(st)) // SePay (migration 015): tự đổi khi shop nhận được tiền
  if (!o) return <div className="py-32 text-center text-zinc-400">Không tìm thấy đơn hàng.</div>
  return (
    <div className="mx-auto max-w-lg px-5 py-16 text-center">
      <CheckCircle2 className="mx-auto text-neon" size={56} />
      <h1 className="mt-4 font-display text-3xl font-bold text-white">{o.status === 'deposit' ? 'Đã nhận đơn – chờ đặt cọc' : 'Đặt hàng thành công'}</h1>
      <p className="mt-2 text-zinc-400">Mã đơn <b className="text-white">{o.id}</b>. {o.status === 'deposit' ? 'Chuyển cọc theo hướng dẫn bên dưới để shop bắt đầu làm đơn.' : 'Bên mình sẽ gọi xác nhận trong thời gian sớm nhất.'}</p>
      {o.status === 'deposit' && <div className="mt-6"><DepositBox o={o} /></div>}
      {justPaid && <p className="mt-6 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 font-semibold text-emerald-300">✓ Shop đã nhận {o.payStatus === 'paid' ? 'đủ tiền thanh toán' : 'tiền cọc'}. Đơn đang được xử lý, cảm ơn bạn!</p>}
      <p className="mt-1 text-sm text-zinc-500">Tra cứu tình trạng đơn tại <Link to="/tra-cuu" className="text-accent">Tra cứu đơn</Link> bằng số điện thoại đặt hàng.</p>
      {(o.items || []).some((i) => i.cfg?.estimate) && <p className="mx-auto mt-3 max-w-md rounded-lg bg-amber-500/10 p-3 text-xs text-amber-200">Giá món in theo yêu cầu là ước tính; LayerLab 3D sẽ xác nhận lại sau khi kiểm tra file.</p>}
      {o.status !== 'deposit' && <div className="mt-8 text-left"><Steps o={o} /></div>}
      <div className="mt-6 text-left"><ShipBox o={o} /></div>
      {o.customer.payment === 'bank' && o.payStatus !== 'paid' && (
        <div className="mt-8 rounded-2xl border border-white/10 bg-ink-800 p-6">
          <img src={qrUrl(st, o.total, o.id)} alt="QR chuyển khoản" className="mx-auto w-64 rounded-xl bg-paper p-2" />
          <p className="mt-4 text-sm text-zinc-400">Quét QR để chuyển <b className="text-accent">{formatVND(o.total)}</b></p>
          <p className="text-sm text-zinc-500">{st.bankHolder} · STK {st.bankAccount}<br />Nội dung: <b className="text-white">{o.id}</b></p>
          {waiting && <p className="mt-2 text-xs text-emerald-300">Hệ thống tự xác nhận trong khoảng 1 phút sau khi bạn chuyển, trang này tự cập nhật.</p>}
        </div>
      )}
      <Link to="/shop" className="mt-8 inline-block text-accent hover:underline">Tiếp tục mua sắm</Link>
    </div>
  )
}
