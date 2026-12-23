import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PackageCheck, Search, X } from 'lucide-react'
import { useTitle } from '../lib/seo.js'
import { useLoaded, useStore } from '../lib/store.js'
import { PRICE_RANGES, matchProduct, minPrice } from '../lib/product.js'
import ProductCard from '../components/ProductCard.jsx'

const PAGE = 12
const SORTS = [['', 'Nổi bật'], ['asc', 'Giá thấp → cao'], ['desc', 'Giá cao → thấp'], ['name', 'Tên A → Z']]

/** Cửa hàng: lọc danh mục, tìm kiếm, sắp xếp, phân trang. Trạng thái nằm trên URL (?cat=&q=&sort=&page=) nên chia sẻ/quay lại được. */
export default function Shop() {
  const [products] = useStore('products'), [cats] = useStore('categories')
  const [sp, setSp] = useSearchParams()
  const cat = sp.get('cat') || 'all', q = sp.get('q') || '', sort = sp.get('sort') || '', page = Math.max(1, +sp.get('page') || 1), price = sp.get('price') || '', inStock = sp.get('stock') === '1'
  const activeCat = cats.find((c) => c.id === cat)
  useTitle(activeCat ? activeCat.label : 'Cửa hàng', 'Đồ dùng, quà tặng in 3D nhiều mẫu, nhiều màu tại LayerLab 3D.')
  const loaded = useLoaded()
  const upd = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); if (k !== 'page') n.delete('page'); setSp(n, { replace: true }) }

  const active = useMemo(() => products.filter((p) => p.active), [products])
  const list = useMemo(() => {
    const pr = PRICE_RANGES.find((x) => x[0] === price)
    let l = active.filter((p) => (cat === 'all' || p.category === cat) && matchProduct(p, q, cats) && (!pr || (minPrice(p) >= pr[2] && minPrice(p) <= pr[3])) && (!inStock || p.stock > 0))
    if (sort === 'asc' || sort === 'desc') l = [...l].sort((a, b) => (sort === 'asc' ? 1 : -1) * (minPrice(a) - minPrice(b)))
    else if (sort === 'name') l = [...l].sort((a, b) => a.name.localeCompare(b.name, 'vi'))
    else l = [...l].sort((a, b) => (b.stock > 0) - (a.stock > 0) || !!b.hot - !!a.hot) // còn hàng + bán chạy lên trước
    return l
  }, [active, cat, q, sort, price, inStock, cats])
  const pages = Math.max(1, Math.ceil(list.length / PAGE)), cur = Math.min(page, pages), shown = list.slice((cur - 1) * PAGE, cur * PAGE)
  const count = (id) => active.filter((p) => id === 'all' || p.category === id).length
  const tabs = [{ id: 'all', label: 'Tất cả' }, ...cats.filter((c) => count(c.id) > 0)]
  const chip = (on) => `whitespace-nowrap rounded-full border px-4 py-2 text-sm transition ${on ? 'border-accent bg-accent font-semibold text-onaccent' : 'border-white/10 text-zinc-300 hover:border-white/30 hover:text-white'}`
  const mini = (on) => `whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs transition ${on ? 'border-accent/60 bg-accent/10 font-semibold text-accent' : 'border-white/10 text-zinc-400 hover:text-white'}`
  const tools = (<>
          <div className="relative flex-1 sm:w-64">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input value={q} onChange={(e) => upd('q', e.target.value)} placeholder="Tìm sản phẩm…" aria-label="Tìm sản phẩm" className="h-10 w-full rounded-xl border border-white/10 bg-ink-900 pl-9 pr-9 text-sm text-white outline-none focus:border-accent" />
            {q && <button onClick={() => upd('q', '')} aria-label="Xóa từ khóa" className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-white"><X size={15} /></button>}
          </div>
          <select value={sort} onChange={(e) => upd('sort', e.target.value)} aria-label="Sắp xếp" className="h-10 rounded-xl border border-white/10 bg-ink-900 px-3 text-sm text-white outline-none focus:border-accent">
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
  </>)
  return (
    <div className="mx-auto max-w-site px-5 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white md:text-4xl">{activeCat ? activeCat.label : 'Cửa hàng'}</h1>
          <p className="mt-1 text-sm text-zinc-500">{loaded ? `${list.length} sản phẩm` : '\u00a0'}{q && <> cho “<b className="text-zinc-300">{q}</b>”</>}</p>
        </div>
        <div className="hidden gap-2 md:flex">{tools}</div>
      </div>
      {/* Điện thoại: tìm kiếm + sắp xếp + danh mục dính ở đầu màn hình khi cuộn */}
      <div className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-20 -mx-5 mt-4 bg-ink-950/95 px-5 pb-2 pt-2 backdrop-blur transition-[top] duration-300 md:static md:mx-0 md:mt-6 md:bg-transparent md:p-0 md:backdrop-blur-none [.hdr-hidden_&]:max-md:top-[env(safe-area-inset-top)]">
        <div className="flex gap-2 md:hidden">{tools}</div>
        <div className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:mt-0">
        {tabs.map((c) => <button key={c.id} onClick={() => upd('cat', c.id === 'all' ? '' : c.id)} className={chip(cat === c.id)}>{c.label} <span className="opacity-60">{count(c.id)}</span></button>)}
        </div>
        <div className="-mx-5 mt-2 flex items-center gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          {PRICE_RANGES.map(([id, l]) => <button key={id} onClick={() => upd('price', price === id ? '' : id)} aria-pressed={price === id} className={mini(price === id)}>{l}</button>)}
          <button onClick={() => upd('stock', inStock ? '' : '1')} aria-pressed={inStock} className={`${mini(inStock)} flex items-center gap-1`}><PackageCheck size={14} />Còn hàng</button>
          {(price || inStock || q) && <button onClick={() => { const n = new URLSearchParams(sp); ['price', 'stock', 'q', 'page'].forEach((k) => n.delete(k)); setSp(n, { replace: true }) }} className="whitespace-nowrap px-2 text-xs text-accent hover:underline">Xóa lọc</button>}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:mt-8 md:grid-cols-3 lg:grid-cols-4">{shown.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      {!loaded && <p className="py-20 text-center text-zinc-500">Đang tải sản phẩm…</p>}
      {loaded && list.length === 0 && <div className="py-20 text-center text-zinc-500"><p>Không tìm thấy sản phẩm phù hợp.</p>{(q || cat !== 'all' || price || inStock) && <button onClick={() => setSp({}, { replace: true })} className="mt-3 text-sm text-accent hover:underline">Xem tất cả sản phẩm</button>}</div>}
      {pages > 1 && (
        <nav className="mt-10 flex items-center justify-center gap-1.5" aria-label="Phân trang">
          <button disabled={cur <= 1} onClick={() => upd('page', cur - 1)} className="h-10 rounded-xl border border-white/10 px-3 text-sm text-zinc-300 hover:text-white disabled:opacity-40">‹ Trước</button>
          {Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - cur) <= 1).map((n, i, a) => <span key={n} className="flex items-center gap-1.5">{i > 0 && n - a[i - 1] > 1 && <span className="text-zinc-600">…</span>}
            <button onClick={() => upd('page', n)} aria-current={n === cur ? 'page' : undefined} className={`h-10 min-w-10 rounded-xl px-3 text-sm ${n === cur ? 'bg-accent font-semibold text-onaccent' : 'border border-white/10 text-zinc-300 hover:text-white'}`}>{n}</button></span>)}
          <button disabled={cur >= pages} onClick={() => upd('page', cur + 1)} className="h-10 rounded-xl border border-white/10 px-3 text-sm text-zinc-300 hover:text-white disabled:opacity-40">Sau ›</button>
        </nav>)}
    </div>
  )
}
