import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, ChevronLeft, ChevronRight, Expand, Gift, Info, MessageCircle, Minus, Plus, Share2, ShieldCheck, Truck, Wallet } from 'lucide-react'
import { formatVND } from '../data/products.js'
import { useLoaded, useStore } from '../lib/store.js'
import { findBySlug, productPath, useTitle } from '../lib/seo.js'
import { colorsOf, comboOf, comboRetail, imagesOf, needsChoice, noteFieldsOf, priceRange, saleOf, salePriceOf, printNotesOf, tierNext, tierOnOf, tierPct, tierPrice, tiersOf, variantsOf } from '../lib/product.js'
import RestockBox from '../components/RestockBox.jsx'
import SaleTimer from '../components/SaleTimer.jsx'
import ProductReviews from '../components/ProductReviews.jsx'
import { shownSold, soldText } from '../lib/sold.js'
import { copyText } from '../lib/clipboard.js'
import { SITE } from '../data/site.js'
import { condText, copyCode, eligibleOf, normCode, offText, usePublicPromos } from '../lib/promo.js'
import ProductDescription from '../components/ProductDescription.jsx'
import ImageViewer from '../components/ImageViewer.jsx'
import RecentlyViewed from '../components/RecentlyViewed.jsx'
import { pushRecent } from '../lib/recent.js'
import { track } from '../lib/stats.js'
import { useCart } from '../context/CartContext.jsx'
import ProductCard from '../components/ProductCard.jsx'
import { Thumb } from '../components/ui.jsx'
import HeartBtn from '../components/HeartBtn.jsx'

const chip = (on, off) => `rounded-xl border px-4 py-2 text-sm transition ${off ? 'cursor-not-allowed border-white/5 text-zinc-600 line-through' : on ? 'border-accent bg-accent/10 font-medium text-white' : 'border-white/15 text-zinc-300 hover:border-white/40'}`

export default function ProductDetail() {
  const { id } = useParams(), nav = useNavigate()
  const [products] = useStore('products'), [allColors] = useStore('colors'), [cats] = useStore('categories'), [st] = useStore('settings')
  const { addItem, setOpen, total: cartTotal, items: cartItems } = useCart()
  const loaded = useLoaded()
  const p = findBySlug(products.filter((x) => x.active), id)
  const colors = useMemo(() => (p ? colorsOf(p, allColors) : []), [p, allColors])
  const vs = p ? variantsOf(p) : []
  const [color, setColor] = useState(''), [qty, setQty] = useState(1), [pic, setPic] = useState(0), [vid, setVid] = useState(''), [warn, setWarn] = useState(''), [nv, setNv] = useState({}), [adds, setAdds] = useState([]), [asked, setAsked] = useState(false)
  useEffect(() => { setPic(0); setQty(1); setColor(''); setWarn(''); setVid(''); setNv({}); setAdds([]) }, [id])
  const nfs = p ? noteFieldsOf(p) : []
  const imgs = p ? imagesOf(p) : []
  const v = vs.find((x) => x.id === vid) || (vs.length === 1 ? vs[0] : null)
  useEffect(() => { if (v?.image && imgs.includes(v.image)) setPic(imgs.indexOf(v.image)) }, [v?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useTitle(p?.name, (p?.desc || p?.details || '').slice(0, 160), {
    image: imgs[0], type: 'product',
    jsonLd: p && { '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.desc || p.details, image: imgs.slice(0, 4),
      offers: { '@type': 'Offer', priceCurrency: 'VND', price: v ? v.price : p.price, availability: p.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' } },
  })
  const promos = usePublicPromos(), [copied, setCopied] = useState(''), [viewer, setViewer] = useState(false), [shared, setShared] = useState('')
  useEffect(() => { if (p?.id) { pushRecent(p.id); const t = setTimeout(() => track('view', { id: p.id }), 1500); return () => clearTimeout(t) } }, [p?.id]) // ghi lại để hiện "Bạn đã xem gần đây"
  // Thanh mua hàng dính đáy màn hình (điện thoại) khi nút mua chính đã cuộn khuất
  const buyRef = useRef(null), [bar, setBar] = useState(false), touch = useRef(null)
  useEffect(() => {
    let raf = 0
    const f = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const el = buyRef.current; setBar(!!el && el.getBoundingClientRect().bottom < 0) }) }
    f(); addEventListener('scroll', f, { passive: true }); addEventListener('resize', f)
    return () => { cancelAnimationFrame(raf); removeEventListener('scroll', f); removeEventListener('resize', f) }
  }, [p?.id])
  useEffect(() => { document.documentElement.classList.toggle('has-buybar', bar); return () => document.documentElement.classList.remove('has-buybar') }, [bar])
  if (!p && !loaded) return <div className="py-32 text-center text-zinc-500">Đang tải…</div>
  if (!p) return <div className="py-32 text-center text-zinc-400">Không tìm thấy sản phẩm. <Link to="/shop" className="text-accent">Về cửa hàng</Link></div>

  const chosen = color || colors[0]?.name || ''
  const stock = v ? +v.stock || 0 : p.stock, out = stock <= 0
  // Thường mua kèm: admin chọn (p.addons), chỉ lấy món đang bán, còn hàng, không cần chọn phân loại / màu
  const addons = (p.addons || []).map((x) => products.find((y) => y.id === x && y.active && y.stock > 0 && y.id !== p.id && !needsChoice(y, allColors))).filter(Boolean).slice(0, 4)
  const related = products.filter((x) => x.active && x.category === p.category && x.id !== p.id).slice(0, 4)
  const cat = cats.find((c) => c.id === p.category)
  const go = (d) => setPic((pic + d + imgs.length) % imgs.length)
  const add = (buy) => {
    if (vs.length && !v) return setWarn(`Vui lòng chọn ${(p.varLabel || 'phân loại').toLowerCase()}`)
    const miss = nfs.find((f) => f.req && !(nv[f.id] || '').trim())
    if (miss) { document.getElementById('nf-' + miss.id)?.focus(); return setWarn(`Vui lòng nhập "${miss.label}"`) }
    const notes = nfs.map((f) => ({ label: f.label, value: (nv[f.id] || '').trim().slice(0, f.max) })).filter((n) => n.value)
    addItem(p, chosen, qty, v, notes)
    for (const x of addons) if (adds.includes(x.id)) addItem(x, colorsOf(x, allColors)[0]?.name || '', 1)
    if (buy) { setOpen(false); nav('/checkout') }
  }
  const sale = saleOf(p), combo = comboOf(p).map((c) => ({ ...c, p: products.find((y) => y.id === c.id) })).filter((c) => c.p), retail = combo.length ? comboRetail(p, products) : 0
  const base = v ? +v.price : vs.length ? Math.min(...vs.map((x) => +x.price || 0)) : p.price, price = salePriceOf(p, base)
  // Giảm giá mua nhiều: tính cả số đã có trong giỏ (cùng sản phẩm, mọi màu / phân loại)
  const tiers = tierOnOf(st) && !sale ? tiersOf(p) : [], inCart = cartItems.filter((i) => i.id === p.id).reduce((t, i) => t + i.qty, 0), tp = tiers.length ? tierPct(p, qty + inCart) : 0, tn = tiers.length ? tierNext(p, qty + inCart) : null
  const sub = tierPrice(price, tp) * qty + addons.filter((x) => adds.includes(x.id)).reduce((t, x) => t + x.price, 0), left = st.freeShipOver ? st.freeShipOver - cartTotal - sub : 0
  const zones = (st.shipZones || []).filter((z) => +z.fee >= 0), shipFrom = zones.length ? Math.min(...zones.map((z) => +z.fee)) : +st.shipFee || 0
  const sold = shownSold(p, st), zalo = st.zalo || SITE.zalo
  const ask = () => { copyText(`Mình muốn hỏi về sản phẩm: ${p.name}\n${location.href}`); setAsked(true); setTimeout(() => setAsked(false), 4000) }
  const secs = [p.details && ['sec-desc', 'Mô tả'], p.specs?.length > 0 && ['sec-specs', 'Thông số'], printNotesOf(st).length > 0 && ['sec-notes', 'Lưu ý'], p.rcount > 0 && ['sec-reviews', 'Đánh giá'], related.length > 0 && ['sec-related', 'Gợi ý']].filter(Boolean)
  const deals = promos.filter((x) => eligibleOf(x, [{ id: p.id, price, qty: 1 }], products) > 0).slice(0, 3)
  const copy = async (c) => { await copyCode(c); setCopied(c); setTimeout(() => setCopied(''), 2000) }
  const notes3d = printNotesOf(st)
  const share = async () => {
    const url = location.href, title = p.name
    try { if (navigator.share) { await navigator.share({ title, text: `${title} – ${v ? formatVND(v.price) : priceRange(p)}`, url }); return } await navigator.clipboard.writeText(url); setShared('Đã sao chép link ✓') } catch { return }
    setTimeout(() => setShared(''), 2000)
  }
  const barAdd = (buy) => { if ((vs.length && !v) || nfs.some((f) => f.req && !(nv[f.id] || '').trim())) buyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); add(buy) }
  const perks = [
    [Truck, `Giao hàng toàn quốc · dự kiến ${st.shipEta || '2–4 ngày'}`, [shipFrom > 0 && `Phí ship từ ${formatVND(shipFrom)}`, st.freeShipOver ? `Miễn phí cho đơn từ ${formatVND(st.freeShipOver)}` : 'Đóng gói cẩn thận'].filter(Boolean).join(' · ')],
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
          <div className="group relative touch-pan-y overflow-hidden rounded-3xl border border-white/10 bg-ink-900"
            onTouchStart={(e) => { touch.current = e.touches[0].clientX }} onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - (touch.current ?? e.changedTouches[0].clientX); touch.current = null; if (imgs.length > 1 && Math.abs(dx) > 40) { e.preventDefault(); go(dx < 0 ? 1 : -1) } }}>
            {imgs.length > 0 && <button type="button" onClick={() => setViewer(true)} aria-label="Xem ảnh toàn màn hình" className="absolute inset-0 z-[1] cursor-zoom-in" />}
            {imgs.length > 0 && <span className="pointer-events-none absolute left-3 top-3 z-[2] grid h-9 w-9 place-items-center rounded-full bg-ink-950/60 text-white backdrop-blur"><Expand size={16} /></span>}
            <Thumb p={{ ...p, image: imgs[pic] }} className="aspect-square w-full" />
            {imgs.length > 1 && <>
              <button onClick={() => go(-1)} aria-label="Ảnh trước" className="absolute z-[2] left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-ink-950/70 text-white opacity-0 backdrop-blur transition group-hover:opacity-100 focus:opacity-100"><ChevronLeft size={20} /></button>
              <button onClick={() => go(1)} aria-label="Ảnh sau" className="absolute z-[2] right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-ink-950/70 text-white opacity-0 backdrop-blur transition group-hover:opacity-100 focus:opacity-100"><ChevronRight size={20} /></button>
              <span className="absolute bottom-3 right-3 rounded-full bg-ink-950/70 px-2.5 py-1 text-xs text-white backdrop-blur max-md:hidden">{pic + 1}/{imgs.length}</span>
              <span className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5 md:hidden" aria-hidden="true">{imgs.map((_, i) => <i key={i} className={`h-1.5 rounded-full shadow transition-all ${i === pic ? 'w-5 bg-paper' : 'w-1.5 bg-paper/50'}`} />)}</span>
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
            <p className="font-display text-3xl font-bold text-accent">{v ? formatVND(price) : priceRange(p)}{sale && <span className="ml-2 font-sans text-base font-normal text-zinc-500 line-through">{v ? formatVND(base) : priceRange(p, false)}</span>}</p>
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${out ? 'bg-red-500/15 text-red-300' : stock <= 5 ? 'bg-amber-500/15 text-amber-300' : 'bg-emerald-500/15 text-emerald-300'}`}>{out ? 'Tạm hết hàng' : stock <= 5 ? `Chỉ còn ${stock}` : 'Còn hàng'}</span>
            {sold > 0 && <span className="text-sm text-zinc-400">Đã bán <b className="text-white">{soldText(sold)}</b></span>}
            <span className="text-sm"><HeartBtn id={p.id} name={p.name} label /></span>
            <button type="button" onClick={share} className="flex items-center gap-1 text-sm text-zinc-400 hover:text-white"><Share2 size={15} />{shared || 'Chia sẻ'}</button>
          </div>
          {deals.length > 0 && (
            <ul className="mt-4 space-y-2">{deals.map((x) => { const c = normCode(x.code); return (
              <li key={c} className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-accent/50 bg-accent/5 px-3 py-2 text-sm">
                <Gift size={16} className="shrink-0 text-accent" /><span className="min-w-0 flex-1 basis-40 text-zinc-200"><b className="text-white">{offText(x)}</b> · <span className="text-zinc-400">{condText(x)}</span></span>
                {x.auto ? <span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-semibold text-accent">Tự động áp dụng</span>
                  : <button type="button" onClick={() => copy(c)} title="Sao chép mã – tự điền khi thanh toán" className="shrink-0 rounded-md border border-accent px-2 py-0.5 text-xs font-bold tracking-wider text-accent hover:bg-accent/10">{copied === c ? 'Đã sao chép ✓' : `Mã ${c}`}</button>}
              </li>) })}</ul>)}
          {sale && (
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-gradient-to-r from-red-600 to-orange-500 px-4 py-2.5 text-sm text-paper">
              <b className="text-base">⚡ Flash sale −{sale.pct}%</b><span>Kết thúc sau <SaleTimer end={sale.end} className="font-bold" /></span>{sale.left != null && <span className="ml-auto rounded-full bg-black/20 px-2 py-0.5 text-xs">Còn {sale.left} suất</span>}
            </div>)}
          {combo.length > 0 && (
            <div className="mt-4 rounded-xl border border-violet-500/30 bg-violet-500/5 p-3">
              <p className="mb-2 text-sm font-medium text-white">Combo gồm {combo.length} món{retail > p.price && <b className="ml-2 text-emerald-400">Tiết kiệm {formatVND(retail - p.price)} so với mua lẻ</b>}</p>
              <ul className="space-y-1.5 text-sm">{combo.map((c) => <li key={c.id} className="flex items-center gap-2"><Thumb p={{ ...c.p, image: imagesOf(c.p)[0] }} className="h-9 w-9 shrink-0 rounded-md" /><Link to={productPath(c.p)} className="min-w-0 flex-1 truncate text-zinc-200 hover:text-accent">{c.p.name}</Link><span className="text-zinc-400">× {c.n}</span><span className="text-xs text-zinc-500 line-through">{formatVND(c.p.price * c.n)}</span></li>)}</ul>
            </div>)}
          {tiers.length > 0 && (
            <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
              <p className="mb-2 text-sm font-medium text-white">Mua nhiều giảm thêm <span className="font-normal text-zinc-500">(tính chung mọi màu / phân loại)</span></p>
              <div className="flex flex-wrap gap-2">{tiers.map((t) => <button key={t.min} type="button" disabled={out} onClick={() => setQty(Math.max(1, Math.min(Math.max(1, stock), t.min - inCart)))}
                className={`rounded-lg border px-3 py-1.5 text-sm transition ${tp === t.pct ? 'border-emerald-400 bg-emerald-500/15 font-semibold text-emerald-300' : 'border-white/15 text-zinc-300 hover:border-emerald-400/60'}`}>Từ {t.min} cái <b className="text-emerald-400">−{t.pct}%</b></button>)}</div>
            </div>)}
          {p.desc && <p className="mt-4 whitespace-pre-line leading-relaxed text-zinc-400">{p.desc}</p>}

          <div className="mt-6 space-y-5 border-t border-white/10 pt-6">
            {vs.length > 0 && (
              <fieldset>
                <legend className="mb-2.5 text-sm text-zinc-400">{p.varLabel || 'Phân loại'}{v && <>: <b className="text-white">{v.name}</b></>}</legend>
                <div className="flex flex-wrap gap-2">{vs.map((x) => { const off = (+x.stock || 0) <= 0; return (
                  <button key={x.id} type="button" disabled={off} aria-pressed={v?.id === x.id} onClick={() => { setVid(x.id); setWarn(''); setQty(1) }} className={`${chip(v?.id === x.id, off)} ${x.image ? 'flex items-center gap-2 py-1.5 pl-1.5' : ''}`} title={off ? 'Hết hàng' : formatVND(x.price)}>{x.image && <img src={x.image} alt="" loading="lazy" className={`h-8 w-8 rounded-lg object-cover ${off ? 'opacity-40' : ''}`} />}{x.name}</button>) })}</div>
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
                    <p className="mt-1 text-xs text-zinc-500">{chosen && `Màu: ${chosen}. `}Shop in đúng chữ bạn nhập, nhớ kiểm tra chính tả và dấu.</p>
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
            {addons.length > 0 && !out && (
              <fieldset>
                <legend className="mb-2.5 text-sm text-zinc-400">Thường mua kèm <span className="text-zinc-500">(tick để thêm cùng lúc)</span></legend>
                <div className="grid gap-2 sm:grid-cols-2">{addons.map((x) => { const on = adds.includes(x.id); return (
                  <label key={x.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-2 transition ${on ? 'border-accent bg-accent/10' : 'border-white/10 hover:border-white/30'}`}>
                    <input type="checkbox" checked={on} onChange={() => setAdds(on ? adds.filter((y) => y !== x.id) : [...adds, x.id])} className="h-4 w-4 shrink-0 accent-orange-500" />
                    <Thumb p={{ ...x, image: imagesOf(x)[0] }} className="h-11 w-11 shrink-0 rounded-lg" />
                    <span className="min-w-0 flex-1"><span className="line-clamp-1 text-sm text-white">{x.name}</span><span className="text-sm font-semibold text-accent">+{formatVND(x.price)}</span></span>
                  </label>) })}</div>
              </fieldset>)}
            {!out && (v || !vs.length) && (
              <div className="rounded-xl bg-white/[.04] px-4 py-3 text-sm">
                <p className="flex flex-wrap items-baseline justify-between gap-2 text-zinc-400"><span>Tạm tính{qty > 1 && ` (${qty} × ${formatVND(tierPrice(price, tp))})`}{tp > 0 && <b className="ml-1 text-emerald-400">−{tp}%</b>}{adds.length > 0 && ` + ${adds.length} món kèm`}</span><b className="font-display text-lg text-white">{formatVND(sub)}</b></p>
                {tn && <p className="mt-1 text-xs text-emerald-400">Mua thêm {tn.need} cái để được giảm {tn.pct}%{inCart > 0 && ` (đã tính ${inCart} cái trong giỏ)`}</p>}
                {st.freeShipOver > 0 && <p className={`mt-1 text-xs ${left > 0 ? 'text-zinc-500' : 'text-emerald-400'}`}>{left > 0 ? <>Mua thêm <b className="text-zinc-300">{formatVND(left)}</b> để được miễn phí ship{cartTotal > 0 && ' (đã tính cả giỏ hàng)'}</> : <><Check size={13} className="mr-1 inline" />Đơn này được miễn phí ship</>}</p>}
              </div>)}
          </div>

          {warn && <p className="mt-4 text-sm text-red-400" role="alert">{warn}</p>}
          <div ref={buyRef} className="mt-6 flex gap-3">
            <div className="grid flex-1 gap-3 sm:grid-cols-2">
            <button disabled={out} onClick={() => add(false)} className="rounded-xl border border-accent px-5 py-3.5 font-semibold text-accent transition hover:bg-accent/10 disabled:opacity-40">Thêm vào giỏ hàng</button>
            <button disabled={out} onClick={() => add(true)} className="rounded-xl bg-accent px-5 py-3.5 font-semibold text-onaccent transition hover:bg-accent-soft disabled:opacity-40">Mua ngay</button>
            </div>
            <HeartBtn id={p.id} name={p.name} round />
          </div>

          {out && <RestockBox p={p} />}
          <a href={zalo} target="_blank" rel="noreferrer" onClick={ask} className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-white/15 px-5 py-3 text-sm font-medium text-zinc-200 transition hover:border-white/40 hover:text-white">
            <MessageCircle size={17} className="text-[#0068ff]" />{asked ? 'Đã sao chép link sản phẩm – dán vào Zalo để hỏi shop' : 'Hỏi shop về sản phẩm này (Zalo)'}
          </a>

          <ul className="mt-8 grid gap-3 rounded-2xl border border-white/10 bg-ink-800/60 p-5">
            {perks.map(([I, t, d]) => <li key={t} className="flex items-start gap-3"><I size={20} className="mt-0.5 shrink-0 text-accent" /><div><p className="text-sm font-medium text-white">{t}</p><p className="text-xs text-zinc-500">{d}</p></div></li>)}
          </ul>
        </div>
      </div>

      {secs.length > 1 && (
        <nav aria-label="Các phần của trang" className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-20 -mx-5 mt-12 flex gap-1 overflow-x-auto border-b border-white/10 bg-ink-950/95 px-5 backdrop-blur transition-[top] duration-300 [scrollbar-width:none] md:top-[4rem] [.hdr-hidden_&]:max-md:top-[env(safe-area-inset-top)]">
          {secs.map(([h, l]) => <a key={h} href={'#' + h} onClick={(e) => { e.preventDefault(); document.getElementById(h)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} className="shrink-0 border-b-2 border-transparent px-4 py-3 text-sm font-medium text-zinc-400 transition hover:border-accent hover:text-white">{l}</a>)}
        </nav>)}

      {/* Mô tả sản phẩm (khung nổi bật) + thông số + lưu ý hàng in 3D */}
      {(p.details || p.specs?.length > 0 || notes3d.length > 0) && (
        <section className={`${secs.length > 1 ? 'mt-8' : 'mt-14'} grid gap-6 lg:gap-8 ${p.details ? 'lg:grid-cols-3' : 'sm:grid-cols-2'}`}>
          {p.details && <div id="sec-desc" className="min-w-0 scroll-mt-36 lg:col-span-2"><ProductDescription text={p.details} /></div>}
          <div className={p.details ? 'space-y-6 lg:sticky lg:top-24 lg:self-start' : 'contents'}>
            {p.specs?.length > 0 && (
              <div id="sec-specs" className="scroll-mt-36 rounded-3xl border border-white/10 bg-ink-800 p-6 shadow-xl shadow-black/10">
                <h2 className="mb-4 flex items-center gap-3 font-display text-xl font-bold text-white"><span className="h-6 w-1.5 rounded-full bg-accent" />Thông số</h2>
                <dl className="overflow-hidden rounded-2xl border border-white/10 text-sm">
                  {p.specs.map((x, i) => <div key={i} className="grid grid-cols-[42%_1fr] border-b border-white/5 last:border-0"><dt className="bg-white/[.04] px-4 py-3 text-zinc-400">{x.k}</dt><dd className="px-4 py-3 font-medium text-white">{x.v}</dd></div>)}
                </dl>
              </div>)}
            {notes3d.length > 0 && (
              <div id="sec-notes" className="scroll-mt-36 rounded-3xl border border-amber-500/30 bg-amber-500/[.07] p-6">
                <h2 className="mb-3 flex items-center gap-2 font-semibold text-white"><Info size={18} className="text-amber-400" />Lưu ý hàng in 3D</h2>
                <ul className="space-y-2 text-sm leading-relaxed text-zinc-300">{notes3d.map((t, i) => <li key={i} className="flex gap-2.5"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />{t}</li>)}</ul>
              </div>)}
          </div>
        </section>)}

      {/* Thanh mua hàng dính đáy màn hình (điện thoại + máy tính) khi nút mua chính đã cuộn khuất – đưa ra <body> vì <main> là isolate (chân trang sẽ đè lên) */}
      {createPortal(<div className={`fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink-900/95 px-4 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] backdrop-blur transition-transform duration-300 md:py-3 ${bar ? 'translate-y-0' : 'translate-y-full'}`} aria-hidden={!bar}>
        <div className="mx-auto flex max-w-site items-center gap-3 md:px-1">
          {imgs[0] && <img src={v?.image || imgs[0]} alt="" className="hidden h-12 w-12 shrink-0 rounded-lg object-cover md:block" />}
          <div className="min-w-0 flex-1"><p className="truncate text-xs text-zinc-400 md:text-sm md:text-white">{p.name}{v && <span className="md:text-zinc-400"> – {v.name}</span>}</p><p className="font-display text-lg font-bold text-accent">{v ? formatVND(price) : priceRange(p)}{sold > 0 && <span className="ml-2 hidden font-sans text-xs font-normal text-zinc-500 md:inline">Đã bán {soldText(sold)}</span>}</p></div>
          <HeartBtn id={p.id} name={p.name} round up size={42} tabIndex={bar ? 0 : -1} />
          <button tabIndex={bar ? 0 : -1} disabled={out} onClick={() => barAdd(false)} aria-label="Thêm vào giỏ hàng" className="rounded-xl border border-accent px-3 py-2.5 text-sm font-semibold text-accent disabled:opacity-40 md:px-5">Thêm vào giỏ</button>
          <button tabIndex={bar ? 0 : -1} disabled={out} onClick={() => barAdd(true)} className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-onaccent disabled:opacity-40 md:px-8">Mua ngay</button>
        </div>
      </div>, document.body)}

      {viewer && <ImageViewer imgs={imgs} start={pic} alt={p.name} onClose={() => setViewer(false)} />}
      <ProductReviews p={p} />
      {related.length > 0 && (
        <section id="sec-related" className="mt-16 scroll-mt-36">
          <div className="mb-6 flex items-end justify-between"><h2 className="font-display text-2xl font-bold text-white">Có thể bạn cũng thích</h2>{cat && <Link to={`/shop?cat=${cat.id}`} className="text-sm text-accent hover:underline">Xem thêm</Link>}</div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{related.map((r) => <ProductCard key={r.id} p={r} />)}</div>
        </section>)}
      <RecentlyViewed exclude={p.id} />
    </div>
  )
}
