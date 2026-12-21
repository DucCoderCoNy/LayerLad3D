import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { formatVND } from '../../data/products.js'
import { useStore } from '../../lib/store.js'
import { searchAll } from '../../lib/search.js'
import { dueOf } from '../../lib/receivables.js'
import { owed } from '../../lib/workshop.js'
import { Badge, ORDER_STATUS } from '../../components/ui.jsx'
import { Tag } from './wui.jsx'

/** Ô tìm nhanh trên cùng mọi trang Admin (Ctrl + K): mã đơn, SĐT, tên khách (gõ không dấu được) → đơn hàng, đơn xưởng, khách hàng. Bấm kết quả là mở thẳng. */
export default function QuickSearch() {
  const [orders] = useStore('orders'), [wo] = useStore('wo')
  const [q, setQ] = useState(''), [open, setOpen] = useState(false), [idx, setIdx] = useState(0)
  const box = useRef(null), input = useRef(null), nav = useNavigate(), { pathname } = useLocation()
  const r = useMemo(() => searchAll(q, { orders, wo }), [q, orders, wo])
  const rows = useMemo(() => [
    ...r.orders.map((o) => ({ key: 'o' + o.id, group: 'Đơn hàng', to: `/admin/orders?open=${encodeURIComponent(o.id)}`, o })),
    ...r.wo.map((w) => ({ key: 'w' + w.id, group: 'Đơn xưởng', to: `/admin/workshop?open=${encodeURIComponent(w.id)}`, w })),
    ...r.customers.map((c) => ({ key: 'c' + c.phone, group: 'Khách hàng', to: `/admin/customers?phone=${encodeURIComponent(c.phone)}`, c })),
  ], [r])

  useEffect(() => { // Ctrl + K (hoặc ⌘ + K) để tìm
    const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus(); setOpen(true) } }
    const onClick = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false) }
    window.addEventListener('keydown', onKey); document.addEventListener('mousedown', onClick)
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onClick) }
  }, [])
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => setIdx(0), [q])

  const go = (row) => { if (!row) return; nav(row.to); setOpen(false); setQ(''); input.current?.blur() }
  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(rows.length - 1, i + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); go(rows[idx]) }
    else if (e.key === 'Escape') { setOpen(false); input.current?.blur() }
  }

  return (
    <div ref={box} className="relative mb-5">
      <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-ink-800 px-3 py-2 focus-within:border-accent">
        <Search size={16} className="shrink-0 text-zinc-500" />
        <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
          placeholder="Tìm nhanh: mã đơn, số điện thoại, tên khách…" aria-label="Tìm nhanh" className="w-full bg-transparent text-sm text-white outline-none placeholder:text-zinc-500" />
        <kbd className="hidden shrink-0 rounded border border-white/15 px-1.5 text-[10px] text-zinc-500 md:block">Ctrl K</kbd>
      </label>
      {open && q.trim() && (
        <div className="absolute inset-x-0 top-full z-50 mt-1 max-h-[70vh] overflow-y-auto rounded-xl border border-white/10 bg-ink-800 p-1.5 shadow-2xl">
          {!rows.length && <p className="p-3 text-sm text-zinc-500">Không thấy kết quả cho “{q}”.</p>}
          {rows.map((row, i) => (
            <div key={row.key}>
              {(i === 0 || rows[i - 1].group !== row.group) && <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{row.group}</p>}
              <button type="button" onMouseEnter={() => setIdx(i)} onClick={() => go(row)} className={`flex w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-3 py-2 text-left text-sm ${i === idx ? 'bg-white/10' : ''}`}>
                {row.o && <><b className="text-white">{row.o.id}</b><span className="text-zinc-300">{row.o.customer?.name}</span><span className="text-zinc-500">{row.o.customer?.phone}</span><Badge map={ORDER_STATUS} v={row.o.status} /><span className="ml-auto text-zinc-300">{formatVND(row.o.total)}</span>{dueOf(row.o) > 0 && <span className="text-xs text-amber-300">còn nợ {formatVND(dueOf(row.o))}</span>}</>}
                {row.w && <><b className="max-w-64 truncate text-white">{row.w.name}</b><span className="text-zinc-300">{row.w.cust}</span><Tag s={row.w.status} /><span className="ml-auto text-zinc-300">{formatVND(row.w.price)}</span>{owed(row.w) > 0 && <span className="text-xs text-amber-300">còn nợ {formatVND(owed(row.w))}</span>}</>}
                {row.c && <><b className="text-white">{row.c.name}</b><span className="text-zinc-500">{row.c.phone}</span><span className="ml-auto text-zinc-400">{row.c.n} đơn</span>{row.c.due > 0 && <span className="text-xs text-amber-300">còn nợ {formatVND(row.c.due)}</span>}</>}
              </button>
            </div>))}
          {r.total > rows.length && <p className="px-3 py-2 text-[11px] text-zinc-500">Đang hiện {rows.length}/{r.total} kết quả – gõ thêm chữ để thu hẹp.</p>}
        </div>)}
    </div>
  )
}
