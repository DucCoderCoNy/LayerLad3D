import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Info, Minus, Plus, Trash2 } from 'lucide-react'
import { useCart } from '../context/CartContext.jsx'
import { formatVND } from '../data/products.js'
import { useStore } from '../lib/store.js'
import { freeShipGap, isCustomItem } from '../lib/cartUtils.js'
import { useCartCheck } from '../lib/useCartCheck.js'
import { productPath, useTitle } from '../lib/seo.js'
import { Thumb, btn } from '../components/ui.jsx'
import RecentlyViewed from '../components/RecentlyViewed.jsx'
import PromoNudge from '../components/PromoNudge.jsx'
import CheckoutSteps from '../components/CheckoutSteps.jsx'
import { colorsOf, imagesOf, needsChoice, noteText } from '../lib/product.js'

/** Trang giỏ hàng đầy đủ (ngoài ngăn kéo giỏ nhanh) */
export default function Cart() {
  useTitle('Giỏ hàng')
  const { items, setItems, setQty, removeItem, total, addItem, setOpen } = useCart(), [st] = useStore('settings'), [products] = useStore('products'), [colors] = useStore('colors')
  const gap = freeShipGap(st, total), { live, notes, bad } = useCartCheck()
  // Xóa nhầm → hoàn tác trong 6 giây
  const [undo, setUndo] = useState(null), timer = useRef(0)
  const remove = (i) => { const at = items.findIndex((x) => x.key === i.key); removeItem(i.key); setUndo({ i, at }); clearTimeout(timer.current); timer.current = setTimeout(() => setUndo(null), 6000) }
  const restore = () => { if (!undo) return; setItems((c) => (c.some((x) => x.key === undo.i.key) ? c : [...c.slice(0, undo.at), undo.i, ...c.slice(undo.at)])); setUndo(null) }
  useEffect(() => () => clearTimeout(timer.current), [])
  // Điện thoại: thanh tổng tiền + Thanh toán dính đáy (thay chỗ thanh điều hướng)
  useEffect(() => { if (!items.length || !matchMedia('(max-width: 767px)').matches) return; document.documentElement.classList.add('has-buybar'); return () => document.documentElement.classList.remove('has-buybar') }, [items.length > 0]) // eslint-disable-line react-hooks/exhaustive-deps

  // Thường mua kèm của các món trong giỏ (admin chọn ở từng sản phẩm)
  const inCart = new Set(items.map((i) => i.id))
  const addons = [...new Set(items.flatMap((i) => live[i.key]?.p?.addons || []))].map((id) => products.find((p) => p.id === id && p.active && p.stock > 0 && !inCart.has(p.id) && !needsChoice(p, colors))).filter(Boolean).slice(0, 4)
  const addOne = (p) => { addItem(p, colorsOf(p, colors)[0]?.name || '', 1); setOpen(false) }

  const undoBar = undo && (
    <div role="status" className="fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex w-fit max-w-[92vw] items-center gap-3 rounded-xl border border-white/10 bg-ink-800 px-4 py-2.5 text-sm text-zinc-200 shadow-xl md:bottom-6">
      <span className="truncate">Đã xóa “{undo.i.name}”</span><button type="button" onClick={restore} className="shrink-0 font-semibold text-accent hover:underline">Hoàn tác</button>
    </div>)
  if (!items.length) return (
    <div className="mx-auto max-w-3xl px-5 py-24 text-center"><h1 className="font-display text-3xl font-bold text-white">Giỏ hàng trống</h1>
      <p className="mt-2 text-zinc-400">Chưa có sản phẩm nào trong giỏ.</p><Link to="/shop" className={`${btn} mt-6 inline-block`}>Đến cửa hàng</Link><RecentlyViewed className="mt-16 text-left" />{undoBar}</div>)
  const count = items.reduce((s, i) => s + i.qty, 0)
  const go = bad.length ? <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-center text-sm text-red-200">Xóa {bad.length} món hết hàng / ngừng bán để thanh toán</p> : null
  return (
    <div className="mx-auto max-w-5xl px-5 py-8 md:py-12">
      <CheckoutSteps at={0} />
      <h1 className="font-display text-3xl font-bold text-white md:text-4xl">Giỏ hàng <span className="text-lg font-normal text-zinc-500">({count} sản phẩm)</span></h1>
      {notes.length > 0 && <ul className="mt-4 space-y-1 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-sm text-sky-100">{notes.map((t, k) => <li key={k} className="flex gap-2"><Info size={16} className="mt-0.5 shrink-0" />{t}</li>)}</ul>}
      <div className="mt-6 grid gap-8 md:grid-cols-3">
        <div className="space-y-8 md:col-span-2">
          <ul className="space-y-3">{items.map((i) => {
            const l = live[i.key], p = l?.p, off = l && (l.gone || !l.stock), max = l?.stock ?? 99
            const pic = <Thumb p={i} className={`h-20 w-20 shrink-0 rounded-xl ${off ? 'opacity-50 grayscale' : ''}`} />
            return (
              <li key={i.key} className={`flex gap-4 rounded-2xl border bg-ink-800 p-4 ${off ? 'border-red-500/40' : 'border-white/10'}`}>
                {p ? <Link to={productPath(p)} aria-label={i.name}>{pic}</Link> : pic}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    {p ? <Link to={productPath(p)} className="font-semibold text-white hover:text-accent">{i.name}</Link> : <p className="font-semibold text-white">{i.name}</p>}
                    <p className="shrink-0 font-semibold text-white">{formatVND(i.price * i.qty)}</p>
                  </div>
                  {i.color && <p className="text-sm text-zinc-500">Màu: {i.color}</p>}{noteText(i) && <p className="text-sm text-accent">✎ {noteText(i)}</p>}
                  <p className="mt-0.5 text-sm text-zinc-400">{formatVND(i.price)}{i.qty > 1 && ' / cái'}</p>
                  {off ? <p className="mt-2 flex items-center gap-1.5 text-sm text-red-300"><AlertTriangle size={15} />{l.gone ? 'Sản phẩm đã ngừng bán' : 'Sản phẩm đã hết hàng'} – vui lòng xóa khỏi giỏ</p>
                    : max <= 5 && <p className="mt-1 text-xs text-amber-300">Chỉ còn {max} sản phẩm</p>}
                  <div className="mt-2 flex items-center gap-2">
                    {!off && <>
                      <button aria-label="Giảm số lượng" disabled={i.qty <= 1} onClick={() => setQty(i.key, i.qty - 1)} className="grid h-9 w-9 place-items-center rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40"><Minus size={14} /></button>
                      <span className="w-8 text-center text-white" aria-live="polite">{i.qty}</span>
                      <button aria-label="Tăng số lượng" disabled={i.qty >= max} title={i.qty >= max ? `Chỉ còn ${max} sản phẩm` : undefined} onClick={() => setQty(i.key, Math.min(max, i.qty + 1))} className="grid h-9 w-9 place-items-center rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40"><Plus size={14} /></button>
                    </>}
                    <button aria-label={`Xóa ${i.name} khỏi giỏ`} onClick={() => remove(i)} className="ml-auto flex items-center gap-1 p-2 text-sm text-zinc-500 hover:text-red-400"><Trash2 size={17} /><span className="max-sm:hidden">Xóa</span></button>
                  </div>
                </div>
              </li>)
          })}</ul>
          {addons.length > 0 && (
            <section>
              <h2 className="mb-3 font-semibold text-white">Thường mua kèm</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{addons.map((p) => (
                <div key={p.id} className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-ink-800">
                  <Link to={productPath(p)}><Thumb p={{ ...p, image: imagesOf(p)[0] }} className="aspect-square w-full" /></Link>
                  <div className="flex flex-1 flex-col p-2.5"><Link to={productPath(p)} className="line-clamp-2 text-sm text-white hover:text-accent">{p.name}</Link>
                    <div className="mt-auto flex items-center justify-between gap-2 pt-2"><b className="text-sm text-accent">{formatVND(p.price)}</b><button type="button" onClick={() => addOne(p)} className="rounded-md bg-accent/15 px-2 py-1 text-xs font-semibold text-accent hover:bg-accent hover:text-onaccent">+ Thêm</button></div>
                  </div>
                </div>))}</div>
            </section>)}
        </div>
        <aside className="h-fit space-y-3 rounded-2xl border border-white/10 bg-ink-800 p-5 md:sticky md:top-24">
          <div className="flex justify-between text-zinc-300"><span>Tạm tính ({count} sản phẩm)</span><b className="text-white">{formatVND(total)}</b></div>
          <p className="text-xs text-zinc-500">Phí giao hàng và mã giảm giá tính ở bước tiếp theo.</p>
          {gap !== null && <div className="text-sm"><p className={gap ? 'text-zinc-300' : 'text-neon'}>{gap ? <>Mua thêm <b className="text-white">{formatVND(gap)}</b> để miễn phí giao hàng</> : 'Bạn được miễn phí giao hàng'}</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (total / st.freeShipOver) * 100)}%` }} /></div></div>}
          <PromoNudge items={items} />
          {items.some(isCustomItem) && <p className="rounded-lg bg-white/5 p-2.5 text-xs text-zinc-400">Giỏ có món in theo yêu cầu: thanh toán chuyển khoản 100% trước khi xưởng in.</p>}
          {go || <Link to="/checkout" className={`${btn} block w-full text-center`}>Tiến hành thanh toán</Link>}
          <Link to="/shop" className="block text-center text-sm text-zinc-400 hover:text-accent">Tiếp tục mua sắm</Link>
        </aside>
      </div>
      {/* Điện thoại: thanh tổng tiền + Thanh toán */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink-900/95 px-4 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1"><p className="text-xs text-zinc-400">Tạm tính ({count} sản phẩm)</p><b className="font-display text-lg text-accent">{formatVND(total)}</b></div>
          {bad.length ? <span className="text-xs text-red-300">Xóa món hết hàng để tiếp tục</span> : <Link to="/checkout" className={`${btn} shrink-0 px-5 py-3`}>Thanh toán</Link>}
        </div>
      </div>
      {undoBar}
    </div>
  )
}
