import { useStore } from '../../lib/store.js'
import { saleOf } from '../../lib/product.js'
import ProductCard from '../ProductCard.jsx'

/** Trang chủ: "Flash sale đang diễn ra" – món đang trong giờ sale, còn suất, còn hàng (sắp hết giờ đứng trước) */
export default function FlashSale() {
  const [products] = useStore('products')
  const list = products.filter((p) => p.active && p.stock > 0 && saleOf(p)).sort((a, b) => a.sale.end - b.sale.end).slice(0, 8)
  if (!list.length) return null
  return (
    <section className="mx-auto max-w-site px-5 py-12" aria-labelledby="flash-title">
      <p className="text-sm font-semibold uppercase tracking-widest text-red-400">Giá sốc có hạn</p>
      <h2 id="flash-title" className="mb-6 font-display text-3xl font-bold text-white">⚡ Flash sale đang diễn ra</h2>
      <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>
    </section>
  )
}
