import { useState } from 'react'
import { Gift, X } from 'lucide-react'
import { condText, copyCode, normCode, offText, usePublicPromos } from '../lib/promo.js'

/** Dòng chữ chạy báo chương trình khuyến mãi (mọi trang khách). Bấm vào mã để sao chép – trang thanh toán tự điền mã đó.
 *  Hiện các chương trình công khai / tự áp dụng đang chạy có bật "Hiện trên dòng chữ chạy". Khách tắt được trong phiên. */
export default function PromoTicker() {
  const list = usePublicPromos().filter((p) => p.ticker !== false)
  const key = list.map((p) => p.code).join(',')
  const [hidden, setHidden] = useState(() => sessionStorage.getItem('ll3d:ticker') || ''), [done, setDone] = useState('')
  if (!list.length || hidden === key) return null
  const copy = async (c) => { await copyCode(c); setDone(c); setTimeout(() => setDone(''), 2200) }
  const row = (dup) => list.map((p) => {
    const c = normCode(p.code)
    return (
      <span key={(dup ? 'b' : 'a') + c} className="inline-flex items-center gap-2 px-6" aria-hidden={dup || undefined}>
        <Gift size={14} className="shrink-0" />
        <span><b>{p.name || offText(p)}</b>{p.name && ` – ${offText(p)}`} · {condText(p)}</span>
        {p.auto ? <span className="rounded-full bg-black/15 px-2 py-0.5 text-xs font-semibold">Tự động áp dụng</span> : (
          <button type="button" tabIndex={dup ? -1 : 0} onClick={() => copy(c)} title="Sao chép mã – tự điền khi thanh toán"
            className="rounded-md border border-dashed border-current px-2 py-0.5 text-xs font-bold tracking-wider hover:bg-black/15">
            {done === c ? 'Đã sao chép ✓' : `Mã ${c}`}
          </button>
        )}
      </span>
    )
  })
  const dur = Math.max(22, list.reduce((s, p) => s + (p.name || '').length + 40, 0) * 0.28)
  return (
    <div className="promo-ticker relative overflow-hidden bg-accent py-1.5 pr-9 text-sm text-onaccent" role="region" aria-label="Chương trình khuyến mãi">
      <div className="overflow-x-auto [scrollbar-width:none] motion-safe:overflow-hidden">
        <div className="promo-marquee flex w-max whitespace-nowrap" style={{ '--dur': dur + 's' }}>{row(false)}{row(true)}</div>
      </div>
      <button onClick={() => { sessionStorage.setItem('ll3d:ticker', key); setHidden(key) }} aria-label="Ẩn dòng khuyến mãi"
        className="absolute right-0 top-0 flex h-full w-9 items-center justify-center bg-accent opacity-80 hover:opacity-100"><X size={15} /></button>
    </div>
  )
}
