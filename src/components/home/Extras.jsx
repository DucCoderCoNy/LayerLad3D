import { MessageCircle, Phone } from 'lucide-react'
import { useStore } from '../../lib/store.js'
import { SITE } from '../../data/site.js'
import { SectionHead } from './FeaturedProducts.jsx'
import { PostCard } from '../../pages/News.jsx'
import { Stars } from '../../pages/Gallery.jsx'

export function Reviews() {
  const [items] = useStore('showcase'), list = items.filter((x) => x.active && x.quote).slice(0, 3)
  if (!list.length) return null
  return (
    <section className="mx-auto max-w-6xl px-5 pt-16">
      <SectionHead title="Khách hàng nói gì" to="/thu-vien" more="Xem thư viện" />
      <div className="grid gap-5 md:grid-cols-3">{list.map((x) => (
        <figure key={x.id} className="rounded-2xl border border-white/10 bg-ink-800 p-5"><Stars n={x.rating || 5} />
          <blockquote className="mt-3 text-sm leading-relaxed text-zinc-300">“{x.quote}”</blockquote><figcaption className="mt-3 text-xs text-zinc-500">{x.customer}</figcaption></figure>))}</div>
    </section>
  )
}
export function LatestPosts() {
  const [posts] = useStore('posts'), list = posts.filter((p) => p.published).sort((a, b) => b.createdAt - a.createdAt).slice(0, 3)
  if (!list.length) return null
  return (
    <section className="mx-auto max-w-6xl px-5 pt-16">
      <SectionHead title="Tin tức & mẹo hay" to="/tin-tuc" />
      <div className="grid gap-5 md:grid-cols-3">{list.map((p) => <PostCard key={p.id} p={p} />)}</div>
    </section>
  )
}

/** Khung kêu gọi liên hệ cuối trang chủ: Zalo / gọi điện / tra cứu đơn */
export function ContactCta() {
  const [st] = useStore('settings'), tel = (st.phone || SITE.phone).replace(/[^\d+]/g, '')
  return (
    <section className="mx-auto max-w-6xl px-5 pt-16">
      <div className="relative overflow-hidden rounded-3xl border border-accent/30 bg-gradient-to-br from-accent/15 via-ink-800 to-ink-800 p-8 md:p-10">
        <div className="layers absolute inset-0 opacity-60 [mask-image:linear-gradient(to_left,black,transparent_70%)]" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-lg">
            <h2 className="font-display text-2xl font-bold text-white md:text-3xl">Cần tư vấn chọn mẫu, màu?</h2>
            <p className="mt-2 text-zinc-400">Nhắn cho shop qua Zalo hoặc gọi điện, shop trả lời nhanh trong giờ làm việc.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href={st.zalo || SITE.zalo} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 font-semibold text-onaccent transition hover:bg-accent-soft"><MessageCircle size={18} />Nhắn Zalo</a>
            <a href={`tel:${tel}`} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-3 font-semibold text-white transition hover:border-white/40"><Phone size={18} />{st.phone || SITE.phone}</a>
          </div>
        </div>
      </div>
    </section>
  )
}
