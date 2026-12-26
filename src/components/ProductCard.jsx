import { Link, useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useStore } from '../lib/store.js'
import { formatVND } from '../data/products.js'
import { useCart } from '../context/CartContext.jsx'
import { productPath } from '../lib/seo.js'
import { small, colorsOf, comboOf, hasManyPrices, imagesOf, minPrice, needsChoice, saleOf } from '../lib/product.js'
import SaleTimer from './SaleTimer.jsx'
import { Thumb } from './ui.jsx'
import { useSeason } from '../lib/season.js'
import HeartBtn from './HeartBtn.jsx'
import { groupOf, groupsOf, specLine } from '../lib/catalog.js'
import { shownSold, soldText } from '../lib/sold.js'

/** Thẻ sản phẩm: ảnh vuông (rê chuột hiện ảnh thứ 2), danh mục, tên, giá. Sản phẩm cần chọn phân loại / màu → nút đưa vào trang chi tiết.
 *  Hàng không thuộc nhóm đầu (nhựa, phụ kiện, linh kiện…) hiện thêm dòng thông số ngắn. row = kiểu danh sách (ảnh nhỏ bên trái). */
export default function ProductCard({ p, row }) {
  const { addItem } = useCart(), [cats] = useStore('categories'), [colors] = useStore('colors'), [st] = useStore('settings'), nav = useNavigate()
  const ss = useSeason(), tag = ss?.fx.accent && ss.s.tag
  const imgs = imagesOf(p), out = p.stock <= 0, choose = needsChoice(p, colors), cs = colorsOf(p, colors)
  const add = () => (choose ? nav(productPath(p)) : addItem(p, cs[0]?.name || ''))
  const groups = groupsOf(st), cat = cats.find((c) => c.id === p.category), line = (row || groupOf(cat, groups) !== groups[0]?.id) && specLine(p)
  const sold = shownSold(p, st), sale = saleOf(p), combo = comboOf(p).length > 0
  const stars = p.rcount > 0 && <p className="text-[11px] text-amber-400">★ {p.rating}<span className="text-zinc-500"> ({p.rcount})</span></p>
  const price = <div className={row ? 'text-right' : 'min-w-0'}><p className="font-display text-base font-bold text-accent sm:text-lg">{hasManyPrices(p) && <span className="mr-1 text-xs font-normal text-zinc-500">Từ</span>}{formatVND(minPrice(p))}</p>{sale && <p className="text-[11px] text-zinc-500 line-through">{formatVND(minPrice(p, false))}</p>}{sold > 0 && <p className="text-[11px] text-zinc-500">Đã bán {soldText(sold)}</p>}</div>
  const addBtn = (
    <button disabled={out} onClick={add} aria-label={choose ? `Chọn phân loại ${p.name}` : `Thêm ${p.name} vào giỏ`} title={choose ? 'Chọn phân loại' : 'Thêm vào giỏ'}
      className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent/15 text-accent transition sm:h-9 sm:w-9 sm:bg-white/10 sm:text-white hover:bg-accent hover:text-onaccent disabled:opacity-40 disabled:hover:bg-white/10 disabled:hover:text-white">
      <Plus size={18} />
    </button>)
  if (row) return (
    <div className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-ink-800 p-2.5 transition hover:border-white/20 sm:gap-4 sm:p-3">
      <Link to={productPath(p)} className="relative block h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-ink-900 sm:h-24 sm:w-24">
        <Thumb p={{ ...p, image: imgs[0] }} className={`h-full w-full ${out ? 'opacity-50 grayscale' : ''}`} />
        {out && <span className="absolute inset-x-1 bottom-1 rounded-md bg-ink-950/85 py-0.5 text-center text-[10px] font-semibold text-white">Hết hàng</span>}
      </Link>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-zinc-500">{cat?.label}{p.hot && !out && <span className="ml-2 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold text-accent">Bán chạy</span>}{sale && !out && <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-semibold text-paper">⚡ -{sale.pct}%</span>}{combo && <span className="ml-2 rounded-full bg-violet-600 px-2 py-0.5 text-[10px] font-semibold text-paper">Combo</span>}{!out && p.stock <= 5 && <span className="ml-2 text-[11px] font-semibold text-red-400">Còn {p.stock}</span>}</p>
        <Link to={productPath(p)} className="mt-0.5 line-clamp-2 font-medium leading-snug text-white transition group-hover:text-accent">{p.name}</Link>
        {line && <p className="mt-1 line-clamp-1 text-xs text-zinc-400">{line}</p>}
        {stars}
        {cs.length > 1 && <div className="mt-1.5 flex items-center gap-1">{cs.slice(0, 8).map((c) => <i key={c.id} title={c.name} className="h-3 w-3 rounded-full border border-white/20" style={{ background: c.hex }} />)}{cs.length > 8 && <span className="text-[11px] text-zinc-500">+{cs.length - 8}</span>}</div>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">{price}{addBtn}</div>
    </div>)
  return (
    <div className="pcard group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-ink-800 transition hover:-translate-y-0.5 hover:border-white/20 hover:shadow-xl hover:shadow-black/20">
      <Link to={productPath(p)} className="relative block aspect-square overflow-hidden bg-ink-900">
        <Thumb p={{ ...p, image: imgs[0] }} className={`h-full w-full transition duration-500 group-hover:scale-[1.03] ${out ? 'opacity-50 grayscale' : ''}`} />
        {imgs[1] && <img src={small(imgs[1])} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-0 transition duration-500 group-hover:opacity-100" />}
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {sale && !out && <span className="rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-paper shadow-md">⚡ -{sale.pct}% · <SaleTimer end={sale.end} /></span>}
          {combo && <span className="rounded-full bg-violet-600 px-2.5 py-1 text-[11px] font-semibold text-paper">Combo</span>}
          {p.hot && !out && <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-semibold text-onaccent shadow-md shadow-accent/30">{tag ? `${ss.s.deco === 'flag' ? '★' : ss.s.deco} ${tag}` : 'Bán chạy'}</span>}
          {!out && p.stock <= 5 && <span className="rounded-full bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-paper">Còn {p.stock}</span>}
          {out && <span className="rounded-full bg-ink-950/80 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">Hết hàng</span>}
        </div>
      </Link>
      <HeartBtn id={p.id} name={p.name} />
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="text-xs text-zinc-500">{cats.find((c) => c.id === p.category)?.label || '\u00a0'}</p>
        <Link to={productPath(p)} className="mt-1 line-clamp-2 font-medium leading-snug text-white transition group-hover:text-accent">{p.name}</Link>
        {line && <p className="mt-1 line-clamp-1 text-xs text-zinc-400">{line}</p>}
        {stars}
        {cs.length > 1 && <div className="mt-2 flex items-center gap-1" aria-label={`${cs.length} màu`}>{cs.slice(0, 6).map((c) => <i key={c.id} title={c.name} className="h-3.5 w-3.5 rounded-full border border-white/20" style={{ background: c.hex }} />)}{cs.length > 6 && <span className="text-[11px] text-zinc-500">+{cs.length - 6}</span>}</div>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3 sm:gap-3">{price}{addBtn}</div>
      </div>
    </div>
  )
}
