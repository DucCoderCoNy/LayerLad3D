import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BadgePercent, Clock, Copy, Truck } from 'lucide-react'
import { condText, copyCode, endsIn, normCode, offText, slotOf, usePublicPromos } from '../../lib/promo.js'

const two = (n) => String(n).padStart(2, '0')
function left(ms) {
  if (ms == null) return 'Không giới hạn thời gian'
  if (ms <= 0) return 'Sắp kết thúc'
  const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60
  return d >= 1 ? `Còn ${d} ngày ${h} giờ` : `Còn ${two(h)}:${two(m)}:${two(s)}`
}

/** Trang chủ: khung "Ưu đãi đang có" – thẻ mã công khai, đếm ngược tới hết ngày kết thúc, nút sao chép mã */
export default function PromoDeals() {
  const list = usePublicPromos()
  const [now, setNow] = useState(Date.now()), [done, setDone] = useState('')
  const urgent = list.some((p) => { const x = endsIn(p, now); return x != null && x < 86400000 })
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), urgent ? 1000 : 60000); return () => clearInterval(t) }, [urgent])
  if (!list.length) return null
  const copy = async (c) => { await copyCode(c); setDone(c); setTimeout(() => setDone(''), 2200) }
  return (
    <section className="mx-auto max-w-site px-5 py-12" aria-labelledby="deals-title">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm font-semibold uppercase tracking-widest text-accent">Khuyến mãi</p><h2 id="deals-title" className="font-display text-3xl font-bold text-white">Ưu đãi đang có</h2></div>
        <Link to="/shop" className="text-sm text-accent hover:underline">Mua sắm ngay →</Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((p) => {
          const c = normCode(p.code), ms = endsIn(p, now), Icon = slotOf(p) === 'ship' ? Truck : BadgePercent
          return (
            <article key={p.id || c} className="relative flex overflow-hidden rounded-2xl border border-white/10 bg-ink-800">
              <div className="flex w-24 shrink-0 flex-col items-center justify-center gap-1 border-r border-dashed border-white/15 bg-accent/10 p-3 text-accent"><Icon size={28} /><span className="text-center text-xs font-semibold">{slotOf(p) === 'ship' ? 'Freeship' : 'Giảm giá'}</span></div>
              <div className="min-w-0 flex-1 p-4">
                <h3 className="font-semibold text-white">{p.name || offText(p)}</h3>
                <p className="font-display text-lg font-bold text-accent">{offText(p)}</p>
                <p className="text-sm text-zinc-400">{condText(p)}</p>
                {p.desc && <p className="mt-1 line-clamp-2 text-xs text-zinc-500">{p.desc}</p>}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className={`inline-flex items-center gap-1 text-xs ${ms != null && ms < 86400000 ? 'text-red-400' : 'text-zinc-400'}`}><Clock size={13} />{left(ms)}</span>
                  {p.auto ? <span className="rounded-full bg-accent/15 px-2.5 py-1 text-xs font-semibold text-accent">Tự động áp dụng</span> : (
                    <button type="button" onClick={() => copy(c)} className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-accent px-2.5 py-1 text-xs font-bold tracking-wider text-accent hover:bg-accent/10">
                      <Copy size={13} />{done === c ? 'Đã sao chép ✓' : c}
                    </button>
                  )}
                </div>
              </div>
            </article>
          )
        })}
      </div>
      <p className="mt-3 text-xs text-zinc-500">Bấm mã để sao chép – mã sẽ được tự điền ở bước thanh toán.</p>
    </section>
  )
}
