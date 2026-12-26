import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Banknote, CheckCircle2, Info, QrCode, RotateCcw, ShieldCheck, Truck, Wallet } from 'lucide-react'
import { useCart } from '../context/CartContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { formatVND } from '../data/products.js'
import { findOrder, placeOrder, useStore } from '../lib/store.js'
import { Field, Thumb, btn, inp } from '../components/ui.jsx'
import CheckoutSteps from '../components/CheckoutSteps.jsx'
import CopyBtn from '../components/CopyBtn.jsx'
import { useCartCheck } from '../lib/useCartCheck.js'
import { etaRange, loadAddr, saveAddr } from '../lib/cartUtils.js'
import { track } from '../lib/stats.js'
import { useTitle } from '../lib/seo.js'
import { ShipBox, Steps } from '../components/OrderTracking.jsx'
import { PAYMENT_METHODS, qrUrl } from '../lib/payments.js'
import { MAX_ADDR, addrsOf, hasAddr, upsertAddr } from '../lib/profile.js'
import { depHours, depPct, depositOf } from '../lib/deposit.js'
import DepositBox from '../components/DepositBox.jsx'
import { noteText } from '../lib/product.js'
import PromoBox from '../components/PromoBox.jsx'
import { forgetCode } from '../lib/promo.js'
import { normRef, savedRef, useLoyalty } from '../lib/loyalty.js'
import { autoBankOn, useLivePay } from '../lib/sepay.js'
import { GIFT_MSG_MAX, giftFeeOf, giftOnOf } from '../lib/gift.js'
import { addrErr, parseAddr, zoneFor } from '../lib/addr.js'
import AddressInput from '../components/AddressInput.jsx'

/** Phí ship: miễn phí khi đơn đạt ngưỡng trong Cài đặt */
export const shipOf = (st, subtotal, zone) => {
  if (subtotal >= st.freeShipOver) return 0
  const z = (st.shipZones || []).find((x) => x.id === zone)
  return z ? z.fee : st.shipFee
}

export { qrUrl }

const Sec = ({ n, title, right, children }) => (
  <section className="rounded-2xl border border-white/10 bg-ink-800/60 p-4 sm:p-5">
    <h2 className="mb-4 flex items-center gap-2.5 font-semibold text-white"><span className="grid h-7 w-7 place-items-center rounded-full bg-accent text-sm font-bold text-onaccent">{n}</span>{title}{right && <span className="ml-auto text-sm font-normal">{right}</span>}</h2>
    <div className="space-y-4">{children}</div>
  </section>)
const PAY_INFO = { cod: [Banknote, 'Trả tiền mặt cho người giao hàng'], bank: [QrCode, 'Có mã QR sau khi đặt, quét bằng app ngân hàng'] }
/** Kiểm tra từng ô: trả về { ô: lỗi } */
const check = (f) => ({
  ...(f.name.trim().length < 2 && { name: 'Vui lòng nhập họ tên người nhận' }),
  ...(!/^(0|\+84)\d{9}$/.test(f.phone.replace(/[\s.]/g, '')) && { phone: 'Số điện thoại gồm 10 số, bắt đầu bằng 0 (vd 0912 345 678)' }),
  ...(addrErr(f.address) && { address: addrErr(f.address) }),
})

export default function Checkout() {
  useTitle('Thanh toán', 'Hoàn tất đơn hàng LayerLab 3D: COD hoặc chuyển khoản VietQR.', { noindex: true })
  const cart = useCart(), { clear } = cart
  const { user, saveProfile } = useAuth()
  // Tài khoản shop (admin / thành viên) đặt ở đây = đơn shop tự lên: máy chủ không bắt cọc, không áp giảm mua nhiều / mã / điểm → hiện đúng như vậy
  const shopAcc = ['admin', 'staff'].includes(user?.role)
  const items = shopAcc ? cart.items.map(({ base, tierPct, ...i }) => (tierPct ? { ...i, price: base } : { ...i, ...(base && { base }) })) : cart.items // eslint-disable-line no-unused-vars
  const total = items.reduce((s, i) => s + i.qty * i.price, 0)
  const [st] = useStore('settings')
  const { notes, bad } = useCartCheck()
  const [busy, setBusy] = useState(false)
  const nav = useNavigate()
  // Khách chưa đăng nhập: điền sẵn thông tin lần trước lưu trên máy này
  const [f, setF] = useState(() => { const g = user ? {} : loadAddr(); return { name: user?.name || g.name || '', phone: user?.phone || g.phone || '', address: g.address || '', note: '', payment: 'cod', zone: g.zone || '' } })
  const [remember, setRemember] = useState(true)
  const [err, setErr] = useState(''), [touched, setTouched] = useState({})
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
  const pd = promo.res.disc, ps = promo.res.ship, off0 = shopAcc ? 0 : Math.min((pd?.off || 0) + (ps?.off || 0), total + ship)
  // Mã giới thiệu (đơn đầu tiên) + dùng điểm thưởng – tính sau mã khuyến mãi, máy chủ tính lại khi đặt (migration 017)
  const [refC, setRefC] = useState(savedRef), [usePts, setUsePts] = useState(false), L = useLoyalty(user, refC, f.phone)
  const [gift, setGift] = useState({ on: false, msg: '', noPrice: false }), giftFee = gift.on && giftOnOf(st) ? giftFeeOf(st) : 0
  const refOff = !shopAcc && L.refOn && L.ref?.ok ? Math.min(L.refOff, total + ship - off0) : 0
  const ptsMax = !shopAcc && user && L.ptOn && L.ptVal > 0 ? Math.max(0, Math.min(L.points || 0, Math.floor(((total + ship - off0 - refOff) * L.ptMax) / 100 / L.ptVal))) : 0
  const ptsUse = usePts ? ptsMax : 0, ptsOff = ptsUse * L.ptVal, off = off0 + refOff + ptsOff, grand = total + ship - off + giftFee
  const earn = !shopAcc && L.ptOn ? Math.floor(Math.max(0, grand - ship - giftFee) / L.ptPer) : 0
  const dep = !shopAcc && f.payment === 'cod' && depPct(st) > 0 ? depositOf(st, grand) : 0 // đơn COD phải cọc trước, tính trên số tiền sau giảm (máy chủ tính lại)
  useEffect(() => { if (items.length) track('checkout') }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.documentElement.classList.add('checkout-bar'); return () => document.documentElement.classList.remove('checkout-bar') }, [])
  const set = (k) => (e) => { if (k === 'address') setPick(null); setF({ ...f, [k]: e.target.value }) }
  const errs = check(f), show = (k) => touched[k] && errs[k]
  const blur = (k) => () => setTouched((t) => ({ ...t, [k]: true }))
  // Đổi tỉnh → tự chọn khu vực giao hàng đã gán tỉnh đó (Thanh toán & giao hàng → Phí theo khu vực)
  const setAddr = (v) => { setPick(null); setF((c) => { const p = parseAddr(v).prov, z = p !== parseAddr(c.address).prov && zoneFor(st.shipZones, p); return { ...c, address: v, ...(z && { zone: z }) } }) }
  const fieldCls = (k) => `${inp} ${show(k) ? '!border-red-500/70' : ''}`
  const msg = (k) => show(k) && <p id={`err-${k}`} className="mt-1 text-xs text-red-400">{errs[k]}</p>

  if (items.length === 0) return <div className="py-32 text-center text-zinc-400">Giỏ hàng trống. <Link to="/shop" className="text-accent">Đến cửa hàng</Link></div>

  const closed = !!st.shopClosed, eta = etaRange(st)
  const submit = (e) => {
    e.preventDefault()
    if (closed) return setErr(st.closedMessage || 'Cửa hàng đang tạm ngưng nhận đơn.')
    if (bad.length) return setErr('Giỏ có món hết hàng / ngừng bán – quay lại giỏ hàng để xóa')
    const first = Object.keys(errs)[0]
    if (first) { setTouched({ name: true, phone: true, address: true }); setErr(''); const el = document.getElementById('ck-' + first); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); el?.focus({ preventScroll: true }); return }
    const id = 'DH' + Date.now().toString(36).toUpperCase().slice(-5) + Math.random().toString(36).slice(2, 5).toUpperCase()
    setBusy(true); setErr('')
    const customer = { ...f, name: f.name.trim(), phone: f.phone.replace(/[\s.]/g, ''), address: f.address.trim(), zone }
    placeOrder({ id, userId: user?.id || null, customer, items: items.map(({ image, ...i }) => i), subtotal: total, ship, discount: off, promoCodes: promo.codes, refCode: refOff > 0 ? normRef(refC) : '', pointsUse: ptsUse, ...(giftFee > 0 && { gift: { on: true, msg: gift.msg.trim(), noPrice: gift.noPrice } }), total: grand, status: 'new', paid: false, payStatus: 'unpaid', createdAt: Date.now() })
      .then(async () => {
        // Lưu địa chỉ mới vào sổ (lỗi cũng không chặn đơn đã đặt)
        if (isNew && keep) await saveProfile({ addresses: upsertAddr(book, { label: book.length ? 'Khác' : 'Nhà riêng', name: customer.name, phone: customer.phone, address: customer.address, zone, def: !book.length }) }).catch(() => {})
        if (!user) saveAddr(remember ? { name: customer.name, phone: customer.phone, address: customer.address, zone } : {})
        track('order'); forgetCode(); if (refOff > 0) localStorage.removeItem('ll3d:ref'); clear(); nav('/order/' + id)
      })
      .catch((x) => { setErr(x.message); setBusy(false) })
  }
  const btnText = busy ? 'Đang gửi…' : closed ? 'Tạm ngưng nhận đơn' : dep > 0 ? 'Đặt hàng & chuyển cọc' : 'Đặt hàng'
  return (
    <form onSubmit={submit} noValidate className="mx-auto max-w-site px-5 py-8 max-md:pb-28 md:py-12">
      <CheckoutSteps at={1} />
      {notes.length > 0 && <ul className="mb-4 space-y-1 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-sm text-sky-100">{notes.map((t, k) => <li key={k} className="flex gap-2"><Info size={16} className="mt-0.5 shrink-0" />{t}</li>)}</ul>}
      <div className="grid gap-8 md:grid-cols-5 lg:gap-10">
      <div className="min-w-0 space-y-4 md:col-span-3">
        <h1 className="font-display text-3xl font-bold text-white">Thanh toán</h1>
        <Sec n="1" title="Người nhận" right={!user && <Link to="/login" className="text-accent hover:underline">Đăng nhập</Link>}>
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
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Họ và tên"><input id="ck-name" required autoComplete="name" value={f.name} onChange={set('name')} onBlur={blur('name')} aria-invalid={!!show('name')} aria-describedby={show('name') ? 'err-name' : undefined} className={fieldCls('name')} />{msg('name')}</Field>
            <Field label="Số điện thoại"><input id="ck-phone" required type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} onBlur={blur('phone')} aria-invalid={!!show('phone')} aria-describedby={show('phone') ? 'err-phone' : undefined} placeholder="0912 345 678" className={fieldCls('phone')} />{msg('phone')}</Field>
          </div>
          {!user && <p className="text-xs text-zinc-500">Dùng số điện thoại này để <Link to="/tra-cuu" className="text-accent hover:underline">tra cứu đơn</Link> sau khi đặt.</p>}
        </Sec>
        <Sec n="2" title="Giao hàng">
          <Field label="Địa chỉ nhận hàng"><AddressInput id="ck-address" value={f.address} onChange={setAddr} onBlur={blur('address')} invalid={!!show('address')} describedBy={show('address') ? 'err-address' : undefined} />{msg('address')}</Field>
          {isNew && <label className="flex items-center gap-2 text-sm text-zinc-300"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="accent-orange-500" />Lưu địa chỉ này vào sổ địa chỉ cho lần sau</label>}
          {st.shipZones?.length > 0 && <Field label="Khu vực giao hàng"><select value={zone} onChange={set('zone')} className={inp}>{st.shipZones.map((z) => <option key={z.id} value={z.id}>{z.name} – {total >= st.freeShipOver && st.freeShipOver > 0 ? 'Miễn phí' : formatVND(z.fee)}</option>)}</select></Field>}
          {eta && <p className="flex items-center gap-2 text-sm text-zinc-300"><Truck size={16} className="text-accent" />Dự kiến nhận hàng: <b className="text-white">{eta}</b></p>}
          <Field label="Ghi chú cho shop (không bắt buộc)"><textarea rows={2} value={f.note} onChange={set('note')} placeholder="Vd: giao giờ hành chính, gọi trước khi giao…" className={inp} /></Field>
          {giftOnOf(st) && <div className={`rounded-xl border p-3 text-sm ${gift.on ? 'border-accent bg-accent/10' : 'border-white/10'}`}>
            <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" checked={gift.on} onChange={(e) => setGift({ ...gift, on: e.target.checked })} className="h-4 w-4 accent-orange-500" />
              <span><b className="text-white">🎁 Gói quà {giftFeeOf(st) > 0 ? `(+${formatVND(giftFeeOf(st))})` : '(miễn phí)'}</b><small className="block text-xs text-zinc-500">Hộp quà + thiệp viết lời nhắn của bạn (thiệp miễn phí)</small></span></label>
            {gift.on && <div className="mt-3 space-y-2">
              <textarea rows={2} maxLength={GIFT_MSG_MAX} value={gift.msg} onChange={(e) => setGift({ ...gift, msg: e.target.value })} placeholder="Lời nhắn trên thiệp (không bắt buộc), vd: Chúc mừng sinh nhật Lan!" className={inp} aria-label="Lời nhắn trên thiệp" />
              <p className="text-right text-xs text-zinc-500">{gift.msg.length}/{GIFT_MSG_MAX}</p>
              <label className="flex items-center gap-2 text-zinc-300"><input type="checkbox" checked={gift.noPrice} onChange={(e) => setGift({ ...gift, noPrice: e.target.checked })} className="accent-orange-500" />Không in giá trên phiếu giao (gửi tặng người khác)</label>
            </div>}
          </div>}
          {!user && <label className="flex items-center gap-2 text-sm text-zinc-300"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="accent-orange-500" />Ghi nhớ tên, SĐT, địa chỉ trên máy này cho lần sau <span className="text-zinc-500">(bỏ tick nếu dùng máy chung)</span></label>}
        </Sec>
        <Sec n="3" title="Thanh toán">
          <div className="grid gap-2" role="radiogroup" aria-label="Phương thức thanh toán">
            {PAYMENT_METHODS.filter((m) => m.enabled).map(({ id: v, label: l }) => { const [I, d] = PAY_INFO[v] || [Wallet, '']; return (
              <label key={v} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition ${f.payment === v ? 'border-accent bg-accent/10' : 'border-white/10 hover:border-white/25'}`}>
                <input type="radio" name="pay" checked={f.payment === v} onChange={() => setF({ ...f, payment: v })} className="accent-orange-500" />
                <I size={22} className={f.payment === v ? 'shrink-0 text-accent' : 'shrink-0 text-zinc-400'} />
                <span className="min-w-0"><span className="block text-sm font-medium text-white">{l}</span>
                  <small className="block text-xs text-zinc-500">{v === 'cod' && !shopAcc && depPct(st) > 0 ? `Cần đặt cọc trước ${depPct(st)}% qua chuyển khoản, phần còn lại trả khi nhận` : v === 'bank' && autoBankOn(st) ? 'Có mã QR sau khi đặt – hệ thống tự xác nhận trong khoảng 1 phút' : d}</small></span>
              </label>) })}
          </div>
          {dep > 0 && <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-100">Đơn thanh toán khi nhận hàng cần <b>đặt cọc {depPct(st)}% = {formatVND(dep)}</b> qua chuyển khoản (có mã QR sau khi đặt). Shop nhận cọc thì mới bắt đầu làm đơn; phần còn lại {formatVND(grand - dep)} trả khi nhận hàng. Sau {depHours(st)} giờ chưa cọc, đơn tự hủy.</p>}
        </Sec>
        {shopAcc ? <p className="rounded-2xl border border-sky-500/40 bg-sky-500/10 p-4 text-sm text-sky-100"><b>Bạn đang đăng nhập tài khoản shop ({user.role === 'admin' ? 'admin' : 'thành viên'}).</b> Đơn đặt ở đây được tính như đơn shop tự lên: không cần cọc, không áp giảm giá mua nhiều, mã khuyến mãi, mã giới thiệu hay điểm thưởng. Muốn thử đúng như khách, hãy mở tab ẩn danh (Ctrl + Shift + N) rồi đặt đơn.</p> :
        <Sec n="4" title="Mã giảm giá"><PromoBox items={items} ship={ship} phone={f.phone} onChange={setPromo} />
          {L.refOn && L.refOff > 0 && (
            <Field label={`Mã giới thiệu của bạn bè (đơn đầu tiên giảm ${formatVND(L.refOff)})`}>
              <input value={refC} onChange={(e) => setRefC(e.target.value.toUpperCase())} maxLength={12} placeholder="Vd: LL1A2B3C" className={`${inp} uppercase sm:max-w-xs`} />
              {normRef(refC) && L.ref && <p className={`mt-1 text-xs ${L.ref.ok ? 'text-emerald-400' : 'text-red-400'}`}>{L.ref.ok ? `Áp dụng được: −${formatVND(refOff)}` : L.ref.msg}</p>}
            </Field>)}
          {user && L.ptOn && (L.points > 0 ? (
            <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ${usePts ? 'border-accent bg-accent/10' : 'border-white/10'}`}>
              <input type="checkbox" checked={usePts && ptsMax > 0} disabled={!ptsMax} onChange={(e) => setUsePts(e.target.checked)} className="h-4 w-4 accent-orange-500" />
              <span>Bạn có <b className="text-white">{L.points} điểm</b>{ptsMax > 0 ? <> – dùng <b className="text-white">{ptsMax} điểm</b> giảm <b className="text-emerald-400">{formatVND(ptsMax * L.ptVal)}</b></> : ' – đơn này chưa dùng được điểm'}<small className="block text-xs text-zinc-500">1 điểm = {formatVND(L.ptVal)}, trả tối đa {L.ptMax}% giá trị đơn</small></span>
            </label>) : <p className="text-xs text-zinc-500">Mua {formatVND(L.ptPer)} được 1 điểm (1 điểm = {formatVND(L.ptVal)}) – cộng khi đơn giao xong.</p>)}
        </Sec>}
      </div>
      <aside id="tom-tat-don" className="h-fit scroll-mt-20 rounded-2xl border border-white/10 bg-ink-800 p-6 md:sticky md:top-24 md:col-span-2">
        <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold text-white">Đơn hàng ({items.reduce((s, i) => s + i.qty, 0)} sản phẩm)</h2><Link to="/gio-hang" className="text-sm text-accent hover:underline">Sửa giỏ hàng</Link></div>
        <ul className="space-y-3 text-sm">{items.map((i) => <li key={i.key} className="flex gap-3">
          <span className="relative shrink-0"><Thumb p={i} className="h-12 w-12 rounded-lg" /><b className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-zinc-600 px-1 text-[11px] text-paper">{i.qty}</b></span>
          <span className="min-w-0 flex-1 text-zinc-300">{i.name}{i.color ? <span className="text-zinc-500"> · {i.color}</span> : ''}{noteText(i) && <em className="block text-xs not-italic text-accent">✎ {noteText(i)}</em>}{i.cfg?.estimate && <em className="block text-xs not-italic text-amber-300">Giá ước tính · {i.cfg.material} {i.cfg.layer}mm infill {i.cfg.infill}%</em>}</span>
          <span className="shrink-0 text-white">{formatVND(i.price * i.qty)}</span></li>)}</ul>
        {items.some((i) => i.cfg?.estimate) && <p className="mt-3 rounded-lg bg-amber-500/10 p-3 text-xs text-amber-200">Đơn có món in theo yêu cầu: giá chỉ là <b>ước tính</b>. LayerLab 3D có thể xác nhận lại giá sau khi kiểm tra file và sẽ liên hệ trước khi in.</p>}
        <div className="mt-4 space-y-1 border-t border-white/10 pt-4 text-sm">
          <div className="flex justify-between text-zinc-400"><span>Tạm tính</span><span>{formatVND(total)}</span></div>
          <div className="flex justify-between text-zinc-400"><span>Phí giao hàng</span><span>{ship ? formatVND(ship) : 'Miễn phí'}</span></div>
          {giftFee > 0 && <div className="flex justify-between text-zinc-400"><span>Gói quà + thiệp</span><span>{formatVND(giftFee)}</span></div>}
          {pd && <div className="flex justify-between text-emerald-400"><span>{pd.auto ? pd.name : `Mã ${pd.code}`}</span><span>−{formatVND(pd.off)}</span></div>}
          {ps && <div className="flex justify-between text-emerald-400"><span>{ps.auto ? ps.name : `Mã ${ps.code}`} (phí ship)</span><span>−{formatVND(ps.off)}</span></div>}
          {refOff > 0 && <div className="flex justify-between text-emerald-400"><span>Mã giới thiệu {normRef(refC)}</span><span>−{formatVND(refOff)}</span></div>}
          {ptsOff > 0 && <div className="flex justify-between text-emerald-400"><span>Dùng {ptsUse} điểm</span><span>−{formatVND(ptsOff)}</span></div>}
          <div className="flex justify-between pt-2 text-lg font-bold text-white"><span>Tổng</span><span className="text-accent">{off > 0 && <s className="mr-2 text-sm font-normal text-zinc-500">{formatVND(total + ship + giftFee)}</s>}{formatVND(grand)}</span></div>
          {off > 0 && <p className="text-right text-xs text-emerald-400">Bạn tiết kiệm {formatVND(off)}</p>}
          {earn > 0 && <p className="text-right text-xs text-zinc-400">{user ? <>Nhận <b className="text-accent">+{earn} điểm</b> khi đơn giao xong</> : <><Link to="/login" className="text-accent hover:underline">Đăng nhập</Link> để tích +{earn} điểm cho đơn này</>}</p>}
          {dep > 0 && <><div className="flex justify-between pt-1 text-amber-300"><span>Cọc trước ({depPct(st)}%)</span><b>{formatVND(dep)}</b></div><div className="flex justify-between text-zinc-400"><span>Trả khi nhận hàng</span><span>{formatVND(grand - dep)}</span></div></>}
        </div>
        {err && <p className="mt-3 text-sm text-red-400" role="alert">{err}</p>}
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
        <button disabled={busy || closed} className={`${btn} mt-5 w-full disabled:opacity-50`}>{btnText}</button>
        <ul className="mt-4 space-y-1.5 text-xs text-zinc-500">
          <li className="flex items-center gap-2"><ShieldCheck size={14} className="shrink-0 text-emerald-400" />Thông tin chỉ dùng để giao hàng.</li>
          <li className="flex items-center gap-2"><RotateCcw size={14} className="shrink-0 text-emerald-400" /><span>Hàng lỗi được đổi – xem <Link to="/chinh-sach/doi-tra" className="text-accent hover:underline">chính sách đổi trả</Link>.</span></li>
        </ul>
      </aside>
      </div>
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
    <div className="mx-auto max-w-lg px-5 py-10 text-center md:py-14">
      <div className="flex justify-center"><CheckoutSteps at={2} /></div>
      <CheckCircle2 className="mx-auto text-neon" size={56} />
      <h1 className="mt-4 font-display text-3xl font-bold text-white">{o.status === 'deposit' ? 'Đã nhận đơn – chờ đặt cọc' : 'Đặt hàng thành công'}</h1>
      <p className="mt-2 text-zinc-400">Mã đơn <b className="text-white">{o.id}</b><CopyBtn text={o.id} />. {o.status === 'deposit' ? 'Chuyển cọc theo hướng dẫn bên dưới để shop bắt đầu làm đơn.' : 'Bên mình sẽ gọi xác nhận trong thời gian sớm nhất.'}</p>
      {o.status === 'deposit' && <div className="mt-6"><DepositBox o={o} /></div>}
      {justPaid && <p className="mt-6 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 font-semibold text-emerald-300">✓ Shop đã nhận {o.payStatus === 'paid' ? 'đủ tiền thanh toán' : 'tiền cọc'}. Đơn đang được xử lý, cảm ơn bạn!</p>}
      <p className="mt-1 text-sm text-zinc-500">Tra cứu tình trạng đơn tại <Link to="/tra-cuu" className="text-accent">Tra cứu đơn</Link> bằng số điện thoại đặt hàng.</p>
      {(o.items || []).some((i) => i.cfg?.estimate) && <p className="mx-auto mt-3 max-w-md rounded-lg bg-amber-500/10 p-3 text-xs text-amber-200">Giá món in theo yêu cầu là ước tính; LayerLab 3D sẽ xác nhận lại sau khi kiểm tra file.</p>}
      {o.status !== 'deposit' && <div className="mt-8 text-left"><Steps o={o} /></div>}
      <div className="mt-6 text-left"><ShipBox o={o} /></div>
      {o.customer.payment === 'bank' && o.payStatus !== 'paid' && (
        <div className="mt-8 rounded-2xl border border-white/10 bg-ink-800 p-6">
          <img src={qrUrl(st, o.total, o.id)} alt="QR chuyển khoản" className="mx-auto w-64 rounded-xl bg-paper p-2" />
          <p className="mt-4 text-sm text-zinc-400">Quét QR để chuyển <b className="text-accent">{formatVND(o.total)}</b><CopyBtn text={Math.round(+o.total || 0)} /></p>
          <p className="mt-1 text-sm text-zinc-500">{st.bankHolder} · STK <b className="text-zinc-300">{st.bankAccount}</b><CopyBtn text={st.bankAccount} /></p>
          <p className="mt-1 text-sm text-zinc-500">Nội dung: <b className="text-white">{o.id}</b><CopyBtn text={o.id} /></p>
          {waiting && <p className="mt-2 text-xs text-emerald-300">Hệ thống tự xác nhận trong khoảng 1 phút sau khi bạn chuyển, trang này tự cập nhật.</p>}
        </div>
      )}
      <Link to="/shop" className="mt-8 inline-block text-accent hover:underline">Tiếp tục mua sắm</Link>
    </div>
  )
}
