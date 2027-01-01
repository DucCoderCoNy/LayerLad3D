import { useMemo, useState } from 'react'
import { AlertTriangle, Copy, ExternalLink, EyeOff, ImageOff, LayoutGrid, List, Package, PackageX, Pencil, Plus, Search, ShoppingBag, Star, Trash2, X } from 'lucide-react'
import { formatVND } from '../../data/products.js'
import { uid, useStore } from '../../lib/store.js'
import { productPath, slugify } from '../../lib/seo.js'
import { RULE_DEFAULTS } from '../../lib/rules.js'
import { shownSold, soldMinOf } from '../../lib/sold.js'
import { imagesOf, tierOnOf, tiersOf, variantsOf } from '../../lib/product.js'
import { needsThumb, optimizeImages } from '../../lib/upload.js'
import ProductImport, { HEADERS } from './ProductImport.jsx'
import ProductEditor, { Switch } from './ProductEditor.jsx'
import RestockPanel, { useRestockWaiting } from './RestockPanel.jsx'
import { logMoves, prodMove } from '../../lib/warehouse.js'
import { downloadCSV } from '../../lib/export.js'
import { Thumb, btn, btn2, inp } from '../../components/ui.jsx'

const PAGE = 20
const SORTS = [['new', 'Mới thêm trước'], ['name', 'Tên A → Z'], ['priceUp', 'Giá thấp → cao'], ['priceDown', 'Giá cao → thấp'], ['stockUp', 'Tồn kho ít → nhiều'], ['stockDown', 'Tồn kho nhiều → ít'], ['sold', 'Bán chạy nhất']]
const imgsOf = (p) => (p.images?.length ? p.images : p.image ? [p.image] : [])

/** Sản phẩm: thẻ số liệu (bấm để lọc), lọc + sắp xếp, xem bảng / lưới, sửa nhanh giá – tồn kho – trạng thái, chọn nhiều để làm hàng loạt */
export default function AdminProducts() {
  const rsWait = useRestockWaiting(), [rsOpen, setRsOpen] = useState(false)
  const [products, setProducts] = useStore('products'), [cats] = useStore('categories'), [colors] = useStore('colors'), [st] = useStore('settings')
  const oldImgs = useMemo(() => [...new Set(products.flatMap((p) => [...imagesOf(p), ...variantsOf(p).map((v) => v.image)]).filter(needsThumb))], [products]), [opt, setOpt] = useState('')
  const optimize = async () => {
    if (!confirm(`Tạo thêm ảnh nhỏ cho ${oldImgs.length} ảnh sản phẩm cũ? Mất khoảng ${Math.ceil(oldImgs.length / 20)} phút, giữ trang này mở tới khi xong.`)) return
    const map = await optimizeImages(oldImgs, (n) => setOpt(`${n}/${oldImgs.length}`)), m = (u) => map[u] || u
    setProducts((cur) => cur.map((p) => ({ ...p, ...(p.image && { image: m(p.image) }), ...(p.images && { images: p.images.map(m) }), ...(p.variants && { variants: p.variants.map((v) => (v.image ? { ...v, image: m(v.image) } : v)) }) })))
    setOpt(''); alert(`Xong: ${Object.keys(map).length}/${oldImgs.length} ảnh đã có bản nhỏ.`)
  }
  const low = +st.rules?.lowStock || RULE_DEFAULTS.lowStock
  const [imp, setImp] = useState(false), [edit, setEdit] = useState(undefined), [q, setQ] = useState(''), [page, setPage] = useState(1)
  const [chip, setChip] = useState('all'), [cat, setCat] = useState(''), [sort, setSort] = useState('new'), [view, setView] = useState(() => localStorage.getItem('ll3d:prodView') || 'table')
  const [sel, setSel] = useState(() => new Set())
  const catName = (id) => cats.find((c) => c.id === id)?.label || '—'

  const CHIPS = useMemo(() => [
    ['all', 'Tất cả', Package, () => true, 'text-white'],
    ['active', 'Đang bán', ShoppingBag, (p) => p.active, 'text-emerald-400'],
    ['hidden', 'Đang ẩn', EyeOff, (p) => !p.active, 'text-zinc-400'],
    ['hot', 'Nổi bật', Star, (p) => p.hot, 'text-accent'],
    ['low', `Sắp hết (≤ ${low})`, AlertTriangle, (p) => p.stock > 0 && p.stock <= low, 'text-amber-400'],
    ['out', 'Hết hàng', PackageX, (p) => p.stock <= 0, 'text-red-400'],
    ['noimg', 'Thiếu ảnh', ImageOff, (p) => !imgsOf(p).length, 'text-sky-400'],
  ], [low])
  const chipFn = CHIPS.find((c) => c[0] === chip)[3]
  const list = useMemo(() => {
    const k = q.trim().toLowerCase()
    const r = products.filter((p) => chipFn(p) && (!cat || p.category === cat) && (!k || p.name.toLowerCase().includes(k) || (p.slug || '').includes(k)))
    const by = { name: (a, b) => a.name.localeCompare(b.name, 'vi'), priceUp: (a, b) => a.price - b.price, priceDown: (a, b) => b.price - a.price, stockUp: (a, b) => a.stock - b.stock, stockDown: (a, b) => b.stock - a.stock, sold: (a, b) => (+b.sold || 0) + (+b.soldExtra || 0) - (+a.sold || 0) - (+a.soldExtra || 0) }[sort]
    return by ? [...r].sort(by) : r
  }, [products, chipFn, cat, q, sort])
  const pages = Math.max(1, Math.ceil(list.length / PAGE)), cur = Math.min(page, pages), shown = list.slice((cur - 1) * PAGE, cur * PAGE)
  const reset = (f) => (...a) => { f(...a); setPage(1) }

  // ---- Sửa nhanh ----
  const patch = (id, ch) => setProducts((c) => c.map((x) => (x.id === id ? { ...x, ...ch } : x)))
  const setStock = (p, v) => { v = Math.max(0, Math.floor(+v || 0)); if (v === p.stock) return; logMoves([prodMove(p, v - p.stock, 'Điều chỉnh', v, { note: 'Sửa nhanh trong danh sách Sản phẩm' })]); patch(p.id, { stock: v }) }
  const setPrice = (p, v) => { if (v === '') return; v = Math.max(0, +v || 0); if (v !== p.price) patch(p.id, { price: v }) }
  const dup = (p) => {
    const base = slugify(p.name + ' ban sao'); let slug = base, n = 2
    while (products.some((x) => x.slug === slug)) slug = `${base}-${n++}`
    const c = { ...p, id: uid('sp'), name: `${p.name} (bản sao)`, slug, active: false, stock: 0, variants: (p.variants || []).map((v) => ({ ...v, id: uid('v'), stock: 0 })) }
    setProducts((all) => [c, ...all]); setEdit(c)
  }
  const del = (p) => confirm(`Xóa "${p.name}"? Không hoàn tác được từ trang này.`) && setProducts((c) => c.filter((x) => x.id !== p.id))

  // ---- Chọn nhiều ----
  const toggle = (id) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const allOn = shown.length > 0 && shown.every((p) => sel.has(p.id))
  const toggleAll = () => setSel((s) => { const n = new Set(s); shown.forEach((p) => (allOn ? n.delete(p.id) : n.add(p.id))); return n })
  const bulk = (ch) => { setProducts((c) => c.map((x) => (sel.has(x.id) ? { ...x, ...ch } : x))); setSel(new Set()) }
  const bulkDel = () => confirm(`Xóa ${sel.size} sản phẩm đã chọn? Không hoàn tác được từ trang này.`) && (setProducts((c) => c.filter((x) => !sel.has(x.id))), setSel(new Set()))

  const exportCSV = () => downloadCSV('san-pham.csv', [HEADERS, ...products.map((p) => [p.name, catName(p.category), p.price, p.stock, p.desc, p.grams || 0, p.material || 'PLA', imgsOf(p).join('|'), (p.colorIds || []).map((id) => colors.find((c) => c.id === id)?.name).filter(Boolean).join('|'), p.slug || '', p.active ? 1 : 0])])
  const setV = (v) => { setView(v); localStorage.setItem('ll3d:prodView', v) }

  const StockCell = ({ p }) => p.variants?.length
    ? <button onClick={() => setEdit(p)} className={`text-left text-sm ${p.stock <= 0 ? 'text-red-400' : p.stock <= low ? 'text-amber-400' : 'text-white'}`}>{p.stock}<span className="block text-[11px] text-zinc-500">{p.variants.length} loại · sửa</span></button>
    : <input key={p.stock} type="number" min="0" defaultValue={p.stock} onFocus={(e) => e.target.select()} onBlur={(e) => setStock(p, e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} aria-label={`Tồn kho ${p.name}`}
        className={`w-20 rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm outline-none hover:border-white/15 focus:border-accent focus:bg-ink-900 ${p.stock <= 0 ? 'text-red-400' : p.stock <= low ? 'text-amber-400' : 'text-white'}`} />
  const PriceCell = ({ p }) => p.variants?.length
    ? <span className="text-sm text-white"><span className="text-xs text-zinc-500">Từ </span>{formatVND(p.price)}</span>
    : <label className="inline-flex items-center rounded-lg border border-transparent px-2 py-1 hover:border-white/15 focus-within:border-accent focus-within:bg-ink-900" title="Bấm để sửa giá">
        <input key={p.price} inputMode="numeric" defaultValue={p.price.toLocaleString('vi-VN')} onFocus={(e) => e.target.select()} onBlur={(e) => setPrice(p, e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} aria-label={`Giá ${p.name}`}
          className="w-20 bg-transparent text-sm text-white outline-none" /><span className="text-xs text-zinc-500">₫</span></label>
  const Actions = ({ p }) => (
    <div className="flex items-center justify-end">
      {p.active && <a href={productPath(p)} target="_blank" rel="noreferrer" title="Xem trên web" className="p-2 text-zinc-400 hover:text-white"><ExternalLink size={16} /></a>}
      <button onClick={() => dup(p)} title="Nhân bản" className="p-2 text-zinc-400 hover:text-white"><Copy size={16} /></button>
      <button onClick={() => setEdit(p)} title="Sửa" className="p-2 text-zinc-400 hover:text-accent"><Pencil size={16} /></button>
      <button onClick={() => del(p)} title="Xóa" className="p-2 text-zinc-400 hover:text-red-400"><Trash2 size={16} /></button>
    </div>
  )
  const Flags = ({ p }) => (
    <span className="mt-0.5 flex flex-wrap gap-x-2 text-[11px] text-zinc-500">
      <span>{catName(p.category)}</span>
      {imgsOf(p).length ? <span>{imgsOf(p).length} ảnh</span> : <span className="text-sky-400">thiếu ảnh</span>}
      {!p.desc?.trim() && <span className="text-zinc-400">thiếu mô tả</span>}
      {tiersOf(p).map((t) => <span key={t.min} className={tierOnOf(st) ? 'text-emerald-400' : 'text-zinc-500 line-through'} title={tierOnOf(st) ? 'Giảm giá khi mua nhiều' : 'Đang tắt giảm mua nhiều ở Cài đặt'}>−{t.pct}% từ {t.min} cái</span>)}
    </span>
  )

  return (
    <div className="space-y-5 pb-20">
      {rsOpen && <RestockPanel onClose={() => setRsOpen(false)} />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="font-display text-3xl font-bold text-white">Sản phẩm</h1><p className="text-sm text-zinc-500">{products.length} sản phẩm · bấm thẳng vào ô giá / tồn kho để sửa nhanh</p></div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setRsOpen(true)} className={`${btn2} relative`}>Khách chờ hàng{rsWait > 0 && <span className="ml-1.5 rounded-full bg-accent px-1.5 text-xs font-bold text-onaccent">{rsWait}</span>}</button>
          <button onClick={() => setImp(true)} className={btn2}>Nhập CSV</button>
          <button onClick={exportCSV} className={btn2}>Xuất CSV</button>
          {oldImgs.length > 0 && <button disabled={!!opt} onClick={optimize} title="Ảnh tải lên trước đây chỉ có 1 cỡ lớn → tạo thêm ảnh nhỏ để cửa hàng tải nhanh trên điện thoại" className={btn2}>{opt ? `Đang tối ưu ${opt}…` : `Tối ưu ${oldImgs.length} ảnh cũ`}</button>}
          <button onClick={() => setEdit(null)} className={`${btn} flex items-center gap-1.5`}><Plus size={16} />Thêm sản phẩm</button>
        </div>
      </div>

      {/* Thẻ số liệu – bấm để lọc */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        {CHIPS.map(([k, l, I, fn, color]) => {
          const n = products.filter(fn).length, on = chip === k
          return (
            <button key={k} onClick={reset(() => setChip(k))} className={`rounded-xl border p-3 text-left transition ${on ? 'border-accent bg-accent/10' : 'border-white/10 bg-ink-800 hover:border-white/25'}`}>
              <span className="flex items-center gap-1.5 text-xs text-zinc-400"><I size={14} className={color} />{l}</span>
              <b className={`mt-1 block font-display text-2xl ${n && k !== 'all' && k !== 'active' && k !== 'hot' ? color : 'text-white'}`}>{n}</b>
            </button>)
        })}
      </div>

      {/* Thanh lọc */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" /><input value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Tìm theo tên hoặc đường dẫn…" className={`${inp} !pl-9`} />{q && <button onClick={() => setQ('')} aria-label="Xóa tìm" className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-white"><X size={15} /></button>}</div>
        <select value={cat} onChange={(e) => reset(setCat)(e.target.value)} className={`${inp} !w-auto`} aria-label="Danh mục"><option value="">Mọi danh mục</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.label} ({products.filter((p) => p.category === c.id).length})</option>)}</select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} className={`${inp} !w-auto`} aria-label="Sắp xếp">{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <div className="flex rounded-lg border border-white/10 p-0.5">
          {[['table', List, 'Bảng'], ['grid', LayoutGrid, 'Lưới ảnh']].map(([k, I, l]) => <button key={k} onClick={() => setV(k)} title={l} aria-pressed={view === k} className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm ${view === k ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-white'}`}><I size={15} />{l}</button>)}
        </div>
      </div>
      {(chip !== 'all' || cat || q) && <p className="text-sm text-zinc-400">Đang hiện <b className="text-white">{list.length}</b> / {products.length} sản phẩm · <button onClick={() => { setChip('all'); setCat(''); setQ(''); setPage(1) }} className="text-accent hover:underline">Bỏ lọc</button></p>}

      {view === 'table' ? (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-ink-800 text-xs text-zinc-400"><tr>
              <th className="w-10 px-3 py-3"><input type="checkbox" checked={allOn} onChange={toggleAll} aria-label="Chọn tất cả trang này" className="h-4 w-4 accent-orange-500" /></th>
              <th className="px-3 py-3 font-medium">Sản phẩm</th><th className="px-3 py-3 font-medium">Giá</th><th className="px-3 py-3 font-medium">Tồn kho</th><th className="px-3 py-3 font-medium" title="Bán thực tế (tự đếm từ đơn) + cộng thêm">Đã bán</th>
              <th className="px-3 py-3 text-center font-medium">Đang bán</th><th className="px-3 py-3 text-center font-medium">Nổi bật</th><th className="px-3 py-3" />
            </tr></thead>
            <tbody>{shown.map((p) => (
              <tr key={p.id} className={`border-t border-white/5 transition hover:bg-white/5 ${sel.has(p.id) ? 'bg-accent/5' : ''} ${p.active ? '' : 'opacity-70'}`}>
                <td className="px-3 py-2.5"><input type="checkbox" checked={sel.has(p.id)} onChange={() => toggle(p.id)} aria-label={`Chọn ${p.name}`} className="h-4 w-4 accent-orange-500" /></td>
                <td className="px-3 py-2.5">
                  <button onClick={() => setEdit(p)} className="group flex items-center gap-3 text-left">
                    <span className="relative shrink-0"><Thumb p={{ ...p, image: imgsOf(p)[0] }} className="h-14 w-14 rounded-lg" />{p.variants?.length > 0 && <span className="absolute -bottom-1 -right-1 rounded-full bg-ink-950 px-1.5 text-[10px] text-zinc-300 ring-1 ring-white/10">{p.variants.length} loại</span>}</span>
                    <span className="min-w-0"><b className="line-clamp-1 font-medium text-white group-hover:text-accent">{p.name}</b>{Flags({ p })}</span>
                  </button>
                </td>
                <td className="px-3 py-2.5">{PriceCell({ p })}</td>
                <td className="px-3 py-2.5">{StockCell({ p })}</td>
                <td className="px-3 py-2.5"><b className="text-white">{+p.sold || 0}</b>{+p.soldExtra > 0 && <span className="text-xs text-zinc-500"> +{p.soldExtra}</span>}<span className="block text-[11px] text-zinc-500">{shownSold(p, st) ? 'Khách thấy ' + shownSold(p, st) : `Chưa hiện (dưới ${soldMinOf(st)})`}</span></td>
                <td className="px-3 py-2.5 text-center"><Switch small on={p.active} onChange={(v) => patch(p.id, { active: v })} label={`Đang bán: ${p.name}`} /></td>
                <td className="px-3 py-2.5 text-center"><Switch small on={p.hot} onChange={(v) => patch(p.id, { hot: v })} label={`Nổi bật: ${p.name}`} /></td>
                <td className="px-3 py-2.5">{Actions({ p })}</td>
              </tr>))}</tbody>
          </table>
          {!shown.length && <p className="p-8 text-center text-zinc-500">Không có sản phẩm nào khớp bộ lọc.</p>}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
          {shown.map((p) => (
            <div key={p.id} className={`group relative overflow-hidden rounded-2xl border bg-ink-800 transition ${sel.has(p.id) ? 'border-accent' : 'border-white/10 hover:border-white/25'}`}>
              <button onClick={() => setEdit(p)} className="relative block w-full"><Thumb p={{ ...p, image: imgsOf(p)[0] }} className={`aspect-square w-full ${p.active ? '' : 'opacity-50 grayscale'}`} />
                <span className="absolute right-2 top-2 flex flex-col items-end gap-1">
                  {!p.active && <span className="rounded-full bg-ink-950/80 px-2 py-0.5 text-[11px] text-zinc-300">Đang ẩn</span>}
                  {p.stock <= 0 ? <span className="rounded-full bg-red-600 px-2 py-0.5 text-[11px] text-paper">Hết hàng</span> : p.stock <= low && <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] text-onaccent">Còn {p.stock}</span>}
                </span></button>
              <input type="checkbox" checked={sel.has(p.id)} onChange={() => toggle(p.id)} aria-label={`Chọn ${p.name}`} className={`absolute left-2 top-2 h-5 w-5 accent-orange-500 transition ${sel.size ? '' : 'opacity-0 group-hover:opacity-100'}`} />
              <div className="space-y-2 p-3">
                <button onClick={() => setEdit(p)} className="line-clamp-2 text-left text-sm font-medium leading-snug text-white hover:text-accent">{p.name}</button>
                {Flags({ p })}
                <div className="flex items-center justify-between"><b className="text-accent">{p.variants?.length > 0 && <span className="text-xs font-normal text-zinc-500">Từ </span>}{formatVND(p.price)}</b><span className="text-xs text-zinc-400">Kho: {p.stock}</span></div>
                <div className="flex items-center justify-between border-t border-white/10 pt-2">
                  <label className="flex items-center gap-1.5 text-xs text-zinc-400"><Switch small on={p.active} onChange={(v) => patch(p.id, { active: v })} label="Đang bán" />Bán</label>
                  <label className="flex items-center gap-1.5 text-xs text-zinc-400"><Switch small on={p.hot} onChange={(v) => patch(p.id, { hot: v })} label="Nổi bật" />Nổi bật</label>
                </div>
                <div className="-mx-1 border-t border-white/10 pt-1">{Actions({ p })}</div>
              </div>
            </div>))}
          {!shown.length && <p className="col-span-full p-8 text-center text-zinc-500">Không có sản phẩm nào khớp bộ lọc.</p>}
        </div>)}

      {pages > 1 && (
        <div className="flex items-center justify-center gap-1 text-sm">
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => <button key={n} onClick={() => setPage(n)} className={`h-9 min-w-9 rounded-lg px-2 ${n === cur ? 'bg-accent font-semibold text-onaccent' : 'text-zinc-400 hover:bg-white/10'}`}>{n}</button>)}
        </div>)}

      {/* Thanh làm hàng loạt */}
      {sel.size > 0 && (
        <div className="fixed inset-x-0 bottom-[var(--tabbar,0px)] z-30 border-t border-white/10 bg-ink-900/95 px-4 py-3 backdrop-blur md:left-60">
          <div className="flex flex-wrap items-center gap-2">
            <b className="mr-2 text-sm text-white">Đã chọn {sel.size}</b>
            <button onClick={() => bulk({ active: true })} className={btn2}>Hiện (đang bán)</button>
            <button onClick={() => bulk({ active: false })} className={btn2}>Ẩn</button>
            <button onClick={() => bulk({ hot: true })} className={btn2}>Đánh dấu nổi bật</button>
            <button onClick={() => bulk({ hot: false })} className={btn2}>Bỏ nổi bật</button>
            <select value="" onChange={(e) => e.target.value && bulk({ category: e.target.value })} className={`${inp} !w-auto`} aria-label="Đổi danh mục"><option value="">Đổi danh mục…</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
            <button onClick={bulkDel} className={`${btn2} !border-red-500/40 text-red-400 hover:!border-red-400 hover:!text-red-300`}>Xóa</button>
            <button onClick={() => setSel(new Set())} className="ml-auto text-sm text-zinc-400 hover:text-white">Bỏ chọn</button>
          </div>
        </div>)}

      {imp && <ProductImport onClose={() => setImp(false)} />}
      {edit !== undefined && <ProductEditor key={edit?.id || 'new'} product={edit} onClose={() => setEdit(undefined)} />}
    </div>
  )
}
