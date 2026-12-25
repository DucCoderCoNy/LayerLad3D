import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ExternalLink, ImagePlus, Plus, Star, Trash2, X } from 'lucide-react'
import { formatVND } from '../../data/products.js'
import { uid, useStore } from '../../lib/store.js'
import { uploadImage } from '../../lib/upload.js'
import { productPath, slugify } from '../../lib/seo.js'
import { logMoves, prodMove } from '../../lib/warehouse.js'
import { MAX_COMBO, MAX_NOTE_FIELDS, MAX_TIERS, comboOf, comboRetail, comboStock, needsChoice, saleOf, salePrice, tierPrice, tiersOf, variantsOf } from '../../lib/product.js'
import { shownSold, soldMinOf } from '../../lib/sold.js'
import StorageErrorHelp from '../../components/StorageErrorHelp.jsx'
import ProductCard from '../../components/ProductCard.jsx'
import { Field, btn, btn2, inp } from '../../components/ui.jsx'

export const EMPTY = { name: '', slug: '', category: '', price: 39000, stock: 20, hot: false, active: true, desc: '', details: '', specs: [], varLabel: '', variants: [], noteFields: [], noteHint: '', image: '', images: [], colorIds: [], noColor: false, grams: 0, material: 'PLA', hue: 'from-accent to-amber-400' }
const MAX_IMAGES = 8
const SPEC_HINT = ['Chất liệu', 'Kích thước', 'Trọng lượng', 'Bảo hành']
// Giờ máy ↔ ô chọn ngày giờ (datetime-local)
const toLocal = (ms) => (ms ? new Date(+ms - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '')
const fromLocal = (s) => (s ? new Date(s).getTime() : 0)
const saleForm = (s) => ({ pct: s?.pct || '', start: toLocal(s?.start), end: toLocal(s?.end), limit: s?.limit || '' })
const SECTIONS = [['co-ban', 'Thông tin cơ bản'], ['gia-kho', 'Giá & tồn kho'], ['khuyen-mai', 'Combo & flash sale'], ['anh', 'Ảnh sản phẩm'], ['mo-ta', 'Mô tả & thông số'], ['ghi-chu', 'Ghi chú của khách'], ['mau', 'Màu sắc'], ['ban-kem', 'Lượt bán & mua kèm'], ['san-xuat', 'Sản xuất']]

/** Công tắc bật/tắt dùng chung (Đang bán, Nổi bật…) */
export const Switch = ({ on, onChange, label, small }) => (
  <button type="button" role="switch" aria-checked={!!on} aria-label={label} title={label} onClick={() => onChange(!on)}
    className={`relative inline-flex shrink-0 items-center rounded-full transition ${small ? 'h-5 w-9' : 'h-6 w-11'} ${on ? 'bg-accent' : 'bg-white/15'}`}>
    <span className={`inline-block rounded-full bg-paper shadow transition ${small ? 'h-4 w-4' : 'h-5 w-5'} ${on ? (small ? 'translate-x-[18px]' : 'translate-x-[22px]') : 'translate-x-0.5'}`} />
  </button>
)

const Card = ({ id, title, hint, children }) => (
  <section id={id} className="scroll-mt-24 rounded-2xl border border-white/10 bg-ink-800 p-5">
    <h3 className="font-semibold text-white">{title}</h3>{hint && <p className="mt-0.5 text-xs text-zinc-500">{hint}</p>}
    <div className="mt-4 space-y-4">{children}</div>
  </section>
)

/** Form sửa / thêm sản phẩm toàn màn hình: chia mục, menu nhảy nhanh, xem trước thẻ sản phẩm, danh sách việc còn thiếu */
export default function ProductEditor({ product, onClose }) {
  const [products, setProducts] = useStore('products'), [cats] = useStore('categories'), [colors] = useStore('colors'), [st] = useStore('settings'), [addQ, setAddQ] = useState(''), [cbQ, setCbQ] = useState('')
  const init = useMemo(() => (product ? { ...EMPTY, ...product, images: product.images?.length ? product.images : product.image ? [product.image] : [], colorIds: product.colorIds || [], variants: product.variants || [], specs: product.specs || [], noteFields: product.noteFields || [], noteHint: product.noteHint || '', addons: product.addons || [], tiers: product.tiers || [], combo: product.combo || [], sale: saleForm(product.sale) } : { ...EMPTY, tiers: [], combo: [], sale: saleForm(), category: cats[0]?.id || '' }), [product]) // eslint-disable-line
  const [e, setE] = useState(init), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [drag, setDrag] = useState(false), [sec, setSec] = useState('co-ban')
  const body = useRef(null)
  const set = (k, v) => setE((c) => ({ ...c, [k]: v }))
  const imgs = e.images, dirty = JSON.stringify(e) !== JSON.stringify(init)
  const hasVar = e.variants.length > 0, isCombo = e.combo.length > 0
  const vPrice = hasVar ? Math.min(...e.variants.map((v) => +v.price || 0)) : +e.price || 0, vStock = hasVar ? e.variants.reduce((t, v) => t + (+v.stock || 0), 0) : +e.stock || 0

  const close = () => (!dirty || confirm('Có thay đổi chưa lưu. Đóng mà không lưu?')) && onClose()
  useEffect(() => {
    const k = (ev) => { if (ev.key === 'Escape') close(); if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') { ev.preventDefault(); document.getElementById('pe-save')?.click() } }
    addEventListener('keydown', k); document.body.style.overflow = 'hidden'
    return () => { removeEventListener('keydown', k); document.body.style.overflow = '' }
  })
  // Đánh dấu mục đang xem trong menu trái khi cuộn
  useEffect(() => {
    const el = body.current; if (!el) return
    const f = () => { const top = el.getBoundingClientRect().top + 120; let cur = SECTIONS[0][0]; for (const [id] of SECTIONS) { const s = document.getElementById(id); if (s && s.getBoundingClientRect().top <= top) cur = id } setSec(cur) }
    el.addEventListener('scroll', f); return () => el.removeEventListener('scroll', f)
  }, [])
  const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  /** Tải nhiều ảnh (chọn file hoặc kéo thả): thu nhỏ rồi đưa lên kho ảnh */
  const addFiles = async (files) => {
    files = files.filter((f) => /^image\/(jpeg|png|webp)$/.test(f.type))
    if (!files.length) return
    if (imgs.length + files.length > MAX_IMAGES) return setErr(`Tối đa ${MAX_IMAGES} ảnh cho mỗi sản phẩm`)
    setBusy(true); setErr('')
    try { const urls = []; for (const f of files) urls.push(await uploadImage(f, 'products')); setE((c) => ({ ...c, images: [...c.images, ...urls] })) } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  const move = (i, d) => { const a = [...imgs], j = i + d; if (j < 0 || j >= a.length) return;[a[i], a[j]] = [a[j], a[i]]; set('images', a) }
  const cover = (i) => set('images', [imgs[i], ...imgs.filter((_, k) => k !== i)])
  const setVar = (i, k, v) => set('variants', e.variants.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  const addVar = () => set('variants', [...e.variants, { id: uid('v'), name: '', price: e.price, stock: e.variants.length ? 0 : e.stock, image: '' }])
  const setNote = (i, k, v) => set('noteFields', e.noteFields.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  const setSpec = (i, k, v) => set('specs', e.specs.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  const toggleColor = (id) => set('colorIds', e.colorIds.includes(id) ? e.colorIds.filter((x) => x !== id) : [...e.colorIds, id])

  // Việc còn thiếu (chỉ gợi ý, không chặn lưu – trừ tên)
  const checks = [
    ['Có tên sản phẩm', !!e.name.trim(), 'co-ban'],
    ['Có ít nhất 1 ảnh', imgs.length > 0, 'anh'],
    ['Nên có từ 3 ảnh', imgs.length >= 3, 'anh'],
    ['Có mô tả ngắn', !!e.desc.trim(), 'co-ban'],
    ['Có mô tả chi tiết', !!e.details.trim(), 'mo-ta'],
    ['Có thông số', e.specs.some((x) => x.k.trim() && x.v.trim()), 'mo-ta'],
    ['Giá lớn hơn 0', vPrice > 0, 'gia-kho'],
    ['Còn hàng trong kho', vStock > 0, 'gia-kho'],
    ['Đã nhập gram nhựa', +e.grams > 0, 'san-xuat'],
  ]
  const done = checks.filter((c) => c[1]).length

  const save = (ev) => {
    ev?.preventDefault()
    if (!e.name.trim()) { go('co-ban'); return setErr('Chưa nhập tên sản phẩm') }
    if (hasVar && e.variants.some((v) => !v.name.trim())) { go('gia-kho'); return setErr('Có phân loại chưa đặt tên') }
    if (e.noteFields.some((x) => !x.label.trim())) { go('ghi-chu'); return setErr('Có ô ghi chú chưa đặt tên') }
    if (isCombo && (e.combo.length < 2 || hasVar)) { go('khuyen-mai'); return setErr(hasVar ? 'Combo không chia phân loại được – xóa phân loại hoặc bỏ combo' : 'Combo cần ít nhất 2 món') }
    const sp = Math.min(90, +e.sale.pct || 0), os = product?.sale, keep = (k) => { const v = fromLocal(e.sale[k]); return os && Math.floor(+os[k] / 60000) === Math.floor(v / 60000) ? +os[k] : v } // ô giờ bỏ giây → giữ đúng mốc cũ
    const s0 = keep('start'), s1 = keep('end')
    if (sp > 0 && (!s0 || !s1 || s1 <= s0)) { go('khuyen-mai'); return setErr('Flash sale: chọn giờ bắt đầu và giờ kết thúc (kết thúc sau bắt đầu)') }
    const oldSale = product?.sale, sale = sp > 0 ? { pct: sp, start: s0, end: s1, limit: Math.max(0, Math.floor(+e.sale.limit || 0)), sold: oldSale && +oldSale.start === s0 ? +oldSale.sold || 0 : 0 } : null
    const combo = isCombo ? comboOf(e) : []
    const base = slugify(e.slug || e.name) || 'san-pham'
    let slug = base, n = 2
    while (products.some((x) => x.id !== e.id && x.slug === slug)) slug = `${base}-${n++}` // slug không trùng
    const variants = e.variants.map((v) => ({ ...v, name: v.name.trim(), price: Math.max(0, +v.price || 0), stock: Math.max(0, Math.floor(+v.stock || 0)), image: imgs.includes(v.image) ? v.image : '' }))
    const specs = e.specs.filter((x) => x.k.trim() && x.v.trim()).map((x) => ({ k: x.k.trim(), v: x.v.trim() }))
    const noteFields = e.noteFields.slice(0, MAX_NOTE_FIELDS).map((x) => ({ id: x.id || uid('nf'), label: x.label.trim().slice(0, 40), ph: (x.ph || '').trim().slice(0, 60), max: Math.min(200, Math.max(1, Math.floor(+x.max || 30))), req: !!x.req }))
    const p = { ...e, name: e.name.trim(), slug, price: Math.max(0, +e.price || 0), stock: Math.max(0, Math.floor(+e.stock || 0)), grams: +e.grams || 0, soldExtra: Math.max(0, Math.floor(+e.soldExtra || 0)), addons: (e.addons || []).filter((x) => x !== e.id).slice(0, 4), images: imgs, image: imgs[0] || '', variants, specs, noteFields, tiers: tiersOf(e), combo, sale, noteHint: noteFields.length ? (e.noteHint || '').trim().slice(0, 200) : '',
      ...(variants.length && { price: Math.min(...variants.map((v) => v.price)), stock: variants.reduce((t, v) => t + v.stock, 0) }) }
    if (combo.length) p.stock = comboStock(p, products) // tồn kho combo = món bên trong ít nhất
    const old = p.id && products.find((x) => x.id === p.id)
    if (old && old.stock !== p.stock && !combo.length) logMoves([prodMove(p, p.stock - old.stock, 'Điều chỉnh', p.stock, { note: 'Sửa tồn kho trong trang Sản phẩm' })])
    const nid = uid('sp')
    if (!p.id && p.stock > 0 && !combo.length) logMoves([prodMove({ ...p, id: nid }, p.stock, 'Nhập kho', p.stock, { note: 'Tồn kho khi tạo sản phẩm' })])
    setProducts((c) => (p.id ? c.map((x) => (x.id === p.id ? { ...p, sold: x.sold, reviews: x.reviews, rating: x.rating, rcount: x.rcount, ...(sale && x.sale && +x.sale.start === sale.start && { sale: { ...sale, sold: +x.sale.sold || 0 } }) } : x)) : [{ ...p, id: nid, createdAt: Date.now() }, ...c])); onClose()
  }
  const preview = { ...e, id: e.id || 'preview', images: imgs, image: imgs[0] || '', price: vPrice, stock: vStock }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-ink-950">
      {/* Thanh trên cùng */}
      <div className="flex items-center gap-3 border-b border-white/10 bg-ink-900 px-4 py-3 md:px-6">
        <button onClick={close} aria-label="Đóng" className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white"><X size={20} /></button>
        <div className="min-w-0">
          <p className="text-xs text-zinc-500">{product?.id ? 'Sửa sản phẩm' : 'Thêm sản phẩm mới'}</p>
          <h2 className="truncate font-display text-lg font-bold text-white">{e.name || 'Sản phẩm chưa đặt tên'}</h2>
        </div>
        <span className={`ml-2 hidden rounded-full px-2.5 py-1 text-xs font-medium sm:inline ${e.active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-white/10 text-zinc-400'}`}>{e.active ? 'Đang bán' : 'Đang ẩn'}</span>
        <div className="ml-auto flex items-center gap-2">
          {dirty && <span className="hidden text-xs text-amber-300 md:inline">● Chưa lưu</span>}
          {product?.id && product.active && <a href={productPath(product)} target="_blank" rel="noreferrer" className={`${btn2} hidden items-center gap-1.5 md:flex`}><ExternalLink size={15} />Xem trên web</a>}
          <button onClick={close} className={btn2}>Hủy</button>
          <button id="pe-save" onClick={save} disabled={busy} className={btn}>{busy ? 'Đang tải ảnh…' : 'Lưu'}</button>
        </div>
      </div>

      <div ref={body} className="flex-1 overflow-y-auto">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 md:px-6 lg:grid-cols-[200px_1fr] xl:grid-cols-[200px_1fr_300px]">
          {/* Menu nhảy nhanh */}
          <nav className="hidden lg:block" aria-label="Các mục">
            <ul className="sticky top-6 space-y-1">{SECTIONS.map(([id, l]) => {
              const bad = checks.some((c) => c[2] === id && !c[1])
              return <li key={id}><button type="button" onClick={() => go(id)} className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition ${sec === id ? 'bg-accent/10 font-semibold text-accent' : 'text-zinc-400 hover:bg-white/5 hover:text-white'}`}>{l}{bad ? <i className="h-1.5 w-1.5 rounded-full bg-amber-400" /> : <Check size={14} className="text-emerald-400" />}</button></li>
            })}</ul>
          </nav>

          <form onSubmit={save} className="min-w-0 space-y-5">
            {err && <div className="space-y-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3"><p className="text-sm text-red-300">{err}</p><StorageErrorHelp message={err} /></div>}

            <Card id="co-ban" title="Thông tin cơ bản">
              <Field label="Tên sản phẩm *"><input value={e.name} onChange={(x) => set('name', x.target.value)} placeholder="Vd: Móc khóa clicker con heo" className={`${inp} !py-2.5 !text-base`} autoFocus={!product} /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Danh mục"><select value={e.category} onChange={(x) => set('category', x.target.value)} className={inp}>{cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></Field>
                <Field label="Đường dẫn (để trống = tự tạo từ tên)"><input value={e.slug} onChange={(x) => set('slug', x.target.value)} placeholder={slugify(e.name) || 'tu-dong'} className={inp} /></Field>
              </div>
              <Field label="Mô tả ngắn (hiện cạnh giá, 1–2 câu)"><textarea rows={2} maxLength={300} value={e.desc} onChange={(x) => set('desc', x.target.value)} className={inp} /></Field>
              <div className="flex flex-wrap gap-6 rounded-xl bg-ink-900 p-3">
                <label className="flex items-center gap-3 text-sm text-white"><Switch on={e.active} onChange={(v) => set('active', v)} label="Đang bán" /><span>Đang bán<span className="block text-xs text-zinc-500">Tắt = ẩn khỏi cửa hàng</span></span></label>
                <label className="flex items-center gap-3 text-sm text-white"><Switch on={e.hot} onChange={(v) => set('hot', v)} label="Nổi bật" /><span>Nổi bật<span className="block text-xs text-zinc-500">Hiện ở trang chủ, nhãn "Bán chạy"</span></span></label>
              </div>
            </Card>

            <Card id="gia-kho" title="Giá & tồn kho" hint="Có phân loại (vd Cỡ nhỏ / Cỡ lớn) thì mỗi loại có giá và tồn kho riêng; cửa hàng hiện giá thấp nhất và tổng tồn kho.">
              {!hasVar ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Giá bán (₫)"><input type="number" min="0" step="1000" value={e.price} onChange={(x) => set('price', x.target.value)} className={`${inp} !text-base`} /></Field>
                  {isCombo ? <Field label="Tồn kho (cái)"><p className="py-2 text-sm text-zinc-400">Combo: tự tính theo món bên trong ({comboStock(e, products)} bộ)</p></Field>
                    : <Field label="Tồn kho (cái)"><input type="number" min="0" value={e.stock} onChange={(x) => set('stock', x.target.value)} className={`${inp} !text-base`} /></Field>}
                </div>
              ) : (
                <>
                  <Field label="Tên nhóm phân loại (khách thấy, vd Kích thước)"><input value={e.varLabel} onChange={(x) => set('varLabel', x.target.value)} placeholder="Phân loại" className={`${inp} sm:max-w-xs`} /></Field>
                  <div className="overflow-x-auto rounded-xl border border-white/10">
                    <table className="w-full min-w-[560px] text-sm">
                      <thead className="bg-white/5 text-left text-xs text-zinc-400"><tr><th className="p-2.5">Tên loại</th><th className="p-2.5">Giá (₫)</th><th className="p-2.5">Tồn kho</th><th className="p-2.5">Ảnh khi chọn</th><th /></tr></thead>
                      <tbody>{e.variants.map((v, i) => (
                        <tr key={v.id} className="border-t border-white/10">
                          <td className="p-2"><input value={v.name} onChange={(x) => setVar(i, 'name', x.target.value)} placeholder="Vd: Cỡ lớn" aria-label="Tên loại" className={inp} /></td>
                          <td className="w-36 p-2"><input type="number" min="0" step="1000" value={v.price} onChange={(x) => setVar(i, 'price', x.target.value)} aria-label="Giá" className={inp} /></td>
                          <td className="w-28 p-2"><input type="number" min="0" value={v.stock} onChange={(x) => setVar(i, 'stock', x.target.value)} aria-label="Tồn kho" className={`${inp} ${+v.stock <= 0 ? '!border-red-500/40' : ''}`} /></td>
                          <td className="w-44 p-2"><div className="flex items-center gap-2">{v.image && <img src={v.image} alt="" className="h-8 w-8 rounded object-cover" />}<select value={v.image || ''} onChange={(x) => setVar(i, 'image', x.target.value)} aria-label="Ảnh của loại" className={inp}><option value="">Mặc định</option>{imgs.map((u, k) => <option key={u} value={u}>Ảnh {k + 1}</option>)}</select></div></td>
                          <td className="w-10 p-2"><button type="button" onClick={() => set('variants', e.variants.filter((_, j) => j !== i))} aria-label="Xóa loại" className="p-2 text-zinc-400 hover:text-red-400"><Trash2 size={16} /></button></td>
                        </tr>))}</tbody>
                    </table>
                  </div>
                  <p className="text-sm text-zinc-400">Cửa hàng hiện: giá từ <b className="text-white">{formatVND(vPrice)}</b> · tổng tồn kho <b className="text-white">{vStock}</b></p>
                </>)}
              <button type="button" onClick={addVar} className="flex items-center gap-1 text-sm font-medium text-accent"><Plus size={15} />{hasVar ? 'Thêm phân loại' : 'Chia phân loại (giá / tồn kho riêng từng loại)'}</button>
              <div className="border-t border-white/10 pt-4">
                <p className="mb-2 text-sm text-white">Giảm giá khi mua nhiều <span className="text-zinc-500">(tối đa 3 mức – số lượng tính chung mọi màu / phân loại, áp dụng trước mã khuyến mãi)</span></p>
                {st.tierOn === false && <p className="mb-2 rounded-lg bg-amber-500/10 p-2 text-xs text-amber-200">Cả shop đang tắt giảm giá mua nhiều (Quản lý trang bán hàng → Khách thân thiết & mua nhiều) – mức đặt ở đây chưa áp dụng cho khách.</p>}
                {e.tiers.map((t, i) => (
                  <div key={i} className="mb-2 flex flex-wrap items-center gap-2 text-sm text-zinc-400">Từ
                    <input type="number" min="2" value={t.min} onChange={(x) => set('tiers', e.tiers.map((y, j) => (j === i ? { ...y, min: x.target.value } : y)))} aria-label="Số lượng từ" className={`${inp} w-20`} />cái giảm
                    <input type="number" min="1" max="90" value={t.pct} onChange={(x) => set('tiers', e.tiers.map((y, j) => (j === i ? { ...y, pct: x.target.value } : y)))} aria-label="Phần trăm giảm" className={`${inp} w-20`} />%
                    {+t.min >= 2 && +t.pct > 0 && <span className="text-xs text-emerald-400">→ {formatVND(tierPrice(hasVar ? vPrice : +e.price || 0, Math.min(90, +t.pct)))}/cái{hasVar && ' (loại rẻ nhất)'}</span>}
                    <button type="button" onClick={() => set('tiers', e.tiers.filter((_, j) => j !== i))} aria-label="Xóa mức" className="p-1.5 text-zinc-400 hover:text-red-400"><Trash2 size={15} /></button>
                  </div>))}
                {e.tiers.length < MAX_TIERS && <button type="button" onClick={() => set('tiers', [...e.tiers, { min: (+e.tiers.at(-1)?.min || 1) + 2, pct: (+e.tiers.at(-1)?.pct || 0) + 5 }])} className="flex items-center gap-1 text-sm font-medium text-accent"><Plus size={15} />Thêm mức giảm</button>}
              </div>
            </Card>

            <Card id="khuyen-mai" title="Combo & flash sale" hint="Combo: gộp 2–5 món (không chia phân loại) bán với giá riêng; tồn kho combo tự tính theo món bên trong ít nhất, bán combo thì trừ kho từng món. Flash sale: giảm % trong khung giờ, có thể giới hạn số suất – hết giờ hoặc hết suất tự về giá thường. Món đang flash sale không cộng thêm giảm khi mua nhiều.">
              <div>
                <p className="mb-2 text-sm text-white">Combo / set quà {isCombo && <span className="text-zinc-500">({e.combo.length}/{MAX_COMBO} món)</span>}</p>
                {e.combo.map((c, i) => { const x = products.find((y) => y.id === c.id); return (
                  <div key={c.id} className="mb-2 flex flex-wrap items-center gap-2 text-sm">
                    <span className="min-w-0 flex-1 text-zinc-200">{x?.name || 'Sản phẩm đã xóa'} <span className="text-zinc-500">· {formatVND(x?.price || 0)} · còn {x?.stock ?? 0}</span></span>
                    <input type="number" min="1" max="99" value={c.n} onChange={(v) => set('combo', e.combo.map((y, j) => (j === i ? { ...y, n: v.target.value } : y)))} aria-label="Số lượng trong combo" className={`${inp} w-20`} />cái
                    <button type="button" onClick={() => set('combo', e.combo.filter((_, j) => j !== i))} aria-label="Bỏ khỏi combo" className="p-1.5 text-zinc-400 hover:text-red-400"><Trash2 size={15} /></button>
                  </div>) })}
                {e.combo.length < MAX_COMBO && <>
                  <input value={cbQ} onChange={(x) => setCbQ(x.target.value)} placeholder={isCombo ? 'Thêm món vào combo…' : 'Gõ tên món để biến sản phẩm này thành combo…'} className={inp} />
                  {cbQ.trim() && <div className="mt-1 max-h-48 overflow-y-auto rounded-xl border border-white/10">{products.filter((x) => x.id !== e.id && !variantsOf(x).length && !comboOf(x).length && !e.combo.some((c) => c.id === x.id) && x.name.toLowerCase().includes(cbQ.trim().toLowerCase())).slice(0, 8).map((x) => (
                    <button type="button" key={x.id} onClick={() => { set('combo', [...e.combo, { id: x.id, n: 1 }]); setCbQ('') }} className="flex w-full items-center justify-between gap-2 border-b border-white/5 px-3 py-2 text-left text-sm text-zinc-200 last:border-0 hover:bg-white/5">
                      <span>{x.name}</span><span className="text-zinc-500">{formatVND(x.price)}</span></button>))}</div>}
                </>}
                {isCombo && (() => { const retail = comboRetail(e, products), stock = comboStock(e, products); return <p className="mt-2 text-sm text-zinc-400">Mua lẻ: <b className="text-white">{formatVND(retail)}</b> · giá combo (ô Giá bán): <b className="text-accent">{formatVND(+e.price || 0)}</b>{retail > +e.price && <span className="text-emerald-400"> · khách tiết kiệm {formatVND(retail - (+e.price || 0))}</span>} · tồn kho combo: <b className="text-white">{stock}</b></p> })()}
              </div>
              <div className="border-t border-white/10 pt-4">
                <p className="mb-2 text-sm text-white">⚡ Flash sale {saleOf(product || {}) && <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-300">Đang chạy · đã bán {product.sale.sold || 0}{+product.sale.limit > 0 && `/${product.sale.limit}`} suất</span>}</p>
                <div className="grid gap-3 sm:grid-cols-4">
                  <Field label="Giảm (%)"><input type="number" min="0" max="90" value={e.sale.pct} onChange={(x) => set('sale', { ...e.sale, pct: x.target.value })} placeholder="0 = tắt" className={inp} /></Field>
                  <Field label="Bắt đầu"><input type="datetime-local" value={e.sale.start} onChange={(x) => set('sale', { ...e.sale, start: x.target.value })} className={inp} /></Field>
                  <Field label="Kết thúc"><input type="datetime-local" value={e.sale.end} onChange={(x) => set('sale', { ...e.sale, end: x.target.value })} className={inp} /></Field>
                  <Field label="Số suất (0 = không giới hạn)"><input type="number" min="0" value={e.sale.limit} onChange={(x) => set('sale', { ...e.sale, limit: x.target.value })} placeholder="0" className={inp} /></Field>
                </div>
                {+e.sale.pct > 0 && <p className="mt-2 text-sm text-zinc-400">Giá sale: <b className="text-accent">{formatVND(salePrice(vPrice, Math.min(90, +e.sale.pct)))}</b>{hasVar && ' (loại rẻ nhất; các loại khác cũng giảm cùng %)'}. Đổi giờ bắt đầu thì số suất đã bán được tính lại từ 0.</p>}
                {+e.sale.pct > 0 && <button type="button" onClick={() => set('sale', saleForm())} className="mt-1 text-sm text-red-400 hover:underline">Tắt flash sale</button>}
              </div>
            </Card>
            <Card id="anh" title={`Ảnh sản phẩm (${imgs.length}/${MAX_IMAGES})`} hint="Ảnh đầu tiên là ảnh bìa. Kéo thả ảnh vào khung hoặc bấm để chọn; dùng mũi tên để đổi thứ tự.">
              <div onDragOver={(x) => { x.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={(x) => { x.preventDefault(); setDrag(false); addFiles([...x.dataTransfer.files]) }}
                className={`grid grid-cols-2 gap-3 rounded-xl border-2 border-dashed p-3 transition sm:grid-cols-3 md:grid-cols-4 ${drag ? 'border-accent bg-accent/5' : 'border-transparent'}`}>
                {imgs.map((u, i) => (
                  <div key={u} className={`group relative overflow-hidden rounded-xl border ${i === 0 ? 'border-accent' : 'border-white/10'}`}>
                    <img src={u} alt="" loading="lazy" className="aspect-square w-full object-cover" />
                    {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-onaccent">Ảnh bìa</span>}
                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent p-1.5 text-paper">
                      <button type="button" onClick={() => move(i, -1)} aria-label="Dời trước" className="rounded p-1 hover:bg-white/20"><ArrowLeft size={15} /></button>
                      {i > 0 && <button type="button" onClick={() => cover(i)} title="Đặt làm ảnh bìa" className="rounded p-1 hover:bg-white/20"><Star size={15} /></button>}
                      <button type="button" onClick={() => set('images', imgs.filter((_, k) => k !== i))} aria-label="Xóa ảnh" className="rounded p-1 hover:bg-red-500/60"><Trash2 size={15} /></button>
                      <button type="button" onClick={() => move(i, 1)} aria-label="Dời sau" className="rounded p-1 hover:bg-white/20"><ArrowRight size={15} /></button>
                    </div>
                  </div>))}
                {imgs.length < MAX_IMAGES && (
                  <label className="grid aspect-square cursor-pointer place-items-center rounded-xl border-2 border-dashed border-white/20 text-center text-xs text-zinc-400 transition hover:border-accent hover:text-accent">
                    <span><ImagePlus size={24} className="mx-auto mb-1" />{busy ? 'Đang tải…' : <>Thêm ảnh<br />hoặc kéo thả vào đây</>}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(x) => { const f = [...(x.target.files || [])]; x.target.value = ''; addFiles(f) }} className="hidden" disabled={busy} />
                  </label>)}
              </div>
            </Card>

            <Card id="mo-ta" title="Mô tả & thông số">
              <Field label="Mô tả chi tiết (xuống dòng để tách đoạn; dòng bắt đầu bằng “- ” thành gạch đầu dòng)"><textarea rows={7} value={e.details} onChange={(x) => set('details', x.target.value)} placeholder={'Món quà nhỏ xinh cho bàn học...\n- In nhựa PLA an toàn\n- Bề mặt mịn, không bavia'} className={inp} /></Field>
              <div>
                <p className="mb-2 text-sm text-zinc-300">Bảng thông số</p>
                <div className="space-y-2">{e.specs.map((x, i) => (
                  <div key={i} className="flex gap-2">
                    <input value={x.k} onChange={(v) => setSpec(i, 'k', v.target.value)} placeholder={SPEC_HINT[i % 4]} aria-label="Tên thông số" className={`${inp} w-44 shrink-0`} />
                    <input value={x.v} onChange={(v) => setSpec(i, 'v', v.target.value)} placeholder="Giá trị" aria-label="Giá trị" className={inp} />
                    <button type="button" onClick={() => set('specs', e.specs.filter((_, j) => j !== i))} aria-label="Xóa thông số" className="p-2 text-zinc-400 hover:text-red-400"><Trash2 size={16} /></button>
                  </div>))}</div>
                <button type="button" onClick={() => set('specs', [...e.specs, { k: SPEC_HINT[e.specs.length] || '', v: '' }])} className="mt-2 flex items-center gap-1 text-sm font-medium text-accent"><Plus size={15} />Thêm thông số</button>
              </div>
            </Card>

            <Card id="ghi-chu" title="Ghi chú của khách khi đặt" hint="Dùng cho sản phẩm in theo yêu cầu: khách phải điền nội dung (tên cần in, ngày, lời chúc…) trước khi bỏ vào giỏ. Tối đa 3 ô.">
              <div className="space-y-3">{e.noteFields.map((x, i) => (
                <div key={x.id || i} className="grid gap-2 rounded-xl border border-white/10 bg-ink-900/60 p-3 sm:grid-cols-[1fr_1fr_6rem_auto_auto] sm:items-end">
                  <Field label={`Tên ô ${i + 1}`}><input value={x.label} onChange={(v) => setNote(i, 'label', v.target.value)} placeholder="VD: Tên cần in" className={inp} /></Field>
                  <Field label="Chữ gợi ý"><input value={x.ph || ''} onChange={(v) => setNote(i, 'ph', v.target.value)} placeholder="VD: Minh Anh" className={inp} /></Field>
                  <Field label="Tối đa ký tự"><input type="number" min="1" max="200" value={x.max} onChange={(v) => setNote(i, 'max', v.target.value)} className={inp} /></Field>
                  <label className="flex items-center gap-2 pb-2 text-sm text-zinc-300"><Switch small on={x.req} onChange={(v) => setNote(i, 'req', v)} label="Bắt buộc" />Bắt buộc</label>
                  <button type="button" onClick={() => set('noteFields', e.noteFields.filter((_, j) => j !== i))} aria-label="Xóa ô ghi chú" className="p-2 pb-2.5 text-zinc-400 hover:text-red-400"><Trash2 size={16} /></button>
                </div>))}</div>
              {e.noteFields.length < MAX_NOTE_FIELDS && <button type="button" onClick={() => set('noteFields', [...e.noteFields, { id: uid('nf'), label: e.noteFields.length ? '' : 'Tên cần in', ph: '', max: 20, req: !e.noteFields.length }])} className="flex items-center gap-1 text-sm font-medium text-accent"><Plus size={15} />Thêm ô ghi chú</button>}
              {e.noteFields.length > 0 && <Field label="Hướng dẫn cho khách (tùy chọn)"><input value={e.noteHint} maxLength={200} onChange={(v) => set('noteHint', v.target.value)} placeholder="VD: Tên dài quá 12 ký tự thì chữ sẽ nhỏ, nên viết không dấu nếu muốn chữ dày" className={inp} /></Field>}
            </Card>

            <Card id="mau" title="Màu sắc khách được chọn" hint={e.noColor ? 'Khách không chọn màu: trang sản phẩm ẩn dãy màu, đơn hàng không ghi màu.' : e.colorIds.length ? `Đã chọn ${e.colorIds.length} màu.` : 'Chưa chọn màu nào = khách được chọn mọi màu đang bật.'}>
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/10 bg-ink-900 px-4 py-3">
                <span><b className="block text-sm text-white">Cho khách chọn màu</b><small className="text-zinc-500">Tắt khi màu đã cố định theo mẫu / như hình (khách chỉ chọn mẫu)</small></span>
                <input type="checkbox" role="switch" checked={!e.noColor} onChange={(v) => set('noColor', !v.target.checked)} className="h-5 w-5 accent-orange-500" />
              </label>
              {!e.noColor && <>
              <div className="flex flex-wrap gap-2">
                {colors.filter((c) => c.active).sort((a, b) => (a.sort || 0) - (b.sort || 0)).map((c) => (
                  <button type="button" key={c.id} onClick={() => toggleColor(c.id)} className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition ${e.colorIds.includes(c.id) ? 'border-accent bg-accent/10 text-white' : 'border-white/10 text-zinc-400 hover:border-white/30'}`}>
                    <i className="h-4 w-4 rounded-full border border-white/20" style={{ background: c.hex }} />{c.name}{e.colorIds.includes(c.id) && <Check size={14} className="text-accent" />}</button>))}
              </div>
              {e.colorIds.length > 0 && <button type="button" onClick={() => set('colorIds', [])} className="text-xs text-zinc-400 hover:text-white">Bỏ chọn hết (cho chọn mọi màu)</button>}
              </>}
            </Card>

            <Card id="ban-kem" title="Lượt bán & thường mua kèm" hint="Bán thực tế tự đếm từ Đơn hàng (đơn web + đơn ngoài bạn lên tay), không tính đơn hủy và đơn chờ cọc.">
              {(() => { const real = +product?.sold || 0, extra = Math.max(0, Math.floor(+e.soldExtra || 0)), min = soldMinOf(st), show = shownSold({ sold: real, soldExtra: extra }, st); return <>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[['Bán thực tế', real], ['Cộng thêm', extra], ['Khách đang thấy', show ? `Đã bán ${show}` : `Ẩn (dưới ${min})`]].map(([l, n]) => <div key={l} className="rounded-xl border border-white/10 bg-ink-900 p-3"><p className="text-xs text-zinc-500">{l}</p><b className="mt-1 block text-sm text-white sm:text-base">{n}</b></div>)}
                </div>
                <Field label="Đã bán ngoài hệ thống (cái) – chỉ ghi số đã bán thật nhưng không có trong mục Đơn hàng"><input type="number" min="0" value={e.soldExtra ?? ''} onChange={(x) => set('soldExtra', x.target.value)} placeholder="0" className={`${inp} sm:max-w-xs`} /></Field>
                <p className="text-xs text-zinc-500">Vd bán trước khi có web, bán ở hội chợ. Ghi số không đúng thật là thông tin sai cho khách (Luật Bảo vệ quyền lợi người tiêu dùng). Đủ {min} lượt mới hiện cho khách – đổi ngưỡng ở Quản lý trang bán hàng → Giao diện.</p>
              </> })()}
              <div className="border-t border-white/10 pt-4">
                <p className="mb-2 text-sm text-white">Thường mua kèm <span className="text-zinc-500">({e.addons.length}/4 – khách tick để thêm cùng lúc)</span></p>
                {e.addons.length > 0 && <div className="mb-2 flex flex-wrap gap-2">{e.addons.map((id) => { const x = products.find((y) => y.id === id); return <span key={id} className="flex items-center gap-1.5 rounded-full border border-accent/50 bg-accent/10 py-1 pl-3 pr-1.5 text-sm text-white">{x?.name || 'Sản phẩm đã xóa'}<button type="button" onClick={() => set('addons', e.addons.filter((y) => y !== id))} aria-label="Bỏ" className="p-0.5 text-zinc-400 hover:text-red-400"><X size={14} /></button></span> })}</div>}
                {e.addons.length < 4 && <>
                  <input value={addQ} onChange={(x) => setAddQ(x.target.value)} placeholder="Gõ tên sản phẩm để thêm…" className={inp} />
                  {addQ.trim() && <div className="mt-1 max-h-48 overflow-y-auto rounded-xl border border-white/10">{products.filter((x) => x.id !== e.id && !e.addons.includes(x.id) && x.name.toLowerCase().includes(addQ.trim().toLowerCase())).slice(0, 8).map((x) => (
                    <button type="button" key={x.id} onClick={() => { set('addons', [...e.addons, x.id]); setAddQ('') }} className="flex w-full items-center justify-between gap-2 border-b border-white/5 px-3 py-2 text-left text-sm text-zinc-200 last:border-0 hover:bg-white/5">
                      <span className="line-clamp-1">{x.name}</span><span className="shrink-0 text-xs text-zinc-500">{formatVND(x.price)}{needsChoice(x, colors) ? ' · cần chọn phân loại (không hiện)' : !x.active ? ' · đang ẩn' : ''}</span></button>))}</div>}
                </>}
                <p className="mt-2 text-xs text-zinc-500">Chỉ món đang bán, còn hàng và không cần chọn phân loại / màu mới hiện cho khách tick (món cần chọn thì khách phải vào trang riêng).</p>
              </div>
            </Card>

            <Card id="san-xuat" title="Sản xuất" hint="Dùng để tự trừ kho nhựa khi hoàn thành đơn.">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nhựa dùng cho 1 sản phẩm (gram)"><input type="number" min="0" value={e.grams} onChange={(x) => set('grams', x.target.value)} className={inp} /></Field>
                <Field label="Loại nhựa"><select value={e.material} onChange={(x) => set('material', x.target.value)} className={inp}><option>PLA</option><option>PETG</option><option>ABS</option></select></Field>
              </div>
            </Card>
            <p className="pb-6 text-center text-xs text-zinc-600">Mẹo: bấm Ctrl + S để lưu nhanh, Esc để đóng.</p>
          </form>

          {/* Xem trước + việc còn thiếu */}
          <aside className="hidden xl:block">
            <div className="sticky top-6 space-y-4">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">Khách sẽ thấy</p>
                <div className="pointer-events-none select-none"><ProductCard p={preview} /></div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-ink-800 p-4">
                <div className="mb-3 flex items-center justify-between text-sm"><b className="text-white">Độ hoàn thiện</b><span className={done === checks.length ? 'text-emerald-400' : 'text-amber-300'}>{done}/{checks.length}</span></div>
                <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-white/10"><i className="block h-full rounded-full bg-accent transition-all" style={{ width: `${(done / checks.length) * 100}%` }} /></div>
                <ul className="space-y-1.5 text-sm">{checks.map(([l, ok, id]) => (
                  <li key={l}><button type="button" onClick={() => go(id)} className={`flex items-center gap-2 text-left ${ok ? 'text-zinc-500' : 'text-zinc-200 hover:text-accent'}`}>{ok ? <Check size={14} className="text-emerald-400" /> : <i className="mx-[3px] h-2 w-2 rounded-full bg-amber-400" />}{l}</button></li>))}</ul>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
