import { useEffect, useMemo, useState } from 'react'
import { track } from '../lib/stats.js'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react'
import { useTitle } from '../lib/seo.js'
import { useLoaded, useStore } from '../lib/store.js'
import { PRICE_RANGES, matchProduct, minPrice } from '../lib/product.js'
import { STATE_LABEL, facetsOf, groupOf, groupsOf, matchSpecs, sortCats } from '../lib/catalog.js'
import ProductCard from '../components/ProductCard.jsx'
import RecentlyViewed from '../components/RecentlyViewed.jsx'

const PAGE = 12
const SORTS = [['', 'Nổi bật'], ['new', 'Mới nhất'], ['hot', 'Bán chạy'], ['asc', 'Giá thấp → cao'], ['desc', 'Giá cao → thấp'], ['name', 'Tên A → Z']]
const VIEW_KEY = 'll3d:shop-view'
const k1000 = (n) => (n ? `${Math.round(n / 1000)}k` : '')

/** Ô nhập khoảng giá (nghìn đồng) – áp dụng khi rời ô hoặc bấm Enter */
function PriceInputs({ min, max, onApply }) {
  const [a, setA] = useState(min ? String(min / 1000) : ''), [b, setB] = useState(max ? String(max / 1000) : '')
  const go = () => onApply((+a || 0) * 1000, (+b || 0) * 1000)
  const cls = 'h-9 w-full rounded-lg border border-white/10 bg-ink-900 px-2.5 text-sm text-white outline-none focus:border-accent'
  return (
    <div className="mt-2 flex items-center gap-1.5">
      <input inputMode="numeric" value={a} onChange={(e) => setA(e.target.value.replace(/\D/g, ''))} onBlur={go} onKeyDown={(e) => e.key === 'Enter' && go()} placeholder="Từ (k)" aria-label="Giá từ (nghìn đồng)" className={cls} />
      <span className="text-zinc-500">–</span>
      <input inputMode="numeric" value={b} onChange={(e) => setB(e.target.value.replace(/\D/g, ''))} onBlur={go} onKeyDown={(e) => e.key === 'Enter' && go()} placeholder="Đến (k)" aria-label="Giá đến (nghìn đồng)" className={cls} />
    </div>
  )
}

/** Cửa hàng: nhóm lớn → danh mục, bộ lọc (giá, còn hàng, bán chạy, thông số tự động), tìm kiếm, sắp xếp, lưới / danh sách, phân trang.
 *  Trạng thái nằm trên URL (?grp=&cat=&q=&sort=&price=&min=&max=&stock=&hot=&s=Thông số=Giá trị&page=) nên chia sẻ / quay lại được. */
export default function Shop() {
  const [products] = useStore('products'), [allCats] = useStore('categories'), [st] = useStore('settings')
  const [sp, setSp] = useSearchParams(), get = (k) => sp.get(k) || ''
  const cat = get('cat') || 'all', grp = get('grp'), q = get('q'), sort = get('sort'), price = get('price'), inStock = get('stock') === '1', hot = get('hot') === '1'
  const min = +get('min') || 0, max = +get('max') || 0, page = Math.max(1, +get('page') || 1)
  const specSel = useMemo(() => { const o = {}; for (const x of sp.getAll('s')) { const i = x.indexOf('='); if (i > 0) (o[x.slice(0, i)] ||= new Set()).add(x.slice(i + 1)) } return o }, [sp])
  const [view, setViewS] = useState(() => { try { return localStorage.getItem(VIEW_KEY) || 'grid' } catch { return 'grid' } })
  const setView = (v) => { setViewS(v); try { localStorage.setItem(VIEW_KEY, v) } catch { /* bỏ qua */ } }
  const [sheet, setSheet] = useState(false)
  const loaded = useLoaded()

  const groups = groupsOf(st), cats = useMemo(() => sortCats(allCats), [allCats])
  const catMap = useMemo(() => Object.fromEntries(cats.map((c) => [c.id, c])), [cats])
  const gOf = (p) => groupOf(catMap[p.category], groups)
  const activeCat = catMap[cat], curGrp = activeCat ? groupOf(activeCat, groups) : groups.some((g) => g.id === grp) ? grp : ''
  const curGroup = groups.find((g) => g.id === curGrp)
  useTitle(activeCat?.label || curGroup?.label || 'Cửa hàng', activeCat?.desc || curGroup?.desc || 'Đồ dùng, quà tặng in 3D, nhựa in, phụ kiện và linh kiện máy in 3D tại LayerLab 3D.')

  const apply = (fn) => { const n = new URLSearchParams(sp); fn(n); n.delete('page'); setSp(n, { replace: true }) }
  const upd = (k, v) => apply((n) => (v ? n.set(k, v) : n.delete(k)))
  const pickCat = (id) => apply((n) => { n.delete('grp'); n.delete('s'); id === 'all' ? n.delete('cat') : n.set('cat', id) })
  const pickGroup = (id) => apply((n) => { n.delete('cat'); n.delete('s'); id ? n.set('grp', id) : n.delete('grp') })
  const toggleSpec = (k, v) => apply((n) => { const all = n.getAll('s'), x = `${k}=${v}`; n.delete('s'); (all.includes(x) ? all.filter((y) => y !== x) : [...all, x]).forEach((y) => n.append('s', y)) })
  const setRange = (a, b) => apply((n) => { n.delete('price'); a ? n.set('min', a) : n.delete('min'); b ? n.set('max', b) : n.delete('max') })
  const clearAll = () => setSp(curGrp && !activeCat ? { grp: curGrp } : activeCat ? { cat } : {}, { replace: true })

  const active = useMemo(() => products.filter((p) => p.active), [products])
  const scope = useMemo(() => active.filter((p) => (cat !== 'all' ? p.category === cat : !curGrp || gOf(p) === curGrp)), [active, cat, curGrp, catMap, groups]) // eslint-disable-line
  const base = useMemo(() => {
    const pr = PRICE_RANGES.find((x) => x[0] === price)
    return scope.filter((p) => { const m = minPrice(p); return matchProduct(p, q, cats) && (!pr || (m >= pr[2] && m <= pr[3])) && (!min || m >= min) && (!max || m <= max) && (!inStock || p.stock > 0) && (!hot || p.hot) })
  }, [scope, q, cats, price, min, max, inStock, hot])
  const facets = useMemo(() => facetsOf(base), [base])
  const list = useMemo(() => {
    let l = base.filter((p) => matchSpecs(p, specSel))
    if (sort === 'asc' || sort === 'desc') l = [...l].sort((a, b) => (sort === 'asc' ? 1 : -1) * (minPrice(a) - minPrice(b)))
    else if (sort === 'name') l = [...l].sort((a, b) => a.name.localeCompare(b.name, 'vi'))
    else if (sort === 'new') l = [...l].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    else if (sort === 'hot') l = [...l].sort((a, b) => (+b.sold || 0) - (+a.sold || 0) || !!b.hot - !!a.hot) // theo lượt bán thực tế
    else l = [...l].sort((a, b) => !!b.hot - !!a.hot)
    return [...l.filter((p) => p.stock > 0), ...l.filter((p) => p.stock <= 0)] // hết hàng luôn xuống cuối
  }, [base, specSel, sort])
  const pages = Math.max(1, Math.ceil(list.length / PAGE)), cur = Math.min(page, pages), shown = list.slice((cur - 1) * PAGE, cur * PAGE)

  // Nhóm lớn: ẩn nhóm chưa có hàng nếu Admin chọn "Ẩn"; chỉ hiện hàng nhóm khi có ≥ 2 nhóm
  const gCount = (id) => active.filter((p) => gOf(p) === id).length
  const visGroups = groups.map((g) => ({ ...g, n: gCount(g.id) })).filter((g) => g.n > 0 || (g.state && g.state !== 'hide'))
  const cCount = (id) => active.filter((p) => p.category === id).length
  const chipCats = cats.filter((c) => (!curGrp || groupOf(c, groups) === curGrp) && cCount(c.id) > 0)

  // Bộ lọc đang bật → nhãn có ✕
  const prLabel = PRICE_RANGES.find((x) => x[0] === price)?.[1]
  const tags = [
    q && [`“${q}”`, () => upd('q', '')],
    prLabel && [prLabel, () => upd('price', '')],
    (min || max) && [`${k1000(min) || '0'} – ${k1000(max) || '∞'}`, () => setRange(0, 0)],
    inStock && ['Còn hàng', () => upd('stock', '')],
    hot && ['Bán chạy', () => upd('hot', '')],
    ...Object.entries(specSel).flatMap(([k, vs]) => [...vs].map((v) => [`${k}: ${v}`, () => toggleSpec(k, v)])),
  ].filter(Boolean)
  const nFilters = tags.filter((t) => !t[0].startsWith('“')).length

  useEffect(() => { if (!q || !loaded) return; const t = setTimeout(() => track('search', { q, n: active.filter((p) => matchProduct(p, q, cats)).length }), 1200); return () => clearTimeout(t) }, [q, loaded]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!sheet) return; const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = o } }, [sheet])

  const mini = (on) => `whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs transition ${on ? 'border-accent/60 bg-accent/10 font-semibold text-accent' : 'border-white/10 text-zinc-400 hover:text-white'}`
  const chip = (on) => `whitespace-nowrap rounded-full border px-4 py-2 text-sm transition ${on ? 'border-accent bg-accent font-semibold text-onaccent' : 'border-white/10 text-zinc-300 hover:border-white/30 hover:text-white'}`
  const H = ({ children }) => <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">{children}</p>
  const Check = ({ on, onChange, children, n }) => (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1.5 text-sm text-zinc-300 hover:text-white">
      <input type="checkbox" checked={on} onChange={onChange} className="h-4 w-4 accent-orange-500" /><span className="flex-1">{children}</span>{n != null && <span className="text-xs text-zinc-500">{n}</span>}
    </label>)

  const panel = (
    <div className="space-y-6">
      <div>
        <H>Danh mục</H>
        <button onClick={() => pickGroup('')} className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm ${!curGrp && cat === 'all' ? 'bg-accent/10 font-semibold text-accent' : 'text-zinc-300 hover:text-white'}`}>Tất cả sản phẩm<span className="text-xs text-zinc-500">{active.length}</span></button>
        {visGroups.map((g) => (
          <div key={g.id} className="mt-1">
            {visGroups.length > 1 && <button disabled={!g.n} onClick={() => pickGroup(g.id)} className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm disabled:cursor-default ${curGrp === g.id && cat === 'all' ? 'bg-accent/10 font-semibold text-accent' : 'font-medium text-white hover:text-accent'}`}>
              <span>{g.icon} {g.label}</span><span className="text-xs font-normal text-zinc-500">{g.n || STATE_LABEL[g.state]}</span></button>}
            {cats.filter((c) => groupOf(c, groups) === g.id && cCount(c.id) > 0).map((c) => (
              <button key={c.id} onClick={() => pickCat(c.id)} className={`flex w-full items-center justify-between rounded-lg py-1.5 pr-2 text-left text-sm ${visGroups.length > 1 ? 'pl-7' : 'pl-2'} ${cat === c.id ? 'bg-accent/10 font-semibold text-accent' : 'text-zinc-400 hover:text-white'}`}>
                <span>{c.icon && `${c.icon} `}{c.label}</span><span className="text-xs text-zinc-500">{cCount(c.id)}</span></button>))}
          </div>))}
      </div>
      <div>
        <H>Khoảng giá</H>
        <div className="flex flex-wrap gap-1.5">{PRICE_RANGES.map(([id, l]) => <button key={id} onClick={() => apply((n) => { n.delete('min'); n.delete('max'); price === id ? n.delete('price') : n.set('price', id) })} aria-pressed={price === id} className={mini(price === id)}>{l}</button>)}</div>
        <PriceInputs key={`${min}-${max}`} min={min} max={max} onApply={setRange} />
      </div>
      <div>
        <H>Tình trạng</H>
        <Check on={inStock} onChange={() => upd('stock', inStock ? '' : '1')}>Còn hàng</Check>
        <Check on={hot} onChange={() => upd('hot', hot ? '' : '1')}>Bán chạy</Check>
      </div>
      {Object.entries(facets).map(([k, vals]) => (
        <div key={k}>
          <H>{k}</H>
          {vals.map(([v, n]) => <Check key={v} on={!!specSel[k]?.has(v)} onChange={() => toggleSpec(k, v)} n={n}>{v}</Check>)}
        </div>))}
      {tags.length > 0 && <button onClick={clearAll} className="text-sm font-medium text-accent hover:underline">Xóa tất cả bộ lọc</button>}
    </div>)

  const search = (
    <div className="relative flex-1 md:w-80 md:flex-none">
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
      <input value={q} onChange={(e) => upd('q', e.target.value)} placeholder="Tìm tên, chất liệu, thông số…" aria-label="Tìm sản phẩm" className="h-10 w-full rounded-xl border border-white/10 bg-ink-900 pl-9 pr-9 text-sm text-white outline-none focus:border-accent" />
      {q && <button onClick={() => upd('q', '')} aria-label="Xóa từ khóa" className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-white"><X size={15} /></button>}
    </div>)
  const filterBtn = (
    <button onClick={() => setSheet(true)} className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-ink-900 px-3 text-sm text-white lg:hidden">
      <SlidersHorizontal size={16} />Bộ lọc{nFilters > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] font-bold text-onaccent">{nFilters}</span>}
    </button>)
  const hotPicks = active.filter((p) => p.hot && p.stock > 0).slice(0, 4)

  return (
    <div className="mx-auto max-w-site px-5 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-bold text-white md:text-4xl">{activeCat ? <>{activeCat.icon && `${activeCat.icon} `}{activeCat.label}</> : curGroup ? `${curGroup.icon} ${curGroup.label}` : 'Cửa hàng'}</h1>
          {(activeCat?.desc || curGroup?.desc) && <p className="mt-1 max-w-2xl text-sm text-zinc-400">{activeCat?.desc || curGroup.desc}</p>}
        </div>
        <div className="hidden md:flex">{search}</div>
      </div>

      {visGroups.length > 1 && (
        <div className="-mx-5 mt-5 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:grid md:grid-cols-4 md:overflow-visible">
          {visGroups.map((g) => {
            const on = curGrp === g.id
            return (
              <button key={g.id} disabled={!g.n} onClick={() => pickGroup(on && cat === 'all' ? '' : g.id)} aria-pressed={on}
                className={`flex min-w-[9.5rem] items-center gap-3 rounded-2xl border p-3 text-left transition md:min-w-0 md:p-4 ${on ? 'border-accent bg-accent/10' : 'border-white/10 bg-ink-800 hover:border-white/25'} disabled:cursor-default disabled:opacity-60 disabled:hover:border-white/10`}>
                <span className="text-2xl md:text-3xl">{g.icon}</span>
                <span className="min-w-0"><b className={`block truncate text-sm md:text-base ${on ? 'text-accent' : 'text-white'}`}>{g.label}</b>
                  <span className="text-xs text-zinc-500">{g.n ? `${g.n} sản phẩm` : <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-400">{STATE_LABEL[g.state]}</span>}</span></span>
              </button>)
          })}
        </div>)}

      {/* Điện thoại / máy tính bảng: tìm kiếm + nút bộ lọc + danh mục con, dính đầu màn hình khi cuộn */}
      <div className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-20 -mx-5 mt-4 bg-ink-950/95 px-5 pb-2 pt-2 backdrop-blur transition-[top] duration-300 lg:hidden md:top-[4rem] [.hdr-hidden_&]:max-md:top-[env(safe-area-inset-top)]">
        <div className="flex gap-2"><div className="flex flex-1 md:hidden">{search}</div>{filterBtn}</div>
        {chipCats.length > 1 && (
          <div className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
            <button onClick={() => pickGroup(curGrp)} className={chip(cat === 'all')}>Tất cả</button>
            {chipCats.map((c) => <button key={c.id} onClick={() => pickCat(c.id)} className={chip(cat === c.id)}>{c.label} <span className="opacity-60">{cCount(c.id)}</span></button>)}
          </div>)}
      </div>

      <div className="mt-4 gap-8 lg:mt-8 lg:grid lg:grid-cols-[15rem_1fr]">
        <aside className="hidden lg:block"><div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-2 [scrollbar-width:thin]">{panel}</div></aside>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-auto text-sm text-zinc-500">{loaded ? <><b className="text-white">{list.length}</b> sản phẩm</> : '\u00a0'}</p>
            <select value={sort} onChange={(e) => upd('sort', e.target.value)} aria-label="Sắp xếp" className="h-9 max-w-[9.5rem] rounded-xl sm:max-w-none border border-white/10 bg-ink-900 px-3 text-sm text-white outline-none focus:border-accent">
              {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <div className="flex rounded-xl border border-white/10 bg-ink-900 p-0.5" role="group" aria-label="Kiểu xem">
              {[['grid', LayoutGrid, 'Dạng lưới'], ['list', List, 'Dạng danh sách']].map(([v, I, l]) => <button key={v} onClick={() => setView(v)} aria-pressed={view === v} aria-label={l} title={l} className={`grid h-8 w-8 place-items-center rounded-lg ${view === v ? 'bg-accent text-onaccent' : 'text-zinc-400 hover:text-white'}`}><I size={16} /></button>)}
            </div>
          </div>
          {tags.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {tags.map(([l, clear]) => <button key={l} onClick={clear} className="flex items-center gap-1 rounded-full border border-accent/40 bg-accent/10 py-1 pl-3 pr-2 text-xs text-accent hover:bg-accent/20">{l}<X size={13} /></button>)}
              <button onClick={clearAll} className="px-1 text-xs text-zinc-400 hover:text-white">Xóa hết</button>
            </div>)}
          {view === 'list'
            ? <div className="mt-4 grid gap-3 xl:grid-cols-2">{shown.map((p) => <ProductCard key={p.id} p={p} row />)}</div>
            : <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">{shown.map((p) => <ProductCard key={p.id} p={p} />)}</div>}
          {!loaded && <p className="py-20 text-center text-zinc-500">Đang tải sản phẩm…</p>}
          {loaded && list.length === 0 && (
            <div className="py-14 text-center">
              <p className="text-zinc-400">Không tìm thấy sản phẩm phù hợp.</p>
              {(tags.length > 0 || cat !== 'all' || curGrp) && <button onClick={() => setSp({}, { replace: true })} className="mt-3 text-sm font-medium text-accent hover:underline">Bỏ hết bộ lọc, xem tất cả sản phẩm</button>}
              {hotPicks.length > 0 && <div className="mt-10 text-left"><h2 className="mb-4 font-display text-xl font-bold text-white">Có thể bạn thích</h2><div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">{hotPicks.map((p) => <ProductCard key={p.id} p={p} />)}</div></div>}
            </div>)}
          {pages > 1 && (
            <nav className="mt-10 flex items-center justify-center gap-1.5" aria-label="Phân trang">
              <button disabled={cur <= 1} onClick={() => setSp((s) => { const n = new URLSearchParams(s); n.set('page', cur - 1); return n }, { replace: true })} className="h-10 rounded-xl border border-white/10 px-3 text-sm text-zinc-300 hover:text-white disabled:opacity-40">‹ Trước</button>
              {Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - cur) <= 1).map((n, i, a) => <span key={n} className="flex items-center gap-1.5">{i > 0 && n - a[i - 1] > 1 && <span className="text-zinc-600">…</span>}
                <button onClick={() => setSp((s) => { const x = new URLSearchParams(s); x.set('page', n); return x }, { replace: true })} aria-current={n === cur ? 'page' : undefined} className={`h-10 min-w-10 rounded-xl px-3 text-sm ${n === cur ? 'bg-accent font-semibold text-onaccent' : 'border border-white/10 text-zinc-300 hover:text-white'}`}>{n}</button></span>)}
              <button disabled={cur >= pages} onClick={() => setSp((s) => { const n = new URLSearchParams(s); n.set('page', cur + 1); return n }, { replace: true })} className="h-10 rounded-xl border border-white/10 px-3 text-sm text-zinc-300 hover:text-white disabled:opacity-40">Sau ›</button>
            </nav>)}
          <RecentlyViewed className="mt-16" />
        </div>
      </div>

      {sheet && createPortal(
        <div className="fixed inset-0 z-[80] flex items-end bg-black/60 lg:hidden" role="dialog" aria-modal="true" aria-label="Bộ lọc sản phẩm" onClick={(e) => e.target === e.currentTarget && setSheet(false)}>
          <div className="flex max-h-[85vh] w-full flex-col rounded-t-3xl border-t border-white/10 bg-ink-900 pb-[env(safe-area-inset-bottom)]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3"><b className="text-white">Bộ lọc</b><button onClick={() => setSheet(false)} aria-label="Đóng" className="p-2 text-zinc-400 hover:text-white"><X size={20} /></button></div>
            <div className="flex-1 overflow-y-auto px-5 py-4">{panel}</div>
            <div className="border-t border-white/10 p-4"><button onClick={() => setSheet(false)} className="h-12 w-full rounded-xl bg-accent font-semibold text-onaccent">Xem {list.length} sản phẩm</button></div>
          </div>
        </div>, document.body)}
    </div>
  )
}
