import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react'
import { useCart } from '../context/CartContext.jsx'
import { formatVND } from '../data/products.js'
import { useStore } from '../lib/store.js'
import { productPath } from '../lib/seo.js'
import { Thumb, btn } from './ui.jsx'
import PromoNudge from './PromoNudge.jsx'
import { colorsOf, imagesOf, minPrice, needsChoice, noteText } from '../lib/product.js'
import { freeShipGap, liveOf } from '../lib/cartUtils.js'

/** Giỏ hàng trượt từ cạnh phải: thanh tiến độ miễn phí ship, gợi ý mua thêm, tới thanh toán */
export default function CartDrawer() {
  const { items, open, setOpen, setQty, removeItem, undo, undoRemove, total, addItem } = useCart()
  const [st] = useStore('settings'), [products] = useStore('products'), [colors] = useStore('colors')
  const gap = items.length ? freeShipGap(st, total) : null
  useEffect(() => {
    if (!open) return
    const k = (e) => e.key === 'Escape' && setOpen(false)
    document.documentElement.style.overflow = 'hidden'; addEventListener('keydown', k)
    return () => { document.documentElement.style.overflow = ''; removeEventListener('keydown', k) }
  }, [open, setOpen])
  // Gợi ý: sản phẩm còn hàng chưa có trong giỏ; đang thiếu tiền để freeship thì ưu tiên món giá vừa đủ bù
  const inCart = new Set(items.map((i) => i.id))
  const picks = products.filter((p) => p.active && p.stock > 0 && !inCart.has(p.id))
    .sort((a, b) => (gap > 0 ? (minPrice(a) >= gap) - (minPrice(b) >= gap) || Math.abs(minPrice(a) - gap) - Math.abs(minPrice(b) - gap) : !!b.hot - !!a.hot)).slice(0, 4)
  const qbtn = 'grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20 disabled:opacity-40'
  return (
    <div className={`fixed inset-0 z-50 ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div onClick={() => setOpen(false)} className={`absolute inset-0 bg-black/60 transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`} />
      <aside role="dialog" aria-modal="true" aria-label="Giỏ hàng" className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-ink-900 transition-transform duration-300 ${open ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex items-center justify-between border-b border-white/10 px-5 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <h2 className="font-display text-xl font-bold text-white">Giỏ hàng{items.length > 0 && <span className="ml-2 text-sm font-normal text-zinc-500">{items.reduce((s, i) => s + i.qty, 0)} món</span>}</h2>
          <button onClick={() => setOpen(false)} aria-label="Đóng giỏ hàng" className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"><X /></button>
        </div>
        {gap !== null && (
          <div className="border-b border-white/10 px-5 py-3 text-sm">
            <p className={`flex items-center gap-2 ${gap ? 'text-zinc-300' : 'font-medium text-emerald-400'}`}><Truck size={16} className="shrink-0" />{gap ? <span>Mua thêm <b className="text-white">{formatVND(gap)}</b> để được <b className="text-white">miễn phí ship</b></span> : 'Đơn của bạn được miễn phí ship 🎉'}</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${Math.min(100, (total / st.freeShipOver) * 100)}%` }} /></div>
          </div>)}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {items.length === 0 ? (
            <div className="px-5 py-14 text-center text-zinc-500">
              <ShoppingBag className="mx-auto mb-3" size={44} /><p>Giỏ hàng đang trống</p>
              <Link to="/shop" onClick={() => setOpen(false)} className={`${btn} mt-5 inline-block`}>Xem sản phẩm</Link>
            </div>
          ) : (
            <ul className="space-y-4 p-5">
              {items.map((i) => { const l = liveOf(i, products), max = !l ? 99 : l.gone ? 0 : l.stock; i = { ...i, _p: l?.p }; return (
                <li key={i.key} className="flex gap-3">
                  {i._p ? <Link to={productPath(i._p)} onClick={() => setOpen(false)} className="shrink-0"><Thumb p={i} className="h-20 w-20 rounded-xl" /></Link> : <Thumb p={i} className="h-20 w-20 shrink-0 rounded-xl" />}
                  <div className="min-w-0 flex-1">
                    {i._p ? <Link to={productPath(i._p)} onClick={() => setOpen(false)} className="line-clamp-2 font-medium leading-snug text-white hover:text-accent">{i.name}</Link> : <p className="line-clamp-2 font-medium leading-snug text-white">{i.name}</p>}
                    {max <= 0 && <p className="text-xs text-red-300">Đã hết hàng / ngừng bán – vui lòng xóa</p>}
                    {(i.color || i.cfg?.material) && <p className="text-xs text-zinc-500">{i.color && `Màu: ${i.color}`}{i.cfg?.material && ` · ${i.cfg.material} · ${i.cfg.layer}mm · infill ${i.cfg.infill}%`}</p>}
                    {noteText(i) && <p className="mt-0.5 text-xs text-accent">✎ {noteText(i)}</p>}
                    {i.cfg?.estimate && <p className="text-[11px] text-amber-300">Giá ước tính – LayerLab sẽ xác nhận lại</p>}
                    <div className="mt-2 flex items-center gap-2">
                      <button onClick={() => setQty(i.key, i.qty - 1)} disabled={i.qty <= 1} aria-label="Bớt 1" className={qbtn}><Minus size={14} /></button>
                      <span className="w-7 text-center text-sm text-white" aria-live="polite">{i.qty}</span>
                      <button onClick={() => setQty(i.key, Math.min(max, i.qty + 1))} disabled={i.qty >= max} title={i.qty >= max && max > 0 ? `Chỉ còn ${max} sản phẩm` : undefined} aria-label="Thêm 1" className={qbtn}><Plus size={14} /></button>
                      <button onClick={() => removeItem(i.key)} aria-label={`Xóa ${i.name}`} className="ml-auto grid h-8 w-8 place-items-center rounded-lg text-zinc-500 hover:bg-red-500/10 hover:text-red-400"><Trash2 size={16} /></button>
                    </div>
                  </div>
                  <p className="shrink-0 text-right text-sm font-semibold text-accent">{formatVND(i.price * i.qty)}{i.base && <><s className="block text-xs font-normal text-zinc-500">{formatVND(i.base * i.qty)}</s><span className="block text-[11px] font-normal text-emerald-400">−{i.tierPct}% mua nhiều</span></>}</p>
                </li>) })}
            </ul>
          )}
          {picks.length > 0 && (
            <section className="border-t border-white/10 px-5 py-4">
              <h3 className="mb-3 text-sm font-semibold text-white">{gap > 0 ? 'Thêm món để được freeship' : items.length ? 'Có thể bạn cũng thích' : 'Gợi ý cho bạn'}</h3>
              <div className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
                {picks.map((p) => { const choose = needsChoice(p, colors); return (
                  <div key={p.id} className="w-36 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-ink-800">
                    <Link to={productPath(p)} onClick={() => setOpen(false)}><Thumb p={{ ...p, image: imagesOf(p)[0] }} className="aspect-square w-full" /></Link>
                    <div className="p-2.5">
                      <p className="line-clamp-1 text-xs text-zinc-300">{p.name}</p>
                      <div className="mt-1 flex items-center justify-between gap-1"><b className="text-sm text-accent">{formatVND(minPrice(p))}</b>
                        {choose ? <Link to={productPath(p)} onClick={() => setOpen(false)} className="rounded-md bg-white/10 px-2 py-1 text-[11px] text-white">Chọn</Link>
                          : <button onClick={() => addItem(p, colorsOf(p, colors)[0]?.name || '')} aria-label={`Thêm ${p.name}`} className="grid h-7 w-7 place-items-center rounded-full bg-accent text-onaccent"><Plus size={15} /></button>}</div>
                    </div>
                  </div>) })}
              </div>
            </section>)}
        </div>
        {undo && (
          <div role="status" className="flex items-center gap-3 border-t border-white/10 bg-ink-800 px-5 py-3 text-sm text-zinc-200">
            <span className="min-w-0 flex-1 truncate">Đã xóa “{undo.it.name}”</span><button type="button" onClick={undoRemove} className="shrink-0 font-semibold text-accent hover:underline">Hoàn tác</button>
          </div>)}
        {items.length > 0 && (
          <div className="border-t border-white/10 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="mb-3 flex justify-between text-lg"><span className="text-zinc-400">Tạm tính</span><b className="text-white">{formatVND(total)}</b></div>
            <PromoNudge items={items} className="mb-3" />
            <Link to="/checkout" onClick={() => setOpen(false)} className={`${btn} block py-3.5 text-center text-base`}>Thanh toán</Link>
            <div className="mt-2 flex text-sm"><Link to="/gio-hang" onClick={() => setOpen(false)} className="flex-1 py-2 text-center text-zinc-300 hover:text-accent">Xem giỏ hàng</Link><button onClick={() => setOpen(false)} className="flex-1 py-2 text-center text-zinc-400 hover:text-white">Tiếp tục mua sắm</button></div>
          </div>)}
      </aside>
    </div>
  )
}
