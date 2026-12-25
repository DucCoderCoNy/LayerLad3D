import { useState } from 'react'
import { Store } from 'lucide-react'
import { Stars } from '../pages/Gallery.jsx'
import ImageViewer from './ImageViewer.jsx'

/** Đánh giá đã duyệt của sản phẩm (admin duyệt xong mới chép vào p.reviews – tối đa 30 cái mới nhất) */
export default function ProductReviews({ p }) {
  const all = Array.isArray(p.reviews) ? p.reviews : [], [pics, setPics] = useState(false), [view, setView] = useState(null)
  if (!all.length) return null
  const list = pics ? all.filter((r) => r.imgs?.length) : all, withPic = all.filter((r) => r.imgs?.length).length
  const dist = [5, 4, 3, 2, 1].map((n) => [n, all.filter((r) => +r.stars === n).length])
  return (
    <section id="sec-reviews" className="mt-14 scroll-mt-36">
      <h2 className="mb-5 flex items-center gap-3 font-display text-2xl font-bold text-white"><span className="h-6 w-1.5 rounded-full bg-accent" />Đánh giá của khách</h2>
      <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
        <div className="rounded-2xl border border-white/10 bg-ink-800 p-5">
          <p className="font-display text-4xl font-bold text-white">{p.rating || '–'}<span className="text-lg text-zinc-500">/5</span></p>
          <Stars n={Math.round(p.rating || 0)} /><p className="mt-1 text-sm text-zinc-400">{p.rcount || all.length} đánh giá từ người đã mua</p>
          <ul className="mt-4 space-y-1 text-xs text-zinc-400">{dist.map(([n, c]) => <li key={n} className="flex items-center gap-2">{n}★<span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10"><i className="block h-full bg-amber-400" style={{ width: `${(c / all.length) * 100}%` }} /></span>{c}</li>)}</ul>
          {withPic > 0 && <button type="button" onClick={() => setPics(!pics)} className={`mt-4 w-full rounded-lg border px-3 py-2 text-sm ${pics ? 'border-accent bg-accent/10 text-accent' : 'border-white/15 text-zinc-300 hover:border-white/40'}`}>Có ảnh ({withPic})</button>}
        </div>
        <ul className="space-y-4">{list.map((r) => (
          <li key={r.id} className="rounded-2xl border border-white/10 bg-ink-800 p-4">
            <p className="flex flex-wrap items-center gap-2 text-sm"><b className="text-white">{r.name}</b><Stars n={+r.stars} /><span className="text-xs text-zinc-500">{new Date(r.t).toLocaleDateString('vi-VN')}</span></p>
            {r.text && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-zinc-300">{r.text}</p>}
            {r.imgs?.length > 0 && <div className="mt-3 flex gap-2">{r.imgs.map((u, i) => <button key={u} type="button" onClick={() => setView({ imgs: r.imgs, i })} aria-label="Xem ảnh"><img src={u} alt="" loading="lazy" className="h-20 w-20 rounded-lg object-cover" /></button>)}</div>}
            {r.reply && <p className="mt-3 rounded-xl bg-white/[.04] px-3 py-2 text-sm text-zinc-300"><Store size={14} className="mr-1.5 inline text-accent" /><b className="text-white">Shop trả lời:</b> {r.reply}</p>}
          </li>))}</ul>
      </div>
      {view && <ImageViewer imgs={view.imgs} start={view.i} alt="Ảnh đánh giá" onClose={() => setView(null)} />}
    </section>
  )
}
