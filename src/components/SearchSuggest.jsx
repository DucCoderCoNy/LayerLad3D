import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { useStore } from '../lib/store.js'
import { formatVND } from '../data/products.js'
import { imagesOf, matchProduct, matchScore, minPrice } from '../lib/product.js'
import { productPath } from '../lib/seo.js'
import { Thumb } from './ui.jsx'

/** Ô tìm sản phẩm có gợi ý ngay khi gõ (không cần gõ dấu). Enter → trang Cửa hàng với từ khóa. */
export default function SearchSuggest({ onDone, autoFocus, className = '', inputClass = '' }) {
  const nav = useNavigate(), [q, setQ] = useState(''), [focus, setFocus] = useState(false), [hi, setHi] = useState(-1)
  const [products] = useStore('products'), [cats] = useStore('categories')
  const hits = useMemo(() => (q.trim().length < 1 ? [] : products.filter((p) => p.active && matchProduct(p, q, cats)).sort((a, b) => matchScore(b, q) - matchScore(a, q)).slice(0, 6)), [q, products, cats])
  const total = useMemo(() => (q.trim() ? products.filter((p) => p.active && matchProduct(p, q, cats)).length : 0), [q, products, cats])
  const done = () => { setQ(''); setHi(-1); onDone?.() }
  const go = (e) => { e.preventDefault(); if (hi >= 0 && hits[hi]) { nav(productPath(hits[hi])); return done() } nav(q.trim() ? `/shop?q=${encodeURIComponent(q.trim())}` : '/shop'); done() }
  const key = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(hits.length - 1, h + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(-1, h - 1)) }
    else if (e.key === 'Escape') { setQ(''); e.currentTarget.blur() }
  }
  const show = focus && q.trim()
  return (
    <form onSubmit={go} role="search" className={`relative ${className}`}>
      <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
      <input value={q} onChange={(e) => { setQ(e.target.value); setHi(-1) }} onKeyDown={key} onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)}
        autoFocus={autoFocus} placeholder="Tìm sản phẩm… (không cần gõ dấu)" aria-label="Tìm sản phẩm" enterKeyHint="search" autoComplete="off" role="combobox" aria-expanded={!!show} aria-controls="goi-y-tim"
        className={`h-11 w-full rounded-xl border border-white/10 bg-white/5 pl-10 pr-9 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-accent ${inputClass}`} />
      {q && <button type="button" onClick={() => setQ('')} aria-label="Xóa từ khóa" className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-zinc-500 hover:text-white"><X size={15} /></button>}
      {show && (
        <div id="goi-y-tim" role="listbox" className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-white/10 bg-ink-800 shadow-2xl shadow-black/40">
          {hits.length === 0 ? <p className="px-4 py-5 text-center text-sm text-zinc-400">Không thấy sản phẩm nào cho “{q.trim()}”.<br /><Link to="/lien-he" onClick={done} className="text-accent hover:underline">Nhắn shop để in theo yêu cầu →</Link></p> : <>
            <ul>{hits.map((p, i) => (
              <li key={p.id} role="option" aria-selected={i === hi}>
                <Link to={productPath(p)} onClick={done} className={`flex items-center gap-3 px-3 py-2.5 transition ${i === hi ? 'bg-white/10' : 'hover:bg-white/5'}`}>
                  <Thumb p={{ ...p, image: imagesOf(p)[0] }} className="h-11 w-11 shrink-0 rounded-lg" />
                  <span className="min-w-0 flex-1"><span className="line-clamp-1 text-sm font-medium text-white">{p.name}</span><span className="text-xs text-zinc-500">{cats.find((c) => c.id === p.category)?.label}{p.stock <= 0 && ' · Hết hàng'}</span></span>
                  <b className="shrink-0 text-sm text-accent">{formatVND(minPrice(p))}</b>
                </Link>
              </li>))}</ul>
            <button className="w-full border-t border-white/10 px-4 py-3 text-center text-sm font-medium text-accent hover:bg-white/5">Xem tất cả {total} kết quả →</button>
          </>}
        </div>)}
    </form>
  )
}
