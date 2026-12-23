import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Minus, Plus, ShieldCheck, Truck, Wallet } from 'lucide-react'
import { formatVND } from '../data/products.js'
import { useLoaded, useStore } from '../lib/store.js'
import { findBySlug, useTitle } from '../lib/seo.js'
import { colorsOf, imagesOf, noteFieldsOf, priceRange, variantsOf } from '../lib/product.js'
import { useCart } from '../context/CartContext.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { Thumb } from '../components/ui.jsx'
import HeartBtn from '../components/HeartBtn.jsx'

/** Mô tả chi tiết: xuống dòng tách đoạn, dòng bắt đầu bằng "- " hoặc "• " thành gạch đầu dòng */
function Details({ text }) {
  const blocks = [], lines = String(text || '').split('\n')
  for (const l of lines) {
    const t = l.trim(), b = /^[-•*]\s+/.test(t)
    if (!t) { blocks.push(null); continue }
    const last = blocks[blocks.length - 1]
    if (b) last?.ul ? last.ul.push(t.replace(/^[-•*]\s+/, '')) : blocks.push({ ul: [t.replace(/^[-•*]\s+/, '')] })
    else last?.p != null ? (last.p += ' ' + t) : blocks.push({ p: t })
  }
  return <div className="space-y-3 leading-relaxed text-zinc-300">{blocks.filter(Boolean).map((x, i) => (x.ul
    ? <ul key={i} className="space-y-1.5">{x.ul.map((li, k) => <li key={k} className="flex gap-2.5"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />{li}</li>)}</ul>
    : <p key={i}>{x.p}</p>))}</div>
}

const chip = (on, off) => `rounded-xl border px-4 py-2 text-sm transition ${off ? 'cursor-not-allowed border-white/5 text-zinc-600 line-through' : on ? 'border-accent bg-accent/10 font-medium text-white' : 'border-white/15 text-zinc-300 hover:border-white/40'}`

export default function ProductDetail() {
  const { id } = useParams(), nav = useNavigate()
  const [products] = useStore('products'), [allColors] = useStore('colors'), [cats] = useStore('categories'), [st] = useStore('settings')
  const { addItem, setOpen } = useCart()
  const loaded = useLoaded()
  const p = findBySlug(products.filter((x) => x.active), id)
  const colors = useMemo(() => (p ? colorsOf(p, allColors) : []), [p, allColors])
  const vs = p ? variantsOf(p) : []
  const [color, setColor] = useState(''), [qty, setQty] = useState(1), [pic, setPic] = useState(0), [vid, setVid] = useState(''), [warn, setWarn] = useState(''), [nv, setNv] = useState({})
  useEffect(() => { setPic(0); setQty(1); setColor(''); setWarn(''); setVid(''); setNv({}) }, [id])
  const nfs = p ? noteFieldsOf(p) : []
  const imgs = p ? imagesOf(p) : []
  const v = vs.find((x) => x.id === vid) || (vs.length === 1 ? vs[0] : null)
  useEffect(() => { if (v?.image && imgs.includes(v.image)) setPic(imgs.indexOf(v.image)) }, [v?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useTitle(p?.name, (p?.desc || p?.details || '').slice(0, 160), {
    image: imgs[0], type: 'product',
    jsonLd: p && { '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.desc || p.details, image: imgs.slice(0, 4),
      offers: { '@type': 'Offer', priceCurrency: 'VND', price: v ? v.price : p.price, availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' } },
  })
  if (!p && !loaded) return <div className="py-32 text-center text-zinc-500">Đang tải…</div>
  if (!p) return <div className="py-32 text-center text-zinc-400">Không tìm thấy sản phẩm. <Link to="/shop" className="text-accent">Về cửa hàng</Link></div>

  const chosen = color || colors[0]?.name || 'Trắng'
  const stock = v ? +v.stock || 0 : p.stock, out = stock <= 0
  const related = products.filter((x) => x.active && x.category === p.category && x.id !== p.id).slice(0, 4)
  const cat = cats.find((c) => c.id === p.category)
  const go = (d) => setPic((pic + d + imgs.length) % imgs.length)
  const add = (buy) => {
    if (vs.length && !v) return setWarn(`Vui lòng chọn ${(p.varLabel || 'phân loại').toLowerCase()}`)
    const miss = nfs.find((f) => f.req && !(nv[f.id] || '').trim())
    if (miss) { document.getElementById('nf-' + miss.id)?.focus(); return setWarn(`Vui lòng nhập "${miss.label}"`) }
    const notes = nfs.map((f) => ({ label: f.label, value: (nv[f.id] || '').trim().slice(0, f.max) })).filter((n) => n.value)
    addItem(p, chosen, qty, v, notes); if (buy) { setOpen(false); nav('/checkout') }
  }
  const perks = [
    [Truck, 'Giao hàng toàn quốc', st.freeShipOver ? `Miễn phí ship cho đơn từ ${formatVND(st.freeShipOver)}` : 'Đóng gói cẩn thận'],
    [Wallet, 'Thanh toán linh hoạt', 'Khi nhận hàng (COD) hoặc chuyển khoản'],
    [ShieldCheck, 'Hỗ trợ tận tình', 'Hỏi đáp nhanh qua Zalo / điện thoại'],
  ]
  return (
    <div className="mx-auto max-w-site px-5 py-8 md:py-10">
      <nav className="mb-6 flex flex-wrap items-center gap-1.5 text-sm text-zinc-500" aria-label="Đường dẫn">
        <Link to="/" className="hover:text-white">Trang chủ</Link><ChevronRight size={14} /><Link to="/shop" className="hover:text-white">Cửa hàng</Link>
        {cat && <><ChevronRight size={14} /><Link to={`/shop?cat=${cat.id}`} className="hover:text-white">{cat.label}</Link></>}
        <ChevronRight size={14} /><span className="line-clamp-1 text-zinc-300">{p.name}</span>
      </nav>

      <div className="grid gap-8 md:grid-cols-2 lg:gap-12">
        {/* Ảnh mô tả */}
        <div className="md:sticky md:top-24 md:self-start">
          <div className="group relative overflow-hidden rounded-3xl border border-white/10 bg-ink-900">
            <Thumb p={{ ...p, image: imgs[pic] }} className="aspect-square w-full" />
            {imgs.length > 1 && <>
              <button onClick={() => go(-1)} aria-label="Ảnh trước" className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-ink-950/70 text-white opacity-0 backdrop-blur transition group-hover:opacity-100 focus:opacity-100"><ChevronLeft size={20} /></button>
              <button onClick={() => go(1)} aria-label="Ảnh sau" className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-ink-950/70 text-white opacity-0 backdrop-blur transition group-hover:opacity-100 focus:opacity-100"><ChevronRight size={20} /></button>
              <span className="absolute bottom-3 right-3 rounded-full bg-ink-950/70 px-2.5 py-1 text-xs text-white backdrop-blur">{pic + 1}/{imgs.length}</span>
            </>}
          </div>
          {imgs.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-6">
              {imgs.map((u, i) => <button key={u + i} onClick={() => setPic(i)} aria-label={`Ảnh ${i + 1}`} className={`aspect-square overflow-hidden rounded-xl border-2 transition ${i === pic ? 'border-accent' : 'border-transparent opacity-60 hover:opacity-100'}`}><img src={u} alt="" loading="lazy" className="h-full w-full object-cover" /></button>)}
            </div>)}
        </div>

        {/* Thông tin + chọn mua */}
        <div>
          {cat && <p className="text-sm text-accent">{cat.label}</p>}
          <h1 className="mt-1 font-display text-3xl font-bold leading-tight text-white md:text-4xl">{p.name}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <p className="font-display text-3xl font-bold text-accent">{v ? formatVND(v.price) : priceRange(p)}</p>
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${out ? 'bg-red-500/15 text-red-300' : stock <= 5 ? 'bg-amber-500/15 text-amber-300' : 'bg-emerald-500/15 text-emerald-300'}`}>{out ? 'Tạm hết hàng' : stock <= 5 ? `Chỉ còn ${stock}` : 'Còn hàng'}</span>
            <span className="text-sm"><HeartBtn id={p.id} name={p.name} label /></span>
          </div>
          {p.desc && <p className="mt-4 whitespace-pre-line leading-relaxed text-zinc-400">{p.desc}</p>}

          <div className="mt-6 space-y-5 border-t border-white/10 pt-6">
            {vs.length > 0 && (
              <fieldset>
                <legend className="mb-2.5 text-sm text-zinc-400">{p.varLabel || 'Phân loại'}{v && <>: <b className="text-white">{v.name}</b></>}</legend>
                <div className="flex flex-wrap gap-2">{vs.map((x) => { const off = (+x.stock || 0) <= 0; return (
                  <button key={x.id} type="button" disabled={off} aria-pressed={v?.id === x.id} onClick={() => { setVid(x.id); setWarn(''); setQty(1) }} className={chip(v?.id === x.id, off)} title={off ? 'Hết hàng' : formatVND(x.price)}>{x.name}</button>) })}</div>
              </fieldset>)}
            {colors.length > 0 && (
              <fieldset>
                <legend className="mb-2.5 text-sm text-zinc-400">Màu sắc: <b className="text-white">{chosen}</b></legend>
                <div className="flex flex-wrap gap-2.5">{colors.map((c) => <button key={c.id} type="button" title={c.name} aria-label={c.name} aria-pressed={chosen === c.name} onClick={() => setColor(c.name)}
                  className={`h-9 w-9 rounded-full border-2 transition ${chosen === c.name ? 'border-accent ring-2 ring-accent/40 ring-offset-2 ring-offset-ink-950' : 'border-white/20 hover:scale-110'}`} style={{ background: c.hex }} />)}</div>
              </fieldset>)}
            {nfs.length > 0 && (
              <fieldset className="space-y-3 rounded-2xl border border-accent/30 bg-accent/5 p-4">
                <legend className="px-1 text-sm font-medium text-white">Nội dung in theo yêu cầu</legend>
                {p.noteHint && <p className="text-xs text-zinc-400">{p.noteHint}</p>}
                {nfs.map((f) => { const val = nv[f.id] || ''; return (
                  <label key={f.id} className="block text-sm text-zinc-400">
                    <span className="mb-1 flex justify-between"><span>{f.label}{f.req ? <b className="text-accent"> *</b> : <i className="not-italic text-zinc-500"> (không bắt buộc)</i>}</span><span className={val.length >= f.max ? 'text-amber-300' : 'text-zinc-500'}>{val.length}/{f.max}</span></span>
                    <input id={'nf-' + f.id} value={val} maxLength={f.max} placeholder={f.ph || ''} onChange={(e) => { setNv({ ...nv, [f.id]: e.target.value }); setWarn('') }} className="w-full rounded-lg border border-white/10 bg-ink-900 px-3 py-2.5 text-white outline-none focus:border-accent" />
                  </label>) })}
                {nfs.some((f) => (nv[f.id] || '').trim()) && (
                  <div className="rounded-xl border border-white/10 bg-ink-900 p-3">
                    <p className="mb-1 text-[11px] uppercase tracking-wide text-zinc-500">Xem trước nội dung</p>
                    {nfs.filter((f) => (nv[f.id] || '').trim()).map((f) => <p key={f.id} className="break-words font-display text-xl font-bold text-white">{nv[f.id].trim()}</p>)}
                    <p className="mt-1 text-xs text-zinc-500">Màu: {chosen}. Shop in đúng chữ bạn nhập, nhớ kiểm tra chính tả và dấu.</p>
                  </div>)}
              </fieldset>)}
            <div>
              <p className="mb-2.5 text-sm text-zinc-400">Số lượng</p>
              <div className="flex items-center gap-4">
                <div className="flex items-center rounded-xl border border-white/15">
                  <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Bớt 1" className="grid h-11 w-11 place-items-center text-zinc-300 hover:text-white"><Minus size={16} /></button>
                  <input type="number" min="1" max={Math.max(1, stock)} value={qty} onChange={(e) => setQty(Math.min(Math.max(1, stock), Math.max(1, +e.target.value || 1)))} aria-label="Số lượng" className="h-11 w-12 bg-transparent text-center text-white outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
                  <button type="button" onClick={() => setQty(Math.min(Math.max(1, stock), qty + 1))} aria-label="Thêm 1" className="grid h-11 w-11 place-items-center text-zinc-300 hover:text-white"><Plus size={16} /></button>
                </div>
                {!out && (v || !vs.length) && <span className="text-sm text-zinc-500">Còn {stock} sản phẩm</span>}
              </div>
            </div>
          </div>

          {warn && <p className="mt-4 text-sm text-red-400" role="alert">{warn}</p>}
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <button disabled={out} onClick={() => add(false)} className="rounded-xl border border-accent px-5 py-3.5 font-semibold text-accent transition hover:bg-accent/10 disabled:opacity-40">Thêm vào giỏ hàng</button>
            <button disabled={out} onClick={() => add(true)} className="rounded-xl bg-accent px-5 py-3.5 font-semibold text-onaccent transition hover:bg-accent-soft disabled:opacity-40">Mua ngay</button>
          </div>

          <ul className="mt-8 grid gap-3 rounded-2xl border border-white/10 bg-ink-800/60 p-5">
            {perks.map(([I, t, d]) => <li key={t} className="flex items-start gap-3"><I size={20} className="mt-0.5 shrink-0 text-accent" /><div><p className="text-sm font-medium text-white">{t}</p><p className="text-xs text-zinc-500">{d}</p></div></li>)}
          </ul>
        </div>
      </div>

      {/* Mô tả sản phẩm + thông số */}
      {(p.details || p.specs?.length > 0) && (
        <section className="mt-14 grid gap-8 border-t border-white/10 pt-10 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <h2 className="mb-4 font-display text-2xl font-bold text-white">Mô tả sản phẩm</h2>
            {p.details ? <Details text={p.details} /> : <p className="text-zinc-400">{p.desc}</p>}
          </div>
          {p.specs?.length > 0 && (
            <div>
              <h2 className="mb-4 font-display text-2xl font-bold text-white">Thông số</h2>
              <dl className="overflow-hidden rounded-2xl border border-white/10 text-sm">
                {p.specs.map((x, i) => <div key={i} className="grid grid-cols-[42%_1fr] border-b border-white/5 last:border-0"><dt className="bg-white/[.03] px-4 py-3 text-zinc-400">{x.k}</dt><dd className="px-4 py-3 text-white">{x.v}</dd></div>)}
              </dl>
            </div>)}
        </section>)}

      {related.length > 0 && (
        <section className="mt-16">
          <div className="mb-6 flex items-end justify-between"><h2 className="font-display text-2xl font-bold text-white">Có thể bạn cũng thích</h2>{cat && <Link to={`/shop?cat=${cat.id}`} className="text-sm text-accent hover:underline">Xem thêm</Link>}</div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{related.map((r) => <ProductCard key={r.id} p={r} />)}</div>
        </section>)}
    </div>
  )
}
