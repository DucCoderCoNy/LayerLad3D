import { TicketPercent } from 'lucide-react'
import { formatVND } from '../data/products.js'
import { normCode, nudgeOf, offText, usePublicPromos } from '../lib/promo.js'

/** Giỏ hàng: "Mua thêm X để dùng mã …" + mã đã đủ điều kiện */
export default function PromoNudge({ items, className = '' }) {
  const { near, ok } = nudgeOf(usePublicPromos(), items)
  if (!near && !ok.length) return null
  const name = (p) => (p.auto ? p.name || offText(p) : `mã ${normCode(p.code)}`)
  return (
    <div className={`flex gap-2 rounded-xl border border-accent/30 bg-accent/10 p-3 text-sm text-zinc-200 ${className}`}>
      <TicketPercent size={18} className="mt-0.5 shrink-0 text-accent" />
      <div className="space-y-0.5">
        {ok.length > 0 && <p>Đơn đủ điều kiện: {ok.map((p, n) => <span key={p.code}>{n > 0 && ', '}<b className="text-accent">{name(p)}</b> ({offText(p)})</span>)}. {ok.some((p) => !p.auto) ? 'Chọn mã ở bước thanh toán.' : 'Tự trừ khi thanh toán.'}</p>}
        {near && <p>Mua thêm <b className="text-accent">{formatVND(near.miss)}</b> để dùng {name(near.p)} – {offText(near.p)}.</p>}
      </div>
    </div>
  )
}
