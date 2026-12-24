import { Link } from 'react-router-dom'
import { ArrowRight, Star } from 'lucide-react'
import { formatVND } from '../../data/products.js'
import { useStore } from '../../lib/store.js'
import { hasManyPrices, imagesOf, minPrice } from '../../lib/product.js'
import { productPath } from '../../lib/seo.js'
import { Thumb } from '../ui.jsx'
import { countdown, useSeason } from '../../lib/season.js'
import { HeroSky, TetHeroArt } from '../FestivalDecoration.jsx'
import { Flag } from '../SeasonFx.jsx'

/** Phần đầu trang chủ: lời giới thiệu ngắn + lưới ảnh sản phẩm thật (ưu tiên sản phẩm nổi bật có ảnh) */
export default function Hero() {
  const [products] = useStore('products'), [st] = useStore('settings'), [colors] = useStore('colors'), [reviews] = useStore('showcase')
  const live = products.filter((p) => p.active), ss = useSeason()
  const pics = [...live.filter((p) => p.hot), ...live.filter((p) => !p.hot)].filter((p) => imagesOf(p).length).slice(0, 4)
  const show = pics.length >= 3 ? pics : live.slice(0, 4)
  // Số liệu thật lấy từ dữ liệu cửa hàng (không bịa): số mẫu đang bán, số màu nhựa, điểm đánh giá trung bình
  const rated = reviews.filter((x) => x.active && x.rating), avg = rated.length ? rated.reduce((s, x) => s + +x.rating, 0) / rated.length : 0
  const nColors = colors.filter((c) => c.active !== false).length
  const stats = [
    live.length > 0 && [live.length, 'mẫu sản phẩm'],
    nColors > 1 && [nColors, 'màu nhựa để chọn'],
    rated.length > 0 && [<span key="r" className="inline-flex items-center gap-1">{avg.toFixed(1)}<Star size={18} className="text-accent" fill="currentColor" /></span>, `${rated.length} đánh giá`],
  ].filter(Boolean)
  return (
    <section className="relative overflow-hidden border-b border-white/10">
      <HeroSky /><TetHeroArt />
      <div className="layers absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_80%)]" />
      <div className="absolute -left-40 top-0 h-96 w-96 rounded-full bg-accent/15 blur-3xl" />
      <div className="relative mx-auto grid max-w-site items-center gap-12 px-5 py-14 md:grid-cols-2 md:py-24 lg:gap-16">
        <div>
          {ss?.fx.greet
            ? <p className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-4 py-1.5 text-sm font-semibold text-accent">{ss.s.deco === 'flag' ? <Flag className="h-3.5 w-5 rounded-sm" /> : <span className="text-base leading-none">{ss.s.deco}</span>}{ss.greet}</p>
            : <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-zinc-300"><span className="h-1.5 w-1.5 rounded-full bg-accent" />In 3D tại xưởng · Nhựa PLA & PETG</p>}
          {ss?.fx.count && countdown(ss.s) && <p className="mt-3 flex items-center gap-2 text-sm font-medium text-zinc-300"><span className="relative flex h-2 w-2"><span className="absolute inset-0 animate-ping rounded-full bg-accent opacity-70" /><span className="relative h-2 w-2 rounded-full bg-accent" /></span>{countdown(ss.s)}</p>}
          <h1 className="mt-5 font-display text-4xl font-bold leading-[1.1] text-white sm:text-5xl lg:text-6xl xl:text-7xl">
            Đồ dùng & quà tặng <span className="text-accent">in 3D</span> cho mỗi ngày.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-zinc-400 xl:text-xl">Thiết kế gọn gàng, nhiều màu để chọn, làm cẩn thận từng lớp tại xưởng {st.storeName || 'LayerLab 3D'}.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/shop" className="tet-shine relative inline-flex items-center gap-2 overflow-hidden rounded-xl bg-accent px-6 py-3 font-semibold text-onaccent transition hover:bg-accent-soft">Mua sắm ngay <ArrowRight size={18} /></Link>
            <Link to="/tra-cuu" className="rounded-xl border border-white/15 px-6 py-3 font-semibold text-white transition hover:border-white/40">Tra cứu đơn hàng</Link>
          </div>
          {stats.length > 0 && (
            <dl className="mt-10 flex flex-wrap gap-x-8 gap-y-4 border-t border-white/10 pt-6">
              {stats.map(([v, l]) => <div key={l}><dt className="sr-only">{l}</dt><dd className="font-display text-2xl font-bold text-white">{v}</dd><dd className="text-xs text-zinc-500">{l}</dd></div>)}
            </dl>)}
        </div>
        {show.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {show.map((p, i) => (
              <Link key={p.id} to={productPath(p)} className={`pcard group relative overflow-hidden rounded-2xl border bg-ink-800 ${ss?.fx.accent ? 'border-accent/40 shadow-xl shadow-accent/20' : 'border-white/10'} ${i % 2 ? 'translate-y-6' : ''}`}>
                <Thumb p={{ ...p, image: imagesOf(p)[0] }} className="aspect-square w-full transition duration-500 group-hover:scale-105" />
                <span className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-2 rounded-lg bg-ink-950/80 px-2.5 py-1.5 text-xs backdrop-blur">
                  <span className="truncate font-medium text-white">{p.name}</span>
                  <span className="shrink-0 font-semibold text-accent">{hasManyPrices(p) ? 'Từ ' : ''}{formatVND(minPrice(p))}</span>
                </span>
              </Link>))}
          </div>)}
      </div>
    </section>
  )
}
