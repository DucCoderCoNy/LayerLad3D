import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PackageSearch, Search } from 'lucide-react'
import { formatVND } from '../data/products.js'
import { getStore, supa } from '../lib/store.js'
import { normPhone, useTitle } from '../lib/seo.js'
import { ShipBox, Steps } from '../components/OrderTracking.jsx'
import { dueOf, paidOf } from '../lib/receivables.js'
import { Badge, ORDER_STATUS, PAY_STATUS, payStatusOf, Thumb } from '../components/ui.jsx'

// Che bớt thông tin khách – giống hàm track_phone trên server (migration 010)
const maskWords = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).map((w) => w[0] + '***').join(' ')
const maskAddr = (s) => { const a = String(s || '').split(','); return a.length > 1 ? '***,' + a.slice(Math.max(1, a.length - 2)).join(',') : '***' }
const maskLocal = (o, ph) => ({ ...o, customer: { name: maskWords(o.customer?.name), phone: ph.slice(0, 3) + '****' + ph.slice(-3), address: maskAddr(o.customer?.address), payment: o.customer?.payment } })

/** Tra cứu đơn bằng số điện thoại đặt hàng (server: hàm track_phone; chế độ 1 máy: tìm trong dữ liệu local). Tên, địa chỉ được che bớt. */
export default function Track() {
  useTitle('Tra cứu đơn hàng', 'Nhập số điện thoại đặt hàng để xem tình trạng đơn tại LayerLab 3D.')
  const [phone, setPhone] = useState(''), [list, setList] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setList(null)
    const ph = normPhone(phone)
    if (ph.length < 9 || ph.length > 11) return setErr('Số điện thoại chưa đúng, vui lòng kiểm tra lại.')
    setBusy(true)
    try {
      let found
      if (supa) { const { data, error } = await supa.rpc('track_phone', { phone: ph }); if (error) throw error; found = data || [] }
      else found = getStore('orders').filter((x) => normPhone(x.customer?.phone) === ph).sort((a, b) => b.createdAt - a.createdAt).slice(0, 20).map((o) => maskLocal(o, ph))
      setList(found)
    } catch (x) { setErr(/track_phone/.test(x.message || '') ? 'Chức năng tra cứu đang được cập nhật, bạn vui lòng thử lại sau hoặc nhắn Zalo cho shop.' : x.message || 'Có lỗi, thử lại sau') }
    setBusy(false)
  }
  return (
    <div className="mx-auto max-w-3xl px-5 py-10 md:py-14">
      <div className="text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-accent/10 text-accent"><PackageSearch size={28} /></span>
        <h1 className="mt-4 font-display text-3xl font-bold text-white md:text-4xl">Tra cứu đơn hàng</h1>
        <p className="mt-2 text-zinc-400">Nhập số điện thoại bạn đã dùng khi đặt hàng.</p>
      </div>
      <form onSubmit={submit} className="mx-auto mt-8 flex max-w-md gap-2">
        <input required type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Ví dụ: 0901 234 567" aria-label="Số điện thoại đặt hàng"
          className="h-12 flex-1 rounded-xl border border-white/10 bg-ink-900 px-4 text-white outline-none focus:border-accent" />
        <button disabled={busy} className="inline-flex h-12 items-center gap-2 rounded-xl bg-accent px-5 font-semibold text-onaccent transition hover:bg-accent-soft disabled:opacity-50"><Search size={18} />{busy ? 'Đang tìm…' : 'Tra cứu'}</button>
      </form>
      {err && <p className="mt-4 text-center text-sm text-red-400" role="alert">{err}</p>}
      {list && list.length === 0 && <div className="mt-10 rounded-2xl border border-white/10 bg-ink-800 p-8 text-center text-zinc-400">Không tìm thấy đơn nào với số điện thoại này.<br /><span className="text-sm text-zinc-500">Kiểm tra lại số, hoặc <Link to="/lien-he" className="text-accent hover:underline">liên hệ shop</Link> để được hỗ trợ.</span></div>}
      {list?.length > 0 && <p className="mt-10 text-sm text-zinc-500">Tìm thấy {list.length} đơn{list.length >= 20 ? ' gần nhất' : ''}</p>}
      <div className="mt-3 space-y-5">
        {list?.map((o) => (
          <article key={o.id} className="space-y-5 rounded-2xl border border-white/10 bg-ink-800 p-5 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><b className="text-lg text-white">{o.id}</b>{o.createdAt && <span className="ml-2 text-sm text-zinc-500">{new Date(o.createdAt).toLocaleDateString('vi-VN')}</span>}</div>
              <Badge map={ORDER_STATUS} v={o.status} />
            </div>
            <Steps o={o} />
            <ShipBox o={o} />
            <ul className="divide-y divide-white/5">{(o.items || []).map((i, k) => (
              <li key={k} className="flex items-center gap-3 py-2.5">
                <Thumb p={{ name: i.name, image: i.image }} className="h-12 w-12 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1"><p className="truncate text-sm text-white">{i.name}</p><p className="text-xs text-zinc-500">{i.color && `Màu ${i.color} · `}SL {i.qty}</p></div>
                <span className="text-sm text-zinc-300">{formatVND(i.price * i.qty)}</span>
              </li>))}</ul>
            <div className="space-y-1.5 border-t border-white/10 pt-4 text-sm">
              <div className="flex justify-between text-zinc-400"><span>Phí giao hàng</span><span>{o.ship ? formatVND(o.ship) : 'Miễn phí'}</span></div>
              <div className="flex justify-between text-base font-bold text-white"><span>Tổng cộng</span><span className="text-accent">{formatVND(o.total)}</span></div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-zinc-500">
              <span>Thanh toán: {o.customer?.payment === 'bank' ? 'Chuyển khoản' : 'COD'}</span><Badge map={PAY_STATUS} v={payStatusOf(o)} />
              {paidOf(o) > 0 && dueOf(o) > 0 && <span>· Đã trả {formatVND(paidOf(o))}, còn <b className="text-accent">{formatVND(dueOf(o))}</b></span>}
            </div>
            {o.status === 'done' && <Link to={`/danh-gia/${o.id}`} state={{ phone: normPhone(phone) }} className="inline-flex rounded-xl border border-amber-400/60 px-4 py-2 text-sm font-medium text-amber-300 hover:bg-amber-400/10">★ Đánh giá sản phẩm</Link>}
            {o.customer && <p className="rounded-xl bg-white/5 px-4 py-3 text-xs text-zinc-500">Người nhận: {o.customer.name} · {o.customer.phone} · {o.customer.address}</p>}
          </article>))}
      </div>
    </div>
  )
}
