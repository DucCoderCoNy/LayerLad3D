import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useStore } from '../../lib/store.js'
import { imagesOf } from '../../lib/product.js'
import ProductCard from '../ProductCard.jsx'
import { Thumb } from '../ui.jsx'

export const SectionHead = ({ title, sub, to, more = 'Xem tất cả' }) => (
  <div className="mb-6 flex items-end justify-between gap-4">
    <div><h2 className="font-display text-2xl font-bold text-white md:text-3xl">{title}</h2>{sub && <p className="mt-1.5 text-zinc-400">{sub}</p>}</div>
    {to && <Link to={to} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-accent hover:underline">{more}<ArrowRight size={15} /></Link>}
  </div>
)

/** Danh mục: ô có ảnh sản phẩm đầu tiên của danh mục */
export function Categories() {
  const [products] = useStore('products'), [cats] = useStore('categories')
  const list = cats.map((c) => { const ps = products.filter((p) => p.active && p.category === c.id); return { ...c, n: ps.length, p: ps.find((p) => imagesOf(p).length) || ps[0] } }).filter((c) => c.n > 0)
  if (list.length < 2) return null
  return (
    <section className="mx-auto max-w-6xl px-5 pt-14">
      <SectionHead title="Danh mục" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {list.slice(0, 4).map((c) => (
          <Link key={c.id} to={`/shop?cat=${c.id}`} className="group relative overflow-hidden rounded-2xl border border-white/10 bg-ink-800">
            {c.p ? <Thumb p={{ ...c.p, image: imagesOf(c.p)[0] }} className="aspect-[4/3] w-full opacity-90 transition duration-500 group-hover:scale-105" /> : <div className="aspect-[4/3]" />}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4"><p className="font-semibold text-paper">{c.label}</p><p className="text-xs text-paper/70">{c.n} sản phẩm</p></div>
          </Link>))}
      </div>
    </section>
  )
}

/** Sản phẩm nổi bật (đánh dấu "Nổi bật" trong Admin); chưa đánh dấu thì lấy sản phẩm mới nhất đang bán */
export default function FeaturedProducts() {
  const [products] = useStore('products')
  const live = products.filter((p) => p.active), hot = live.filter((p) => p.hot)
  const list = (hot.length ? hot : live).slice(0, 8)
  if (!list.length) return null
  return (
    <section className="mx-auto max-w-6xl px-5 py-14">
      <SectionHead title="Sản phẩm nổi bật" sub="Những món được khách chọn nhiều nhất." to="/shop" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>
    </section>
  )
}
