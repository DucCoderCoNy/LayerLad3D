import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useStore } from '../../lib/store.js'
import { imagesOf } from '../../lib/product.js'
import ProductCard from '../ProductCard.jsx'
import { Thumb } from '../ui.jsx'
import { useSeason } from '../../lib/season.js'
import { Flag } from '../SeasonFx.jsx'

export function SectionHead({ title, sub, to, more = 'Xem tất cả', eyebrow }) {
  const ss = useSeason(), mark = ss?.fx.accent && (ss.s.deco === 'flag' ? <Flag className="inline h-2.5 w-4 rounded-[2px]" /> : ss.s.deco)
  return (
  <div className="mb-8 flex items-end justify-between gap-4">
    <div>{eyebrow && <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[.2em] text-accent">{mark && <span className="text-sm tracking-normal">{mark}</span>}{eyebrow}</p>}<h2 className="font-display text-3xl font-bold text-white md:text-4xl">{title}</h2>{sub && <p className="mt-2 text-zinc-400 md:text-lg">{sub}</p>}</div>
    {to && <Link to={to} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-accent hover:underline">{more}<ArrowRight size={15} /></Link>}
  </div>
  )
}

/** Danh mục: ô có ảnh sản phẩm đầu tiên của danh mục */
export function Categories() {
  const [products] = useStore('products'), [cats] = useStore('categories')
  const list = cats.map((c) => { const ps = products.filter((p) => p.active && p.category === c.id); return { ...c, n: ps.length, p: ps.find((p) => imagesOf(p).length) || ps[0] } }).filter((c) => c.n > 0)
  if (list.length < 2) return null
  return (
    <section className="mx-auto max-w-site px-5 py-16 md:py-20">
      <SectionHead eyebrow="Danh mục" title="Mua theo danh mục" sub="Chọn nhanh theo nhu cầu của bạn." to="/shop" more="Tất cả sản phẩm" />
      <div className={`grid grid-cols-2 gap-4 ${list.length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-4'}`}>
        {list.slice(0, 8).map((c) => (
          <Link key={c.id} to={`/shop?cat=${c.id}`} className="group relative overflow-hidden rounded-2xl border border-white/10 bg-ink-800 shadow-lg shadow-black/10 transition hover:-translate-y-1 hover:shadow-xl">
            {c.p ? <Thumb p={{ ...c.p, image: imagesOf(c.p)[0] }} className="aspect-[4/3] w-full opacity-90 transition duration-500 group-hover:scale-105" /> : <div className="aspect-[4/3]" />}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2"><div><p className="font-semibold text-paper">{c.label}</p><p className="text-xs text-paper/70">{c.n} sản phẩm</p></div><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-paper/15 text-paper backdrop-blur transition group-hover:bg-accent group-hover:text-onaccent"><ArrowRight size={16} /></span></div>
          </Link>))}
      </div>
    </section>
  )
}

/** Sản phẩm nổi bật (đánh dấu "Nổi bật" trong Admin); chưa đánh dấu thì lấy sản phẩm đang bán. Có nút lọc nhanh theo danh mục. */
export default function FeaturedProducts() {
  const [products] = useStore('products'), [cats] = useStore('categories'), [cat, setCat] = useState('')
  const live = products.filter((p) => p.active && (!cat || p.category === cat))
  const hot = live.filter((p) => p.hot), list = [...hot, ...live.filter((p) => !p.hot)].slice(0, 8)
  const tabs = cats.filter((c) => products.some((p) => p.active && p.category === c.id))
  if (!products.some((p) => p.active)) return null
  const chip = (on) => `whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-medium transition ${on ? 'border-accent bg-accent text-onaccent' : 'border-white/10 text-zinc-300 hover:border-white/30 hover:text-white'}`
  return (
    <section className="border-y border-white/10 bg-ink-900">
     <div className="mx-auto max-w-site px-5 py-16 md:py-20">
      <SectionHead eyebrow="Bán chạy" title="Sản phẩm nổi bật" sub="Những món được khách chọn nhiều nhất." to={cat ? `/shop?cat=${cat}` : '/shop'} />
      {tabs.length > 1 && (
        <div className="-mx-5 mb-6 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          <button onClick={() => setCat('')} className={chip(!cat)}>Tất cả</button>
          {tabs.map((c) => <button key={c.id} onClick={() => setCat(c.id)} className={chip(cat === c.id)}>{c.label}</button>)}
        </div>)}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      <div className="mt-8 text-center"><Link to={cat ? `/shop?cat=${cat}` : '/shop'} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-6 py-3 text-sm font-semibold text-white transition hover:border-accent hover:text-accent">Xem tất cả sản phẩm <ArrowRight size={16} /></Link></div>
     </div>
    </section>
  )
}
