import { useStore } from '../../lib/store.js'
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
