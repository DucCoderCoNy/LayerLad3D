import { useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { formatVND } from '../../data/products.js'
import { CHANNELS, channelsOf } from '../../lib/channelOrders.js'
import { carriersOf } from '../../lib/payments.js'
import { PAY_METHODS, payState } from '../../lib/receivables.js'
import { slugify } from '../../lib/slug.js'
import { uid, useStore } from '../../lib/store.js'
import { ORDER_STATUS, Field, Modal, btn, btn2, inp } from '../../components/ui.jsx'

const STATUSES = ['new', 'confirmed', 'preparing', 'printing', 'shipping', 'done']
const today = () => new Date().toISOString().slice(0, 10)
const blank = () => ({ id: '', name: '', color: '', qty: 1, price: '', cost: '', save: false })

/** Lên đơn bán ngoài web (TikTok, Facebook, Zalo, bán trực tiếp…). Sản phẩm có thể chọn từ cửa hàng (tự trừ tồn) hoặc nhập tự do (chưa có trên web; có thể lưu vào danh mục ở dạng ẩn).
 *  Doanh thu chỉ được ghi nhận khi đơn chuyển sang "Hoàn thành". onCreate(order, sảnPhẩmMới[]) */
export default function ManualOrder({ onClose, onCreate, defaultSource = CHANNELS[0] }) {
  const [products] = useStore('products'), [colors] = useStore('colors'), [cats] = useStore('categories'), [st] = useStore('settings')
  const [f, setF] = useState({ name: '', phone: '', address: '', source: defaultSource, platformId: '', date: today(), payment: 'cod', status: 'confirmed', ship: '', shipCost: '', platformFee: '', discount: '', paidNow: '', pmethod: 'cash', shipProvider: '', trackingCode: '', note: '' })
  const [rows, setRows] = useState([blank()]), [err, setErr] = useState('')
  const set = (k, v) => setF((c) => ({ ...c, [k]: v }))
  const upd = (i, d) => setRows((c) => c.map((r, k) => (k === i ? { ...r, ...d } : r)))
  const num = (x) => Math.max(0, Math.round(+x || 0))
  const sub = rows.reduce((s, r) => s + num(r.price) * Math.max(0, Math.round(+r.qty || 0)), 0), total = Math.max(0, sub + num(f.ship) - num(f.discount))
  const costKnown = rows.filter((r) => r.name.trim()).every((r) => r.cost !== ''), cost = rows.reduce((s, r) => s + num(r.cost) * Math.max(0, Math.round(+r.qty || 0)), 0)
  const profit = total - cost - num(f.platformFee) - num(f.shipCost)
  const prodList = useMemo(() => [...products].sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0) || a.name.localeCompare(b.name)), [products])

  const pick = (i, id) => { const p = products.find((x) => x.id === id); upd(i, p ? { id: p.id, name: p.name, price: p.price, save: false } : { id: '', name: '', price: '' }) }
  const submit = (e) => {
    e.preventDefault(); setErr('')
    if (!f.name.trim()) return setErr('Nhập tên khách (hoặc tên tài khoản trên kênh bán)')
    if (f.phone.trim() && !/^(0|\+84)\d{9}$/.test(f.phone.replace(/\s/g, ''))) return setErr('Số điện thoại không hợp lệ (có thể để trống nếu khách không cung cấp)')
    if (!f.date) return setErr('Chọn ngày đặt')
    const used = rows.filter((r) => r.name.trim())
    if (!used.length) return setErr('Thêm ít nhất 1 món hàng')
    if (used.some((r) => num(r.price) <= 0 && !confirm(`Món "${r.name}" đang để giá 0₫. Vẫn tạo đơn?`))) return
    for (const r of used) { const p = products.find((x) => x.id === r.id); if (p && p.stock < r.qty && !confirm(`"${p.name}" chỉ còn ${p.stock} trong kho, bạn đặt ${r.qty}. Vẫn tạo đơn?`)) return }
    const extra = [], items = used.map((r, k) => {
      let id = r.id
      if (!id && r.save) { const np = { id: uid('sp'), name: r.name.trim(), slug: `${slugify(r.name) || 'san-pham'}-${Math.random().toString(36).slice(2, 5)}`, category: cats[0]?.id || '', price: num(r.price), stock: 0, hot: false, active: false, desc: '', image: '', images: [], colorIds: [], grams: 0, material: 'PLA', hue: 'from-accent to-amber-400' }; extra.push(np); id = np.id }
      return { key: `m${k}`, id: id || `manual-${k}`, name: r.name.trim(), color: r.color, qty: Math.max(1, Math.round(+r.qty || 1)), price: num(r.price), ...(r.cost !== '' ? { cost: num(r.cost) } : {}) }
    })
    const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0), ship = num(f.ship), disc = num(f.discount), tot = Math.max(0, subtotal + ship - disc), got = num(f.paidNow), ps = payState(tot, got)
    const created = f.date === today() ? Date.now() : new Date(`${f.date}T12:00:00`).getTime()
    onCreate({
      id: 'DH' + created.toString(36).toUpperCase().slice(-5) + Math.random().toString(36).slice(2, 5).toUpperCase(), userId: null, manual: true, external: true, source: f.source, platformId: f.platformId.trim(),
      customer: { name: f.name.trim(), phone: f.phone.trim(), address: f.address.trim() || (f.source === 'Trực tiếp' ? 'Nhận tại xưởng' : ''), note: f.note.trim(), payment: f.payment, zone: '' },
      items, subtotal, ship, discount: disc, total: tot, shipCost: num(f.shipCost), platformFee: num(f.platformFee), shipProvider: f.shipProvider, trackingCode: f.trackingCode.trim(),
      status: f.status, doneAt: f.status === 'done' ? created : 0, paid: ps === 'paid', payStatus: ps, paidAmount: got, payments: got > 0 ? [{ t: created, amount: got, method: f.pmethod, note: 'Thu khi tạo đơn' }] : [], createdAt: created,
      history: [{ t: Date.now(), text: `Tạo đơn ngoài web (kênh ${f.source}${f.platformId.trim() ? ` · mã ${f.platformId.trim()}` : ''})${f.status === 'done' ? ' – đã hoàn thành, ghi nhận doanh thu' : ''}` }],
    }, extra)
  }
  return (
    <Modal title="Lên đơn bán ngoài web" onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-5 text-sm">
        <p className="rounded-lg bg-sky-500/10 p-3 text-sky-200">Dùng cho đơn từ TikTok, Facebook, Zalo, Shopee hoặc bán trực tiếp. <b>Doanh thu chỉ được ghi nhận khi đơn chuyển sang "Hoàn thành" (đã giao).</b></p>
        <fieldset className="grid gap-3 rounded-xl border border-white/10 p-4 sm:grid-cols-3"><legend className="px-2 text-zinc-300">Đơn & khách</legend>
          <Field label="Kênh bán"><select value={f.source} onChange={(e) => set('source', e.target.value)} className={inp}>{channelsOf(st).map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Mã đơn / tài khoản trên kênh"><input value={f.platformId} onChange={(e) => set('platformId', e.target.value)} placeholder="VD: @minhanh, mã đơn TikTok" className={inp} /></Field>
          <Field label="Ngày đặt"><input type="date" max={today()} value={f.date} onChange={(e) => set('date', e.target.value)} className={inp} /></Field>
          <Field label="Tên khách"><input required value={f.name} onChange={(e) => set('name', e.target.value)} className={inp} /></Field>
          <Field label="Số điện thoại (có thể để trống)"><input value={f.phone} onChange={(e) => set('phone', e.target.value)} className={inp} /></Field>
          <Field label="Địa chỉ giao"><input value={f.address} onChange={(e) => set('address', e.target.value)} placeholder={f.source === 'Trực tiếp' ? 'Nhận tại xưởng' : ''} className={inp} /></Field>
        </fieldset>

        <fieldset className="space-y-2 rounded-xl border border-white/10 p-4"><legend className="px-2 text-zinc-300">Món hàng</legend>
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-12 gap-2 rounded-lg bg-ink-900 p-2">
              <select value={r.id} onChange={(e) => pick(i, e.target.value)} aria-label="Chọn sản phẩm có sẵn" className={`${inp} col-span-12 sm:col-span-4`}><option value="">— Chưa có trên web (nhập tự do) —</option>{prodList.map((p) => <option key={p.id} value={p.id}>{p.name}{p.active ? '' : ' (ẩn trên web)'} · {formatVND(p.price)}</option>)}</select>
              <input value={r.name} onChange={(e) => upd(i, { name: e.target.value })} placeholder="Tên món" aria-label="Tên món" className={`${inp} col-span-12 sm:col-span-4`} readOnly={!!r.id} />
              <select value={r.color} onChange={(e) => upd(i, { color: e.target.value })} aria-label="Màu" className={`${inp} col-span-6 sm:col-span-3`}><option value="">Màu</option>{colors.filter((c) => c.active).map((c) => <option key={c.id}>{c.name}</option>)}</select>
              <button type="button" onClick={() => setRows((c) => (c.length > 1 ? c.filter((_, k) => k !== i) : c))} aria-label="Xóa dòng" className="col-span-6 grid place-items-center text-zinc-500 hover:text-red-400 sm:col-span-1"><Trash2 size={16} /></button>
              <input type="number" min="1" value={r.qty} onChange={(e) => upd(i, { qty: e.target.value })} aria-label="Số lượng" placeholder="SL" className={`${inp} col-span-3 sm:col-span-2`} />
              <input type="number" min="0" step="1000" value={r.price} onChange={(e) => upd(i, { price: e.target.value })} aria-label="Đơn giá" placeholder="Giá bán / cái" className={`${inp} col-span-5 sm:col-span-3`} />
              <input type="number" min="0" step="1000" value={r.cost} onChange={(e) => upd(i, { cost: e.target.value })} aria-label="Giá vốn" placeholder="Giá vốn / cái (tuỳ chọn)" className={`${inp} col-span-4 sm:col-span-3`} />
              {!r.id && r.name.trim() && <label className="col-span-12 flex items-center gap-2 text-xs text-zinc-400 sm:col-span-4"><input type="checkbox" checked={r.save} onChange={(e) => upd(i, { save: e.target.checked })} className="accent-orange-500" />Lưu vào danh mục sản phẩm (ẩn trên web)</label>}
            </div>))}
          <button type="button" onClick={() => setRows((c) => [...c, blank()])} className="flex items-center gap-1 text-accent"><Plus size={14} />Thêm món</button>
          <p className="text-xs text-zinc-500">Giá vốn nhập vào sẽ dùng để tính lãi. Món chọn từ cửa hàng sẽ tự trừ tồn kho; món nhập tự do thì không.</p>
        </fieldset>

        <fieldset className="grid gap-3 rounded-xl border border-white/10 p-4 sm:grid-cols-4"><legend className="px-2 text-zinc-300">Tiền</legend>
          <Field label="Phí ship thu của khách (₫)"><input type="number" min="0" step="1000" value={f.ship} onChange={(e) => set('ship', e.target.value)} className={inp} /></Field>
          <Field label="Giảm giá (₫)"><input type="number" min="0" step="1000" value={f.discount} onChange={(e) => set('discount', e.target.value)} className={inp} /></Field>
          <Field label="Phí sàn / hoa hồng (₫)"><input type="number" min="0" step="1000" value={f.platformFee} onChange={(e) => set('platformFee', e.target.value)} className={inp} placeholder="VD: phí TikTok Shop" /></Field>
          <Field label="Phí ship thực trả (₫)"><input type="number" min="0" step="1000" value={f.shipCost} onChange={(e) => set('shipCost', e.target.value)} className={inp} /></Field>
          <Field label="Khách đã trả (₫)"><div className="flex gap-1"><input type="number" min="0" step="1000" value={f.paidNow} onChange={(e) => set('paidNow', e.target.value)} className={inp} placeholder="0 = chưa trả" /><button type="button" onClick={() => set('paidNow', String(total))} className={`${btn2} whitespace-nowrap !px-2`}>Đủ</button></div></Field>
          <Field label="Hình thức đã trả"><select value={f.pmethod} onChange={(e) => set('pmethod', e.target.value)} className={inp}>{PAY_METHODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label="Thanh toán của đơn"><select value={f.payment} onChange={(e) => set('payment', e.target.value)} className={inp}><option value="cod">COD / tiền mặt</option><option value="bank">Chuyển khoản</option></select></Field>
          <div className="self-end pb-1 text-right"><p className="text-xs text-zinc-500">Tổng đơn</p><b className="text-lg text-accent">{formatVND(total)}</b><p className="text-xs text-zinc-500">Còn lại {formatVND(Math.max(0, total - num(f.paidNow)))}</p></div>
        </fieldset>

        <fieldset className="grid gap-3 rounded-xl border border-white/10 p-4 sm:grid-cols-4"><legend className="px-2 text-zinc-300">Giao hàng & trạng thái</legend>
          <Field label="Trạng thái hiện tại"><select value={f.status} onChange={(e) => set('status', e.target.value)} className={inp}>{STATUSES.map((k) => <option key={k} value={k}>{ORDER_STATUS[k][0]}</option>)}</select></Field>
          <Field label="Đơn vị vận chuyển"><select value={f.shipProvider} onChange={(e) => set('shipProvider', e.target.value)} className={inp}>{carriersOf(st).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></Field>
          <Field label="Mã vận đơn"><input value={f.trackingCode} onChange={(e) => set('trackingCode', e.target.value)} className={inp} /></Field>
          <Field label="Ghi chú"><input value={f.note} onChange={(e) => set('note', e.target.value)} className={inp} /></Field>
          {f.status === 'done' && <p className="rounded-lg bg-emerald-500/10 p-2 text-xs text-emerald-200 sm:col-span-4">Đơn tạo ở trạng thái Hoàn thành nên doanh thu {formatVND(total)} được ghi nhận ngay vào ngày {f.date.split('-').reverse().join('/')}.</p>}
        </fieldset>

        {rows.some((r) => r.name.trim()) && <p className="rounded-lg bg-ink-900 p-3 text-xs text-zinc-300">{costKnown ? <>Lãi dự kiến (trừ giá vốn, phí sàn, ship thực trả): <b className={profit < 0 ? 'text-red-400' : 'text-emerald-400'}>{formatVND(profit)}</b></> : 'Nhập giá vốn cho mọi món để xem lãi dự kiến của đơn.'}</p>}
        {err && <p className="text-red-400">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={btn2}>Hủy</button><button className={btn}>Tạo đơn</button></div>
      </form>
    </Modal>
  )
}
