import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useStore } from '../../lib/store.js'
import { imagesOf } from '../../lib/product.js'
import { productPath } from '../../lib/seo.js'
import { Thumb } from '../ui.jsx'

/** Phần đầu trang chủ: lời giới thiệu ngắn + lưới ảnh sản phẩm thật (ưu tiên sản phẩm nổi bật có ảnh) */
export default function Hero() {
  const [products] = useStore('products'), [st] = useStore('settings')
  const live = products.filter((p) => p.active)
  const pics = [...live.filter((p) => p.hot), ...live.filter((p) => !p.hot)].filter((p) => imagesOf(p).length).slice(0, 4)
  const show = pics.length >= 3 ? pics : live.slice(0, 4)
  return (
    <section className="relative overflow-hidden border-b border-white/10">
      <div className="layers absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_80%)]" />
      <div className="absolute -left-40 top-0 h-96 w-96 rounded-full bg-accent/15 blur-3xl" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 md:grid-cols-2 md:py-20">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-zinc-300"><span className="h-1.5 w-1.5 rounded-full bg-accent" />In 3D tại xưởng · Nhựa PLA & PETG</p>
          <h1 className="mt-5 font-display text-4xl font-bold leading-[1.1] text-white sm:text-5xl lg:text-[56px]">
            Đồ dùng & quà tặng <span className="text-accent">in 3D</span> cho mỗi ngày.
          </h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-zinc-400">Thiết kế gọn gàng, nhiều màu để chọn, làm cẩn thận từng lớp tại xưởng {st.storeName || 'LayerLab 3D'}.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/shop" className="inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-3 font-semibold text-onaccent transition hover:bg-accent-soft">Mua sắm ngay <ArrowRight size={18} /></Link>
            <Link to="/tra-cuu" className="rounded-xl border border-white/15 px-6 py-3 font-semibold text-white transition hover:border-white/40">Tra cứu đơn hàng</Link>
          </div>
        </div>
        {show.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {show.map((p, i) => (
              <Link key={p.id} to={productPath(p)} className={`group relative overflow-hidden rounded-2xl border border-white/10 bg-ink-800 ${i % 2 ? 'translate-y-6' : ''}`}>
                <Thumb p={{ ...p, image: imagesOf(p)[0] }} className="aspect-square w-full transition duration-500 group-hover:scale-105" />
                <span className="absolute inset-x-2 bottom-2 truncate rounded-lg bg-ink-950/75 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur">{p.name}</span>
              </Link>))}
          </div>)}
      </div>
    </section>
  )
}
